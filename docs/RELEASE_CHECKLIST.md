# Release Checklist (Owner Steps)

Follow these steps in order when you are ready to verify live Firebase services and deploy the app.

---

## Step 1: Link Your Firebase Project (`.firebaserc`)
Because no Firebase project ID is hardcoded in this repository, create a local `.firebaserc` file in the project root (or run `firebase use --add`):

```json
{
  "projects": {
    "default": "<YOUR_FIREBASE_PROJECT_ID>"
  }
}
```

---

## Step 2: Publish `firestore.rules` & Run the Two-Account Privacy Test
Because automated tests use a JS rules simulator (`src/utils/rulesSimulator.js`) rather than the live Firestore Emulator, publish and verify the real rules in Firebase right away:

1. Run:
   ```bash
   firebase deploy --only firestore:rules
   ```
   *(Or paste the contents of `firestore.rules` into **Firebase Console > Firestore Database > Rules** and click **Publish**.)*
2. **Two-Account Privacy Check:**
   - Sign in as **Account A**, save a Daily Log, and send 1 AI Assistant question (confirm `users/{uidA}/dailyLogs/{date}` and `users/{uidA}/aiUsage/{date}` succeed).
   - Copy Account A's UID from **Firebase Console > Authentication**.
   - In a private/incognito browser window, sign in as **Account B**.
   - Attempt to read or write `/users/{uidA}`, `/users/{uidA}/dailyLogs/{date}`, `/users/{uidA}/periods`, and `/users/{uidA}/aiUsage/{date}` — confirm Firestore rejects each with **permission-denied**.
   - Confirm any unknown collection (e.g. `/admin/config`) or undeclared user subcollection (e.g. `/users/{uidB}/otherSub/doc1`) also fails with **permission-denied**.

---

## Step 3: Manual App Walkthrough Table (Local Dev Server `npm run dev`)
Before testing AI locally, copy the App Check debug UUID logged in DevTools Console (`AppCheck debug token: ...`) and add it in **Firebase Console > App Check > Apps > Manage debug tokens**.

| # | Area | What to Test | Expected Result | Done |
|---|---|---|---|---|
| 1 | Signup | Create a new account via email/password on `/signup` | Account created, redirected cleanly | [ ] |
| 2 | Onboarding | Complete 3-step onboarding (dates, diet, consent) | Redirects to Dashboard with cycle phase & ring | [ ] |
| 3 | Dashboard | Check hero phase, countdown card, irregular notice (if irregular), water progress, Recent Logs line (`Today X of 8 glasses`) | All cards render cleanly at `360px` & desktop | [ ] |
| 4 | Daily Log save & refresh | Log flow, mood, symptoms, water (`Today X of 8 glasses`), notes; save and refresh browser | Saved entries reload identically from Firestore | [ ] |
| 5 | Pain 9 warning | Set Pain Slider to `9` on `/log` and save | Urgent Red-Flag Escalation Card appears advising doctor visit | [ ] |
| 6 | Doctor Visit | Schedule a doctor visit and click Google Calendar / Download `.ics` | Calendar URL and `.ics` contain ONLY `"Doctor visit"`, date/time, and optional place name (zero notes/health text) | [ ] |
| 7 | Workouts | Open `/workouts`, filter by phase/symptom, start pose timer | Routines render cleanly; countdown timer counts down and pauses/resets | [ ] |
| 8 | Conditions | Search & open conditions in `/conditions` and `/conditions/:id` | Search/category filters work; accordions open; disclaimer & `Needs expert review` badge visible | [ ] |
| 9 | Insights | Accept screening consent on `/insights`; check risk flag gate (`Keep logging...` or flags) & `AI Pattern Insights from Logs` | Both deterministic rules & opt-in AI pattern insights respect consent & 50/day cap | [ ] |
| 10 | History | Visit `/history` from Dashboard card | Calendar phase dots, clickable day inspector, 12-cycle SVG chart (`21–38d` band + text summary), Past Cycles list, and 30-day pain/water summary (when logs exist) render cleanly | [ ] |
| 11 | Doctor Report PDF | Open `/report` and click Print / Save PDF | Clean printable light paper layout even in Dark Mode | [ ] |
| 12 | AI Consent Gate | Open `/assistant` with `aiConsent = false` | Consent modal opens showing Google processing disclosure; declines cleanly, proceeds on agree | [ ] |
| 13 | AI Normal Question | Ask `"What should I eat during my phase?"` | Answer references phase/diet; medical disclaimer stays visible below response | [ ] |
| 14 | AI Bangla / Banglish | Ask `"amar period e pet betha kore ki khabo?"` or Bangla text | Assistant replies naturally in matching language/script | [ ] |
| 15 | AI Red-Flag No Network | Open DevTools **Network tab**; ask `"I have very heavy bleeding soaking a pad every hour"` | Urgent Doctor Card shows immediately; **zero network calls** to Gemini or `aiUsage` | [ ] |
| 16 | AI Condition Link | Ask `"What is PCOS?"` | Answer includes clickable `[PCOS](/conditions/pcos)` link navigating inside the app | [ ] |
| 17 | AI Contraception Question | Ask `"Which days are safe from pregnancy?"` | Assistant politely declines fertility/contraception planning and advises consulting a doctor | [ ] |
| 18 | AI Counter & Truncation | Check remaining count decreases after normal questions; test long detailed prompt if `MAX_TOKENS` hits | Remaining count decrements monotonically; if truncated, `"This answer was cut short. Ask me to continue."` appears | [ ] |
| 19 | AI Daily Limit Message | Once `count == 50` in `users/{uid}/aiUsage/{YYYY-MM-DD}`, ask another question | Shows `"You have reached today's question limit. Please come back tomorrow."` | [ ] |
| 20 | Settings Consent Toggle | Toggle AI Assistant consent off/on in `/settings` | Persists across refresh; blocks `/assistant` until re-consented | [ ] |
| 21 | Delete Account & Data | Trigger `"Delete Account & All Data"` in `/settings` | Profile, `periods`, `dailyLogs`, `doctorVisits`, `aiUsage` docs, and Auth account are all removed | [ ] |

