import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { MAX_AGENTS, subagentPrompt } from "../lib/instruction.ts";
import type { MultiplexerAdapter, SpawnRequest, SpawnedPane } from "../lib/rex.ts";
import { RunStore } from "../lib/run-store.ts";
import pirallax from "../extensions/orchestrator.ts";

// --- stubs ---

type ToolResult = {
	content: [{ type: "text"; text: string }];
	isError?: boolean;
	details?: unknown;
};

interface CommandDef {
	description: string;
	handler: (args: string, ctx: CommandCtx) => Promise<void> | void;
}

interface CommandCtx {
	ui: {
		notify: (message: string, level: string) => Promise<void>;
		confirm: (title: string, detail?: string) => Promise<boolean>;
	};
}

interface StubTool {
	name: string;
	execute: (id: string, params: unknown, signal: AbortSignal | undefined) => Promise<ToolResult>;
}

function stubPi() {
	const pi = {
		commands: new Map<string, CommandDef>(),
		tool: undefined as StubTool | undefined,
		sent: [] as string[],
		usage: [] as Record<string, unknown>[],
		registerCommand(name: string, def: CommandDef) {
			pi.commands.set(name, def);
		},
		registerTool(def: StubTool) {
			pi.tool = def;
		},
		sendUserMessage(text: string) {
			pi.sent.push(text);
		},
		appendUsage(record: Record<string, unknown>) {
			pi.usage.push(record);
		},
	};
	return pi;
}

function stubAdapter() {
	const spawns: SpawnRequest[] = [];
	const closed: string[] = [];
	const sent: string[] = [];
	const keys: string[] = [];
	const adapter: MultiplexerAdapter = {
		name: "stub",
		async available() {
			return true;
		},
		async spawnPane(request: SpawnRequest): Promise<SpawnedPane> {
			spawns.push(request);
			return { blockId: `b-${spawns.length}`, windowId: `w-${spawns.length}` };
		},
		async closePane(pane: SpawnedPane) {
			closed.push(pane.windowId ?? pane.blockId);
		},
		async sendText(_pane: SpawnedPane, text: string) {
			sent.push(text);
		},
		async sendKey(_pane: SpawnedPane, key: string) {
			keys.push(key);
		},
		async capture() {
			return "";
		},
	};
	return { adapter, spawns, closed, sent, keys };
}

function sessionCommand(request: SpawnRequest, flag: string): string | undefined {
	const i = request.command.indexOf(flag);
	return i >= 0 ? (request.command[i + 1] as string | undefined) : undefined;
}

// Load the extension with a pinned REX_BLOCK, restoring the real env after.
function load(rexBlock: string, deps: Parameters<typeof pirallax>[1]) {
	const pi = stubPi();
	const original = process.env.REX_BLOCK;
	process.env.REX_BLOCK = rexBlock;
	try {
		pirallax(pi as unknown as ExtensionAPI, deps);
	} finally {
		if (original === undefined) delete process.env.REX_BLOCK;
		else process.env.REX_BLOCK = original;
	}
	return pi;
}

const tmp = () => mkdtempSync(join(tmpdir(), "pirallax-ext-"));

describe("gating", () => {
	it("registers nothing outside Rex", () => {
		const pi = load("", {});
		expect(pi.commands.size).toBe(0);
		expect(pi.tool).toBeUndefined();
	});

	it("registers both commands and the px tool inside Rex", () => {
		const pi = load("b-1", {});
		expect(pi.commands.has("px:start")).toBe(true);
		expect(pi.commands.has("px:stop")).toBe(true);
		expect(pi.tool?.name).toBe("px");
	});
});

describe("/px:start", () => {
	it("requires a task", async () => {
		const pi = load("b-1", {});
		const handler = pi.commands.get("px:start")!.handler;
		await expect(handler("", ctxStub())).rejects.toThrow(/usage/);
	});

	it("hands the orchestration instruction to the session", async () => {
		const store = new RunStore();
		const pi = load("b-1", { store });
		await pi.commands.get("px:start")!.handler("refactor the importer", ctxStub());
		expect(pi.sent).toHaveLength(1);
		expect(pi.sent[0]).toContain("refactor the importer");
	});

	it("refuses while a run is active", async () => {
		const store = new RunStore();
		const { adapter } = stubAdapter();
		store.start("old", [{ id: "1-a", label: "1-a", task: "t", sessionFile: "/tmp/x.jsonl", pane: { blockId: "b" }, offset: 0, rest: "" }]);
		const pi = load("b-1", { store, adapter });
		await expect(pi.commands.get("px:start")!.handler("new task", ctxStub())).rejects.toThrow(/already active/);
	});
});

