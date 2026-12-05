# Period Tracker and Nutrition Guide

A mobile-first menstrual cycle tracker, phase-based nutrition and movement guide, educational Conditions Library, and safety-guarded AI wellness assistant built with React, Vite, Tailwind CSS, and Firebase.

`React` | `Vite` | `Tailwind` | `Firebase` | `Gemini` | `Vitest`

---

## Live Demo

https://period-tracker-cjm.pages.dev (auto-deployed from GitHub via Cloudflare Pages on every push to `main`).

Learning project. Please use made-up data.

---

## Why I Built It

Many cycle trackers show calendar dates without connecting them to daily food choices, hydration, discomfort tracking, or plain-language health literacy. I built this app to pair deterministic period and phase calculations with culturally familiar phase-based nutrition, structured educational condition guides, and symptom-pattern screening. On top of the rule-based core, it includes an opt-in AI assistant designed with explicit pre-call safety checks and minimal, non-identifying context.

---

## Screenshots

| Screen | Preview | Caption |
|---|---|---|
| Dashboard | ![Dashboard](docs/screenshots/dashboard.png) | Cycle phase overview, countdown card, water tracker, and entry cards |
| Daily Log | ![Daily Log](docs/screenshots/daily-log.png) | Flow level, mood selector, symptom chips, `0–10` pain slider, and water counter |
| Conditions Library | ![Conditions Library](docs/screenshots/conditions.png) | Searchable library of 11 menstrual and reproductive health topics |
| Insights | ![Cycle Insights](docs/screenshots/insights.png) | Consent-gated rule-based risk flags and pattern summaries from logs |
| AI Assistant | ![AI Assistant](docs/screenshots/assistant.png) | Chat screen with suggested questions, condition links, and medical disclaimer |
| History | ![Cycle History](docs/screenshots/history.png) | Monthly phase dot calendar, cycle length bar chart, and 30-day log summary |
| Doctor Report | ![Doctor Report](docs/screenshots/doctor-report.png) | Printable summary of cycle history, pain intensity, symptoms, and discussion points |

---

## Features

### Tracking
- 3-step onboarding (`/onboarding`) for baseline cycle length, period length, diet preference, age, and privacy consent.
- Deterministic local-date calculations (`src/utils/cycleCalculator.js`) for cycle day, active phase (`menstrual`, `follicular`, `ovulation`, `luteal`), ovulation estimate, next period prediction, late-period guidance, and 3-cycle averaging.
- Irregular cycle detection (`< 21` days, `> 38` days, or `> 7` days variation) displaying an alert and estimated prediction window on the Dashboard and Insights pages.
- Daily Log (`/log`) for menstrual flow (`none`, `spotting`, `light`, `medium`, `heavy`), mood, 16 physical/hormonal symptoms, `0–10` pain score, optional sleep hours and weight, notes, and automatic new-period detection.
- Hydration tracking (`WaterTrackerCard.jsx`) with `WATER_GOAL_GLASSES = 8` (`250 ml` per glass), quick presets, 7-day average/streak, `"Today X of 8 glasses"` progress in Daily Log, and a summary line in the Dashboard recent-logs card.
- History page (`/history`) with an interactive monthly phase calendar and day inspector, SVG bar chart of up to 12 completed cycles (`21–38` day reference band), past cycles list, and conditional 30-day average pain and water summary.
- Scheduled doctor visit reminders with privacy-safe Google Calendar and `.ics` calendar exports (`Doctor visit`, date/time, and clinic name only) plus a printable Doctor Report (`/report`).

### Guidance
- Phase-wise nutrition guide (`/tips` and Dashboard `TodayNutritionCard`) filtered by diet preference (`veg`, `non-veg`, `eggetarian`) with locally familiar foods (`dal`, `shak`, `mach`, `gur`, `til`, `kola`), marked "Needs expert review".
- Guided home workout routines (`/workouts`) tailored by phase and symptom (7 routines, 10–20 min, Easy/Medium) with a step-by-step routine player and pose countdown timer.
- Rule-based risk screening (`/insights` via `src/utils/riskScreening.js`) gated by upfront consent (`riskConsent`) and minimum data (`>= 3` completed cycles or `>= 60` logged days), plus rule-based red-flag escalation prompts and AI pattern summaries from daily logs (`AiPatternInsightsCard.jsx`, requiring `>= 5` logged days and `aiConsent`).

