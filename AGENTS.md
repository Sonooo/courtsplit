# Repository Guidelines

CourtSplit is a mobile-first badminton expense splitter. Keep session data in the user's browser and make every payment or sharing action explicit.

## Project Structure

- `src/app/` contains Next.js App Router pages, layout, and global Tailwind CSS styles.
- `src/components/` contains client-side session editing and settlement views.
- `src/lib/settlement.ts` owns allocation and transfer calculations. Keep it pure and independent of React, storage, and browser APIs.
- `src/lib/upi.ts` formats UPI links and WhatsApp summaries. Keep persistence in `src/lib/storage.ts`.
- Place Vitest files beside their modules using `*.test.ts`. Store static artwork in `public/`.

## Development Commands

Use Node.js 24 and npm. Run `npm ci` to install locked dependencies and `npm run dev` to start Next.js. Run `npm run lint`, `npm test`, and `npm run build` before opening a pull request. For Pages verification, set `NEXT_PUBLIC_BASE_PATH=/courtsplit` before the build and run `npm run test:browser` with Chrome installed. See `.github/workflows/ci.yml`. Use `npm run test:watch` during development.

## Coding Conventions

Use strict TypeScript, two spaces, PascalCase component names, and camelCase functions. Validate form and storage data before calculation. Use stable player IDs, including for guests. Label form controls and preserve keyboard navigation.

## Settlement Rules

Never use floating-point arithmetic for currency. Parse decimal text directly into integer paise and use integer arithmetic for weighted shares. Allocate leftover paise by largest remainder with roster order breaking ties. Verify that shares equal expenses and transfers clear every balance. Never infer a recipient's UPI ID or mark a payment complete from a link click.

## Tests and Pull Requests

Cover rounding, unequal hours, guests, invalid input, multiple payers, and zero balances. Test encoded links and shared text without launching payment apps. Use concise imperative commit subjects. Describe behavior changes, link relevant issues, report verification, and attach mobile screenshots for UI changes.
