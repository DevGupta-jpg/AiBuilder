# AI Video Studio — Beginner Setup & Deployment Guide

This guide explains how to run **AI Video Studio** locally, connect your free **Firebase** project, and add optional free API keys.

---

## 1. Run Locally Right Now (No Keys Needed!)

The app already works out of the box using:
- **FFmpeg** (local MP4 rendering + background music synthesis)
- **Edge Neural TTS** (`edge-tts` Python package for Hindi & English Male/Female voices)
- **Pollinations.ai** (free AI scene images, with local FFmpeg gradient fallback)
- **Smart Script Fallback** (until you add a free Gemini API key)

To start the app:
```powershell
npm run dev
```
Then open `http://localhost:3000` in your browser.

---

## 2. Connect Firebase (Free Spark Plan)

1. Go to [Firebase Console](https://console.firebase.google.com/) and click **Create a project**.
2. **Enable Authentication**:
   - Open **Build -> Authentication -> Sign-in method**.
   - Enable **Email/Password** and **Google**.
3. **Enable Cloud Firestore**:
   - Open **Build -> Firestore Database -> Create database** (Start in production mode).
   - Copy the rules from [`firestore.rules`](./firestore.rules) into the **Rules** tab and publish.
4. **Enable Firebase Storage**:
   - Open **Build -> Storage -> Get started**.
   - Copy the rules from [`storage.rules`](./storage.rules) into the **Rules** tab and publish.
5. **Get Web App Keys (Client)**:
   - Go to **Project Settings (gear icon) -> General -> Your apps -> Add Web App (`</>`)**.
   - Copy the `firebaseConfig` values into `.env.local` (see `.env.example`):
     - `NEXT_PUBLIC_FIREBASE_API_KEY`
     - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
     - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
     - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
     - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
     - `NEXT_PUBLIC_FIREBASE_APP_ID`
6. **Get Service Account Key (Server)**:
   - Go to **Project Settings -> Service accounts -> Generate new private key**.
   - Copy `project_id`, `client_email`, and `private_key` into `.env.local`:
     - `FIREBASE_PROJECT_ID`
     - `FIREBASE_CLIENT_EMAIL`
     - `FIREBASE_PRIVATE_KEY`
     - `FIREBASE_STORAGE_BUCKET`

---

## 3. Optional Free AI & Stock Media Keys

Copy `.env.example` to `.env.local` and add:

1. **Free Google Gemini API Key** (for smarter AI scripts & scene planning):
   - Visit [Google AI Studio](https://aistudio.google.com/apikey) and click **Create API Key** (free tier).
   - Set `GEMINI_API_KEY=your_key_here` in `.env.local`.
2. **Free Pexels API Key** (for real stock photography):
   - Visit [Pexels API](https://www.pexels.com/api/) and request a free API key.
   - Set `PEXELS_API_KEY=your_key_here` in `.env.local`.

> **Security:** Never put `GEMINI_API_KEY`, `PEXELS_API_KEY`, or `FIREBASE_PRIVATE_KEY` in any `NEXT_PUBLIC_*` variable. They stay strictly on the server.

---

## 4. Deployment Notes

Because this platform runs **FFmpeg** and **Python `edge-tts`** on the server to render real MP4 videos:
- Deploy to a container/VM host that supports Node.js + FFmpeg + Python (e.g., **Railway**, **Render**, **Fly.io**, or a **VPS**).
- Always keep your `.env.local` secrets configured in your host's Environment Variables dashboard.
- Strictly enforce the **1s to 60s** duration limit (already enforced in UI, API Zod validation, FFmpeg `-t 60`, and `ffprobe` post-render check).
