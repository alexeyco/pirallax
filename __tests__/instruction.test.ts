import { describe, expect, it } from "vitest";
import { orchestrationInstruction, subagentPrompt } from "../lib/instruction.ts";

describe("orchestrationInstruction", () => {
	it("carries the task, the checklist, and the no-nesting rule", () => {
		const text = orchestrationInstruction("refactor the importer", ["anthropic/claude-x"]);
		expect(text).toContain("refactor the importer");
		expect(text).toContain("parallelizability");
		expect(text).toContain("file disjointness");
		expect(text).toContain("context size");
		expect(text).toContain("irreversible risk");
		expect(text).toContain("cost");
		expect(text).toContain("- anthropic/claude-x");
		expect(text).toContain("Never nest orchestration");
		expect(text).toContain("interactive question tool");
	});

	it("says what happens with no scoped models", () => {
		const text = orchestrationInstruction("t", []);
		expect(text).toContain("none configured; omit the model");
	});
});

describe("subagentPrompt", () => {
	it("demands disjoint files and a final report", () => {
		const text = subagentPrompt("fix the parser");
		expect(text).toContain("fix the parser");
		expect(text).toContain("disjoint");
		expect(text).toContain("final report");
	});
});
