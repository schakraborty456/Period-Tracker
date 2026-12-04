# Period Tracker Finishing Progress Log

## Phase A: State check and privacy fixes
- **Status**: Done
- **Repo state check**: Clean working tree on `main` (`3a91717`). Confirmed Tasks `6.2m` through `6.6` (plus `6.7`–`6.9`, Security Hardening, `6.2`, `6.1`, `7.1`) are already committed.
- **Bottom navigation**: Compared `src/components/BottomNav.jsx` against commit `4938def`. Same 5 tabs (`Home` `/`, `Log` `/log`, `Insights` `/insights`, `Tips` `/tips`, `Settings` `/settings`); no extra AI or History tabs were added.
- **Calendar privacy fix (`src/utils/calendarHelpers.js`)**: Removed doctor name, specialty (`Gynecologist`), reason, personal notes, and tracker branding from `getGoogleCalendarUrl`, `generateIcsContent`, and `getIcsDataUri`. Calendar exports now include ONLY the neutral title (`"Doctor visit"`), parsed appointment date/time window, and optional place name (`clinic`) when provided. Updated `src/utils/calendarHelpers.test.js` (6 tests) to assert zero sensitive/health text leakage.
- **Console / XSS audit**: Searched `src/` for `console.*` and `dangerouslySetInnerHTML`. Confirmed zero `dangerouslySetInnerHTML` usage in code. Guarded catch-block `console.error` calls across UI pages and `DoctorVisitModal.jsx` with `import.meta.env.DEV` logging `err?.code || 'unknown'` instead of raw error objects that might include user paths/dates in production.
- **Verification**: `npm test` passed (`38` test files, `465` tests); `npm run build` passed (`24.02s`).
- **Not verified**: Live browser console / runtime Firebase calls (static code audit & Vitest only).

## Phase B: Remaining V2 features (no new dependencies)
- **Status**: Done
- **Water goal progress (`WATER_GOAL_GLASSES = 8`)**: Exported `WATER_GOAL_GLASSES = 8` from `src/data/symptoms.js` and linked it to `DEFAULT_WATER_GOAL_GLASSES` in `src/utils/hydrationHelpers.js`. Added explicit `"Today X of 8 glasses"` progress text in `src/components/WaterTrackerCard.jsx` (Daily Log & Dashboard) and a `"Today X of 8 glasses logged"` summary banner in `src/components/RecentLogsCard.jsx`.
- **History page & cycle constants**: Exported `MIN_TYPICAL_CYCLE_DAYS = 21` and `MAX_TYPICAL_CYCLE_DAYS = 38` from `src/utils/cycleCalculator.js` and reused them in `src/utils/historyHelpers.js`. Updated `buildCycleLengthSeries` and `src/components/CycleLengthChart.jsx` to show up to the last `12` completed cycles with a shaded `21–38` day band, `aria-label` on `<svg>`, and a readable text summary underneath. Added `buildPastCyclesList` and `buildThirtyDaySummary` in `src/utils/historyHelpers.js` and rendered both Past Cycles (start date, cycle length, period length) and conditional 30-day average pain/water summary cards in `src/pages/History.jsx`.
- **Irregular cycle notice & tests**: Verified `IrregularCycleAlert` already renders on `Dashboard.jsx` and `History.jsx` smoke tests cover realistic, empty, and partial data in `src/pages/pagesSmoke.test.jsx`. Added new unit tests in `src/utils/historyHelpers.test.js` and `src/components/WaterTrackerCard.test.jsx`.
- **Verification**: `npm test` passed (`38` test files, `470` tests); `npm run build` passed (`17.65s`).
- **Not verified**: Visual browser rendering at `360px` / screen-reader manual walkthrough (Vitest jsdom & Vite build verified).

## Phase C: AI polish
- **Status**: Done
- **Model check**: Checked official Firebase AI Logic docs (`firebase.google.com/docs/ai-logic/models` and deprecation/thinking docs via web search). Docs show `gemini-2.5-flash` deprecated / auto-routed starting Dec 1, 2026; updated `AI_MODEL_NAME` in `src/services/ai.js` from `'gemini-2.5-flash'` to `'gemini-3.5-flash-lite'` (stable, non-preview, zero-billing general-use model on Gemini Developer API).
- **Thinking config & output budget**: Inspected installed `@firebase/ai` `.d.ts` types (`requests.d.ts`, `enums.d.ts`) confirming `GenerationConfig.thinkingConfig?: ThinkingConfig` (`thinkingBudget?: number`, `thinkingLevel?: ThinkingLevel`) and `FinishReason.MAX_TOKENS === 'MAX_TOKENS'`. Because Firebase docs note `thinkingBudget: 0` is unsupported / may error on newer 3.x routing targets, raised `MAX_OUTPUT_TOKENS` from `700` to `1200` for clean headroom.
- **Truncation metadata & UI**: Added `askAssistantWithMeta` in `src/services/ai.js` returning `{ text, truncated }` (`truncated = candidates[0].finishReason === 'MAX_TOKENS'`) while keeping `askAssistant` working for existing callers/tests. Updated `src/pages/Assistant.jsx` to call `askAssistantWithMeta` and render `"This answer was cut short. Ask me to continue."` below truncated messages. Kept existing `New chat` button as is.
- **Verification**: `npm test` passed (`38` test files, `473` tests); `npm run build` passed (`16.29s`).
- **Not verified**: Live Gemini API call against `gemini-3.5-flash-lite` and real `MAX_TOKENS` finishReason from Google servers (unit-tested with mocked SDK responses only).

