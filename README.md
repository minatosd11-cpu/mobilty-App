# ALIGN

Gamified posture and mobility app (personal use). Built with Expo (React Native).

The master spec is "ALIGN — Posture & Mobility App Build Prompt" in the project files.

## Put it on an Android phone

1. Open the repository's **Actions** tab, then the newest green **Android app** run.
2. Under **Artifacts**, download `ALIGN-android-app` and unzip it.
3. Open `ALIGN.apk` on the phone and allow the install when Android asks.

A newer APK installs over the old one and keeps your data. Uninstalling deletes your data.

## Run it from a computer (Android or iPhone)

1. Install **Expo Go** from the App Store or Play Store.
2. On a computer with Node 22.18+:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code with your phone camera (iOS) or Expo Go (Android).

## What is inside

- Safety questions, red-flag lock, pain log and the 24-hour rule in every session.
- Six programs with 46 animated exercises (`src/content/*.json`; the figure is drawn by `src/anim`).
- Daily quest, XP, ranks, streak shields, dungeons, bosses, job change, skills, looks, New Game+ (`src/game`).
- Measurements, charts, before/after slider and on-device body tracking (`src/measure`, `src/pose`).
- Everything is stored on the phone. There is no account and no server.

> ALIGN is a fitness and education tool, not a medical device or diagnosis.

## Checks

```bash
npm run typecheck     # TypeScript
npm test              # safety, game, plan and measurement rules
npm run preview:web   # browser copy in web-preview/
```

Every pull request also builds the APK and walks through it on an Android emulator (`.maestro/`).
