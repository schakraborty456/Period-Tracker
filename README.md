# Period Tracker & Nutrition Guide

A mobile-first menstrual cycle tracker, phase-wise nutrition and yoga guide, educational Conditions Library, pattern screening tool, and AI wellness assistant built with React, Tailwind CSS, and Firebase (free Spark plan).

> **Educational Disclaimer:** This project provides general educational information only and is **not** a medical device, diagnostic tool, or substitute for professional medical advice. Always consult a qualified doctor (gynecologist) for severe symptoms or medical questions.

---

## Why I Built It

Many cycle apps only show calendar dates without explaining how nutrition, hydration, gentle movement, and recurring symptoms shift across each cycle phase—and very few highlight culturally familiar everyday foods (such as dal, shak, mach, gur, til, and kola). This learning and portfolio project combines deterministic cycle math with localized nutrition guidance, static condition guides, and an optional privacy-guarded AI assistant.

---

## Live Demo

**Coming soon (Firebase Hosting)**

---

## Screenshots

Screenshots will be placed in `docs/screenshots/`:

| Screen | Preview |
|---|---|
| Dashboard | ![Dashboard](docs/screenshots/dashboard.png) |
| Daily Log | ![Daily Log](docs/screenshots/daily-log.png) |
| Conditions Library | ![Conditions Library](docs/screenshots/conditions.png) |
| Cycle Insights | ![Cycle Insights](docs/screenshots/insights.png) |
| AI Assistant | ![AI Assistant](docs/screenshots/assistant.png) |
| Cycle History | ![Cycle History](docs/screenshots/history.png) |
| Doctor Report | ![Doctor Report](docs/screenshots/doctor-report.png) |

---

## Key Features

- **Rule-Based Cycle Predictions & Countdowns:** Local-date calculations (`date-fns`) for current cycle day, active phase (Menstrual, Follicular, Ovulation, Luteal), estimated ovulation window, next period countdowns, late-period guidance, and irregular-cycle prediction ranges.
- **Daily Log & Hydration Tracker:** Track menstrual flow (`none`, `spotting`, `light`, `medium`, `heavy`), mood, 16 physical/hormonal symptoms, `0–10` pain score, sleep hours, body weight, notes, and water intake with a `WATER_GOAL_GLASSES = 8` goal, customizable presets, and 7-day hydration stats.
- **Phase Nutrition & Home Workouts:** Culturally familiar vegetarian, non-vegetarian, and eggetarian phase food lists (`src/data/nutritionTips.js`), gentle phase yoga/breathwork tips, 7 guided home routines (`src/data/workouts.js`), and an interactive pose countdown timer.
- **Cycle History Calendar & Graph:** Monthly phase dot calendar with a clickable day inspector, past cycles list, 30-day average pain and water summary, and an accessible SVG cycle length chart (up to the last 12 completed cycles with a 21–38 day typical reference band).
- **Risk Screening, Red-Flag Escalation & Doctor Report:** Deterministic rule-based pattern screening (`utils/riskScreening.js`) gated at 3 completed cycles or 60 logged days, doctor visit reminders with privacy-safe Google Calendar / `.ics` exports (`Doctor visit` + date/time + optional place), and a printable Doctor Report (`/report`).
- **Educational Conditions Library:** Searchable static guides (`src/data/conditions.js`) covering 11 conditions (`pcos`, `pms`, `dysmenorrhea`, `heavy-periods`, `anemia`, `endometriosis`, `thyroid`, `irregular-periods`, `fibroids`, `adenomyosis`, `pmdd`) with symptoms, red flags, comfort care, clinical checks overview, and myths vs. facts.
- **AI Assistant & AI Pattern Insights:** Optional Gemini-powered Q&A (`/assistant`) with phase-tailored suggested questions, clickable `/conditions/:id` Markdown links, truncation handling, and zero-PII log pattern summarization (`AiPatternInsightsCard` on `/insights`).
- **Bilingual UI, Dark Mode & PWA:** English + Bangla (`en` / `bn`) switcher with `Noto Sans Bengali`, Light / Deep Plum Dark / System themes, and installable offline-shell PWA support.

---

## How It Works

1. **Deterministic Predictions & Risk Screening:** All cycle dates (`utils/cycleCalculator.js`), irregular detection, calendar overlays (`utils/historyHelpers.js`), log pattern aggregates (`utils/patternInsights.js`), and non-diagnostic risk flags (`utils/riskScreening.js`) run purely in local JavaScript with Vitest unit tests—AI never calculates dates or diagnoses conditions.
2. **Reviewed Static Content:** Nutrition guides (`data/nutritionTips.js`), workout plans (`data/workouts.js`), risk flag guidance (`data/riskFlags.js`), and all 11 condition articles (`data/conditions.js`) live statically in `src/data/` marked *"Needs expert review"* with automated banned-words tests ensuring zero medicine/dosage claims.
3. **Consent-Gated AI Flow (`src/services/ai.js`):**
   - **Pre-Call Red-Flag Scan:** `utils/aiRedFlagCheck.js` checks user input in English, Bangla, and Banglish before any consent prompt, quota reservation, or network request.
   - **Explicit Consent Modal:** `AiConsentModal` requires `profile.aiConsent === true` with clear disclosure before calling Google's Gemini Developer API.
   - **Zero-PII Context:** `utils/aiContextBuilder.js` + `sanitizeContext` send only phase, cycle day, diet preference, recent symptom tags, pain average, and risk flag IDs (never name, email, UID, or personal notes).
   - **Soft Daily Cap:** `reserveAiQuestion` atomically increments `users/{userId}/aiUsage/{YYYY-MM-DD}` in Firestore up to `AI_DAILY_LIMIT = 50`.

