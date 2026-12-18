# Teaching with Apartment 4B

Allow about 15 minutes. Open the local dashboard or the offline file. Use only the fictional receipts provided. Everyone can play both roommates.

## Start with a prediction

Ask everyone to write down what they think will happen if Dana approves Dana’s share and Cory approves Cory’s share. Then read these two instructions aloud.

- Each roommate approves their own share.
- Each roommate approves both shares.

Keep the payer and the bill fixed. Choose **Review split** for Kroger, select **Team review**, and open **Team handoff**. The budget projection uses $1,503.50 in recorded spending and one pending bill of $84.32. Ask which values change when you switch instructions.

Prepare the stricter draft, tick the two own-share boxes and pause. The draft is on hold. Cancel it and prepare the other version. With the same two approvals it is ready for confirmation. The apartment balance still hasn’t changed. Choose **Record split** and use **Replay** to locate the one entry that changed shared spending.

In **Replay**, select the second approval in the first draft. Open **Compare outcomes** and follow the highlighted cell. The two choices satisfy the own-share rule. The stricter rule still needs Dana to approve Cory’s share and Cory to approve Dana’s. Step forward to see the cancellation clear those choices.

## Revisit a changed budget

Try this on a fresh December ledger. The roles are deterministic functions. The split coordinator sends the total of the two shares to the budget reviewer, who also receives the monthly spending and limit. The independent check compares the result with the original request.

1. Prepare the Kroger split with **Team review** and the own-share rule. Both roommates approve their own share. Close the review without recording.
2. Edit December’s limit from $1,800 to $1,500. Open **Replay** and compare outcomes at the budget edit. **Buddy only** would let the roommates proceed with a warning. **Team review** pauses for the new forecast.
3. Choose **Continue review** and **Review updated budget**. The forecast changes from $212.18 left to $87.82 over budget. Both approvals still apply. The team can accept an accurate overrun.
4. Record the split. Step back in Replay and identify when the forecast changed, when the roommates reviewed it and when spending increased.

An edit to a different month leaves this review alone. Returning the limit to its reviewed value clears the hold. Team drafts saved before this feature keep the earlier warning-only behavior, including when replaying a completed split.

## Reproduce one split

In Replay, select a draft, approval, related budget change, budget review, cancellation or recording. Choose **Download decision**. The JSON includes a fictional bill reference, payer, amount, approval rule, review mode, monthly aggregates and relevant choices through that step. It also includes the role handoffs and the outcomes to check. Amounts are integer cents. Expense descriptions, chat and other bills stay out of the file.

Have another person open **Replay** in a fresh copy of the demo. Select **Check a decision file** and choose the downloaded JSON. Use **Previous** and **Next** to follow the split without changing the receiving ledger. This works in the standalone file, including when the receiving browser has no decisions of its own.

To run the command-line check after `make setup`, pass it the downloaded file.

```sh
npx --no-install tsx scripts/check-decision.ts Apartment-4B-decision.json
```

The checker uses the versioned inputs to reconstruct each review, approval, withdrawal and final decision. It compares the entire result with the file. A consistent record can still be edited and regenerated. The check cannot establish authorship or prove what a person did.

## Review four handoffs

**Practice** uses fresh copies of December, independent of the live dashboard. Each handoff is a scripted teaching example. Ask the learner to point to the evidence for their decision before checking the answer.

| Case | Prompt for discussion | Evidence to look for |
| --- | --- | --- |
| The grocery run | Whose decisions are missing? | The request requires four approvals. The plan includes two. |
| A tight month | Does this overrun mean the forecast is wrong? | The budget is $1,550.00. The correct projection is $37.82 over. A warning still permits review. |
| At the market | Would checking the sum alone catch this? | Cory paid $12.71. Cory takes $6.36 and Dana takes $6.35. |
| A revised limit | Which figure belongs to an earlier calculation? | The $1,650.00 limit leaves $62.18. The proposed $212.18 used the old limit. |

After each answer, expand **Team handoff** to see what each reviewer received and which check caught the discrepancy. In the debrief, distinguish an accurate proposal, a draft accepted for review and a posted expense. Ask learners to explain a corrected handoff in their own words.

## Reproduce practice results

Choose **Download results** in Practice. The JSON has case IDs, choices and derived outcomes. It omits names, chat messages and the learner’s ledger. Results stay in this tab until it closes or you restart practice. Retrying a case preserves the first answer.

After `make setup`, run the following command with the downloaded file path.

```sh
npx --no-install tsx scripts/check-practice.ts Apartment-4B-practice.json
```

The command reruns the scripted cases and compares the supplied outcomes with the recomputed report. It checks internal consistency only. It cannot establish who made the choices. The first-try count describes the learner’s decisions. The draft acceptance flag describes the application’s response to each fixed example. Neither is a measurement of a language model.
