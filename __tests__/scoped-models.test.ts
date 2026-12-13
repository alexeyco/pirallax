import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readScopedModels } from "../lib/scoped-models.ts";

function home(): string {
	const dir = mkdtempSync(join(tmpdir(), "pirallax-home-"));
	return dir;
}

describe("readScopedModels", () => {
	it("reads enabledModels from the agent settings", () => {
		const dir = home();
		mkdirSync(join(dir, "settings"));
		writeFileSync(
			join(dir, "settings", "settings.json"),
			JSON.stringify({ enabledModels: ["anthropic/claude-x", "openai/gpt-y"] }),
		);
		expect(readScopedModels(join(dir, "settings"))).toEqual(["anthropic/claude-x", "openai/gpt-y"]);
	});

	it("merges agent and project settings, deduplicated in order", () => {
		const dir = home();
		mkdirSync(join(dir, "settings"));
		writeFileSync(join(dir, "settings", "settings.json"), JSON.stringify({ enabledModels: ["a/one", "b/two"] }));
		const project = join(dir, "project");
		mkdirSync(join(project, ".pi"), { recursive: true });
		writeFileSync(join(project, ".pi", "settings.json"), JSON.stringify({ enabledModels: ["b/two", "c/three"] }));
		expect(readScopedModels(join(dir, "settings"), project)).toEqual(["a/one", "b/two", "c/three"]);
	});

	it("returns an empty list when nothing is configured", () => {
		expect(readScopedModels(home())).toEqual([]);
	});
});
