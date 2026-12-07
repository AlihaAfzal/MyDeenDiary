# Project Context & Agent Memory

## 1. Working Style & Strict Rules
- **Tone & Formatting:** Clear, concise, direct responses. Use ZERO emojis and ZERO em-dashes in UI text, code comments, or agent replies.
- **Quota Efficiency:** Keep changes surgical and focused on the requested files only. Do not scan unrelated directories or refactor working screens unless asked. Do not ask the agent to do broad full-repo sweeps unless necessary.
- **Git & Environment Workflow:** Keep changes local (`git add .` and `git commit -m "..."`), do NOT push to remote Git unless explicitly requested.

## 2. App Overview & Tech Stack
- **App Name:** My Deen Diary
- **Purpose:** Spiritual wellness, daily prayer/Qaza tracking, Quran/Azkar reading, Tasbih, Qibla, and habit/progress reflection app.
- **Frontend:** React Native with Expo (`frontend-mobile/`)
- **Backend & Hosting:** Backend API (`backend-api/`) hosted on Render
- **Build & Testing:** EAS CLI (`eas build -p android --profile development` and `eas build -p android --profile preview`), Expo dev client (`npx expo start --dev-client -c`)

## 3. Completed Milestones & Locked Decisions
- **Quran Reader & Azkar:** Full-width Mushaf format with Indo-Pak and Madani Uthmani script support, streamlined Quran fonts, continuous Juz mode with inline Surah separators, and unified Azkar daily Surahs routing into `SurahReaderScreen`.
- **Qaza & Progress:** Filtered Qaza statistics (`calculateQazaStats`) ignoring timely daily prayers, Qaza-to-Monthly Log sync baseline, local guest fallback data clearing on sign-out (`clearSessionOnSignOut`), and cleaned Progress screen zero states.
- **Onboarding & Core UI:** Pre-auth bilingual onboarding, flat Settings UI with clean subtitle text, Tasbih header polish, Qibla header alignment, and notification center unread sync.
- **Backend Connection & Auth API:** Render backend URL, timeout handling, and error handling are working properly and should NOT be changed unless a specific bug is proven.
- **Prayer Log & Loading:** Alerts and previous-day check-in use their exact prayer date for Monthly Log updates. Monthly Log reads cached data first while remote data refreshes. The dashboard now reads today's locally saved prayer checks before its profile network request and shows a brief loading state until they are ready. Prayer times can show cached or local results before a background refresh. Qaza sync remains connected to missed prayers and must be regression tested on a device.
- **Notifications & Time Picking:** Android notification channels no longer request a custom file named `default`. Prayer alert rescheduling now runs sequentially and removes all pending prayer alert duplicates before adding the next set; notification titles no longer include "Adhan". Reminder time controls use a consistent clock picker, and reminder schedule controls support editing. Soft tap audio was raised for audibility.
- **Evening Azkar Reminder:** The default follows the selected location's calculated Asr time plus 15 minutes, using date-specific reminders for a rolling 30-day window refreshed when the app starts. Settings and onboarding location or calculation changes refresh it. User-selected fixed times stay fixed; the Settings editor can restore the Asr-based default.
- **Auth, Walkthrough & UI:** Login and Sign Up remain centered until the keyboard opens, then allow scrolling. Walkthroughs are scoped to first visits and now cover Azkar categories, Letters to Allah, and Qibla with refined targets, arrows, and tooltip styling. Tasbih, Quran, Azkar recitation, Settings, and Letters to Allah received requested UI refinements without intended backend changes.
- **Quran Data Integrity:** Replaced all 6,236 Arabic reader verses with the verified Tanzil Uthmani text after finding truncated words, including Abasa 80:3. Kept the original Tanzil download and its notice at `frontend-mobile/assets/Quran/tanzil-uthmani.txt`. Removed Arabic character rewriting at load and display time. Daily ayahs, daily Surah copies, Azkar Surah recitation, Ayat al-Kursi, and saved bookmark text now use the verified verses. Run `node frontend-mobile/scripts/verifyQuranText.cjs` to check exact Arabic text across those copies. Existing translations and reader mode settings were preserved.
- **Preview UI:** Refined the prayer alerts, Azkar, daily Surah, and prayer timing views. Reduced the home Azkar cards, adjusted walkthrough target sizing and tooltip color, and updated the Android adaptive icon and welcome screen alignment.
- **Project Documentation:** Updated the root README to reflect the current app, development workflow, and Android preview build.
- **Walkthroughs:** Letters to Allah uses a centered card without a header highlight. The Surah reader has settings and Save Bookmark steps again. The settings highlight waits for the modal to settle before measuring; Save Bookmark remains the second step as in the earlier working version.
- **Letters and Passwords:** Deleting a Letter to Allah requests removal of its synced reflection text, with offline retries. Password recovery requests a Firebase Authentication email reset link through the backend, without Resend. Settings verifies the current password before updating Firebase. Sign Up, Login, and Settings accept passwords from 6 to 12 characters and stop input after 12 characters. Firebase handles new passwords on its hosted reset page. The privacy draft reflects the email link flow.
- **Azkar Arabic Font:** Azkar recitation text uses the shared Arabic font preference, whose default is the same Indo-Pak font as the Quran reader. Removed the stale Amiri fallback from its recitation text style.
- **Arabic Text Size:** The shared Arabic text size now defaults to 24, matching the Quran reader. The Arabic font settings reset action restores 24. Saved user font sizes remain in effect.
- **Azkar Display Defaults:** Transliteration and translation start hidden on Azkar recitation cards and remain available through the display option toggles. When shown, translation uses a light green treatment in both themes; references remain visible.
- **Tasbih Recitation Entry:** The top-right plus opens a dedicated full-screen Add Recitation form, while Change opens only the selection list. English input and placeholder text use the app's shared English font; typed Arabic script uses the selected Arabic font. Existing save and counter selection behavior is preserved.
- **Tasbih History:** A fifth control after Reset opens a local, user-scoped session history. Positive counts are saved when switching recitations, resetting, or starting the next round. History shows the recitation, date, count, and target, with a filter for each recitation. Existing counter behavior stays the same. Device verification is pending.
- **Tasbih Preset Text:** Restored the six predefined Arabic recitation labels after finding broken encoding in their source strings. Saved current, recent, and history preset selections use the corrected text when loaded; custom recitations are unchanged. Expo Go verification is pending.
- **Quran Tab Theme:** The Quran overview now restores the shared tab bar background, border, and safe-area spacing after search instead of clearing its tab style to the navigator's white default. Dark-mode device verification is pending.
- **Support Contact:** Profile and the privacy policy show `mydeendiary.app@gmail.com` as the contact address.

