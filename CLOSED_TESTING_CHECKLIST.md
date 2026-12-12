# Closed testing fixes

Source changes are in place for all 21 items. These boxes track acceptance on an installed Android build and can be checked as each item passes.

- [ ] **01 · Arabic script onboarding.** Selecting either script lets the user continue. The chosen script survives onboarding completion.
- [ ] **02 · Why are you here?** On fresh onboarding, all choices start unchecked. Next stays disabled until at least one choice is selected and disables again when the last choice is cleared. Apply the requirement to swipe navigation too.
- [ ] **03 · Urdu App Guide.** Changing the app language to Urdu switches the guide instructions, buttons, and text direction to Urdu. Switching back restores English.
- [ ] **04 · Walkthrough timing.** Show each coachmark within about 1–1.5 seconds after its screen is ready. Give users time to read it and continue at their own pace.
- [ ] **05 · Prayer prompts.** Use the app's first local use date as the earliest eligible date. On the next local day, ask about unmarked prayers from that first day. Verify behavior across midnight and after an app update.
- [ ] **06 · Letter editor scrolling.** Keep the caret and active line visible while writing a long letter with the keyboard and formatting toolbar open. Verify typing at the end and editing an earlier paragraph.
- [ ] **07 · Past letters.** Tapping a letter row opens that specific letter. Verify that its Edit action still opens the corresponding letter for editing.
- [ ] **08 · Profile photo editing.** Let the user crop and zoom the selected photo and preview the result before Apply and Save. Cancelling keeps the existing photo.
- [ ] **09 · Tasbeeh History header.** Extend the header background behind the status bar. Keep the time, Wi-Fi, and battery visible and the header controls below the system inset.
- [ ] **10 · Scope Quran text size.** Quran reading size changes affect the Quran reader. Daily Ayat, Azkar text, and the opening Azkar verse retain their own sizes.
- [ ] **11 · Azkar reading settings.** Add an Azkar reading settings control with separate values for Quran and Azkar, scoped to the signed-in account. Keep the opening Azkar verse at its default size. Test switching accounts on the same phone.
- [ ] **12 · Tasbeeh completion.** On reaching the target, show one inline completion state with Start New Round. Remove the duplicate delayed completion pop-up and verify the round is counted once.
- [ ] **13 · Walkthrough animation.** Fade in the walkthrough after the target is visible and measured. Check for flicker and misplaced highlights during screen transitions.
- [ ] **14 · Quran reader headers.** Center Surah and Parah names on the screen. Reduce visual spacing between the preferences, save, and favourite icons while keeping each control tappable. Verify long names on narrow screens.
- [ ] **15 · Daily Ayat alignment.** Center the English translation, including wrapped lines.
- [ ] **16 · Monthly log.** Freeze the Habit/Salah column during horizontal scrolling. Keep its rows aligned with the date grid during vertical scrolling.
- [ ] **17 · Android system navigation.** Extend backgrounds to the screen edge and place buttons, tabs, and scroll content inside the system insets. Verify both gesture and three-button navigation, including with the keyboard open.
- [ ] **18 · Unsaved letter recovery.** Persist the active draft locally per account and letter. Resume it after backgrounding, force-stop, or relaunch, restoring the editor position where possible. Verify recovery for a new letter and edits to a saved letter.
- [ ] **19 · Automatic backend sync.** Sync letters and other existing backend-backed data automatically when online and retry pending updates on reconnect. Keep the existing Tap to retry notification text for offline letter saves. Verify local persistence, reconnection, and duplicate-free retries.
- [ ] **20 · Notifications.** Show Unread Alerts, All / History, and Reminder Schedule. Reading an alert removes it from Unread and keeps it in History. Verify the existing Reminder Schedule flow.
- [ ] **21 · Qibla consistency.** Compare the calculated Qibla bearing and live compass heading independently on two phones at the same coordinates. Check true-north heading, sensor accuracy, calibration, and device tilt. Give feedback when heading accuracy is low and verify both phones outdoors or away from magnetic interference.

## Expo Go follow-up

- [ ] Compare the Qaza and Home walkthrough delay on first visit. Qaza should show while cloud data is still loading.
- [ ] Check that the smaller Arabic text-size buttons in Azkar remain easy to tap.
- [ ] Type a long letter with the keyboard and formatting toolbar visible. The caret should stay above the toolbar, including after reopening a toolbar panel.
- [ ] Check the status-bar background on New Letter, Tasbeeh Add Recitation, and App Guide. Verify the corrected Urdu Qaza description.
- [ ] Check that the Quran reader actions are closer together. In a Surah and a Juz, start a vertical swipe on the Reading Settings header, a font option, and a display toggle. Check that each swipe scrolls the sheet and that taps still set the intended option. Verify that Azkar reading settings also scroll to the last option.
- [ ] Compare Qibla readings on two phones using the Play build. The Expo Go test is pending.
