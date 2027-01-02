---
trigger: always_on
---

# Tayyib Poultry Farms — Project Rules & Preferences

## 1. Mandatory Release & Versioning Workflow (Every Pushed Update)
- Follow strict **Semantic Versioning** (`MAJOR.MINOR.PATCH`). `v1.0.0` was the first live GitHub Pages release; `v0.x.x` were pre-publish builds.
- For **every user-facing update** pushed to GitHub Pages:
  1. Bump `APP_VERSION` in `src/lib/changelog.ts` and `"version"` in `package.json`.
  2. Prepend a new `ReleaseNote` entry to `CHANGELOG` in `src/lib/changelog.ts` so both the **Floating Ringing-Bell Updates Board** (`src/components/UpdatesBoard.tsx`) and **Admin → Version Tracker** (`src/components/AdminView.tsx`) automatically refresh for all users.
  3. Write release notes in **short, plain, non-technical, zero-fluff English** and **natural, everyday modern Pakistani Urdu** (never stiff, archaic, or overly poetic Urdu).

## 2. Living Rules File Policy
- Update `.agents/rules/project-preferences.md` whenever the user specifies any new preference about the system, UI, permissions, workflow, or conventions so every future session stays aligned.

## 3. Established System & UX Preferences

### Firebase & Cloud Sync
- Firebase project: `tayyib-poultry-farms` (GitHub repo `Blue5j/tayyib-poultry-farms`, GitHub Pages `https://blue5j.github.io/tayyib-poultry-farms/`).
- Google Sign-In with `browserLocalPersistence` + `localStorage` session persistence (`tpf_session_v2`): reloading the page must **never** sign the user out or lose Admin Mode.
- Clean start with **zero filler/demo data** (only Shed 1 & Shed 2 + default settings; no pre-seeded flocks, logs, or audit entries).
- Recursively strip `undefined` (`stripUndefined`) before **every** Firestore write (`setDoc`, `updateDoc`, `batch.set`) across all collections so Firestore never throws `Unsupported field value: undefined`.
- Never swallow Firestore sync errors silently: log to console and surface a visible dismissible crimson **Sync Error Banner** (`lastSyncError`).
- Header Sync Pill: bold red **`No Internet Connection`** (`انٹرنیٹ کنکشن نہیں ہے`) when offline; amber **`Pending`** pill with hover/click popover listing `pendingSyncItems`; green **`Synced`** pill when synced.

### Roles & Permissions
- Backend-only immutable `users/{uid}.role` (`'Supervisor'` default for new users, `'Manager'`, `'Undefined'`) — editable **only** in Firebase Console (client updates to `users/{uid}` must omit/preserve `role`).
- **No first-log approval queue**: every signed-in user publishes daily logs immediately as `'approved'`.
- Display colored role pills in **Chat** and **Admin → Team Members**: `Manager` (red), `Supervisor` (yellow/amber), `Undefined` (grey).
- Chat message deletion: everyone can delete their **own** messages; **only `Manager`** can delete other people's messages (never grant via in-app Admin Mode alone).

### Calendar, Missing Logs & Streaks
- **Today is never Missing**: `detectMissingDates` stops at **yesterday** (`< todayIso`); today always shows a **Grey** dot when unlogged (never Red). Red dots are strictly for past unlogged days (`< todayIso`).
- Personal streaks and the full-screen flapping-hen streak celebration apply **only to `Supervisor`** accounts.
- Non-Supervisors (`Manager` / `Undefined`) see **no streak banner** on Calendar; they see `All Supervisors` + individual Supervisor pills, and hovering any non-grey day in `All Supervisors` mode shows a popover with green/red dots for each Supervisor (hidden when viewing a single Supervisor).

### Daily Log, UI & Urdu RTL Polish
- Daily Log uses **plain type-only numeric inputs** with crisp borders and inline unit badges (`bags` / `birds`) — **no `-1` / `+0.5` / `+1` / `+5` stepper buttons**. Notes toggle is labeled **`Add Note`** (`نوٹ شامل کریں`).
- **8 Ordered Color-Coded Daily Log Tags**: `Normal` (green), `Illness` (red), `Medicine` (blue), `Vaccine` (purple), `Weather` (amber), `Power` (orange), `Supply` (teal), `Other` (grey) — single crisp word each (no slashes). Both `Normal` and `Other` are mutually exclusive with other tags, and selecting `Other` automatically opens the Note box.
- **Farmhouse SVG Brand Icon**: Always use the custom illustrated SVG Poultry Farmhouse icon (`public/icon.svg` and `src/components/BrandIcon.tsx` — Deep Canopy Forest sky, golden sunrise, emerald hills, cream/terracotta barn, and golden rooster weathervane) everywhere (PWA icon, favicon, Navigation Rail, AuthGate) — never plain `TPF` text badges.
- **6-tab navigation** (`Daily Log`, `Calendar`, `Register`, `Charts`, `Chat`, `Admin`) — Left Navigation Rail on desktop (`>= 900px`), 6-column Bottom Navigation Bar on mobile (`< 900px`) with zero horizontal overflow.
- Bold, prominent, quirky multi-tone `26×26px` animated SVG tab icons (`NavTabIcons.tsx`), including dynamic real local yesterday/today dates on the flying Calendar page, open/close Register book, and 8-spark Admin padlock unlock.
- Prominent, colorful, golden-bordered ringing-bell **`What's New`** pill (`UpdatesBoard.tsx`) that stacks **all unseen releases from `v1.13.0` newest-to-oldest** in a vertical scrollable modal and hides itself cleanly on close (`×`) until the next version bump.
- Pill buttons always keep `border-radius: 9999px` on hover/active/focus (zero sharp-corner focus flash).
- **Every modal/dialog** is portaled to `document.body` (`createPortal`) with a `100vw × 100dvh` darkened backdrop covering the entire viewport edge to edge.
- Admin → Firebase SDK configuration is locked inside a prominent red-bordered **Danger Zone** requiring explicit unlock + confirmation modal before saving or clearing.
- Seamless everyday Urdu RTL (`dir="rtl"`, `Noto Naskh Arabic`, `letter-spacing: 0 !important`, zero leftover English UI words).

### Exports, Analytics & Team Chat
- Unified **`Charts`** Analytics Studio (single-flock pulse + multi-flock comparison, editable time ranges, Flock Age vs. Calendar Date toggle) and clean uncluttered **`Register`** tab (with optional Opening Lump Sum row for mid-cycle flocks).
- Reliable 3-step Google Sheets API v4 export (`create` → `values:batchUpdate` → `:batchUpdate` formatting + native `addChart`), clear minimum-log guidance, per-log export on any historical day, and 1-tap Management WhatsApp Digest.
- Realtime **Team Chat** with linked logs, flocks, charts, comparisons, calendar days, and registers opening in a 100% fullscreen `ReferenceViewer`, plus FCM push notifications (`public/sw.js` + `functions/`).

### Build & Deploy Gate
- Always run `npm test`, `npm run build`, and `npm --prefix functions run build` before pushing to `Blue5j/tayyib-poultry-farms`, and verify the `Deploy to GitHub Pages` workflow succeeds.
