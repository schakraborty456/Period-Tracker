# Release Checklist (Owner Steps)

## 1. Publish Updated Firestore Security Rules & Run Two-Account Privacy Test
1. Publish the updated `firestore.rules` immediately (without deploying hosting yet, or alongside deploy):
   - In your terminal: `firebase deploy --only firestore:rules`
   - Or paste the contents of `firestore.rules` into **Firebase Console > Firestore Database > Rules** and click **Publish**.
2. Right after publishing, verify cross-account isolation manually with two accounts:
   - Sign in as **Account A**, save a daily log and ask one Assistant question (confirm `users/{uidA}/dailyLogs/{date}` and `users/{uidA}/aiUsage/{date}` succeed).
   - Note Account A's UID from Firebase Authentication.
   - Sign in as **Account B** in an incognito window. Using DevTools or Firebase REST/SDK against `/users/{uidA}/dailyLogs/{date}`, `/users/{uidA}/periods`, and `/users/{uidA}/aiUsage/{date}`, confirm Firestore returns **Missing or insufficient permissions (`permission-denied`)**.
   - Confirm Account B cannot read or write `/admin/test` or `/users/{uidB}/extraSub/doc1` (`permission-denied`).
