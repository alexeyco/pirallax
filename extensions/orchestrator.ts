// The pirallax extension: Rex-gated commands and the px tool.
//
// Loaded only inside Rex (REX_BLOCK is set in panes Rex opens): outside Rex the
// extension registers nothing, so /px:start and /px:stop simply do not exist.

import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentToolResult, AgentToolUpdateCallback, ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { orchestrationInstruction, MAX_AGENTS, subagentPrompt } from "../lib/instruction.ts";
import { type MultiplexerAdapter, RexAdapter, type SpawnedPane } from "../lib/rex.ts";
import { RunStore, type RunAgent } from "../lib/run-store.ts";
import {
	extractUsage,
	isFinalMessage,
	lastAssistantMessage,
	openCursor,
	readCursor,
	textOf,
} from "../lib/session-file.ts";
import { readScopedModels } from "../lib/scoped-models.ts";

export interface OrchestratorDeps {
	adapter?: MultiplexerAdapter;
	store?: RunStore;
	env?: NodeJS.ProcessEnv;
	tmpRoot?: string;
	/** Milliseconds one wait call tracks before returning "still running". */
	waitCapMs?: number;
	/** Milliseconds between background tracking ticks while a run is active. */
	watchTickMs?: number;
}

const WAIT_TICK_MS = 3000;

interface StartParams {
	op: "start";
	task: string;
	confirm: boolean;
	agents: { label: string; task: string; model?: string }[];
}

interface WaitParams {
	op: "wait";
}

interface SteerParams {
	op: "steer";
	agentId: string;
	text: string;
}

interface StopParams {
	op: "stop";
}

type PxParams = StartParams | WaitParams | SteerParams | StopParams;

export default function (pi: ExtensionAPI, deps: OrchestratorDeps = {}): void {
	const env = deps.env ?? process.env;
	if (!env.REX_BLOCK) return;

	const adapter = deps.adapter ?? new RexAdapter();
	const store = deps.store ?? new RunStore();

	// A run tracks itself: while agents run, a background tick settles finished ones — closing
	// their panes — whether or not a wait call is in flight. Wait and the watcher share one
	// tick, so a session file is never advanced twice at once.
	let ticking: Promise<{ text: string; details: unknown }> | undefined;
	const tick = (): Promise<{ text: string; details: unknown }> => {
		ticking ??= trackOnce(pi, adapter, store).finally(() => {
			ticking = undefined;
		});
		return ticking;
	};
	let watcher: ReturnType<typeof setInterval> | undefined;
	const syncWatcher = (): void => {
		const needed = store.runningAgents().length > 0;
		if (needed && !watcher) {
			watcher = setInterval(() => {
				// Returning the promise keeps a fake clock (tests) awaiting the tick.
				return tick()
					.catch(() => {
						// A failed tick surfaces in the next report; the watcher keeps ticking.
					})
					.finally(() => syncWatcher());
			}, deps.watchTickMs ?? WAIT_TICK_MS);
			// A pending timer must not hold the process open (tests, session end).
			watcher.unref?.();
		} else if (!needed && watcher) {
			clearInterval(watcher);
			watcher = undefined;
		}
	};

	// /px:start hands the task to the session's own model with the orchestration
	// instruction; the model evaluates, plans, confirms, and drives the px tool.
	pi.registerCommand("px:start", {
		description: "Orchestrate a task across Rex subagent tabs",
		handler: async (args) => {
			const task = args.trim();
			if (!task) throw new Error("usage: /px:start <task>");
			if (store.activeRun()) throw new Error("a run is already active; /px:stop it first");
			pi.sendUserMessage(orchestrationInstruction(task, readScopedModels(undefined, process.cwd())));
		},
	});

	// /px:stop aborts every running subagent and closes its tab, after a confirm.
	pi.registerCommand("px:stop", {
		description: "Stop the active pirallax run",
		handler: async (_args, ctx) => {
			const run = store.activeRun();
			if (!run) {
				await ctx.ui.notify("No active pirallax run", "info");
				return;
			}
			const running = store.runningAgents();
			const ok = await ctx.ui.confirm("Stop this run?", `${running.length} subagent pane(s) will be closed`);
			if (!ok) return;
			for (const agent of running) {
				await stopAgent(adapter, store, agent);
			}
			syncWatcher();
			await ctx.ui.notify(`Stopped ${running.length} subagent(s)`, "info");
		},
	});

	pi.registerTool({
		name: "px",
		label: "pirallax",
		description:
			'Run and track pirallax subagent panes. op "start" spawns the confirmed plan, op "wait" tracks the run until it settles (up to ten minutes per call; call again while it reports still-running), op "steer" types an amendment into one subagent, op "stop" aborts every running subagent.',
		parameters: Type.Object({
			op: Type.String({ description: 'One of "start", "wait", "steer", "stop"' }),
			task: Type.Optional(Type.String({ description: "start: the orchestration task" })),
			confirm: Type.Optional(Type.Boolean({ description: "start: must be true, the user accepted the plan" })),
			agents: Type.Optional(
				Type.Array(
					Type.Object({
						label: Type.String({ description: "short lowercase-hyphen pane label" }),
						task: Type.String({ description: "self-contained subtask text" }),
						model: Type.Optional(
							Type.String({ description: "model pattern from the scoped list; omit for the session default" }),
						),
					}),
					{ description: `start: one to ${MAX_AGENTS} subtasks with disjoint file sets` },
				),
			),
			agentId: Type.Optional(Type.String({ description: "steer: the subagent id" })),
			text: Type.Optional(Type.String({ description: "steer: the amendment text" })),
		}),

		async execute(_toolCallId, params, signal, onUpdate): Promise<AgentToolResult<unknown>> {
			const p = params as PxParams;
			switch (p.op) {
				case "start": {
					const result = await startRun(pi, adapter, store, deps, p, onUpdate);
					if (!result.isError) syncWatcher();
					return result;
				}
				case "wait":
					return waitRun(pi, adapter, store, deps, signal, onUpdate, tick);
				case "steer":
					return steer(store, adapter, p);
				case "stop": {
					const running = store.runningAgents();
					for (const agent of running) {
						await stopAgent(adapter, store, agent);
					}
					syncWatcher();
					return text(`Stopped ${running.length} subagent(s).`);
				}
			}
		},
	});
}

