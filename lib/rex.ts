// The multiplexer adapter seam. pirallax talks to one multiplexer, Rex, through
// this interface; a future multiplexer implements the same five operations.
// The Rex adapter shells out to the `rex` CLI, which finds the server itself.

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

export interface SpawnedPane {
	blockId: string;
	windowId?: string;
}

export interface SpawnRequest {
	label: string;
	cwd: string;
	/** Program and arguments; run directly, no shell. */
	command: string[];
}

export interface MultiplexerAdapter {
	readonly name: string;
	/** True when the multiplexer is reachable. */
	available(): Promise<boolean>;
	/** Open a new tab running the command; the tab must not steal focus. */
	spawnPane(request: SpawnRequest): Promise<SpawnedPane>;
	/** Close the tab the pane lives in. */
	closePane(pane: SpawnedPane): Promise<void>;
	/** Type text into the pane; no Enter is sent. */
	sendText(pane: SpawnedPane, text: string): Promise<void>;
	/** Press a key in the pane, for example `ctrl+c` or `enter`. */
	sendKey(pane: SpawnedPane, key: string): Promise<void>;
	/** Read the pane's screen and scrollback. */
	capture(pane: SpawnedPane): Promise<string>;
}

// --- Argument builders (pure; unit-tested without the rex binary) ---

export function windowNewArgs(request: SpawnRequest, focus: boolean): string[] {
	return [
		"window",
		"new",
		request.label,
		"--shell=none",
		focus ? "--focus=true" : "--focus=false",
		"--json", // left of `--`: flags after the separator go to the spawned command
		"-c",
		request.cwd,
		"--",
		...request.command,
	];
}

export function windowCloseArgs(pane: SpawnedPane): string[] {
	if (!pane.windowId) throw new Error("cannot close a pane without its window id");
	return ["window", "close", pane.windowId];
}

export function sendTextArgs(pane: SpawnedPane, text: string): string[] {
	return ["send", "-b", pane.blockId, text];
}

export function sendKeyArgs(pane: SpawnedPane, key: string): string[] {
	return ["send-key", "-b", pane.blockId, key];
}

export function captureArgs(pane: SpawnedPane): string[] {
	return ["capture", "-b", pane.blockId, "--trim"];
}

export interface SpawnOutput {
	block_ids?: string[];
	window_id?: string;
}

/** Parse the JSON output of `rex window new`; exported for tests. */
export function parseSpawnOutput(stdout: string): SpawnedPane {
	let parsed: SpawnOutput;
	try {
		parsed = JSON.parse(stdout) as SpawnOutput;
	} catch {
		throw new Error(`rex did not return JSON: ${stdout.trim().slice(0, 200)}`);
	}
	const blockId = parsed.block_ids?.[0];
	if (!blockId) throw new Error(`rex returned no block id: ${stdout.trim().slice(0, 200)}`);
	return typeof parsed.window_id === "string" ? { blockId, windowId: parsed.window_id } : { blockId };
}

// --- The Rex adapter ---

async function runRex(args: string[]): Promise<string> {
	try {
		const { stdout } = await exec("rex", args, { maxBuffer: 10 * 1024 * 1024 });
		return stdout;
	} catch (err) {
		const failure = err as { stderr?: string; message: string };
		const detail = failure.stderr?.trim().split("\n").at(-1) ?? failure.message;
		throw new Error(`rex ${args[0]} ${args[1] ?? ""}failed: ${detail}`);
	}
}

export class RexAdapter implements MultiplexerAdapter {
	readonly name = "rex";

	async available(): Promise<boolean> {
		try {
			await exec("rex", ["whoami", "--json"], { maxBuffer: 1024 * 1024 });
			return true;
		} catch {
			return false;
		}
	}

	async spawnPane(request: SpawnRequest): Promise<SpawnedPane> {
		const stdout = await runRex(windowNewArgs(request, false));
		return parseSpawnOutput(stdout);
	}

	async closePane(pane: SpawnedPane): Promise<void> {
		await runRex(windowCloseArgs(pane));
	}

	async sendText(pane: SpawnedPane, text: string): Promise<void> {
		await runRex(sendTextArgs(pane, text));
	}

	async sendKey(pane: SpawnedPane, key: string): Promise<void> {
		await runRex(sendKeyArgs(pane, key));
	}

	async capture(pane: SpawnedPane): Promise<string> {
		return runRex(captureArgs(pane));
	}
}
