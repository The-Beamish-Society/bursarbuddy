import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { replayReport } from "../src/apartment/practice";

const path = process.argv[2];
if (!path) throw new Error("Supply the path to a downloaded practice report.");
const saved: unknown = JSON.parse(readFileSync(path, "utf8"));
const replay = replayReport(saved);
assert.deepEqual(saved, replay, "The saved report differs from the replayed choices.");
console.log("Reproduced %d %s across %d %s. %d correct on the first try.",
  replay.results.length, replay.results.length === 1 ? "decision" : "decisions",
  replay.reviewed, replay.reviewed === 1 ? "case" : "cases", replay.firstTry);
