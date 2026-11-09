# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Holy Quran" (Holy Quran · 16 Lines · Double Tracker, by SulTech; its display name is just "Holy Quran", and the short form "16DT" is never shown to users, only the full words): an offline 16-line IndoPak (Taj/Hafizi) mushaf reader in Expo / React Native, written clean-room. It was inspired by the Play Store app `com.fanzetech.holyquran`, whose APK sits in this folder (git-ignored) for reference only. Never copy its code, page images, icons or artwork into the app. The selling point is the **Double Tracker**: a Daily place (khatm progress through all 548 pages) and a separate Extra place, so reading an extra surah never moves the daily place.

The git repository is `HQ/`. The app is `HQ/APPCODE/`; the offline data and asset generators are `HQ/tools/`. `HQ/SPEC.md` is the original plan and is partly out of date: there is no pager-view, Skia, SQLite or colour presets.

## Commands

Run these from `HQ/APPCODE`. There are no tests; `tsc` and lint must both be clean before work is done.

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
npx expo install <pkg>          # never plain npm install: picks SDK-58-compatible versions
npx expo start --port 8090      # dev server for Expo Go (see the Phone testing section)
npx expo start --web            # browser preview; check it at phone size (375x812), never desktop width
npx eas-cli@latest build -p android --profile preview --non-interactive --no-wait   # release APK (EAS cloud)
```

`eas.json` profiles: `preview` builds an installable APK, `production` builds an app bundle with an auto-incremented versionCode. The signing keystore lives on the Expo account (`siberkoza`).

The data and asset generators run from `HQ/tools`. Data is built in order: `build_data.py`, then `measure-lines.ts`, then `measure-band.ts`.

```bash
python -I -X utf8 tools/build_data.py qul-data APPCODE/src/data   # QUL downloads -> pages.json, meta.json
node tools/js/measure-lines.ts     # HarfBuzz width of every ayah line (line[4], in ems)
node tools/js/measure-band.ts      # surah band labels + ruku counts -> meta.json (surah.band, bismillahEms)
node tools/js/probe-spaces.ts      # font space width (SPACE_EM); probe-metrics.ts: vertical metrics
node tools/js/make-calligraphy.ts  # cover title -> vector outlines (src/lib/calligraphy.ts)
python tools/make_page_sound.py    # synthesises assets/sounds/page-turn.wav
```

`build_data.py` rewrites `meta.json`, so always rerun `measure-band.ts` after it. The app icons (launcher icon, adaptive icon layers, favicon, store icons) come from `python -I tools/make_app_icons.py`: the green book (`store/book-isolated.png`), 620 px tall on a 1024 px ivory canvas. The splash in `APPCODE/assets/images` was copied from `HQ/store`. `tools/js/make-icons.ts` would overwrite all of them, so don't rerun it.

## Expo rules (from APPCODE/AGENTS.md)

- **Expo SDK 58 is pinned** to match the user's Expo Go on the Play Store (it auto-updates, and an older SDK then won't open in it: the app moved from 57 to 58 in November 2026). Expo APIs change every SDK, so check the versioned docs (`https://docs.expo.dev/versions/v58.0.0/`, or `https://docs.expo.dev/llms.txt`) instead of relying on memory.
- `android/` and `ios/` are generated (CNG). Configure native behaviour only in `app.json` and config plugins.
- Expo Go only has its bundled native modules. A new native library means a development build.
- **Microphone and foreground-service permissions:** `app.json` blocks the ones expo-audio adds (`blockedPermissions`). `eas init` and similar tools can write them back into `android.permissions`, so remove them when that happens.

## Architecture

**Data model.** `src/data/pages.json` holds 548 pages. Each line is `[type, centered, surah, words[], ems, juzStart]`, where type is `'a'` (ayah line), `'s'` (surah band) or `'b'` (bismillah line), and `ems` is the line's natural width measured offline with HarfBuzz and the bundled font. `meta.json` holds the surahs (with pre-measured band labels), the juz and the bismillah. `src/lib/quran.ts` is the typed access layer.

**Page rendering (`src/components/mushaf-page.tsx`).** This is the core and most delicate part.
- **One `Text` per line.** Never use one per word: about 170 views a page froze phones for seconds.
- **Justification is computed, not left to the text engine.** The font size comes from page width ÷ `BASE_EMS` and row height ÷ `LINE_EMS`. Each justified line splits its leftover width into equal word gaps:
  - **Native:** gaps are built from whole space characters at the line's size, plus one smaller-font space for the remainder. Android ignores `letterSpacing` inside Arabic script, and a larger-font space pushes glyphs out of their row.
  - **Web:** a single space widened with `letterSpacing`.
  - **Width correction:** on phones, `onTextLayout` reports each line's real width and its gaps get corrected, at most twice.
  - **Absolute positioning:** the text is positioned absolutely, spilling `ROOM` px past both sides with an explicit `maxWidth`, so rounding never wraps or clips a line.
