# HQ: Our Quran Reader (React Native rebuild spec)

Our own app, built from scratch, with features inspired by
**Holy Quran (16 Lines per page) v3.5**, `com.fanzetech.holyquran`, by Fanzetech.
None of the original app's code, page images, icons or artwork is reused.

## 1. What the original app is (findings)

| Area | Finding |
|---|---|
| Stack | Native Android (Java/Kotlin, AndroidX). Not Flutter or React Native. minSdk 23, targetSdk 36 |
| Size | 67 MB, of which about 60 MB is page images |
| Content | 551 pages (cover + 550) of the **16-line IndoPak / Nastaliq mushaf**, stored as PNG images with the header removed (`assets/pdata/*.qpg`) so they can't be opened directly |
| Backend | None of its own. Fully offline. Firebase Analytics, Crashlytics, Remote Config (forced-update messages), Dynamic Links |
| Ads | Google AdMob, plus its own "local ads" for the developer's other apps |
| Storage | SQLite (bookmarks) and SharedPreferences (settings, last page) |
| Page turn | Custom view (`PageController`, about 1,000 lines) that draws a realistic page-curl effect and recolours pages with `ColorMatrix` |

### Screens
1. **Splash.** Sets up the database on first launch and adds default bookmarks.
2. **Intro.** Swipeable feature tour (skippable, can be reopened from the menu).
3. **Home.** Six buttons: Resume, Juz Index, Surah Index, Go to Page, Bookmarks, Settings. The menu has Help, Introduction, Privacy, Rate and Share.
4. **Quran viewer.** Full-screen page, right-to-left page turning with a curl effect, current page remembered for Resume, a page-settings popup, add-bookmark.
5. **Surah index.** 114 surahs: Arabic and English name, meaning, ayat count, rukus, Meccan or Medinan, Egyptian chronological order, start page. Long-press shows an info dialog.
6. **Juz index.** 30 juz: Arabic and English names, start page, surah range. Long-press shows info.
7. **Go to page.** Number input, 1–551.
8. **Bookmarks.** List, open, delete. Default bookmarks: Ya-Sin, Ar-Rahman, Al-Waqi'ah, Al-Kahf, Al-Muzzammil, Al-Qalam, Bani-Israel, Maryam.
9. **New bookmark.** Bookmark by page, surah or juz, with a custom title.
10. **Settings.** Night mode, page presets (5 colour themes), custom font colour (Brown, Blue, Green, Red, Purple), page overlay (tint colour and strength), custom brightness (slider), sound effect on page turn, restore defaults.
11. **Help / Privacy.** Static pages.

## 2. Our version (React Native)

### Stack
| Concern | Choice |
|---|---|
| Framework | **Expo** (React Native, TypeScript), code in `HQ/APPCODE` |
| Navigation | Expo Router (file-based) |
| Page swiping | `react-native-pager-view` (RTL, native swipe). A page-curl effect is a later phase, using `react-native-reanimated` and Skia |
| Rendering pages | Text-based mushaf (see §3), rendered with `react-native-skia` or `Text` using a Nastaliq font |
| Storage | `expo-sqlite` for bookmarks, `@react-native-async-storage/async-storage` for settings and last page |
| Brightness | `expo-brightness` |
| Keep awake | `expo-keep-awake` while reading |
| Sound | `expo-audio`, with our own page-turn sound |
| Ads / analytics | **None** (it's for you) |

### Features (MVP, in build order)
1. Home screen with Resume, Surah, Juz, Go to Page, Bookmarks, Settings
2. Reader: 16-line pages, swipe right-to-left, remembers last page, tap to show or hide the toolbar
3. Surah and Juz indexes with an info sheet on long-press
4. Go to page
5. Bookmarks: add (page, surah or juz, with a title), list, open, delete, plus defaults
6. Settings: night mode, 5 colour presets, font colour, overlay tint, brightness, page sound, reset
7. Intro carousel on first launch

### Later
- Realistic page-curl animation
- Search by surah or ayah
- Audio recitation
- Tafsir and translation

## 3. Content: where our Quran pages come from

We **don't** use the original app's page images. They're the developer's (or their publisher's) property. Options:

1. **Text-based 16-line IndoPak layout (recommended).** The Quranic Universal Library (QUL, by Tarteel) publishes free mushaf layout data (which words go on which line of which page) and IndoPak Nastaliq fonts. This gives sharp text at any size, real night mode and colour themes, and an app much smaller than 67 MB. *Check the licence of each QUL resource before we bundle it.*
2. **Licensed page images.** Buy or obtain permission for scans of a 16-line mushaf (for example from the publisher).
3. **Quran text only.** Use Tanzil's verified Uthmani or IndoPak text (free with attribution, and the text must stay unchanged) with our own line layout. That's simplest, but it won't match the 16-line page breaks.

Surah and juz metadata (names, ayah counts, Meccan or Medinan, revelation order, juz boundaries) is public reference data (for example Tanzil's `quran-data`). Page numbers come from whichever layout we pick in step 1.

## 4. Folder layout

```
HQ/
  Holy+Quran+...apk   original APK (reference only)
  analysis/           apktool + jadx output (reference only, don't copy into the app)
  SPEC.md             this file
  qul-data/           QUL downloads: 16-line layout, IndoPak script, font, surah names
  tools/build_data.py turns qul-data into APPCODE/src/data/*.json
  tools/make_page_sound.py synthesises assets/sounds/page-turn.wav (our own sound)
  tools/js/           measure-lines.ts (line widths via HarfBuzz, run after build_data.py)
                      probe-spaces.ts (the Quran font's space width, used to justify lines: SPACE_EM)
                      make-calligraphy.ts (cover title -> centred vector outlines, src/lib/calligraphy.ts)
                      make-icons.ts (emblem + title -> app icon and splash PNGs; run after make-calligraphy.ts)
  APPCODE/            our React Native (Expo) app
```

Rebuild the bundled data after changing qul-data:
`python -I -X utf8 HQ/tools/build_data.py HQ/qul-data HQ/APPCODE/src/data`
