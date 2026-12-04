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

## Phase G: Final audit

### Audit Checklist Results
- **`npm test` & `npm run build`**: **PASS** — `38` test files, `475` tests passed (`0` failures); `vite build` succeeded in `14.61s` (`429` modules transformed, `13` PWA precache entries).
- **`.env` & tracked secret scan**: **PASS** — `git check-ignore .env` returned `.env`; `git grep -n -E "6Lc|AIza"` returned zero matches across all tracked files; `.env.example` contains placeholders only.
- **Console logging, `dangerouslySetInnerHTML`, & dependencies**: **PASS** — `src/` contains zero `dangerouslySetInnerHTML` usage (mentioned only in `src/components/AiMessageRenderer.jsx` comments explaining safe rendering) and zero logging of user questions, answers, symptoms, notes, or dates (`console.error` calls are guarded by `import.meta.env.DEV` logging `err?.code || 'unknown'`); `git diff 4938def -- package.json` returned empty (zero new or upgraded dependencies compared to commit `4938def`).
- **Route & Page Smoke Coverage**: **PASS** — All `15` page components (`Login`, `Signup`, `Onboarding`, `Dashboard`, `Log`, `History`, `Tips`, `Workouts`, `Insights`, `Conditions`, `ConditionDetail`, `DoctorReport`, `Settings`, `Privacy`, `Assistant`) render in `src/pages/pagesSmoke.test.jsx` across realistic, empty, and partial data states, covering every route in `src/App.jsx` (`/`, `/onboarding`, `/log`, `/history`, `/tips`, `/insights`, `/workouts`, `/report`, `/doctor-report` alias to `<DoctorReport />`, `/conditions`, `/conditions/:id` dynamically across all 11 conditions, `/assistant`, `/settings`, `/privacy`, `/login`, `/signup`).
- **Safety, Banned-Words, Red-Flag Ordering & AI Limits**: **PASS** —
  - Banned-words scans cover all `11` conditions in `src/data/conditions.test.js` AND `buildSystemPrompt()` / `buildPatternInsightsPrompt()` in `src/services/ai.test.js` (`contains zero specific drug names or banned promotional/curative phrases in system prompts`).
  - `self_harm` and red-flag keyword suites pass (`47` tests in `src/utils/aiRedFlagCheck.test.js`).
  - Red-flag intercept runs before consent, quota reservation, and AI calls (verified by `src/pages/Assistant.test.jsx` Flow 1: `"1. Red-flag stop: intercepts critical symptom, shows caution highlight and link to condition, and stops without reserving or calling AI"` and Flow 2/3 gating consent/counter).
  - Zero-PII context sanitization (`sanitizeContext` & `sanitizePatternSummary` in `src/services/ai.test.js`, `src/utils/aiContextBuilder.test.js`) and question/history bounds (`MAX_QUESTION_CHARS = 600`, `MAX_HISTORY_TURNS = 6`, `1000`-char turn cap in `src/services/ai.test.js`) pass.
- **`Tasks.md` & `Memory.md`**: **PASS** — Unticked tasks documented below; `Memory.md` Current Status updated.
- **`npm audit` summary**: **PASS (recorded)** — `19 vulnerabilities (9 moderate, 6 high, 4 critical)` (`npm audit` output recorded without modifying dependencies).
- **Live Firebase / Browser Runtime Checks**: **UNVERIFIED** — Live Gemini Developer API call (`gemini-3.5-flash-lite`), deployed `firestore.rules` enforcement against real Firebase auth accounts, Firebase Hosting deploy, App Check reCAPTCHA token verification, and real browser screenshots cannot run in this offline/test environment and require owner verification.

### Unticked Items in `Tasks.md` (and Why)
- `0.3` Enable Authentication (Email/Password), `0.4` Create Firestore database, `0.6` Install Node.js & Firebase CLI — owner Firebase Console / workstation preparation tasks.
- `5.6` Deploy to Firebase Hosting — held back intentionally (`docs/RELEASE_CHECKLIST.md` step 5; do not deploy automatically).
- `5.7` Nutrition content reviewed by an expert — requires clinical/nutritionist sign-off from owner.
- `7.2` AI daily smart tip on the Dashboard, `7.3` Myths vs facts & hygiene guide, `7.4` Private/discreet mode, `7.5` Ask an expert — optional Version 3 scope beyond Phases A–G finishing pass (`7.1` completed and ticked).