- **Row height ≥ 1.92 em.** The font's glyphs reach from −0.70 to +1.21 em (see `probe-metrics.ts`), and Android cuts off anything taller than its row. The text-size setting can't push the font past this cap, so marks never run into the ruled lines.
- **Pause marks:** a waqf mark written after a word ("space + mark") is drawn in the gap before the next word (on Android about 0.7 em out), so that gap gets `HANG_EMS` more room, and a mark at a line's end gets room inside the frame.
- **Quarter signs:** the same gutter shows each para's الربع, النصف and الثلثة, turned to run down the margin, level with their line (just above a ruku sign that shares it). IndoPak quarters don't follow the Madani rub' al-hizb; `src/data/quarters.json` holds the 90 positions ([page, line] ×3 per juz), read off the margins of a printed 16-line Taj mushaf.
- **Ruku margin:** a gutter right of the frame shows an ع (ruku in surah above, its ayat beside, ruku in para below), level with the line where each ruku ends. `rukusOnPage` (`src/lib/quran.ts`) finds them from U+06E0 before an ayah number, plus six ruku ends written with combined glyphs; the total is 558.
- **Surah bands** are a single row:
  - **Layout:** an SVG patterned band with three cartouches. Right: the name. Middle: the bismillah. Left: Makki/Madani and the ayat count.
  - **Sizing:** the cartouches are sized from the pre-measured ems, and each label is one line in a text box wider than its cartouche.
  - **Bismillah in the band:** a `'b'` line right after a band is dropped, because the band carries it, and the page's remaining rows share its height.
  - **Al-Fatihah:** its first ayah (its bismillah) moves into the band, so it isn't shown twice.
  - **At-Tawbah:** its band shows a star, since it has no bismillah.
- **Feature pages:** pages 1, 2 and 548 (`featureLayout`) sit in a centred ornamental panel 60% of the page height, still drawn by the same line renderer.
- **Colours:** pages are strictly black and white (`src/lib/theme.ts`: `LIGHT` is #FFFFFF paper with black ink, `NIGHT` is the inverse). No tints, presets or text shadows; a shadow made the text blurry.

**Reader (`src/app/read.tsx`).**
- **List:** a horizontal `Animated.FlatList` over the pages in reverse order, `DATA[i] = 548 − i`, so you swipe right to move forward (RTL).
- **Swiping:** `snapToInterval` plus `decelerationRate="fast"` on native (`pagingEnabled` on web). The scroll position goes to a native-driver `Animated.Value`.
- **Page turn:** `src/components/curl-page.tsx` turns that value into the book-style effect. The current page lifts off while the next one is held still underneath, with an edge shadow; only translate and opacity change.
- **Which page is open:** read on `onMomentumScrollEnd` (native) or from a listener on the scroll value (web).
- **Startup:** pages build after the navigator's `transitionEnd`, with a 450 ms fallback timer.
- **Mode:** the reader runs in a `mode` (`daily` | `extra`) taken from the route params. Swiping moves only that tracker's place.

**State (`src/lib/store.tsx`).**
- **Contents:** one context holds `daily {page, khatms, startedAt}`, `extra {page}`, bookmarks and settings.
- **Persistence:** AsyncStorage key `hq:state:v2`, with migration from v1's single `lastPage`. Saves are debounced, plus a flush when the app goes to the background.
- **Which tracker moves:** only the Home "Daily" card opens the reader with `mode=daily`. Every other entry point (indexes, bookmarks, Go to page) uses `extra`.

**Shell (`src/app/_layout.tsx`).**
- **Launch:** fonts and the store load behind the splash screen.
- **Cover:** `src/components/cover.tsx`, a vector mushaf cover, then shows for exactly `COVER_MS` (3 s). The count starts once it's drawn; there's no tap-to-skip.
- **Look:** UI chrome is green with ornamental frames (`src/components/ornate-frame.tsx`). The reader pages themselves stay black and white.

## Phone testing

The user tests on a TECNO CD7 (Android 10, 720x1600) in Expo Go, and it can be reached over USB with adb (`D:\tools\platform-tools\adb.exe`). Web rendering looking right does not prove Android does: Nastaleeq clipping and letter-spacing bugs have been Android-only. So verify layout changes on the phone:

```bash
export MSYS_NO_PATHCONV=1          # Git Bash, or /sdcard paths get rewritten
adb reverse tcp:8090 tcp:8090
adb shell am force-stop host.exp.exponent
adb shell "am start -a android.intent.action.VIEW -d 'exp://127.0.0.1:8090/--/read?mode=extra&page=1' host.exp.exponent"
adb shell screencap -p /sdcard/s.png && adb pull /sdcard/s.png <scratch>/s.png
```

**Use the normal dev server, not `--no-dev`.** In production mode Expo Go kept running an old saved copy of the app, even after reloads and port changes. Before debugging a "still broken on the phone" report, confirm from a screenshot that the phone runs the current code.

## Conventions

- Commit messages are written to a file and committed with `git commit -F`. In PowerShell, avoid `Set-Content` on JSON (it adds a BOM, which breaks Expo's config parser) and avoid redirecting binary output with `>`.
- Quran text is never altered or dropped. Layout tricks may move a line (as with Al-Fatihah's band) but must keep every word and ayah marker.
