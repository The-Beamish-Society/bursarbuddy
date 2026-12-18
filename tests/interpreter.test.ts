import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../src/app/api/buddy/route";
import { createInterpreter } from "../src/buddy/interpreter";
import { answerSchema, questionSchema } from "../src/apartment/intents";

function vector(...values: number[]) {
  return Array.from({ length: 768 }, (_, i) => values[i] ?? 0);
}

test("the optional endpoint stays off by default and accepts one short question", async () => {
  const previous = process.env.BUDDY_MODEL;
  try {
    const send = (body: string) => POST(new Request("http://localhost/api/buddy", { method: "POST", body }));
    delete process.env.BUDDY_MODEL;
    assert.equal((await send('{"question":"Are we square?"}')).status, 404);
    process.env.BUDDY_MODEL = "1";
    for (const body of ["{}", "{", '{"question":"   "}', '{"question":"Budget","ledger":[]}']) {
      assert.equal((await send(body)).status, 400);
    }
    assert.equal(questionSchema.safeParse({ question: "x".repeat(161) }).success, false);
    assert.equal(answerSchema.safeParse({ intent: "budget", cents: 100 }).success, false);
    assert.equal(answerSchema.safeParse({ intent: "record" }).success, false);
  } finally {
    if (previous === undefined) delete process.env.BUDDY_MODEL;
    else process.env.BUDDY_MODEL = previous;
  }
});

test("one batch of reference questions is reused while each user question is encoded separately", async () => {
  const batches: string[][] = [];
  const interpret = createInterpreter(async (url, init) => {
    assert.equal(url, "http://buddy:8080/v1/embeddings");
    assert.equal(init?.redirect, "error");
    const { input }: { input: string[] } = JSON.parse(String(init?.body));
    batches.push(input);
    const data = input.map((line, index) => {
      let embedding = vector(0, 0, 0, 0, 1);
      if (line.includes("left in the budget") || line.includes("headroom")) embedding = vector(2, 0);
      if (line.includes("overspending")) embedding = vector(0, 0, 1);
      if (line.includes("owe my roommate")) embedding = vector(.99, .1);
      if (line.endsWith("First")) embedding = vector(1, 0);
      if (line.endsWith("Second")) embedding = vector(0, 0, 3);
      if (line.endsWith("Third")) embedding = vector(0, 0, 0, 1);
      return { index, embedding };
    });
    return Response.json({ data: data.reverse() });
  });
  const signal = new AbortController().signal;
  assert.deepEqual(await interpret("First", signal), { intent: "unknown", suggestions: ["budget", "balance"] });
  assert.deepEqual(await interpret("Second", signal), { intent: "budget" });
  assert.deepEqual(await interpret("Third", signal), { intent: "unknown", suggestions: [] });
  assert.equal(batches.length, 4);
  assert.deepEqual(batches.slice(1), [["clustering: First"], ["clustering: Second"], ["clustering: Third"]]);
});

test("a malformed or unavailable model cannot supply an answer", async () => {
  const signal = new AbortController().signal;
  for (const response of [
    new Response(null, { status: 503 }),
    Response.json({ data: [] }),
    Response.json({ data: [{ index: 0, embedding: [1, 2] }] }),
  ]) {
    await assert.rejects(createInterpreter(async () => response)("Balance", signal));
  }
  const zeroes = createInterpreter(async (_url, init) => {
    const { input } = JSON.parse(String(init!.body));
    return Response.json({ data: input.map((_: string, index: number) => ({ index, embedding: vector() })) });
  });
  await assert.rejects(zeroes("Balance", signal), /Invalid model output/);
});
