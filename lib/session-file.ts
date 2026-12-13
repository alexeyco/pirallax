// Incremental reading of a Pi session file (JSONL). A subagent writes its
// session live; the orchestrator advances a byte offset and parses only the
// lines completed since the last read, so a partially written tail line is
// never interpreted before its newline arrives.

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

export interface Usage {
	input?: number;
	output?: number;
	cacheRead?: number;
	cacheWrite?: number;
	totalTokens?: number;
	cost?: { total?: number };
}

export interface SessionMessage {
	role: string;
	content: unknown;
	provider?: string;
	model?: string;
	usage?: Usage;
	stopReason?: string;
}

export interface SessionEntry {
	type: string;
	message?: SessionMessage;
	timestamp?: string;
}

export interface ReadCursor {
	file: string;
	offset: number;
	/** Incomplete trailing text from the last chunk, waiting for its newline. */
	rest: string;
}

export function openCursor(file: string): ReadCursor {
	return { file, offset: 0, rest: "" };
}

/** Read the file from a byte offset and return the completed entries plus the advanced cursor. */
export async function readCursor(
	cursor: ReadCursor,
): Promise<{ entries: SessionEntry[]; cursor: ReadCursor }> {
	const size = (await stat(cursor.file)).size;
	if (size <= cursor.offset) return { entries: [], cursor };
	const entries: SessionEntry[] = [];
	let offset = cursor.offset;
	for await (const chunk of createReadStream(cursor.file, { start: cursor.offset, encoding: "utf8" })) {
		offset += Buffer.byteLength(chunk, "utf8");
		const combined = cursor.rest + chunk;
		const lines = combined.split("\n");
		cursor.rest = lines.pop() ?? "";
		for (const line of lines) {
			if (line.trim() === "") continue;
			try {
				entries.push(JSON.parse(line) as SessionEntry);
			} catch {
				// A line that fails to parse is skipped; the session file is append-only JSONL.
			}
		}
	}
	return { entries, cursor: { file: cursor.file, offset, rest: cursor.rest } };
}

export function lastAssistantMessage(entries: SessionEntry[]): SessionMessage | undefined {
	for (let i = entries.length - 1; i >= 0; i--) {
		const entry = entries[i];
		if (entry?.type === "message" && entry.message?.role === "assistant") return entry.message;
	}
	return undefined;
}

/** True when the message closes a finished subagent run (not aborted, still streaming). */
export function isFinalMessage(message: SessionMessage): boolean {
	return message.stopReason === "stop";
}

export interface SubagentUsage {
	provider: string;
	model: string;
	usage: Usage;
}

export function extractUsage(message: SessionMessage): SubagentUsage | undefined {
	if (typeof message.provider !== "string" || typeof message.model !== "string" || !message.usage) {
		return undefined;
	}
	return { provider: message.provider, model: message.model, usage: message.usage };
}

/** Flatten a message's text blocks; non-text content (tool calls, thinking) is skipped. */
export function textOf(message: SessionMessage): string {
	if (typeof message.content === "string") return message.content;
	if (!Array.isArray(message.content)) return "";
	const parts: string[] = [];
	for (const block of message.content) {
		if (
			block &&
			typeof block === "object" &&
			(block as { type?: string }).type === "text" &&
			typeof (block as { text?: unknown }).text === "string"
		) {
			parts.push((block as { text: string }).text);
		}
	}
	return parts.join("\n");
}
