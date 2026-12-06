---
permalink: /privacy-policy/
---

# Privacy Policy for My Deen Diary

Last updated: December 6, 2026

My Deen Diary is an Islamic companion app for prayer tracking, Quran reading, Azkar, Qaza records, reminders, Qibla direction, and personal reflections. This policy describes the data the current app handles and why.

## Information you provide

- **Account and profile:** When you sign up or sign in, the app sends your email address and password to its backend for authentication. The backend uses Firebase Authentication to create and verify accounts. Your name, email address, and account creation date are stored in the backend's Firebase database. The app also keeps your email address and some profile information on your device to maintain your session and show your profile.
- **Prayer and activity records:** Prayer statuses, daily check-ins, Monthly Log entries, Qaza counts, and some progress or habit information are saved on your device and can be sent to the backend for account syncing. These records are associated with your email address and dates.
- **Letters to Allah and reflections:** Text you write in Letters to Allah is stored on your device. When you are signed in, the app also sends saved reflection text to the backend, where it is stored with your account and date. A selected mood and other letter details may remain in local storage. Treat these entries as personal data.
- **Profile photo:** If you choose a photo, the app asks for access to your device's photo library and stores a reference to the selected image on your device. The current backend does not upload profile photos.

## Location and device permissions

If you enable automatic location, the app requests foreground location access to calculate prayer times and Qibla direction. It may use your device's location and reverse geocoding services to show a city or area name. You can choose a city manually instead. The app stores your location preference or selected city on your device. The current app does not send your precise coordinates to the My Deen Diary backend.

The app requests notification permission to show prayer, Azkar, and check-in reminders. Reminder settings and notification history are stored on your device, and reminders are scheduled through the device's notification system. You can change notification permission in your device settings.

If you choose to save a monthly summary image, the app may request access to save it to your photo library. If you choose to share a report, the app passes the generated file to your device's share menu. The destination you select then handles that file under its own terms.

## How information is used and stored

We use account information to create and access your account, display your profile, and support password recovery. If password recovery email delivery is configured, a verification code is sent to your account email address through Resend. The code expires after 15 minutes. We use prayer, Qaza, and reflection records to show your history and sync supported records between app sessions. We use location information to calculate prayer times and Qibla direction. We use notification settings to schedule reminders you enable.

The app stores some information locally using device storage. Its backend is hosted on Render and uses Firebase Authentication and Cloud Firestore for account and synced records. Data sent to the production backend uses HTTPS. Device storage, operating system backups, and data processed by Render, Google Firebase, and device services are subject to those providers' systems and settings. The current code does not include an advertising or analytics SDK.

## Retention and deletion

Local information remains on your device until you remove it in the app, clear app data, uninstall the app, or delete your account, depending on the data type. Synced account records remain in the backend until they are deleted through the app's account deletion flow. That flow requests deletion of the Firebase Authentication account and the backend's profile, Qaza, verification code, and daily tracking records. It also clears several account records stored on the device.

Deleting an individual Letter to Allah removes it from the device and requests deletion of its synced reflection text from the backend. If the device is offline or that request fails, the app keeps the deletion pending and retries when you next open Letters to Allah. The current code does not define an automatic retention period for other synced records.

## Your choices

You can choose a manual city instead of using location access, deny or disable notifications, remove a local profile photo, and delete your account from the Profile screen. You can also control app permissions in your device settings. Account deletion is intended to remove the associated backend records listed above. If a deletion request fails, contact us using the privacy contact below.

## Contact and changes

For privacy questions or help with data deletion, contact **[add a working privacy contact email before publishing]**. We may update this policy if the app's data practices change. The date at the top shows when this draft was last updated.
