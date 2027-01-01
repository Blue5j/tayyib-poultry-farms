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