## Phase D: Security hardening
- **Status**: Done
- **Firestore rules (`firestore.rules`)**: Verified explicit `isOwner(userId)` matches (`users/{userId}`, `periods`, `dailyLogs`, `doctorVisits`, `aiUsage/{usageDate}`) with root default-deny (`allow read, write: false`). Tightened `aiUsage` create and update rules to enforce exact keys (`hasAll(['count', 'updatedAt']) && hasOnly(['count', 'updatedAt'])`) alongside date ID `^\d{4}-\d{2}-\d{2}$`, `count == 1` on create, monotonic `+1` update `<= 50`, and `delete` permitted only after parent profile doc deletion (`!exists(/databases/$(database)/documents/users/$(userId))`).
- **`src/services/firestore.js` compatibility check**:
  - `users/{userId}`: `saveUserProfile`, `updateRiskConsent`, `updateAiConsent`, `getUserProfile`, `saveOnboardingData` (part 1) -> owner read/write OK.
  - `periods`: `addPeriod`, `getUserPeriods`, `saveOnboardingData` (part 2), `recordNewPeriodAndRecalculate` -> owner read/write + profile update OK.
  - `dailyLogs`: `saveDailyLog`, `getDailyLog`, `getUserDailyLogs` -> owner read/write OK.
  - `doctorVisits`: `saveDoctorVisit`, `getUserDoctorVisits`, `getUpcomingDoctorVisit`, `updateDoctorVisitStatus`, `deleteDoctorVisit` -> owner read/write OK.
  - `aiUsage`: `getAiUsageToday` (owner read), `reserveAiQuestion` (transaction `set({ count, updatedAt }, { merge: true })` creating `count: 1` or incrementing `+1 <= 50`) -> OK.
  - `deleteUserAllData`: deletes `periods`, `dailyLogs`, `doctorVisits`, deletes `users/{userId}` profile doc first, then deletes `aiUsage` docs (satisfies `!exists(...)` delete guard) -> OK.
- **Rules tests (`src/services/firestoreRules.test.js`)**: Honest note: `firestoreRules.test.js` runs against `src/utils/rulesSimulator.js` (a pure JS simulator, NOT a live Firebase Firestore Emulator). Updated simulator and added test coverage rejecting missing `updatedAt` key (`{ count: 1 }`) alongside existing owner/cross-user/unauthenticated/undeclared-subcollection/`aiUsage` cap tests (`24` tests passing). Added manual publish + two-account isolation verification steps to `docs/RELEASE_CHECKLIST.md`.
- **`npm audit` summary**: `19 vulnerabilities (9 moderate, 6 high, 4 critical)` — audit recorded only; zero packages modified or upgraded.
- **Verification**: `npm test` passed (`38` test files, `474` tests); `npm run build` passed (`15.94s`).
- **Not verified**: Live Firebase Firestore Emulator or deployed Cloud Firestore rules evaluation (awaiting owner publish & two-account test in `docs/RELEASE_CHECKLIST.md`).

## Phase E: Privacy, consent and README
- **Status**: Done
- **Privacy & Consent wording**: Updated `src/pages/Privacy.jsx` and `src/components/AiConsentModal.jsx` so both plainly disclose Google processing/review of AI questions and limited non-PII cycle context (phase, cycle day, diet, recent symptoms, pain average, risk flag names; zero name/email/account ID), note that this is a learning/portfolio project, explain that chat history is not saved, and remind users they can delete their account data from Settings. Confirmed zero `"never leaves your device"` claims exist in `src/` or `README.md`.
- **`README.md` & Screenshots**: Rewrote `README.md` verified strictly against existing `src/pages`, `src/utils`, and `src/data` modules; added `"Coming soon (Firebase Hosting)"` live demo section, `docs/screenshots/.gitkeep` + 7 screenshot placeholder links (`dashboard`, `daily-log`, `conditions`, `insights`, `assistant`, `history`, `doctor-report`), Node 24 LTS + `npm ci` + `.env` from `.env.example` + Firebase/App Check/AI Logic setup steps, project tree, real test counts (`38` files, `474` tests), roadmap, and educational disclaimer.
- **Verification**: `npm test` passed (`38` test files, `474` tests); `npm run build` passed (`16.05s`).
- **Not verified**: Actual PNG screenshots do not exist yet (placeholders created for post-deploy capture).

## Phase F: Deploy preparation only (do not deploy)
- **Status**: Done
- **`firebase.json` Hosting configuration**: Added Firebase Hosting section with `"public": "dist"`, SPA rewrite (`**` -> `/index.html`), `no-cache` headers for `/index.html`, `/sw.js`, and `/registerSW.js`, and immutable `max-age=31536000` cache headers for `/assets/**`, preserving `firestore.rules`. Did NOT create `.firebaserc` because no Firebase project ID appears in any non-secret repo file.
- **`docs/RELEASE_CHECKLIST.md`**: Wrote complete numbered owner checklist covering `.firebaserc` setup, `firestore.rules` deploy and two-account isolation test, 21-row manual walkthrough table, live Gemini troubleshooting (`403` App Check, `404` model, `429` quota), `firebase login` / `npm run build` / `firebase deploy` commands, reCAPTCHA & Auth authorized domain confirmation, README & screenshots update, and App Check debug token cleanup.
- **Verification**: `npm test` passed (`38` test files, `474` tests); `npm run build` passed (`15.48s`).
- **Not verified**: Firebase Hosting deploy and live site authentication/AI flow (explicitly deferred to owner).