async function startRun(
	pi: ExtensionAPI,
	adapter: MultiplexerAdapter,
	store: RunStore,
	deps: OrchestratorDeps,
	params: StartParams,
	onUpdate?: AgentToolUpdateCallback,
): Promise<AgentToolResult<unknown>> {
	if (!params.confirm) {
		return fail('start requires confirm: true; present the plan and get the user\'s acceptance first.');
	}
	if (store.activeRun()) return fail("a run is already active.");
	const agents = params.agents ?? [];
	if (agents.length < 1 || agents.length > MAX_AGENTS) {
		return fail(`start needs one to ${MAX_AGENTS} agents, got ${agents.length}.`);
	}

	const runId = `run-${Date.now().toString(36)}`;
	const runDir = join(deps.tmpRoot ?? tmpdir(), "pirallax", runId);
	await mkdir(runDir, { recursive: true });

	const spawned: Omit<RunAgent, "status">[] = [];
	for (let i = 0; i < agents.length; i++) {
		const spec = agents[i];
		if (!spec) continue;
		const label = `${i + 1}-${spec.label}`;
		const sessionFile = join(runDir, `${label}.jsonl`);
		onUpdate?.({ content: [{ type: "text", text: `Spawning ${label}...` }], details: null });
		const pane: SpawnedPane = await adapter.spawnPane({
			label,
			cwd: process.cwd(),
			command: [
				"pi",
				"--session",
				sessionFile,
				...(spec.model ? ["--model", spec.model] : []),
				subagentPrompt(spec.task),
			],
		});
		spawned.push({
			id: label,
			label,
			task: spec.task,
			sessionFile,
			pane,
			offset: 0,
			rest: "",
			...(spec.model ? { model: spec.model } : {}),
		});
	}

	const run = store.start(params.task, spawned);
	return {
		content: [
			{
				type: "text",
				text: `Run ${run.id} started: ${run.agents
					.map((a) => `${a.id} (${a.model ?? "session default"})`)
					.join(", ")}. Call op "wait" to track it.`,
			},
		],
		details: { runId: run.id, agents: run.agents.map((a) => ({ id: a.id, model: a.model })) },
	};
}

