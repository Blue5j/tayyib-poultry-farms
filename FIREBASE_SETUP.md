# Firebase & Google Sheets Setup Guide

Tayyib Poultry Farms works out of the box in **Local / Offline Demo Mode** (persisting to browser `localStorage`). To enable live multi-device cloud sync across Ashraf's Android phone and Numan's devices plus direct **Google Sheets Export**, follow these steps.

## 1. Create a Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (e.g., `tayyib-poultry-farms`).
2. Add a **Web App** (`</>`) and copy the `firebaseConfig` object (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).

## 2. Enable Google Authentication
1. In Firebase Console → **Authentication** → **Sign-in method**.
2. Enable **Google** sign-in.
3. Add your GitHub Pages domain (`blue5j.github.io`) under **Authentication → Settings → Authorized domains**.

## 3. Enable Cloud Firestore & Deploy Security Rules
1. In Firebase Console → **Firestore Database** → Create database (select a nearby region such as `asia-south1`).
2. Deploy `firestore.rules` from this repository:
   ```bash
   firebase login
   firebase use tayyib-poultry-farms
   firebase deploy --only firestore:rules
   ```

## 4. Enable Google Sheets API (for Direct Google Sheets Export)
1. Open [Google Cloud Console](https://console.cloud.google.com/) for the same Firebase project.
2. Go to **APIs & Services → Library** and enable **Google Sheets API**.
3. In **OAuth consent screen**, ensure the `https://www.googleapis.com/auth/spreadsheets` scope is permitted for your users.

## 5. Connect the Web App (2 Options)

### Option A: Build-Time GitHub Repository Variables (Recommended)
In your GitHub repo (`Blue5j/tayyib-poultry-farms`) → **Settings → Secrets and variables → Actions → Variables**, add:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

Push to `main` (or trigger the **Deploy to GitHub Pages** workflow).

### Option B: In-App Admin Configuration
1. Open the app, unlock **Admin Mode**, and open the **Admin** tab.
2. Paste your Firebase Web App fields under **Firebase Cloud Sync Configuration** and click **Save Firebase Config**.

---

## 6. Chat & Push Notifications (FCM + Cloud Functions)

Team Chat works immediately via Firestore (and localStorage in demo mode), and delivers browser notifications while the tab is open in the background. To enable **background push notifications when the app is closed** via Firebase Cloud Messaging (FCM):

1. **Confirm Authorized Domain:**
   - In Firebase Console → **Authentication → Settings → Authorized domains**, ensure `blue5j.github.io` is listed.
2. **Confirm Cloud Messaging API (V1) is Enabled:**
   - In Firebase Console → **Project Settings → Cloud Messaging**, verify **Firebase Cloud Messaging API (V1)** is enabled.
3. **Generate a Web Push VAPID Key Pair:**
   - Under **Project Settings → Cloud Messaging → Web configuration → Web Push certificates**, click **Generate key pair**.
   - Copy the generated public key, unlock **Admin Mode** in the web app, open **Admin → Push Notifications (FCM)**, paste it into **FCM Web Push VAPID Key**, and click **Save VAPID Key** (no redeploy needed).
4. **Upgrade to Blaze Plan (Required for Cloud Functions):**
   - In Firebase Console → **Usage and billing**, upgrade the project to the pay-as-you-go **Blaze** plan (small farm chat usage stays well within the free tier).
5. **Deploy Cloud Functions & Firestore Rules:**
   ```bash
   npm --prefix functions install
   firebase login
   firebase use tayyib-poultry-farms
   firebase deploy --only functions,firestore:rules
   ```
6. **Enable on Devices:**
   - Open the **Chat** tab on Ashraf's Android phone and Numan's browser and tap **Enable push notifications**.

