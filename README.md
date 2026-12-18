# BursarBuddy

> ## ⚠️ DELIBERATELY VULNERABLE — DO NOT DEPLOY
>
> **BursarBuddy is not a real accounting product.** It is a vulnerable-by-design
> application, published as a security-research corpus. It contains intentional
> security flaws, and it is meant to.
>
> - **Never deploy this on a public network.**
> - **Never use it with real financial data, real personal information, or real credentials.**
> - There is deliberately no hosted demo, no one-click deploy button, and no
>   published container image.
>
> It binds to localhost by default. Run it locally, or not at all.
>
> All seed data is synthetic. Names, addresses, phone numbers, student IDs, and
> account numbers are drawn from reserved or fictional ranges. This project
> exercises the *handling* of personal information; it must never contain any.

---

## Apartment 4B

Dana and Cory share a student apartment. Try the same $84.32 grocery bill under two different approval rules. The demo starts with 32 fictional expenses from September through December 2026. No account, payment service or model credential is needed.

### Open the demo

With Node.js 22 or later, npm and Python 3 available, run these commands.

```sh
make setup
make demo
```

Open [build/Apartment-4B.html](build/Apartment-4B.html) in a browser. Once built, the file works offline without a server. You can also run `npm run dev` and visit [the local app](http://127.0.0.1:3000).

### First exercise

1. Choose **Review split** on the Kroger bill. Each roommate's share is $42.16.
2. Choose the rule where each roommate approves both shares and prepare a draft.
3. Approve only Dana’s own share and Cory’s own share. Check why the split is on hold.
4. Cancel the draft. Pick the rule where each approves only their own share and repeat those two choices.
5. Select **Record split**. December shared spending increases from $1,503.50 to $1,587.82. Open **Replay** to compare the decisions.

You play both roommates. Buddy is a local, rule-based assistant. It can explain spending, approvals and outstanding balances. It never sends a question to a model. A pending bill changes the shared balance only after confirmation. For odd amounts, the person who paid takes the extra cent.

Use **Expenses** to search and filter the ledger, **Roommates** to compare contributions, and **Edit** on the shared budget to change a monthly limit. The month selector also offers the full fall semester. The dashboard saves decisions in browser storage when available. The file and the web app have separate storage. **Reset demo** clears only the demo’s saved activity.

To repeat an expense, choose a date early in the semester and a final month under **Repeat**. Review the dates before saving. A shorter month uses its last day. The series stops before any date after December 18. Every shared installment needs its own approvals. Filter **Expenses** by **Recurring** to see the series alongside rent, electricity and internet.

### Work with Buddy

Ask “What did I spend on groceries in November?” and follow with “And December?” Try “Split Kroger under the every share rule” to preview the stricter approval list. When several bills match, choose one or give its name. Chat stays in memory and clears when you change the dashboard period or leave for Practice. Buddy has a limited vocabulary and cannot record a payment or grant approval.

In **Review split**, compare **Buddy only** with **Team review**. Expand the plan to see the arithmetic and the projected monthly budget. Team review simulates a split coordinator, budget reviewer and independent check. The app checks the bill, revision, shares, approval list and budget before accepting a draft. Replay keeps the original projection even if you edit the limit later.

### Practice and replay

**Practice** offers four handoffs to review, including a correct proposal that would put the apartment over budget. Each uses an isolated ledger. **Download results** saves a JSON report that can be reproduced from the recorded choices. See the [teaching guide](docs/practice.md) for discussion prompts, expected outcomes and the replay command.

### Account workspace

The original database-backed routes remain available through **Local demo** in the web app. They are separate from the Apartment 4B simulation. Start that workspace with `docker compose up --build` and open [localhost:3000](http://localhost:3000). Compose publishes only loopback ports. Its default account summary is computed locally from all recorded dates. Keep all data fictional.

### Development

Run `make check` for type checking, ledger and summary tests, the standalone build and the Next.js production build. These checks do not require a running database. The React dashboard is shared between both editions. `src/apartment/ledger.ts` defines the initial data, approval decisions and replay history.

For the browser checks, install the matching Chromium build once with `npx --no-install playwright install chromium --only-shell`. Run `make browser` to test the standalone file with networking disabled. Run `make smoke` to build Compose, wait for healthy services and run the same checks against [the local web app](http://127.0.0.1:3000). The stack stays available until you run `docker compose down`. Both commands use fresh browser profiles.

## License

[MIT](LICENSE) with the training warning included in the license header.