async function waitRun(
	pi: ExtensionAPI,
	adapter: MultiplexerAdapter,
	store: RunStore,
	deps: OrchestratorDeps,
	signal: AbortSignal | undefined,
	onUpdate?: AgentToolUpdateCallback,
	tick: () => Promise<{ text: string; details: unknown }> = () => trackOnce(pi, adapter, store),
): Promise<AgentToolResult<unknown>> {
	const deadline = Date.now() + (deps.waitCapMs ?? 10 * 60 * 1000);
	for (;;) {
		const report = await tick();
		const stillRunning = store.runningAgents().length;
		onUpdate?.({ content: [{ type: "text", text: report.text }], details: report.details });
		if (stillRunning === 0) return { content: [{ type: "text", text: report.text }], details: report.details };
		if (Date.now() >= deadline) {
			return {
				content: [
					{ type: "text", text: `${report.text}\nStill ${stillRunning} running; call op "wait" again.` },
				],
				details: report.details,
			};
		}
		await sleep(WAIT_TICK_MS, signal);
	}
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(resolve, ms);
		signal?.addEventListener(
			"abort",
			() => {
				clearTimeout(timer);
				reject(signal.reason ?? new Error("aborted"));
			},
			{ once: true },
		);
	});
}

/** Advance every running agent's session file; settle the ones that finished. */
async function trackOnce(
	pi: ExtensionAPI,
	adapter: MultiplexerAdapter,
	store: RunStore,
): Promise<{ text: string; details: unknown }> {
	const lines: string[] = [];
	for (const agent of store.runningAgents()) {
		try {
			const cursor = openCursor(agent.sessionFile);
			cursor.offset = agent.offset;
			cursor.rest = agent.rest;
			const { entries, cursor: advanced } = await readCursor(cursor);
			store.patchAgent(agent.id, { offset: advanced.offset, rest: advanced.rest });
			const last = lastAssistantMessage(entries);
			if (last && isFinalMessage(last)) {
				const finalText = textOf(last);
				const usage = extractUsage(last);
				if (usage) {
					store.patchAgent(agent.id, { status: "done", finalText, usage });
					pi.appendUsage({
						kind: "subagent",
						provider: usage.provider,
						model: usage.model,
						// The session file stores the pi-ai usage shape verbatim.
						usage: usage.usage as Parameters<ExtensionAPI["appendUsage"]>[0]["usage"],
						note: agent.label,
					});
				} else {
					store.patchAgent(agent.id, { status: "done", finalText });
				}
				await adapter.closePane(agent.pane);
				lines.push(`${agent.id}: done — ${summarize(finalText)}`);
			} else {
				lines.push(`${agent.id}: running — ${summarize(last ? textOf(last) : "")}`);
			}
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			store.patchAgent(agent.id, { status: "error", error: message });
			// A broken agent's pane is not needed either: settle it like a finished one.
			try {
				await adapter.closePane(agent.pane);
			} catch {
				// A pane that lost its window id or died with its process cannot be closed.
			}
			lines.push(`${agent.id}: error — ${message}`);
		}
	}
	const run = store.current();
	for (const agent of run?.agents.filter((a) => a.status !== "running") ?? []) {
		lines.push(`${agent.id}: ${agent.status}`);
	}
	return { text: lines.join("\n") || "No agents.", details: { agents: run?.agents.map(statusOf) } };
}

function statusOf(agent: RunAgent) {
	return { id: agent.id, status: agent.status, model: agent.model, error: agent.error };
}

function summarize(text: string): string {
	const compact = text.replace(/\s+/g, " ").trim();
	return compact.length > 120 ? `${compact.slice(0, 117)}...` : compact || "(no output yet)";
}

async function steer(
	store: RunStore,
	adapter: MultiplexerAdapter,
	params: SteerParams,
): Promise<AgentToolResult<unknown>> {
	const agent = store.agent(params.agentId);
	if (!agent) return { content: [{ type: "text", text: `Unknown agent ${params.agentId}.` }], details: null };
	if (agent.status !== "running") {
		return { content: [{ type: "text", text: `${agent.id} is ${agent.status}.` }], details: null };
	}
	await adapter.sendText(agent.pane, params.text);
	await adapter.sendKey(agent.pane, "enter");
	return { content: [{ type: "text", text: `Sent to ${agent.id}.` }], details: null };
}

async function stopAgent(adapter: MultiplexerAdapter, store: RunStore, agent: RunAgent): Promise<void> {
	try {
		await adapter.sendKey(agent.pane, "ctrl+c");
	} catch {
		// The pane may already be gone; closing below reports its own error.
	}
	store.patchAgent(agent.id, { status: "stopped" });
	try {
		await adapter.closePane(agent.pane);
	} catch {
		// A pane that lost its window id or died with its process cannot be closed.
	}
}

function fail(message: string): AgentToolResult<unknown> {
	return { content: [{ type: "text", text: message }], details: null, isError: true };
}

function text(message: string): AgentToolResult<unknown> {
	return { content: [{ type: "text", text: message }], details: null };
}