## 4. Known Issues & Remaining Tasks (In Priority Order)
1. **Logo Replacement:** Await the user's sample image, then create and replace the launcher/adaptive icon, splash image, and in-app welcome logo. `frontend-mobile/app.json` references `assets/logo.png` and `assets/adaptive-icon-v2.png`; `frontend-mobile/screens/SplashScreen.tsx` also uses `assets/logo.png`. No logo assets were changed in this update.
2. **Android Device Verification:** Install a future preview APK and check exact-date prayer updates in Monthly Log, missed-prayer Qaza sync, notification sound logs, auth keyboard scrolling, reminder clock picker, walkthrough alignment, the launcher icon, and Tasbih history on a real device.
3. **Quran Visual Verification:** Inspect Abasa 80:3, several other Surahs, both Arabic font choices, Card and Mushaf modes, daily ayahs, Azkar Surah cards, and saved bookmarks. The automated Quran source check and TypeScript check pass; Android rendering still needs device verification.
4. **Password Recovery Verification:** The user configured Firebase Authentication with a 12-character maximum password policy. The Firebase reset link flow and 6 to 12 character app rule have been pushed to GitHub. Confirm Render deploys the updated backend, then test reset email delivery, the hosted reset page, reset login, and Settings password change. Existing accounts with passwords longer than 12 characters will need a reset before they can sign in through the app. No Resend key or purchased domain is needed.
5. **Preview APK Build:** The most recent preview build was started from commit `baff61b`: https://expo.dev/accounts/alihaafzal/projects/my-deen-diary/builds/7431e7ae-ea4e-49a6-9b45-6df5a0f77c8c. It predates later walkthrough, password, Azkar, notification, dashboard, reminder, and Tasbih changes. No new APK build was started for this update. Recent local commits, including Tasbih history, have not been pushed.

## 5. Files & Folders Map (Quick Reference)
- `frontend-mobile/`: Main Expo mobile app source code
- `backend-api/`: Backend service hosted on Render
- `PROJECT_MEMORY.md`: Project handoff memory file at root
