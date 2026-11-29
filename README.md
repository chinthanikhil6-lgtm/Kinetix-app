# Kinetix — Indian Rupee (₹) Personal Finance & Expense Tracker

**Live App:** [https://kinetix-9ad9b.web.app](https://kinetix-9ad9b.web.app)

Kinetix is a responsive, mobile-first Indian Rupee (`₹`) expense and cashflow tracker built as a single-page web application with real-time Cloud Firestore synchronization across desktop and mobile.

---

## Key Features

- **INR Ledger & Overview**
  - Live **Total Net Balance** with `en-IN` rupee formatting (`₹`), **Total In**, **Total Out**, and **Spending Benchmark** (daily burn, ceiling, buffer, and projected month-end spend).
  - Smooth gradient **Balance Wave Chart** with hover/touch crosshair and transaction tooltips.
  - Click any transaction in **Recent Activity** to edit its **Date & Time** or delete it.
  - **Share & Export** modal: download your ledger as a `.csv` file, share a summary, or copy formatted totals to the clipboard.

- **Add Transactions & Custom Emoji Categories**
  - Record **Expenses** or **Income** with quick amount pills (`+₹100`, `+₹500`, `+₹1K`, `+₹5K`), custom memos, and a date picker.
  - Create and remove custom expense categories with any **emoji** icon.

- **Analytics & Spend Calendar**
  - Switch between **This Month** and **Last Month**, with a dedicated **Last Month Spend** comparison banner.
  - Interactive **Spend Calendar** to inspect daily totals and tap any date to view that day's transactions.
  - **Capital Allocation Donut Chart** and expandable **Detailed Breakdown** category cards (including custom emoji categories) with smooth accordion drawers.

- **Trends & Velocity**
  - Switch across **6M**, **12M**, and **YTD** periods.
  - **Month-over-Month** Inflow vs. Spend bar chart with per-bar hover/tap tooltips.
  - **Temporal Velocity** (D1–10 / D11–20 / D21–31 split) and **Day of Week Velocity**.

- **Notifications & Daily Reminders (AM/PM)**
  - Dedicated **Settings & Reminders** screen (`Notifications` permission status, **Test Notification**, and a customizable daily reminder with an **AM/PM** time picker).

- **Authentication & Cloud Sync**
  - **Firebase Authentication** with Email/Password sign-up (enforcing **Email Verification**), Password Reset, **Continue with Google** (popup + mobile redirect fallback), and Guest Mode.
  - Real-time **Cloud Firestore** sync (`kinetix-db`) protected by strict owner-only, email-verified security rules (`firestore.rules`).

- **UI & Motion**
  - **iOS-style Liquid Glass** floating bottom navigation bar with a sliding frosted pill indicator and directional screen transitions.

---

## Tech Stack

- **Frontend:** HTML5, Tailwind CSS (CDN), Vanilla JavaScript (ES Modules)
- **Backend / Cloud:** Firebase Authentication, Cloud Firestore (`kinetix-db`), Firebase Analytics, Firebase Hosting

---

## Project Structure

```text
kinetix-app/
├── public/
│   ├── index.html           # Single-page web application markup & styles
│   ├── app.js               # Application logic & Firebase SDK integration
│   └── tailwind-config.js   # Tailwind theme tokens configuration
├── firestore.rules          # Owner-only, email-verified Cloud Firestore security rules
├── firebase.json            # Firebase Hosting (headers, rewrites) & Firestore config
├── .firebaserc              # Firebase project alias configuration
├── .gitignore               # Excludes local TLS certs, Firebase cache, and secrets
└── https_server.py          # Local HTTPS development server helper (127.0.0.1 only)
```

---

## Running Locally & Deploying

### Local HTTPS Server
```powershell
python https_server.py
```
*(Requires local SSL certificate files `.certs/localhost.pem` and `.certs/localhost-key.pem` generated via `mkcert`.)*

### Deploy to Firebase Hosting & Firestore Rules
```powershell
firebase deploy --only firestore:rules,hosting
```
