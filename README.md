# My Deen Diary

My Deen Diary is an Android focused Islamic companion for prayer tracking, Quran reading, Azkar, Qaza records, and personal reflection. The mobile app is built with React Native and Expo. Its FastAPI backend is hosted on Render and stores account data through Firebase.

## What the app includes

- Daily prayer tracking, previous day check-in, and a Monthly Log tied to the exact prayer date. Missed prayers feed the Qaza record.
- Prayer times calculated for the selected location, with a separate city preview in Prayer Timings. Prayer and Azkar alerts can be configured per prayer or reminder.
- Quran reading in Card and Mushaf modes, Surah and Juz navigation, Arabic font choices, translations, bookmarks, and daily ayahs.
- Morning, evening, post Salah, and before sleep Azkar with recitation counters, progress, optional transliteration and translation, and daily Surah links.
- Tasbih counting, Qibla Finder, Letters to Allah, custom routines, progress views, and monthly report export.
- English and Urdu interfaces, theme options, contextual first visit walkthroughs, and Android clock style reminder time selection.

The Arabic Quran reader data contains 6,236 verses checked against the retained [Tanzil Uthmani source](https://tanzil.net/). The source text and its notice are in `frontend-mobile/assets/Quran/tanzil-uthmani.txt`. Run the local integrity check after changing Quran data:

```powershell
node frontend-mobile/scripts/verifyQuranText.cjs
```

## Project layout

| Path | Purpose |
| --- | --- |
| `frontend-mobile/` | Expo mobile app, local Quran and Azkar data, and EAS profiles |
| `backend-api/` | FastAPI endpoints for account and synced app data |
| `PROJECT_MEMORY.md` | Project decisions, completed work, and remaining verification |

## Development

The mobile app uses `https://mydeendiary.onrender.com` by default. You do not need to run the backend locally to test against the hosted service. `EXPO_PUBLIC_API_URL` can override that URL for local backend development.

Install the mobile dependencies, then start Metro for an installed Android development build:

```powershell
cd frontend-mobile
npm.cmd install
npx.cmd expo start --dev-client -c
```

For local backend work, install the Python packages from `backend-api/requirements.txt` and provide Firebase credentials through the ignored `backend-api/firebase-key.json` file or the `FIREBASE_CREDENTIALS` environment variable. Do not commit credentials. The backend can then be started from `backend-api/` with:

```powershell
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

## Android builds

The `development` and `preview` EAS profiles both produce installable APKs. The preview profile is the standalone build for evaluation:

```powershell
cd frontend-mobile
eas.cmd build -p android --profile preview
```

The Android launcher icon uses a separate adaptive foreground in `frontend-mobile/assets/adaptive-icon-v2.png` with a warm cream background. The splash screen retains the full logo.

## Verification

Before distributing a preview APK, check the walkthrough highlights and arrow placement, Quran Arabic rendering in both font choices, exact date prayer updates and Qaza sync, notifications, and the launcher icon on a physical Android device. Run TypeScript and Quran source checks locally:

```powershell
cd frontend-mobile
node node_modules/typescript/bin/tsc --noEmit --pretty false -p tsconfig.json
cd ..
node frontend-mobile/scripts/verifyQuranText.cjs
```