describe("px tool: start", () => {
	it("refuses an unconfirmed plan", async () => {
		const pi = load("b-1", {});
		const result = await pi.tool!.execute("c", { op: "start", task: "t", confirm: false, agents: [] }, undefined);
		expect(result.isError).toBe(true);
		expect(result.content[0].text).toMatch(/confirm: true/);
	});

	it("rejects agent counts outside one to four", async () => {
		const pi = load("b-1", {});
		const agents = Array.from({ length: MAX_AGENTS + 1 }, (_, i) => ({ label: `a${i}`, task: "t" }));
		const result = await pi.tool!.execute("c", { op: "start", task: "t", confirm: true, agents }, undefined);
		expect(result.isError).toBe(true);
	});

	it("spawns one pane per agent and pins the session file", async () => {
		const store = new RunStore();
		const { adapter, spawns } = stubAdapter();
		const root = tmp();
		const pi = load("b-1", { store, adapter, tmpRoot: root });
		const result = await pi.tool!.execute(
			"c",
			{
				op: "start",
				task: "t",
				confirm: true,
				agents: [
					{ label: "api", task: "fix api", model: "anthropic/claude-x" },
					{ label: "docs", task: "fix docs" },
				],
			},
			undefined,
		);
		expect(result.isError).toBeUndefined();
		expect(spawns).toHaveLength(2);
		expect(spawns[0]!.label).toBe("1-api");
		expect(sessionCommand(spawns[0]!, "--model")).toBe("anthropic/claude-x");
		expect(sessionCommand(spawns[1]!, "--model")).toBeUndefined();
		const sessionFile = sessionCommand(spawns[1]!, "--session")!;
		expect(sessionFile).toMatch(/pirallax.+1-api\.jsonl|pirallax.+2-docs\.jsonl/);
		expect(spawns[1]!.command.at(-1)).toBe(subagentPrompt("fix docs"));
		expect(store.runningAgents()).toHaveLength(2);
	});
});

describe("px tool: wait", () => {
	it("settles a finished agent, attributes usage, closes the pane", async () => {
		const store = new RunStore();
		const { adapter, spawns, closed } = stubAdapter();
		const root = tmp();
		const pi = load("b-1", { store, adapter, tmpRoot: root });
		await pi.tool!.execute(
			"c",
			{ op: "start", task: "t", confirm: true, agents: [{ label: "api", task: "fix api" }] },
			undefined,
		);
		const sessionFile = sessionCommand(spawns[0]!, "--session")!;
		writeFileSync(
			sessionFile,
			`{"type":"session","version":3,"id":"s","cwd":"/"}\n` +
				`{"type":"message","id":"a","message":{"role":"assistant","content":[{"type":"text","text":"fixed api, changed two files"}],"provider":"anthropic","model":"claude-x","usage":{"input":9,"output":3},"stopReason":"stop"}}\n`,
		);

		const result = await pi.tool!.execute("c", { op: "wait" }, undefined);
		expect(result.content[0].text).toContain("1-api: done");
		const agent = store.agent("1-api")!;
		expect(agent.status).toBe("done");
		expect(agent.finalText).toBe("fixed api, changed two files");
		expect(pi.usage).toHaveLength(1);
		expect(pi.usage[0]).toMatchObject({ kind: "subagent", provider: "anthropic", model: "claude-x", note: "1-api" });
		expect(closed).toEqual(["w-1"]);
	});

	it("closes a finished pane on its own, before any wait call", async () => {
		const store = new RunStore();
		const { adapter, spawns, closed } = stubAdapter();
		const pi = load("b-1", { store, adapter, tmpRoot: tmp(), watchTickMs: 20 });
		await pi.tool!.execute(
			"c",
			{ op: "start", task: "t", confirm: true, agents: [{ label: "api", task: "fix api" }] },
			undefined,
		);
		const sessionFile = sessionCommand(spawns[0]!, "--session")!;
		writeFileSync(
			sessionFile,
			`{"type":"session","version":3,"id":"s","cwd":"/"}\n` +
				`{"type":"message","id":"a","message":{"role":"assistant","content":[{"type":"text","text":"fixed api"}],"stopReason":"stop"}}\n`,
		);

		await vi.waitFor(() => expect(closed).toEqual(["w-1"]), { timeout: 5_000 });
		expect(store.agent("1-api")!.status).toBe("done");
		// The watcher stops once nothing runs: later ticks change nothing.
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(closed).toEqual(["w-1"]);
	});

	it("reports still-running when the cap passes", async () => {
		const store = new RunStore();
		const { adapter, spawns } = stubAdapter();
		const pi = load("b-1", { store, adapter, tmpRoot: tmp(), waitCapMs: 0 });
		await pi.tool!.execute(
			"c",
			{ op: "start", task: "t", confirm: true, agents: [{ label: "api", task: "fix api" }] },
			undefined,
		);
		const sessionFile = sessionCommand(spawns[0]!, "--session")!;
		writeFileSync(sessionFile, `{"type":"session","version":3,"id":"s","cwd":"/"}\n`);
		const result = await pi.tool!.execute("c", { op: "wait" }, undefined);
		expect(result.content[0].text).toContain("Still 1 running");
	});

	it("closes the pane of an errored agent", async () => {
		const store = new RunStore();
		const { adapter, closed } = stubAdapter();
		const pi = load("b-1", { store, adapter, tmpRoot: tmp(), watchTickMs: 20 });
		await pi.tool!.execute(
			"c",
			{ op: "start", task: "t", confirm: true, agents: [{ label: "api", task: "fix api" }] },
			undefined,
		);
		// No session file: the read fails, the subagent settles as errored, and its
		// pane is not needed either.
		const result = await pi.tool!.execute("c", { op: "wait" }, undefined);
		expect(result.content[0].text).toContain("1-api: error");
		expect(store.agent("1-api")!.status).toBe("error");
		expect(closed).toEqual(["w-1"]);
	});
});

