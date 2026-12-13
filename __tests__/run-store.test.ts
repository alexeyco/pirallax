import { describe, expect, it } from "vitest";
import { RunStore } from "../lib/run-store.ts";

function agent(id: string) {
	return {
		id,
		label: id,
		task: "do things",
		sessionFile: `/tmp/${id}.jsonl`,
		pane: { blockId: `b-${id}` },
		offset: 0,
		rest: "",
	};
}

describe("RunStore", () => {
	it("starts a run and reports it active", () => {
		const store = new RunStore();
		const run = store.start("task", [agent("1-a")]);
		expect(store.current()).toBe(run);
		expect(store.activeRun()?.id).toBe(run.id);
		expect(store.runningAgents()).toHaveLength(1);
	});

	it("refuses a second run while agents are running", () => {
		const store = new RunStore();
		store.start("task", [agent("1-a")]);
		expect(() => store.start("again", [agent("2-b")])).toThrow(/already active/);
	});

	it("allows a new run after the previous one settled", () => {
		const store = new RunStore();
		store.start("task", [agent("1-a")]);
		store.patchAgent("1-a", { status: "done" });
		expect(store.activeRun()).toBeUndefined();
		expect(() => store.start("again", [agent("2-b")])).not.toThrow();
	});

	it("patches agents by id", () => {
		const store = new RunStore();
		store.start("task", [agent("1-a"), agent("2-b")]);
		store.patchAgent("1-a", { status: "done", finalText: "ok" });
		expect(store.agent("1-a")?.status).toBe("done");
		expect(store.agent("2-b")?.status).toBe("running");
		expect(store.agent("missing")).toBeUndefined();
		expect(store.runningAgents()).toHaveLength(1);
	});
});