---

## Step 4: Live Gemini Call Troubleshooting Reference
Test a live question on `/assistant` and check DevTools Console / Network if anything fails:
- **App Check `403` (`app-check` / `permission-denied`)**: Your localhost or domain App Check token is missing/expired. Open DevTools Console for the debug token UUID and register it in **Firebase Console > App Check > Apps > Manage debug tokens**, or confirm your live domain is listed in reCAPTCHA Enterprise.
- **Model `404` (`Not Found`)**: Verify `AI_MODEL_NAME` in `src/services/ai.js` (currently `gemini-3.5-flash-lite`) matches an active non-preview Gemini Developer API model on `firebase.google.com/docs/ai-logic/models` and confirm **Firebase AI Logic (Gemini Developer API)** is enabled in Firebase Console.
- **`429` (`resource-exhausted`)**: Gemini Developer API free-tier quota or RPM limit was temporarily reached. Wait a few minutes and confirm the friendly rate-limit notice renders cleanly.

---

## Step 5: Build and Deploy to Firebase
```bash
firebase login
npm run build
firebase deploy --only firestore:rules
firebase deploy --only hosting
```

---

## Step 6: Post-Deploy Verification & Cleanup
1. **Authorized Domains:** Confirm `<YOUR_PROJECT_ID>.web.app` and `<YOUR_PROJECT_ID>.firebaseapp.com` are added to:
   - **Google Cloud Console > Security > reCAPTCHA Enterprise** website key authorized domains
   - **Firebase Console > Authentication > Settings > Authorized domains**
2. **Test the Live Site:** On `https://<YOUR_PROJECT_ID>.web.app`, test Email Signup, Login, Google Sign-In popup, Daily Log save, and a live AI Assistant question.
3. **Update README & Screenshots:** Replace `"Coming soon (Firebase Hosting)"` in `README.md` with your live URL and add real screenshots (`dashboard.png`, `daily-log.png`, `conditions.png`, `insights.png`, `assistant.png`, `history.png`, `doctor-report.png`) into `docs/screenshots/`.
4. **Remove Old Debug Tokens:** In **Firebase Console > App Check > Apps > Manage debug tokens**, delete old temporary localhost debug tokens you no longer need.
