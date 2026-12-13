import { mkdtempSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	extractUsage,
	isFinalMessage,
	lastAssistantMessage,
	openCursor,
	readCursor,
	textOf,
} from "../lib/session-file.ts";

const HEADER = `{"type":"session","version":3,"id":"s1","cwd":"/repo"}\n`;
const USER = `{"type":"message","id":"u1","message":{"role":"user","content":"go"}}\n`;
const WORKING = `{"type":"message","id":"a1","message":{"role":"assistant","content":[{"type":"text","text":"working"}],"provider":"anthropic","model":"claude-x","stopReason":"pending"}}\n`;
const FINAL = `{"type":"message","id":"a2","message":{"role":"assistant","content":[{"type":"text","text":"all done"}],"provider":"anthropic","model":"claude-x","usage":{"input":10,"output":5},"stopReason":"stop"}}\n`;
const PARTIAL = `{"type":"message","id":"a3","message":{"role":"assistant","content":[{"type":"te`;

let dir: string | undefined;

afterEach(() => {
	dir = undefined;
});

function fixture(initial: string): string {
	dir = mkdtempSync(join(tmpdir(), "pirallax-session-"));
	const file = join(dir, "sub.jsonl");
	writeFileSync(file, initial);
	return file;
}

describe("readCursor", () => {
	it("parses completed lines and advances the offset", async () => {
		const file = fixture(HEADER + USER + WORKING);
		const { entries, cursor } = await readCursor(openCursor(file));
		expect(entries).toHaveLength(3);
		expect(cursor.offset).toBe(Buffer.byteLength(HEADER + USER + WORKING, "utf8"));
		expect(cursor.rest).toBe("");
	});

	it("holds back a partial trailing line until its newline arrives", async () => {
		const file = fixture(HEADER + USER + PARTIAL);
		const first = await readCursor(openCursor(file));
		expect(first.entries).toHaveLength(2); // header + user; the partial line waits
		expect(first.cursor.rest).toBe(PARTIAL);

		appendFileSync(file, `xt","text":"done"}],"stopReason":"stop"}}\n`);
		const second = await readCursor(first.cursor);
		expect(second.entries).toHaveLength(1);
		expect(second.cursor.rest).toBe("");
	});

	it("returns nothing when the file has not grown", async () => {
		const file = fixture(HEADER);
		const first = await readCursor(openCursor(file));
		const second = await readCursor(first.cursor);
		expect(second.entries).toHaveLength(0);
	});
});

describe("message helpers", () => {
	it("finds the last assistant message", () => {
		const last = lastAssistantMessage([
			{ type: "message", message: { role: "user", content: "go" } },
			{ type: "message", message: { role: "assistant", content: "working" } },
			{ type: "message", message: { role: "assistant", content: "done" } },
		]);
		expect(last?.role).toBe("assistant");
		expect(textOf(last!)).toBe("done");
	});

	it("flattens text blocks and skips the rest", () => {
		expect(
			textOf({
				role: "assistant",
				content: [
					{ type: "thinking", text: "hmm" },
					{ type: "text", text: "one" },
					{ type: "text", text: "two" },
				],
			}),
		).toBe("one\ntwo");
	});

	it("tells a finished message from a pending one", () => {
		expect(isFinalMessage({ role: "assistant", content: [], stopReason: "stop" })).toBe(true);
		expect(isFinalMessage({ role: "assistant", content: [], stopReason: "pending" })).toBe(false);
		expect(isFinalMessage({ role: "assistant", content: [], stopReason: "aborted" })).toBe(false);
	});

	it("extracts usage with provider and model", () => {
		const final = JSON.parse(FINAL) as { message: { role: string; content: unknown } };
		const last = lastAssistantMessage([
			{ type: "message", message: { role: "user", content: "go" } },
			{ type: "message", message: final.message },
		]);
		const usage = extractUsage(last!);
		expect(usage).toEqual({
			provider: "anthropic",
			model: "claude-x",
			usage: { input: 10, output: 5 },
		});
		expect(extractUsage({ role: "assistant", content: "" })).toBeUndefined();
	});
});