### Education
- Static Conditions Library (`/conditions` and `/conditions/:id`) in `src/data/conditions.js` covering 11 conditions:
  1. PCOS / PCOD (Polycystic Ovary Syndrome)
  2. PMS (Premenstrual Syndrome)
  3. Period Cramps (Dysmenorrhea)
  4. Heavy Periods (Menorrhagia)
  5. Anemia (Iron Deficiency & Menstrual Health)
  6. Endometriosis
  7. Thyroid Problems & Cycle Changes
  8. Irregular or Missed Periods
  9. Uterine Fibroids (Leiomyomas)
  10. Adenomyosis
  11. PMDD (Premenstrual Dysphoric Disorder)
- Search and category filters (`Cycle Irregularity`, `Pain & Discomfort`, `Flow & Blood`, `Hormonal & Systemic`), symptoms, doctor red flags, non-medicinal home comfort ideas, general clinical check overviews, and myths vs. facts.

### AI Assistant
- Opt-in chat assistant (`/assistant`) powered by Firebase AI Logic (`gemini-3.5-flash-lite`) with phase-tailored suggested questions, clickable internal `/conditions/:id` links, persistent medical disclaimers, and truncation notice when `MAX_TOKENS` is reached.

### Safety and Privacy
- Dedicated Privacy Policy page (`/privacy`) explaining data collection, third-party Google AI processing, and account deletion.
- Account deletion in Settings (`/settings`) via `deleteUserAllData` clearing Firestore subcollections, profile data, and Firebase Authentication user records.
- Installable PWA manifest and Workbox shell caching configured in `vite.config.js`.

---

## How the AI Assistant Works

Exact request flow implemented in `src/pages/Assistant.jsx`:

```mermaid
flowchart TD
    A[User enters question or taps suggested chip] --> B[Trim input and check MAX_QUESTION_CHARS = 600]
    B -->|Empty or too long| C[Show inline validation message and stop]
    B -->|Valid length| D[Run client red-flag scan: checkAiRedFlags]
    D -->|Red flag matched| E[Show urgent doctor message + condition link and STOP before consent, counter, or AI]
    D -->|No red flag| F{profile.aiConsent === true?}
    F -->|No| G[Open AiConsentModal with Google processing disclosure]
    G -->|Decline| H[Cancel send]
    G -->|Agree| I[Save aiConsent via updateAiConsent]
    F -->|Yes| J[Reserve 1 slot in Firestore transaction: users/uid/aiUsage/YYYY-MM-DD]
    I --> J
    J -->|count >= AI_DAILY_LIMIT 50| K[Show daily limit message and stop]
    J -->|Allowed| L[Build zero-PII cycle context via buildAiCycleContext + sanitizeContext]
    L --> M[Call askAssistantWithMeta with up to MAX_HISTORY_TURNS = 6]
    M --> N[Render response, clickable /conditions/:id links, truncation notice if MAX_TOKENS, and disclaimer]
```

Safety layers actually implemented in code:
- **Pre-call red-flag intercept (`src/utils/aiRedFlagCheck.js`)**: Checks questions locally across `self_harm`, `fainting`, `heavy_bleeding`, `severe_pain`, and `pregnancy_concern` before any consent prompt, Firestore write, or AI call.
- **Explicit AI consent (`src/components/AiConsentModal.jsx`)**: Requires `profile.aiConsent === true` and displays `"Your question and cycle context are processed by Google and may be reviewed."`
- **Zero-PII sanitization (`src/utils/aiContextBuilder.js` & `sanitizeContext` in `src/services/ai.js`)**: Whitelists only `currentPhase`, `cycleDay`, `dietPreference`, `recentSymptoms`, `painScoreAvg`, and `activeRiskFlags`; strips `name`, `email`, `uid`, `notes`, and unknown keys.
- **Input and output caps (`src/services/ai.js`)**: Enforces `MAX_QUESTION_CHARS = 600`, `MAX_HISTORY_TURNS = 6` (max 1000 chars per turn, drops `system` role), `MAX_OUTPUT_TOKENS = 1200`, and detects `finishReason === 'MAX_TOKENS'`.
- **Soft daily quota (`src/services/firestore.js`)**: Tracks counts monotonically up to `AI_DAILY_LIMIT = 50` in `users/{userId}/aiUsage/{YYYY-MM-DD}` without saving chat content.
- **In-memory chat only**: Messages live only in React state in `Assistant.jsx` and are cleared when leaving or clicking `New chat`.

---

## Architecture

```mermaid
flowchart LR
    U[User Browser / PWA on Cloudflare Pages] --> Auth[Firebase Authentication]
    U --> DB[Cloud Firestore]
    U --> AppCheck[Firebase App Check - reCAPTCHA Enterprise]
    AppCheck --> AILogic[Firebase AI Logic - GoogleAIBackend]
    AILogic --> Gemini[Gemini Developer API: gemini-3.5-flash-lite]
```

