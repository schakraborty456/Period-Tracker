# Period Tracker & Nutrition Guide

A mobile-first menstrual cycle tracker, phase-wise nutrition & yoga guide, pattern screening tool, and AI wellness assistant built with React, Tailwind CSS, and Firebase (free Spark plan).

> **Important Medical Disclaimer:** This project provides general educational information only and is **not** a medical device, diagnostic tool, or substitute for professional medical advice. Always consult a qualified doctor (gynecologist) for medical concerns or red-flag symptoms.

---

## Key Features

- **Rule-Based Cycle Predictions:** Deterministic local-date calculations for current phase, cycle day, ovulation window, next period countdowns, late-period guidance, and irregular cycle alert windows (never AI-guessed).
- **Phase Nutrition, Hydration & Yoga Guides:** Culturally familiar vegetarian, non-vegetarian, and eggetarian meal ideas, phase yoga/breathwork tips, interactive routine player with pose timer, and customizable water tracker with 7-day hydration stats.
- **Daily Health Logs:** Track flow level, mood, physical & hormonal symptoms, `0–10` pain intensity, water intake, sleep, weight, and personal notes.
- **Rule-Based Risk Screening & Doctor Report:** Pattern checks (after $\ge 3$ completed cycles or $60$ logged days) with strict non-diagnostic wording, red-flag escalation prompts, printable Doctor Report export, and Google Calendar / `.ics` appointment sync.
- **Conditions Library:** Static, verified educational reference covering 11 menstrual health topics with symptoms, red flags, home comfort care, clinical tests overview, and myths vs. facts.
- **AI Assistant (Gemini Developer API):** Opt-in Q&A assistant using Firebase AI Logic (`gemini-2.5-flash`) + Firebase App Check (`reCAPTCHA Enterprise`), pre-call red-flag interception, phase-tailored suggested questions, clickable `/conditions/:id` links, and a 50/day usage limiter enforced in Firestore rules.
- **Dark Mode & PWA:** Installable PWA supporting offline shell caching and Light / Deep Plum Dark / System themes.

---

## AI Privacy & Processing Disclosure

Before accessing the AI Assistant, users must provide explicit opt-in consent (`profile.aiConsent === true`):

> **Your question and cycle context are processed by Google and may be reviewed.**

Safeguards implemented:
- **Zero PII Sent to AI:** Only sanitized cycle context (phase, cycle day, diet preference, anonymized recent symptom tags, average pain score, and risk flag IDs) is sent. Name, email, account UID, and personal notes are strictly stripped at the service boundary.
- **Zero Chat Persistence:** Conversation history stays only in client React state and is never written to Firestore or `localStorage`.
- **Rate-Limit Protection:** Soft daily cap of 50 queries/day enforced both in `src/services/firestore.js` and monotonically in `firestore.rules` (`users/{userId}/aiUsage/{YYYY-MM-DD}` stores only numeric count and timestamp).

---

## Tech Stack

- **Frontend:** React 18 (Vite), Tailwind CSS v3, React Router v6, `date-fns`, `vite-plugin-pwa`
- **Backend (Firebase Spark Free Plan):** Firebase Authentication, Cloud Firestore, Firebase App Check (`ReCaptchaEnterpriseProvider`), Firebase AI Logic (`GoogleAIBackend` with `gemini-2.5-flash`)
- **Testing:** Vitest + React Testing Library (`jsdom`)

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your Firebase Web App config keys and reCAPTCHA Enterprise score-based Site Key (`VITE_RECAPTCHA_SITE_KEY`):
   ```bash
   cp .env.example .env
   ```

3. **Firebase Console Requirements:**
   - Enable **Authentication** (Email/Password and Google Sign-In).
   - Create a **Cloud Firestore** database and deploy `firestore.rules`.
   - Enable **Firebase AI Logic** with the **Gemini Developer API** provider (Spark free plan).
   - Enable **App Check** using **reCAPTCHA Enterprise** (Essentials tier, no billing) and enforce App Check on **Firebase AI Logic**.
   - In dev mode (`npm run dev`), copy the App Check debug UUID logged in the browser DevTools console and register it under **Firebase Console > App Check > Apps > Manage debug tokens**.

4. **Run locally, test, and build:**
   ```bash
   npm run dev          # Start development server
   npm test             # Run Vitest unit, smoke, and rules tests
   npm run build        # Production build & PWA service worker bundle
   ```
