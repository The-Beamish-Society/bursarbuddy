import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { replayDecision } from "../src/apartment/decision";
import { money } from "../src/apartment/ledger";

const path = process.argv[2];
if (!path) throw new Error("Supply the path to a downloaded split decision.");
const saved: unknown = JSON.parse(readFileSync(path, "utf8"));
const report = replayDecision(saved);
assert.deepEqual(saved, report, "The saved decision differs from the replay.");
console.log("Reproduced %s review with %d approvals. Status %s. Shared spending changed by %s.",
  report.input.mode, report.approved.length, report.status, money(report.sharedChangeCents));
