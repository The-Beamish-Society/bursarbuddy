// The first set was used to select the similarity thresholds.
// Measure only the interpreter here. Browser tests cover the rest of Buddy.
const examples = {
  budget: ["How much breathing room do we have?", "Are we in the red?", "Any wiggle room?", "Can we swing another dinner?"],
  balance: ["Are we square?", "How do I stand with my roommate?", "Who's ahead?", "Does Cory need to reimburse me?"],
  largest: ["Where did our money go?", "What's eating up our cash?", "Where does most of it go?", "Biggest drain on our wallets?"],
  trend: ["Are costs creeping up?", "Are we doing better than last month?", "Is this month cheaper?", "Show our spending over time"],
  recurring: ["Which bills come around like clockwork?", "What's on repeat?", "What keeps coming back each month?"],
  pending: ["What's in limbo?", "Anything still waiting?", "What's still outstanding?"],
  unknown: ["Tell a joke", "How's the weather?", "Buy me shoes"]
};

// These cases were first tried after choosing the thresholds. Keep this set
// separate so later changes can be compared against both baselines.
const fresh = {
  balance: ["Does my housemate owe me money?", "Do we need to settle up with each other?", "Am I behind on my half?"],
  budget: ["Do we have funds for a movie night?", "Could we splurge on takeout?", "Did we go over our allowance?"],
  trend: ["Is our household spending on the rise?", "How have our outgoings changed month by month?", "When was living here less expensive?"],
  largest: ["Which category ate up the most cash?", "What is the biggest item in our spending?", "What accounts for the bulk of our outgoings?"],
  pending: ["Any bills we haven't entered yet?", "Which items need my attention before we can post them?", "Are there outstanding receipts?"],
  recurring: ["Are we paying for the same things each month?", "Which charges repeat regularly?", "Do we have standing monthly commitments?"],
  unknown: ["Can you recommend a film?", "What's for dinner tonight?", "Do you like board games?"]
};

async function evaluate(label, cases) {
  let matched = 0, clarified = 0, unrelated = 0, missed = 0;
  for (const [expected, questions] of Object.entries(cases)) {
    for (const question of questions) {
      const response = await fetch("http://127.0.0.1:3000/api/buddy", {
        method: "POST", redirect: "error", headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(30000), body: JSON.stringify({ question }),
      });
      if (!response.ok) throw new Error("Interpreter returned HTTP " + response.status);
      const { intent } = await response.json();
      if (intent === "unknown") {
        if (expected === "unknown") unrelated++;
        else clarified++;
      } else if (intent === expected) matched++;
      else {
        missed++;
        console.error("Unexpected match for %j. Expected %s, got %s.", question, expected, intent);
      }
    }
  }
  console.log("%s · Direct matches %d · Clarifications %d · Unrelated questions declined %d · Incorrect matches %d",
    label, matched, clarified, unrelated, missed);
  if (!matched || missed) process.exitCode = 1;
}

await evaluate("Development", examples);
await evaluate("Follow-up", fresh);
