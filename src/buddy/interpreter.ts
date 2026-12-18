import { z } from "zod";
import { insights, type Insight, type Match } from "../apartment/intents";

// Fixed descriptions are the only texts cached by the interpreter. No
// reference text comes from the user's ledger or conversation.
const examples: Record<Insight, string[]> = {
  budget: [
    "How much is left in the budget?", "Can we afford something else?", "Are we overspending?",
    "Do we have room to spend more?", "How much headroom do we have?",
  ],
  balance: [
    "How much do I owe my roommate?", "Who paid more than their share?", "Are we even yet?",
    "Are we all squared up now?", "Have we settled up?", "Should I pay Cory back?",
  ],
  largest: [
    "What is our biggest expense?", "Which category costs the most?", "Where is all our money going?",
    "What is draining our bank accounts?", "What did we blow most of our cash on?",
  ],
  trend: [
    "Compare our monthly spending", "Are our expenses increasing?", "Is it getting cheaper?",
    "How did this month stack up against the previous one?", "Are bills going up or down?",
  ],
  recurring: [
    "List my subscriptions", "Which expenses repeat?", "What are our regular monthly payments?",
    "Which bills recur every month?", "Which costs keep coming back?",
  ],
  pending: [
    "Which bills are not recorded?", "What is still open?", "Do we have any unfinished splits?",
    "Are there expenses awaiting approval?", "Is there anything left to review?",
  ],
};
const reference = insights.options.flatMap(intent => examples[intent].map(text => ({ intent, text })));
const vector = z.array(z.number().finite()).length(768);
const embedding = z.object({ index: z.number().int(), embedding: vector });

async function encode(texts: string[], signal: AbortSignal, request: typeof fetch) {
  const response = await request("http://buddy:8080/v1/embeddings", {
    method: "POST", redirect: "error", cache: "no-store", signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input: texts.map(text => "clustering: " + text) }),
  });
  if (!response.ok) throw new Error("Question interpreter unavailable");
  const { data } = z.object({ data: z.array(embedding).length(texts.length) }).parse(await response.json());
  return data.sort((a, b) => a.index - b.index).map(({ index, embedding }, position) => {
    const norm = Math.hypot(...embedding);
    if (index !== position || !norm || !Number.isFinite(norm)) throw new Error("Invalid model output");
    return embedding.map(value => value / norm);
  });
}

export function createInterpreter(request = fetch) {
  let vectors: number[][] | undefined;
  return async function interpret(question: string, signal: AbortSignal): Promise<Match> {
    vectors ??= await encode(reference.map(item => item.text), signal, request);
    const [query] = await encode([question], signal, request);
    const scores = vectors.map((values, i) => ({
      intent: reference[i].intent,
      score: values.reduce((sum, value, j) => sum + value * query[j], 0),
    })).sort((a, b) => b.score - a.score);
    const first = scores[0];
    const second = scores.find(row => row.intent !== first.intent)!;
    // Cosine similarities are ranking signals, not calibrated probabilities.
    // A near tie needs the learner's choice, even for two high scores.
    if (first.score >= 0.80 && first.score - second.score >= 0.03) return { intent: first.intent };
    const suggestions = [first, second].filter(row => row.score >= 0.74).map(row => row.intent);
    return { intent: "unknown", suggestions };
  };
}

export const interpret = createInterpreter();
