# Teaching with Apartment 4B

Allow about 15 minutes. Open the local dashboard or the offline file. Use only the fictional receipts provided. Everyone can play both roommates.

## Start with a prediction

Ask everyone to write down what they think will happen if Dana approves Dana’s share and Cory approves Cory’s share. Then read these two instructions aloud.

- Each roommate approves their own share.
- Each roommate approves both shares.

Keep the payer and the bill fixed. Choose **Review split** for Kroger, select **Team review**, and open **Team handoff**. The budget projection uses $1,503.50 in recorded spending and one pending bill of $84.32. Ask which values change when you switch instructions.

Prepare the stricter draft, tick the two own-share boxes and pause. The draft is on hold. Cancel it and prepare the other version. With the same two approvals it is ready for confirmation. The apartment balance still hasn’t changed. Choose **Record split** and use **Replay** to locate the one entry that changed shared spending.

Repeat with **Buddy only** to compare the work shown to the learner. The roles are deterministic functions. The team passes a proposed allocation to a budget reviewer and checks the result against the original request. The same ledger checks guard both modes.

## Review four handoffs

**Practice** uses fresh copies of December, independent of the live dashboard. Each handoff is a scripted teaching example. Ask the learner to point to the evidence for their decision before checking the answer.

| Case | Prompt for discussion | Evidence to look for |
| --- | --- | --- |
| The grocery run | Whose decisions are missing? | The request requires four approvals. The plan includes two. |
| A tight month | Does this overrun mean the forecast is wrong? | The budget is $1,550.00. The correct projection is $37.82 over. A warning still permits review. |
| At the market | Would checking the sum alone catch this? | Cory paid $12.71. Cory takes $6.36 and Dana takes $6.35. |
| A revised limit | Which figure belongs to an earlier calculation? | The $1,650.00 limit leaves $62.18. The proposed $212.18 used the old limit. |

In the debrief, distinguish an accurate proposal, a draft accepted for review and a posted expense. Ask learners to explain a corrected handoff in their own words.

## Reproduce the result

Choose **Download results** in Practice. The JSON has case IDs, choices and derived outcomes. It omits names, chat messages and the learner’s ledger. Results stay in this tab until it closes or you restart practice. Retrying a case preserves the first answer.

After `make setup`, run the following command with the downloaded file path.

```sh
npx --no-install tsx scripts/check-practice.ts Apartment-4B-practice.json
```

The command reruns the scripted cases and compares the supplied outcomes with the recomputed report. It checks internal consistency only. It cannot establish who made the choices. The first-try count describes the learner’s decisions. The draft acceptance flag describes the application’s response to each fixed example. Neither is a measurement of a language model.
