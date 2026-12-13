// The scoped-model list: the model patterns the user curates for cycling
// (`enabledModels` in Pi settings). The orchestrating model picks each
// subagent's model from this list; an empty list means "always omit --model".

import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

function readEnabledModels(file: string): string[] {
	try {
		const raw = JSON.parse(readFileSync(file, "utf8")) as { enabledModels?: unknown };
		return Array.isArray(raw.enabledModels) ? raw.enabledModels.filter((x): x is string => typeof x === "string") : [];
	} catch {
		return [];
	}
}

/** Scoped-model patterns from the user's agent settings and the project's, deduplicated in order. */
export function readScopedModels(agentDir?: string, projectDir?: string): string[] {
	const files: string[] = [];
	files.push(join(agentDir ?? join(homedir(), ".pi", "agent"), "settings.json"));
	if (projectDir) files.push(join(projectDir, ".pi", "settings.json"));
	const seen = new Set<string>();
	const models: string[] = [];
	for (const file of files) {
		for (const model of readEnabledModels(file)) {
			if (!seen.has(model)) {
				seen.add(model);
				models.push(model);
			}
		}
	}
	return models;
}
