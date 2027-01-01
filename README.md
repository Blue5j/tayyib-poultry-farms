# Tayyib Poultry Farms — Daily Shed Ledger

A no-nonsense, mobile-first daily shed logging, feed & mortality register, and flock performance web application built for **Tayyib Poultry Farms (Vehari, Punjab, Pakistan)**.

## Live Deployment
- **GitHub Pages:** `https://blue5j.github.io/tayyib-poultry-farms/`
- **Repository:** `https://github.com/Blue5j/tayyib-poultry-farms`

## Key Features
- **Bilingual English (LTR) + Urdu (RTL):** One-tap language toggle with `Noto Naskh Arabic` typography and `dir="rtl"` layout support.
- **Utilitarian Ledger Interface:** High-contrast paper-register aesthetic (`IBM Plex Sans` + `IBM Plex Mono` tabular numerals), zero rounded-card clutter, designed for rapid Android entry by shed supervisors.
- **Single-Source-of-Truth Calculation Engine:**
  - `24h Feed = Day Feed + Night Feed` (bags & configurable kg/bag, default `50 kg`).
  - Chronological cumulative recalculation — backdated edits automatically update all subsequent days.
  - 4-column mortality ledger (Day, Night, 24h Total, Cumulative) with configurable EN/UR labels, remaining birds, mortality %, and validation warnings.
  - Automatic missing-date detection between placement date and today/closure date.
- **Trusted Employee Access + First-Entry Queue & Permanent Permit:**
  - Signed-in employees can view sheds, registers, dashboards, and log any date.
  - New employees' first daily log is queued for Admin approval; once an Admin clicks **Permit User (Permanent)**, their queued log is approved and all future entries publish immediately.
- **Admin Mode Toggle:** Password-protected in-app Admin Mode for user permits, flock lifecycle (Create / Close / Reopen), mortality column labels, farm rules, Firebase config, and full Audit Trail.
- **Analytics & Age-Based Flock Comparison:** Interactive dual-axis Feed and Mortality charts, Health/Illness/Medicine timeline, and Day-1..N flock comparison across sheds and batches.
- **Exports & Sharing:** Direct Google Sheets creation (via Google Sheets API v4), WhatsApp formatted bilingual summary, Excel (`.xlsx`), UTF-8 BOM CSV (Excel Urdu-safe), and printable PDF ledger.
- **Offline-First PWA:** Installable on Android home screen with Firestore persistent local cache and service worker shell caching.

## Local Development
```bash
npm install
npm run dev
```

## Testing & Production Build
```bash
npm test
npm run build
```

## Cloud Sync Setup
See [FIREBASE_SETUP.md](./FIREBASE_SETUP.md) for configuring Firebase Authentication, Firestore Security Rules, and Google Sheets API export.

## Supervisor Guide (Urdu)
See [docs/SUPERVISOR_GUIDE_UR.md](./docs/SUPERVISOR_GUIDE_UR.md) for step-by-step Android instructions in Urdu for shed supervisors.
