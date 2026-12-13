// The state of one orchestration run: the task, its subagents, where each one's
// session file lives, and how far tracking has advanced. Kept in memory; a run
// lives exactly as long as the Pi session that started it.

export type AgentStatus = "running" | "done" | "stopped" | "error";

export interface PaneRef {
	blockId: string;
	windowId?: string;
}

export interface RunAgent {
	id: string;
	label: string;
	task: string;
	model?: string;
	sessionFile: string;
	pane: PaneRef;
	offset: number;
	rest: string;
	status: AgentStatus;
	finalText?: string;
	usage?: { provider: string; model: string; usage: unknown };
	error?: string;
}

export interface Run {
	id: string;
	task: string;
	startedAt: string;
	agents: RunAgent[];
}

export type AgentPatch = Partial<Pick<RunAgent, "status" | "finalText" | "usage" | "error" | "offset" | "rest">>;

export class RunStore {
	private run: Run | undefined;

	start(task: string, agents: Omit<RunAgent, "status">[]): Run {
		if (this.run && this.run.agents.some((a) => a.status === "running")) {
			throw new Error("a run is already active");
		}
		this.run = {
			id: `px-${Date.now().toString(36)}`,
			task,
			startedAt: new Date().toISOString(),
			agents: agents.map((a) => ({ ...a, status: "running" as AgentStatus })),
		};
		return this.run;
	}

	current(): Run | undefined {
		return this.run;
	}

	activeRun(): Run | undefined {
		return this.run?.agents.some((a) => a.status === "running") ? this.run : undefined;
	}

	agent(id: string): RunAgent | undefined {
		return this.run?.agents.find((a) => a.id === id);
	}

	runningAgents(): RunAgent[] {
		return this.run?.agents.filter((a) => a.status === "running") ?? [];
	}

	patchAgent(id: string, patch: AgentPatch): RunAgent | undefined {
		const agent = this.agent(id);
		if (!agent) return undefined;
		return Object.assign(agent, patch);
	}
}