---

## FINAL REPORT

### Done (Verified Locally on `main`)
1. **Phase A**: Verified git state & 5-tab `BottomNav`; stripped all health/tracker/notes/doctor details from Google Calendar & `.ics` exports (`"Doctor visit"`, date/time, optional place only); guarded DEV-only error code logs & verified zero `dangerouslySetInnerHTML`.
2. **Phase B**: Added `WATER_GOAL_GLASSES = 8` (`src/data/symptoms.js`) with `"Today X of 8 glasses"` progress on Daily Log & Dashboard recent-logs card; shared cycle constants (`21–38d`) from `cycleCalculator.js`; upgraded History SVG chart to 12 cycles with accessible text summary, Past Cycles list, and conditional 30-day average pain/water summary; verified irregular alert and full History smoke coverage.
3. **Phase C**: Audited Firebase AI Logic docs (`gemini-2.5-flash` deprecated/auto-routed Dec 1, 2026) and switched to `gemini-3.5-flash-lite`; verified `ThinkingConfig` & `FinishReason` in `@firebase/ai` `.d.ts` types and raised `MAX_OUTPUT_TOKENS` to `1200`; implemented `askAssistantWithMeta` (`{ text, truncated }`) and calm truncation notice in `Assistant.jsx`.
4. **Phase D**: Tightened `firestore.rules` `aiUsage` exact-keys constraint (`hasAll` + `hasOnly`), verified all `src/services/firestore.js` queries/transactions/erasure order, extended `rulesSimulator.js` & `firestoreRules.test.js`, and recorded `npm audit` summary (`19` total: `9` moderate, `6` high, `4` critical).
5. **Phase E**: Updated `Privacy.jsx` and `AiConsentModal.jsx` with simple Google processing, learning/portfolio scope, in-memory chat, and Settings deletion disclosures; rewrote `README.md` matching implemented code and created `docs/screenshots/.gitkeep`.
6. **Phase F**: Configured `firebase.json` hosting rewrites & cache headers and wrote `docs/RELEASE_CHECKLIST.md`.
7. **Phase G**: Ran full final audit (`38` test files, `475` tests passing; `npm run build` passed in `14.61s`).

### UNVERIFIED (Needs Owner)
- Publishing `firestore.rules` to Firebase and running the manual two-account cross-user isolation check (automated tests only run JS rules simulation).
- Live Gemini call against `gemini-3.5-flash-lite` + App Check debug/reCAPTCHA Enterprise verification and visual UI verification at `360px` / desktop.
- Deploying to Firebase Hosting (`5.6`) and capturing live screenshots for `docs/screenshots/` and updating `README.md` Live Demo link.
- Medical/nutritionist content validation (`5.7`).

### Exact Order of Your Next Steps
1. Create `.firebaserc` (or run `firebase use --add`) with your Firebase project ID.
2. Run `firebase deploy --only firestore:rules` and execute the Two-Account Privacy Test in `docs/RELEASE_CHECKLIST.md`.
3. Run `npm run dev`, register your App Check debug token UUID in Firebase Console, and complete the 21-item Manual Walkthrough Table (including live Gemini Q&A, Bangla/Banglish prompt, red-flag network check, and Settings account deletion).
4. Push local `main` commits to GitHub when ready (`git push origin main`).
5. Run `firebase login && npm run build && firebase deploy --only hosting`.
6. Confirm `<your-project>.web.app` and `<your-project>.firebaseapp.com` are listed in both reCAPTCHA Enterprise and Firebase Auth Authorized Domains, re-test Signup/Login/Google Sign-In/AI on the live URL, capture screenshots into `docs/screenshots/`, update the Live Demo link in `README.md`, and remove temporary App Check debug tokens.