---

## Safety & Privacy Design

- **Google Processing Transparency:** AI questions and limited cycle context are processed by Google via Firebase AI Logic and may be reviewed; chat history is kept strictly in memory and never saved.
- **Strict User Isolation:** `firestore.rules` uses explicit `isOwner(userId)` matches across `users/{userId}`, `periods`, `dailyLogs`, `doctorVisits`, and `aiUsage`, denying all other paths by default and enforcing monotonic `+1 <= 50` counter updates on `aiUsage`.
- **Privacy-Safe Calendar Sync:** Google Calendar URLs and `.ics` downloads include only `"Doctor visit"`, the date/time, and clinic location (if entered), with zero health details or notes.
- **Permanent Erasure:** Users can withdraw consent or wipe their profile, periods, logs, visits, usage counters, and auth account from Settings (`/settings`).

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React 18 (Vite) + Tailwind CSS v3 + React Router v6 |
| Dates & Charts | `date-fns` + custom accessible SVG charts |
| PWA | `vite-plugin-pwa` (Workbox offline shell) |
| Auth & Database | Firebase Authentication (Email/Password & Google) + Cloud Firestore |
| AI & Security | Firebase AI Logic (`GoogleAIBackend`, `gemini-3.5-flash-lite`) + Firebase App Check (`reCAPTCHA Enterprise`) |
| Testing | Vitest + React Testing Library (`jsdom`) |

---

## Getting Started

1. **Prerequisites:** Install **Node 24 LTS**.
2. **Clone and install exact dependencies:**
   ```bash
   git clone https://github.com/schakraborty456/Period-Tracker.git
   cd Period-Tracker
   npm ci
   ```
3. **Create `.env` from `.env.example`:**
   ```bash
   cp .env.example .env
   ```
   Fill in your Firebase Web App keys (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`) and your reCAPTCHA Enterprise public site key (`VITE_RECAPTCHA_SITE_KEY`). **Never commit `.env`.**
4. **Configure Firebase (Spark Free Plan):**
   - Enable **Authentication** (Email/Password and Google provider).
   - Create a **Cloud Firestore** database and publish `firestore.rules`.
   - Enable **Firebase AI Logic** using the **Gemini Developer API** provider (no billing required).
   - In Google Cloud Console, create a **reCAPTCHA Enterprise** score-based website key (Essentials tier) and register it in **Firebase Console > App Check**. Set enforcement on **Firebase AI Logic** only (keep Firestore and Auth unenforced).
   - For localhost development, run `npm run dev`, copy the debug UUID logged in DevTools console, and add it under **Firebase Console > App Check > Apps > Manage debug tokens**.
5. **Run dev, test, and build:**
   ```bash
   npm run dev
   npm test
   npm run build
   ```

---

## Project Structure

```text
period-tracker/
├── docs/screenshots/      # README screenshot placeholders
├── firestore.rules        # Explicit owner-only rules + monotonic aiUsage cap
├── src/
│   ├── components/        # Reusable UI cards, modals, calendar, SVG charts, toggles
│   ├── context/           # AuthContext, ThemeContext, LanguageContext
│   ├── data/              # Static nutrition, symptoms, workouts, conditions, riskFlags, suggestedQuestions
│   ├── hooks/             # useAuth, useTheme, useLanguage
│   ├── i18n/              # English (en.json) and Bangla (bn.json) dictionaries
│   ├── pages/             # Route screens (Dashboard, Log, History, Tips, Workouts, Insights, Conditions, Assistant, DoctorReport, Settings, Privacy, Login, Signup, Onboarding)
│   ├── services/          # firestore.js, ai.js, firestoreRules.test.js
│   ├── utils/             # Deterministic cycle, history, hydration, riskScreening, redFlag, patternInsights, calendarHelpers, rulesSimulator
│   ├── App.jsx            # Routing & providers
│   └── firebase.js        # Firebase Auth, Firestore, App Check & AI Logic setup
└── vite.config.js         # Vite + PWA build config
```

---

## Testing

Run the full automated suite with:

```bash
npm test
```

Current automated coverage: **38 test files, 475 tests passing** covering deterministic cycle math, risk screening, red-flag detection, pattern insights, conditions banned-words enforcement, AI service sanitization & truncation handling, Firestore rules simulation, React component flows, and full page render smoke tests.

---

## Roadmap

- Bilingual English & Bangla UI (implemented) and Dark Mode (implemented)
- Expert physician/nutritionist validation pass on all static health guides
- Upcoming Version 3 enhancements: AI daily smart tip on Dashboard, hygiene & myths guide, private/discreet mode, and optional expert Q&A
- Push reminder notifications (deferred: requires server-side messaging)

---

## Disclaimer

This application is strictly for general educational and self-tracking purposes and is **not** medical advice, diagnosis, or treatment. Never ignore professional medical advice or delay seeking care because of content shown in this app.