Cycle dates, ovulation windows, fertile ranges, and risk flags are computed deterministically in local JavaScript (`src/utils/cycleCalculator.js` and `src/utils/riskScreening.js`) rather than asking an AI model to guess dates or screen patterns. Health and nutrition articles are static files in `src/data/` checked by automated banned-words tests so clinical wording stays controlled. Calling Gemini through the Firebase AI Logic client SDK (`GoogleAIBackend`) paired with App Check avoids Firebase Cloud Functions and Google Cloud billing so the entire stack runs on the Firebase Spark free tier. All cycle dates use local `YYYY-MM-DD` strings (`date-fns` helpers in `src/utils/dateHelpers.js`) to prevent UTC day-shift bugs, and assistant chat messages remain in memory without Firestore persistence.

---

## Data Model

Firestore paths used by `src/services/firestore.js` and `firestore.rules`:

- `users/{userId}` — User profile (`name`, `age`, `dietPreference`, `avgCycleLength`, `avgPeriodLength`, `language`, `aiConsent`, `riskConsent`, `createdAt`, `updatedAt`).
- `users/{userId}/periods/{periodId}` — Period records (`startDate`, `endDate`, `cycleLength`, `createdAt`, `updatedAt`).
- `users/{userId}/dailyLogs/{YYYY-MM-DD}` — Daily entries (`date`, `flow`, `mood`, `symptoms`, `painScore`, `sleepHours`, `weight`, `waterGlasses`, `notes`, `updatedAt`).
- `users/{userId}/doctorVisits/{visitId}` — Appointment reminders (`date`, `time`, `doctorName`, `clinic`, `reason`, `notes`, `status`, `checklist`, `createdAt`, `updatedAt`).
- `users/{userId}/aiUsage/{YYYY-MM-DD}` — Soft daily usage counter (`count`, `updatedAt`; stores numeric count and timestamp only).

**Security rules summary (`firestore.rules`)**: Access is restricted to authenticated owners (`isOwner(userId)` matching `request.auth.uid == userId`) across those explicit collections and subcollections, with default deny for all other paths, strict key/date/monotonic `+1 <= 50` checks on `aiUsage` writes, and `aiUsage` deletion permitted only after the parent profile document is deleted.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6 |
| Dates and Charts | `date-fns` 4, custom SVG charts (`CycleLengthChart.jsx`, `CycleRing.jsx`) |
| PWA | `vite-plugin-pwa` 2 (Workbox) |
| Authentication and Database | Firebase Authentication (Email/Password, Google), Cloud Firestore |
| AI and App Protection | Firebase AI Logic (`firebase/ai`, `gemini-3.5-flash-lite`), Firebase App Check (`ReCaptchaEnterpriseProvider`) |
| Testing | Vitest 2, React Testing Library, `jsdom` |

---

## Getting Started

1. **Prerequisites**: Install **Node.js 24 LTS**.
2. **Clone and install dependencies**:
   ```bash
   git clone https://github.com/schakraborty456/Period-Tracker.git
   cd Period-Tracker
   npm ci
   ```
3. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in your Firebase Web App values and reCAPTCHA key (never commit `.env`):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_RECAPTCHA_SITE_KEY`
4. **Firebase setup**:
   - Create a Firebase project in the Firebase Console.
   - Enable **Authentication** with Email/Password and Google providers.
   - Create a **Cloud Firestore** database and publish `firestore.rules`.
5. **AI and App Check setup**:
   - In Firebase Console, open **AI Logic** and enable the **Gemini Developer API** provider on the free Spark plan.
   - In Google Cloud Console, create a **reCAPTCHA Enterprise** score-based website key (Essentials tier, no billing enabled) and put its public Site Key into `VITE_RECAPTCHA_SITE_KEY` in `.env`.
   - Register the Web App in **Firebase Console > App Check** with your reCAPTCHA Enterprise key (set enforcement on **Firebase AI Logic** only).
   - Start local dev (`npm run dev`), copy the App Check debug UUID logged in DevTools Console, and add it under **Firebase Console > App Check > Apps > Manage debug tokens**.
6. **Run locally, test, and build**:
   ```bash
   npm run dev
   npm test
   npm run build
   ```

---

## Deployment

- **Hosting platform**: Deployed via **Cloudflare Pages** connected to GitHub (`main` branch).
- **Build settings**:
  - Build command: `npm run build`
  - Build output directory: `dist`
  - Environment variable: set `NODE_VERSION` to `24` along with all `VITE_FIREBASE_*` and `VITE_RECAPTCHA_SITE_KEY` variables in the Cloudflare Pages dashboard.
- **Post-deploy domain setup**: Add your deployed domain (`period-tracker-cjm.pages.dev`) to both **Firebase Console > Authentication > Settings > Authorized domains** and your **reCAPTCHA Enterprise** key's authorized domains list.

---

## Project Structure

```text
period-tracker/
├── docs/
│   ├── PROGRESS.md
│   ├── RELEASE_CHECKLIST.md
│   └── screenshots/
├── firestore.rules
├── package.json
├── vite.config.js
└── src/
    ├── components/     # Reusable cards, modals, BottomNav, Calendar, SVG charts, WaterTrackerCard
    ├── context/        # AuthContext and app state providers
    ├── data/           # Static nutritionTips, symptoms, workouts, conditions, riskFlags, suggestedQuestions
    ├── hooks/          # Custom React hooks (useAuth, etc.)
    ├── i18n/           # Localization resource files
    ├── pages/          # 15 route pages (Dashboard, Log, History, Tips, Workouts, Insights, Conditions, ConditionDetail, Assistant, DoctorReport, Settings, Privacy, Login, Signup, Onboarding)
    ├── services/       # firestore.js, ai.js, aiService.js, firestore.test.js, ai.test.js, firestoreRules.test.js
    ├── utils/          # Pure calculators & helpers (cycleCalculator, riskScreening, redFlagDetection, aiRedFlagCheck, aiContextBuilder, calendarHelpers, historyHelpers, hydrationHelpers, doctorReportHelpers, conditionHelpers, patternInsights, dateHelpers, rulesSimulator)
    ├── App.jsx         # Routes and auth protection
    └── firebase.js     # Firebase App, Auth, Firestore, App Check, and AI Logic initialization
```

---

## Testing

Run the automated test suite with:

```bash
npm test
```

Latest verified test run: **38 test files passed, 475 tests passed**.

Covered suites:
- Deterministic cycle calculation, ovulation/fertile math, 3-cycle averaging, irregular detection, and countdowns (`src/utils/cycleCalculator.test.js`)
- Rule-based risk screening, 3-cycle / 60-day gate, and red-flag escalation (`src/utils/riskScreening.test.js`, `src/utils/redFlagDetection.test.js`)
- Client-side pre-call red-flag scanner including `self_harm` phrases (`src/utils/aiRedFlagCheck.test.js`)
- Zero-PII context sanitization, truncation handling, rate-limit error normalization, banned-words prompt checks, and mocked SDK responses (`src/services/ai.test.js`, `src/utils/aiContextBuilder.test.js`)
- Banned-words and schema checks across all 11 condition entries (`src/data/conditions.test.js`, `src/utils/conditionHelpers.test.js`)
- Assistant UI multi-step safety flows and truncation notice (`src/pages/Assistant.test.jsx`)
- Render smoke tests covering all 15 pages across realistic, empty, and partial data states (`src/pages/pagesSmoke.test.jsx`)
- JS Firestore security rules simulation (`src/services/firestoreRules.test.js` via `src/utils/rulesSimulator.js`)
- History, hydration, doctor report, calendar privacy, workout, and card/component tests

Note: `firebase/ai` (`Gemini`) calls are mocked in Vitest unit and component tests; behavior against the live Gemini model was checked manually.

---

## Known Limitations

- Health, nutrition, workout, and condition content has not yet been reviewed by a licensed physician or nutritionist.
- Not a medical device and provides no medical diagnosis, prescriptions, or treatment.
- The AI daily query cap (`AI_DAILY_LIMIT = 50`) is a client-side soft limit tracked via Firestore documents (`users/{userId}/aiUsage/{YYYY-MM-DD}`).
- Automated Firestore security rule tests run against an in-memory JavaScript simulator (`src/utils/rulesSimulator.js`), not the Firebase Firestore Emulator.
- Gemini Developer API free-tier quota is shared across the Firebase project, and prompts sent on the free tier are processed by Google and may be reviewed.
- Intended for adults (18+ only).
- No push or email notifications.
- Health educational datasets and core guidance are written in English only.

---

## Roadmap

- Server-side Cloud Function proxy with hard per-user rate enforcement
- Clinical and nutritionist content review pass
- Full Bangla and English localization across all health content
- Full Dark Mode refinement
- Push reminder notifications
- Firebase Local Emulator Suite integration tests for `firestore.rules`

---

## Disclaimer

This is an educational and personal tracking project. It does not provide medical advice, medical diagnosis, or treatment, and is not a substitute for consulting a qualified doctor (gynecologist). If you experience severe pain, very heavy bleeding, missed periods, or other concerning symptoms, seek medical care promptly.
