# CourtSplit

Split badminton bookings, shared shuttles, and upfront payments in Indian rupees. Built with Next.js App Router, TypeScript, Tailwind CSS, and Vitest.

## Run locally

Install Node.js 24 with npm, then run the following from the project root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). No environment variables or backend are required.

- `npm run lint` checks TypeScript and React conventions.
- `npm test` runs Vitest once. Use `npm run test:watch` while editing.
- `npm run build` creates the production build. Serve it with `npm start`.

GitHub Actions runs lint, tests, and a production build on every pull request.

## Split a session

Explore the sample or select **New session**. Enter the venue, date, fees, and a distinct name for each player. Enter decimal hours (1.5 for 90 minutes) and the total each person paid upfront. Use **•••** to flag guests, set UPI IDs, or remove players.

**Breakdown** shows individual costs and balances. **Transfers** becomes actionable once upfront payments equal expenses. Copy the WhatsApp summary or tap **UPI**, enter the recipient’s ID, and verify the details in a compatible UPI app. CourtSplit cannot verify accounts or confirm payments.

The sample is for practice. Select **New session** for a real game, or **Use these details** to confirm a copy of the sample. Review the amounts before sharing. Use explicit zero hours for a non-playing payer. Changing a player's name clears their UPI ID.

## Keep your history safe

- **History → Back up** downloads a private JSON file with names, hours, venues and costs. UPI IDs stay out of the backup. Use **Restore** to add missing sessions without replacing existing games. Re-enter payment addresses only after checking them.
- The copy button next to a session starts another game today with the same venue, names and hours. It clears costs, upfront payments and UPI IDs.
- The browser stores sessions and UPI IDs in plain text on this device. Clearing site data, private browsing and browser eviction can remove them. Avoid shared devices and keep regular backups. A backup file does not prove that a payment happened.
- Edit in one tab at a time. If another tab saves, back up your edits before choosing **Load latest**. If a save fails, export first, then free space and retry. For damaged history, save the raw recovery file privately before resetting. It may include UPI IDs and is for manual recovery only.

## Release checks

Run `npm run lint`, `npm test`, then build with `NEXT_PUBLIC_BASE_PATH=/courtsplit` and run `npm run test:browser` with Google Chrome installed. The browser suite serves the production export on loopback. It uses isolated browser profiles, checks the generated UPI URLs and never submits a payment. The Pages workflow requires the checks before publication.

After releases, test the live URL in an installed PWA on Android and iOS. Confirm the recipient and amount in a compatible UPI app, then cancel before approval. To roll back, revert the affected commit and deploy through the same checks. Existing shared snapshots cannot be revoked.

## Collect payments as the host

Record the costs and upfront payments. Once they match, choose **Share payment link**, select the host, and enter the host’s UPI ID. Preview and copy the link or share it from a supported phone. Use this collection method instead of sending the direct transfers as well.

Each player can tap their own **Pay** button to open a UPI app for the amount still owed. Verify the recipient and amount before approving. The host reimburses anyone who paid more than their share, including any contribution the host still owes.

The URL fragment carries an editable, unverified snapshot of the session. Anyone with the link can see names, hours, amounts, venue, date, and the host’s UPI ID. Other players’ UPI IDs stay private. Share only with your group. Links do not expire, track payments or reflect edits. Send a fresh link if details change and tell players to disregard the old one.

## Import a Playo roster

Under **Players → Import from Playo**, paste only the participant names, one per line or separated by commas. If you have a screenshot, use your phone’s text selection to copy the names first. Include the host if they played. Set the default hours, uncheck anyone who did not play, then confirm. Importing from the sample starts a new session.

Paste an updated roster to add new players. CourtSplit skips duplicates and matches names regardless of case or extra spaces. Use distinct names for people who share a name. Existing players keep their hours and payments. Remove anyone who left through **•••**. The import runs locally and does not fetch invite links or sync in the background.

## Settlement math

- Parse decimal input directly into integer paise and hundredths of an hour using BigInt. Blank amounts count as zero.
- Divide the court cost by time played and shuttles equally among participants with positive hours. Guests follow the same rules. A zero-hour payer can receive reimbursement.
- Round each expense down per person, then distribute leftover paise by largest fractional remainder, breaking ties in roster order.
- Subtract each share from the amount paid. Partition nonzero balances into the maximum number of independent zero-sum groups, then match debtors and creditors within each. This minimizes transfers. The exact subset search limits sessions to 18 players.

For a ₹600 court and ₹90 in shuttles, two players with two hours and one hour owe ₹445 and ₹245 respectively. If the first paid everything, the second transfers ₹245.

## Install on a phone

Open [CourtSplit](https://sonooo.github.io/courtsplit/) on your phone and tap the download icon in the header.

- **Android** — In Chrome, accept the install prompt or choose **⋮ → Add to Home screen → Install**.
- **iPhone** — In Safari, choose **Share → Add to Home Screen**, enable **Open as Web App** if offered, and tap **Add**.

Open the installed app online once so it can cache its files. Session editing and settlement work offline. Payments still require a compatible UPI app. Sessions are local to the browser or installed app and do not sync across devices.

For local testing, use `npm run build` and `npm start` on localhost. The service worker is disabled in development. A phone accessing your computer over plain HTTP on a LAN will need HTTPS for full installation support.

## Deploy to GitHub Pages

Push to `main` to run [the deployment workflow](.github/workflows/pages.yml). It runs lint and tests, sets `NEXT_PUBLIC_BASE_PATH` to the repository path, builds the static site in `out/`, and publishes it through GitHub Actions. For forks, select **GitHub Actions** under **Settings → Pages → Build and deployment**.
