import { describe, expect, it } from "vitest";
import {
	captureArgs,
	parseSpawnOutput,
	sendKeyArgs,
	sendTextArgs,
	windowCloseArgs,
	windowNewArgs,
} from "../lib/rex.ts";

describe("windowNewArgs", () => {
	it("builds a background window command", () => {
		expect(
			windowNewArgs({ label: "1-api", cwd: "/repo", command: ["pi", "--session", "/tmp/s.jsonl", "do it"] }, false),
		).toEqual([
			"window",
			"new",
			"1-api",
			"--shell=none",
			"--focus=false",
			"--json",
			"-c",
			"/repo",
			"--",
			"pi",
			"--session",
			"/tmp/s.jsonl",
			"do it",
		]);
	});
});

describe("parseSpawnOutput", () => {
	it("reads block id and window id", () => {
		expect(parseSpawnOutput(`{"block_ids":["b1"],"window_id":"w1"}`)).toEqual({ blockId: "b1", windowId: "w1" });
	});

	it("keeps the pane without a window id", () => {
		expect(parseSpawnOutput(`{"block_ids":["b2"]}`)).toEqual({ blockId: "b2" });
	});

	it("rejects output without a block id", () => {
		expect(() => parseSpawnOutput(`{"session_id":"s"}`)).toThrow(/no block id/);
	});

	it("rejects non-JSON output", () => {
		expect(() => parseSpawnOutput("rex: no server")).toThrow(/did not return JSON/);
	});
});

describe("pane operations", () => {
	const pane = { blockId: "b1", windowId: "w1" };

	it("closes by window id", () => {
		expect(windowCloseArgs(pane)).toEqual(["window", "close", "w1"]);
	});

	it("refuses to close without a window id", () => {
		expect(() => windowCloseArgs({ blockId: "b1" })).toThrow(/window id/);
	});

	it("sends text and keys to the block", () => {
		expect(sendTextArgs(pane, "also fix the docs")).toEqual(["send", "-b", "b1", "also fix the docs"]);
		expect(sendKeyArgs(pane, "ctrl+c")).toEqual(["send-key", "-b", "b1", "ctrl+c"]);
		expect(captureArgs(pane)).toEqual(["capture", "-b", "b1", "--trim"]);
	});
});
