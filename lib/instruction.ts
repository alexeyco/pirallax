// The prompts pirallax hands to the orchestrating model and to each subagent.
// Pure string builders, so the exact wording is unit-tested.

export const MAX_AGENTS = 4;

const CHECKLIST = [
	"parallelizability: can independent parts run at the same time",
	"file disjointness: can the parts touch disjoint files",
	"context size: would one session drown in context the parts never share",
	"irreversible risk: does the work include actions that cannot be undone",
	"cost: would separate sessions cost meaningfully more than one",
];

export function orchestrationInstruction(task: string, scopedModels: string[]): string {
	const models =
		scopedModels.length > 0 ? scopedModels.map((m) => `- ${m}`).join("\n") : "- none configured; omit the model";
	return [
		"Orchestrate this task across subagents in new tabs of the current Rex session.",
		"",
		`Task: ${task}`,
		"",
		"Work through these steps:",
		"",
		"1. Evaluate the scope against the checklist, one line per criterion:",
		...CHECKLIST.map((c) => `   - ${c}`),
		'2. If subagents are not justified, say why in one paragraph, do the work yourself in this session, and stop. Do not call the px tool.',
		"3. If justified, decompose into at most four subtasks whose file sets are disjoint. For each subtask write: a short lowercase-hyphen label, a self-contained task text (it is the only thing the subagent sees), and a model from the scoped list when one clearly fits, otherwise no model.",
		"4. Present the plan, then confirm it before spawning: if an interactive question tool is available (commonly named ask), use it; otherwise ask in plain text and wait for the reply.",
		'5. After the user confirms, call the px tool with op "start", the task, the agent list, and confirm: true.',
		'6. Call op "wait" to track the run. Report progress as it streams. When every subagent settles, collect their final reports from the result.',
		"7. After the run, run the project's own check command if one exists, and summarize per subagent: what changed, which files, and the check outcome.",
		"",
		"Scoped models (pick per subtask; omit for the session default):",
		models,
		"",
		"Never nest orchestration: subagents run plain pi without pirallax and have no px tool.",
	].join("\n");
}

export function subagentPrompt(task: string): string {
	return [
		"Work on this subtask inside the current repository checkout:",
		"",
		task,
		"",
		"Other subagents are working on disjoint files in the same checkout at the same time; touch only the files your task needs. When you finish, end with a final report: what changed, which files, and anything left undone.",
	].join("\n");
}