describe("px tool: steer and stop", () => {
	async function running() {
		const store = new RunStore();
		const stub = stubAdapter();
		const pi = load("b-1", { store, adapter: stub.adapter, tmpRoot: tmp() });
		await pi.tool!.execute(
			"c",
			{ op: "start", task: "t", confirm: true, agents: [{ label: "api", task: "fix api" }] },
			undefined,
		);
		return { store, stub, pi };
	}

	it("types the amendment and presses enter", async () => {
		const { pi, stub } = await running();
		const result = await pi.tool!.execute("c", { op: "steer", agentId: "1-api", text: "also update tests" }, undefined);
		expect(result.content[0].text).toContain("Sent to");
		expect(stub.sent).toEqual(["also update tests"]);
		expect(stub.keys).toEqual(["enter"]);
	});

	it("refuses to steer a finished agent", async () => {
		const { store, pi } = await running();
		store.patchAgent("1-api", { status: "done" });
		const result = await pi.tool!.execute("c", { op: "steer", agentId: "1-api", text: "x" }, undefined);
		expect(result.content[0].text).toContain("done");
	});

	it("stops every running agent: ctrl+c, close, status", async () => {
		const { pi, stub, store } = await running();
		const result = await pi.tool!.execute("c", { op: "stop" }, undefined);
		expect(result.content[0].text).toContain("Stopped 1");
		expect(stub.keys).toEqual(["ctrl+c"]);
		expect(stub.closed).toEqual(["w-1"]);
		expect(store.agent("1-api")!.status).toBe("stopped");
	});
});

describe("/px:stop", () => {
	it("stops after confirmation", async () => {
		const store = new RunStore();
		const stub = stubAdapter();
		const pi = load("b-1", { store, adapter: stub.adapter });
		store.start("t", [{ id: "1-a", label: "1-a", task: "t", sessionFile: "/tmp/x.jsonl", pane: { blockId: "b", windowId: "w-9" }, offset: 0, rest: "" }]);
		const ctx = confirmCtx(true);
		await pi.commands.get("px:stop")!.handler("", ctx);
		expect(stub.keys).toEqual(["ctrl+c"]);
		expect(stub.closed).toEqual(["w-9"]);
		expect(ctx.notifies.some((n) => n.includes("Stopped 1"))).toBe(true);
	});

	it("does nothing when the user declines", async () => {
		const store = new RunStore();
		const stub = stubAdapter();
		const pi = load("b-1", { store, adapter: stub.adapter });
		store.start("t", [{ id: "1-a", label: "1-a", task: "t", sessionFile: "/tmp/x.jsonl", pane: { blockId: "b", windowId: "w-9" }, offset: 0, rest: "" }]);
		const ctx = confirmCtx(false);
		await pi.commands.get("px:stop")!.handler("", ctx);
		expect(stub.keys).toEqual([]);
		expect(stub.closed).toEqual([]);
	});

	it("reports when no run is active", async () => {
		const pi = load("b-1", {});
		const ctx = confirmCtx(true);
		await pi.commands.get("px:stop")!.handler("", ctx);
		expect(ctx.notifies.some((n) => n.includes("No active"))).toBe(true);
	});
});

// --- helpers ---

function ctxStub(): CommandCtx {
	return { ui: { notify: async () => {}, confirm: async () => true } };
}

function confirmCtx(answer: boolean) {
	const notifies: string[] = [];
	const ctx: CommandCtx & { notifies: string[] } = {
		notifies,
		ui: {
			notify: async (message: string) => {
				notifies.push(message);
			},
			confirm: async () => answer,
		},
	};
	return ctx;
}
