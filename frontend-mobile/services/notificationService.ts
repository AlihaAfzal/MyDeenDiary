import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { soundHapticService } from './soundHapticsService';
import { PrayerTimes } from 'adhan';
import {
    setupPrayerNotificationChannels,
    scheduleDailyPrayerAlerts,
    loadPerPrayerAlertModes,
    savePerPrayerAlertModes,
    DEFAULT_PRAYER_ALERT_MODES,
    PRAYER_CHANNEL_ADHAN,
    PRAYER_CHANNEL_TONE,
    PRAYER_CHANNEL_SILENT,
    PRAYER_CHANNEL_VIBRATE,
    PrayerNotificationAlertMode,
    PrayerKey,
    getCalculationParameters,
    resolveLocation,
} from './prayerTimeService';

export {
    setupPrayerNotificationChannels,
    scheduleDailyPrayerAlerts,
    loadPerPrayerAlertModes,
    savePerPrayerAlertModes,
    DEFAULT_PRAYER_ALERT_MODES,
    PRAYER_CHANNEL_ADHAN,
    PRAYER_CHANNEL_TONE,
    PRAYER_CHANNEL_SILENT,
    PRAYER_CHANNEL_VIBRATE,
    PrayerNotificationAlertMode,
    PrayerKey,
};

export const REMINDER_CHANNEL_ID = 'deen_diary_reminders_channel';

// Set up notification display behavior when app is in foreground
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
    }),
});

export interface NotificationItem {
    id: string;
    title: string;
    message: string;
    body?: string;
    timestamp: string;
    type: 'prayer' | 'azkar' | 'reminder' | 'system';
    read: boolean;
    isRead?: boolean;
    prayerKey?: PrayerKey;
    dateStr?: string;
    resolutionStatus?: 'pending' | 'prayed' | 'missed';
}

export interface ReminderSetting {
    id: string;
    title: string;
    subtitle: string;
    hour: number;
    minute: number;
    enabled: boolean;
    type: 'preset' | 'custom';
    notificationId?: string;
    notificationIds?: string[];
    timeMode?: 'fajr_offset' | 'asr_offset' | 'fixed';
}

// Default Azkar reminders follow the selected location's prayer times.
export const DEFAULT_REMINDERS: ReminderSetting[] = [
    {
        id: 'morning_azkar',
        title: 'Morning Azkar',
        subtitle: '30 minutes after Fajr',
        hour: 5,
        minute: 30,
        enabled: true,
        type: 'preset',
        timeMode: 'fajr_offset',
    },
    {
        id: 'evening_azkar',
        title: 'Evening Azkar',
        subtitle: '15 minutes after Asr',
        hour: 17,
        minute: 30,
        enabled: true,
        type: 'preset',
        timeMode: 'asr_offset',
    },
];

// Clean empty notifications for fresh accounts (no mock/pre-seeded alerts)
const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export async function setupNotificationChannel(): Promise<void> {
    if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
            name: 'Prayer & Azkar Reminders',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#0D5C3A',
            enableVibrate: true,
            showBadge: true,
        });
        await setupPrayerNotificationChannels();
    }
}

export async function requestNotificationPermissions(): Promise<boolean> {
    try {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
        }
        await setupNotificationChannel();
        await setupPrayerNotificationChannels();
        return finalStatus === 'granted';
    } catch {
        return false;
    }
}

const getNotificationsStorageKey = (email?: string) => `userNotifications_${email || 'guest'}`;

export async function loadNotifications(email?: string): Promise<NotificationItem[]> {
    try {
        const key = getNotificationsStorageKey(email);
        const raw = await AsyncStorage.getItem(key);
        if (raw) {
            return JSON.parse(raw);
        }
        return [];
    } catch {
        return [];
    }
}

export async function saveNotifications(items: NotificationItem[], email?: string): Promise<void> {
    const key = getNotificationsStorageKey(email);
    await AsyncStorage.setItem(key, JSON.stringify(items)).catch(() => {});
    await AsyncStorage.setItem('user_notifications_list', JSON.stringify(items)).catch(() => {});
}

export async function getUnreadNotificationCount(email?: string): Promise<number> {
    try {
        const items = await loadNotifications(email);
        return items.filter((n) => !n.read && !n.isRead).length;
    } catch {
        return 0;
    }
}

export async function markAllNotificationsAsRead(email?: string): Promise<NotificationItem[]> {
    try {
        const items = await loadNotifications(email);
        const updated = items.map((n) => ({ ...n, read: true, isRead: true }));
        await saveNotifications(updated, email);
        return updated;
    } catch {
        return [];
    }
}

export async function logPendingPrayerPrompts(
    dateStr: string,
    prayers: { key: PrayerKey; nameEn: string; nameUr: string }[],
    email?: string
): Promise<void> {
    try {
        const existing = await loadNotifications(email);
        const existingIds = new Set(existing.map((n) => n.id));
        const newItems: NotificationItem[] = [];
        const isUrdu = await isUrduAppLanguage();
        const [yyyy, mm, dd] = dateStr.split('-');
        const shortDate = dd && mm && yyyy ? `${dd}/${mm}/${yyyy.slice(-2)}` : dateStr;

        prayers.forEach((p) => {
            const id = `checkin_${dateStr}_${p.key}`;
            if (!existingIds.has(id)) {
                newItems.push({
                    id,
                    title: isUrdu ? `کیا آپ نے ${p.nameUr} کی نماز ادا کی؟` : `Did you pray ${p.nameEn}?`,
                    message: isUrdu
                        ? `${shortDate} کی غیر نشان زدہ نماز۔ اپنا ریکارڈ درست رکھنے کے لیے ادا یا قضا منتخب کریں۔`
                        : `Unmarked prayer from ${shortDate}. Tap Prayed or Missed to keep your record accurate.`,
                    timestamp: new Date().toISOString(),
                    type: 'prayer',
                    read: false,
                    isRead: false,
                    prayerKey: p.key,
                    dateStr,
                    resolutionStatus: 'pending',
                });
            }
        });

        if (newItems.length > 0) {
            await saveNotifications([...newItems, ...existing].slice(0, 50), email);
        }
    } catch {
        // Non-blocking
    }
}

export async function resolvePrayerPromptNotification(
    notificationId: string,
    status: 'prayed' | 'missed',
    email?: string
): Promise<NotificationItem[]> {
    try {
        const items = await loadNotifications(email);
        const updated = items.map((item) =>
            item.id === notificationId
                ? {
                      ...item,
                      read: true,
                      isRead: true,
                      resolutionStatus: status,
                      message:
                          status === 'prayed'
                              ? `Marked as Prayed (${item.dateStr || ''})`
                              : `Marked as Missed & synced to Qaza (${item.dateStr || ''})`,
                  }
                : item
        );
        await saveNotifications(updated, email);
        return updated;
    } catch {
        return [];
    }
}

export async function markPendingPrayerPromptsResolvedForDate(
    dateStr: string,
    email?: string
): Promise<void> {
    try {
        const items = await loadNotifications(email);
        let changed = false;
        const updated = items.map((item) => {
            if (item.dateStr === dateStr && item.resolutionStatus === 'pending') {
                changed = true;
                return {
                    ...item,
                    read: true,
                    isRead: true,
                    resolutionStatus: 'prayed' as const,
                };
            }
            return item;
        });
        if (changed) {
            await saveNotifications(updated, email);
        }
    } catch {
        // Non-blocking
    }
}

export async function getUserScopedKey(baseKey: string): Promise<string> {
    const email = (await AsyncStorage.getItem('userEmail'))?.trim().toLowerCase();
    return email ? `${baseKey}_${email}` : `${baseKey}_guest`;
}

async function isUrduAppLanguage(): Promise<boolean> {
    const lang = await AsyncStorage.getItem(await getUserScopedKey('userPref_lang'));
    return lang === 'ur';
}

export async function loadReminderSettings(): Promise<ReminderSetting[]> {
    try {
        const storageKey = await getUserScopedKey('user_reminder_settings');
        const raw = await AsyncStorage.getItem(storageKey);
        if (raw) {
            const parsed: ReminderSetting[] = JSON.parse(raw);
            // Strictly purge deprecated Fajr and Maghrib reminders if present from legacy caches
            const filtered = parsed.filter(
                (r) => r.id !== 'fajr_prayer' && r.id !== 'maghrib_prayer'
            ).map((reminder) => {
                if (reminder.id === 'morning_azkar' && !reminder.timeMode) {
                    const isOriginalDefault = reminder.hour === 5 && reminder.minute === 30;
                    return {
                        ...reminder,
                        timeMode: isOriginalDefault ? 'fajr_offset' as const : 'fixed' as const,
                        subtitle: isOriginalDefault ? '30 minutes after Fajr' : reminder.subtitle,
                    };
                }
                if (reminder.id !== 'evening_azkar' || reminder.timeMode) return reminder;
                const isOriginalDefault = reminder.hour === 17 && reminder.minute === 30;
                return {
                    ...reminder,
                    timeMode: isOriginalDefault ? 'asr_offset' as const : 'fixed' as const,
                    subtitle: isOriginalDefault ? '15 minutes after Asr' : reminder.subtitle,
                };
            }).filter((reminder, index, all) =>
                all.findIndex(item => item.id === reminder.id) === index
            );
            if (JSON.stringify(filtered) !== JSON.stringify(parsed)) {
                await AsyncStorage.setItem(storageKey, JSON.stringify(filtered)).catch(() => {});
            }
            return filtered;
        }
        await AsyncStorage.setItem(storageKey, JSON.stringify(DEFAULT_REMINDERS));
        return DEFAULT_REMINDERS;
    } catch {
        return DEFAULT_REMINDERS;
    }
}

export async function saveReminderSettings(settings: ReminderSetting[]): Promise<void> {
    const storageKey = await getUserScopedKey('user_reminder_settings');
    await AsyncStorage.setItem(storageKey, JSON.stringify(settings)).catch(() => {});
}

export async function cancelReminderNotification(notificationId?: string): Promise<void> {
    if (notificationId) {
        try {
            await Notifications.cancelScheduledNotificationAsync(notificationId);
        } catch {
            // Cancel notification fallback
        }
    }
}

async function cancelReminderSchedules(reminder: ReminderSetting): Promise<void> {
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of pending) {
        if (request.content.data?.reminderId === reminder.id ||
            ((reminder.id === 'morning_azkar' || reminder.id === 'evening_azkar') &&
                request.content.title === `${reminder.title} Reminder`) ||
            reminder.notificationId === request.identifier ||
            reminder.notificationIds?.includes(request.identifier)) {
            await Notifications.cancelScheduledNotificationAsync(request.identifier);
        }
    }
}

function prayerOffsetTime(reminder: ReminderSetting, prayers: PrayerTimes): Date {
    return new Date(reminder.timeMode === 'fajr_offset'
        ? prayers.fajr.getTime() + 30 * 60_000
        : prayers.asr.getTime() + 15 * 60_000);
}

export async function getNextPrayerBasedReminderTime(reminder: ReminderSetting): Promise<Date | null> {
    if (reminder.timeMode !== 'fajr_offset' && reminder.timeMode !== 'asr_offset') return null;
    try {
        const { coords } = await resolveLocation();
        const entries = await AsyncStorage.multiGet(['calcMethod', 'prayerCalcMethod', 'asrMethod', 'asrJuristicMethod']);
        const preferences = Object.fromEntries(entries);
        const params = getCalculationParameters(
            preferences.calcMethod || preferences.prayerCalcMethod || 'karachi',
            preferences.asrMethod || preferences.asrJuristicMethod || 'hanafi'
        );
        const now = new Date();
        for (let offset = 0; offset < 2; offset += 1) {
            const day = new Date(now);
            day.setHours(12, 0, 0, 0);
            day.setDate(day.getDate() + offset);
            const time = prayerOffsetTime(reminder, new PrayerTimes(coords, day, params));
            if (time > now) return time;
        }
    } catch {
        // Show the prayer-based label if the next clock time is unavailable.
    }
    return null;
}

async function schedulePrayerBasedAzkarReminders(
    reminder: ReminderSetting,
    reminderTitle: string,
    soundEnabled: boolean
): Promise<ReminderSetting> {
    const { coords } = await resolveLocation();
    const entries = await AsyncStorage.multiGet(['calcMethod', 'prayerCalcMethod', 'asrMethod', 'asrJuristicMethod']);
    const preferences = Object.fromEntries(entries);
    const params = getCalculationParameters(
        preferences.calcMethod || preferences.prayerCalcMethod || 'karachi',
        preferences.asrMethod || preferences.asrJuristicMethod || 'hanafi'
    );
    const now = new Date();
    const notificationIds: string[] = [];

    // Date triggers follow changing prayer times. Refresh the rolling window on each app start.
    for (let dayOffset = 0; dayOffset < 30; dayOffset += 1) {
        const day = new Date(now);
        day.setHours(12, 0, 0, 0);
        day.setDate(day.getDate() + dayOffset);
        const time = prayerOffsetTime(reminder, new PrayerTimes(coords, day, params));
        if (time <= now) continue;

        const id = await Notifications.scheduleNotificationAsync({
            content: {
                title: reminderTitle,
                body: 'It is time for your daily Azkar. Take a moment to remember Allah.',
                sound: soundEnabled,
                priority: Notifications.AndroidNotificationPriority.MAX,
                data: {
                    reminderId: reminder.id,
                    category: reminder.id === 'morning_azkar' ? 'morning' : 'evening',
                    title: reminderTitle,
                    timestamp: Date.now(),
                    channelId: REMINDER_CHANNEL_ID,
                },
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: time,
                channelId: REMINDER_CHANNEL_ID,
            },
        });
        notificationIds.push(id);
    }

    return { ...reminder, notificationId: notificationIds[0], notificationIds };
}

let reminderScheduleQueue: Promise<ReminderSetting[]> = Promise.resolve([]);

export function syncScheduledNotifications(
    settings: ReminderSetting[],
    onlyReminderId?: string
): Promise<ReminderSetting[]> {
    const next = reminderScheduleQueue.then(() => syncScheduledNotificationsOnce(settings, onlyReminderId));
    reminderScheduleQueue = next.catch(() => settings);
    return next;
}

async function syncScheduledNotificationsOnce(
    settings: ReminderSetting[],
    onlyReminderId?: string
): Promise<ReminderSetting[]> {
    try {
        const selected = onlyReminderId ? settings.find(reminder => reminder.id === onlyReminderId) : undefined;
        if (onlyReminderId && !selected) return settings;
        if (selected && !selected.enabled) {
            await cancelReminderSchedules(selected);
            const updated = settings.map(reminder => reminder === selected
                ? { ...reminder, notificationId: undefined, notificationIds: undefined }
                : reminder);
            await saveReminderSettings(updated);
            return updated;
        }

        await saveReminderSettings(settings);
        const hasPermission = await requestNotificationPermissions();
        if (!hasPermission) return settings;

        const reminderSoundEnabled = await soundHapticService.getReminderSoundEnabled();

        if (selected) {
            await cancelReminderSchedules(selected);
        } else {
            for (const reminder of settings) {
                await cancelReminderSchedules(reminder);
            }
            const pending = await Notifications.getAllScheduledNotificationsAsync();
            for (const request of pending) {
                if (request.content.data?.reminderId === 'friday_surah_kahf') {
                    await Notifications.cancelScheduledNotificationAsync(request.identifier);
                }
            }
        }

        const updatedSettings: ReminderSetting[] = [];

        for (const rem of settings) {
            if (onlyReminderId && rem.id !== onlyReminderId) {
                updatedSettings.push(rem);
                continue;
            }

            if (rem.enabled) {
                const reminderTitle = rem.title.toLowerCase().endsWith('reminder')
                    ? rem.title
                    : `${rem.title} Reminder`;

                if ((rem.id === 'morning_azkar' && rem.timeMode === 'fajr_offset') ||
                    (rem.id === 'evening_azkar' && rem.timeMode === 'asr_offset')) {
                    updatedSettings.push(await schedulePrayerBasedAzkarReminders(rem, reminderTitle, reminderSoundEnabled));
                    continue;
                }

                const scheduledId = await Notifications.scheduleNotificationAsync({
                    content: {
                        title: reminderTitle,
                        body: 'It is time for your daily Azkar. Take a moment to remember Allah.',
                        sound: reminderSoundEnabled ? true : false,
                        priority: Notifications.AndroidNotificationPriority.MAX,
                        data: {
                            reminderId: rem.id,
                            category: rem.id === 'morning_azkar' ? 'morning' : 'evening',
                            title: reminderTitle,
                            timestamp: Date.now(),
                            channelId: REMINDER_CHANNEL_ID,
                        },
                    },
                    trigger: {
                        type: Notifications.SchedulableTriggerInputTypes.DAILY,
                        hour: rem.hour,
                        minute: rem.minute,
                        channelId: REMINDER_CHANNEL_ID,
                    },
                });

                updatedSettings.push({
                    ...rem,
                    notificationId: scheduledId,
                    notificationIds: undefined,
                });
            } else {
                updatedSettings.push({
                    ...rem,
                    notificationId: undefined,
                    notificationIds: undefined,
                });
            }
        }

        if (onlyReminderId) {
            await saveReminderSettings(updatedSettings);
            return updatedSettings;
        }

        const savedKahfHour = Number(await AsyncStorage.getItem(await getUserScopedKey('fridayKahfHour')));
        const savedKahfMinute = Number(await AsyncStorage.getItem(await getUserScopedKey('fridayKahfMinute')));
        const kahfHour = Number.isFinite(savedKahfHour) && savedKahfHour >= 0 && savedKahfHour <= 23 ? savedKahfHour : 8;
        const kahfMinute = Number.isFinite(savedKahfMinute) && savedKahfMinute >= 0 && savedKahfMinute <= 59 ? savedKahfMinute : 30;

        const isUrdu = await isUrduAppLanguage();
        // Scheduled Recurring Friday reminder for Surah Al-Kahf (Every Friday at user's chosen time)
        await Notifications.scheduleNotificationAsync({
            content: {
                title: isUrdu ? 'سورۃ الکہف کی یاد دہانی • جمعۃ المبارک' : 'Surah Al-Kahf Reminder • جمعۃ المبارک',
                body: isUrdu
                    ? 'جمعۃ المبارک! دونوں جمعوں کے درمیان نور کے لیے سورۃ الکہف کی تلاوت فرمائیں۔'
                    : 'Blessed Friday! Take a moment to recite Surah Al-Kahf for light between the two Fridays.',
                sound: reminderSoundEnabled ? true : false,
                priority: Notifications.AndroidNotificationPriority.MAX,
                data: {
                    reminderId: 'friday_surah_kahf',
                    title: 'Surah Al-Kahf Reminder',
                    timestamp: Date.now(),
                    channelId: REMINDER_CHANNEL_ID,
                },
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday: 6, // 6 = Friday in expo-notifications
                hour: kahfHour,
                minute: kahfMinute,
                channelId: REMINDER_CHANNEL_ID,
            },
        }).catch(() => {});

        await saveReminderSettings(updatedSettings);

        // Schedule or update Nightly Check-in reminder
        await scheduleDailyCheckInReminder().catch(() => {});

        return updatedSettings;
    } catch {
        return settings;
    }
}

export async function refreshDefaultPrayerBasedAzkarReminders(): Promise<void> {
    let settings = await loadReminderSettings();
    for (const id of ['morning_azkar', 'evening_azkar']) {
        const reminder = settings.find(item => item.id === id);
        if (reminder?.enabled && (reminder.timeMode === 'fajr_offset' || reminder.timeMode === 'asr_offset')) {
            settings = await syncScheduledNotifications(settings, id);
        }
    }
}

export async function refreshAzkarReminders(): Promise<void> {
    let settings = await loadReminderSettings();
    for (const id of ['morning_azkar', 'evening_azkar']) {
        if (settings.some(reminder => reminder.id === id)) {
            settings = await syncScheduledNotifications(settings, id);
        }
    }
}

export async function scheduleCustomDuaReminder(
    duaId: string,
    duaTitle: string,
    hour: number,
    minute: number
): Promise<string | undefined> {
    try {
        const hasPermission = await requestNotificationPermissions();
        if (!hasPermission) return undefined;

        const reminderSoundEnabled = await soundHapticService.getReminderSoundEnabled();

        const scheduledId = await Notifications.scheduleNotificationAsync({
            content: {
                title: `${duaTitle} Reminder`,
                body: `Time for your daily recitation of "${duaTitle}".`,
                sound: reminderSoundEnabled ? true : false,
                priority: Notifications.AndroidNotificationPriority.HIGH,
                data: {
                    reminderId: `custom_dua_${duaId}`,
                    title: `${duaTitle} Reminder`,
                    timestamp: Date.now(),
                    channelId: REMINDER_CHANNEL_ID,
                },
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DAILY,
                hour,
                minute,
                channelId: REMINDER_CHANNEL_ID,
            },
        });
        return scheduledId;
    } catch {
        return undefined;
    }
}

export async function cancelCustomDuaReminder(notificationId?: string): Promise<void> {
    if (!notificationId) return;
    try {
        await Notifications.cancelScheduledNotificationAsync(notificationId);
    } catch {
        // Non-blocking fallback
    }
}

export function parseTimeStringToHourMinute(timeStr: string): { hour: number; minute: number } {
    let hour = 21;
    let minute = 30;
    try {
        if (!timeStr) return { hour, minute };
        const clean = timeStr.trim().toUpperCase();
        const isPM = clean.includes('PM');
        const isAM = clean.includes('AM');
        const parts = clean.replace(/(AM|PM)/g, '').trim().split(':');
        if (parts.length >= 2) {
            let h = parseInt(parts[0], 10);
            let m = parseInt(parts[1], 10);
            if (!isNaN(h) && !isNaN(m)) {
                if (isPM && h < 12) h += 12;
                if (isAM && h === 12) h = 0;
                hour = h;
                minute = m;
            }
        }
    } catch {
        // Fallback
    }
    return { hour, minute };
}

/**
 * Schedules the recurring Nightly Check-in push notification at the user's preferred time (default 09:30 PM).
 */
let dailyCheckInScheduleQueue: Promise<string | undefined> = Promise.resolve(undefined);

export function scheduleDailyCheckInReminder(): Promise<string | undefined> {
    const next = dailyCheckInScheduleQueue.then(() => scheduleDailyCheckInReminderOnce());
    dailyCheckInScheduleQueue = next.catch(() => undefined);
    return next;
}

async function scheduleDailyCheckInReminderOnce(): Promise<string | undefined> {
    try {
        const hasPermission = await requestNotificationPermissions();
        if (!hasPermission) return undefined;

        const enabledVal = await AsyncStorage.getItem(await getUserScopedKey('dailyCheckInEnabled'));
        const isEnabled = enabledVal === null || enabledVal === 'true';

        const previousId = await AsyncStorage.getItem('dailyCheckInNotificationId');
        const pending = await Notifications.getAllScheduledNotificationsAsync();
        for (const request of pending) {
            if (request.identifier === previousId ||
                request.content.data?.reminderId === 'daily_prayer_review' ||
                request.content.title === 'Daily Prayer Review') {
                await Notifications.cancelScheduledNotificationAsync(request.identifier);
            }
        }
        await AsyncStorage.removeItem('dailyCheckInNotificationId');

        if (!isEnabled) {
            return undefined;
        }

        const savedTime = (await AsyncStorage.getItem('dailyCheckInTime')) || '09:30 PM';
        const { hour, minute } = parseTimeStringToHourMinute(savedTime);

        const reminderSoundEnabled = await soundHapticService.getReminderSoundEnabled();

        const scheduledId = await Notifications.scheduleNotificationAsync({
            content: {
                title: 'Daily Prayer Review',
                body: "Assalamu Alaikum, take a moment to mark today's prayers and reflect.",
                sound: reminderSoundEnabled ? true : false,
                priority: Notifications.AndroidNotificationPriority.MAX,
                data: {
                    reminderId: 'daily_prayer_review',
                    title: 'Daily Prayer Review',
                    timestamp: Date.now(),
                    channelId: REMINDER_CHANNEL_ID,
                },
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DAILY,
                hour,
                minute,
                channelId: REMINDER_CHANNEL_ID,
            },
        });

        await AsyncStorage.setItem('dailyCheckInNotificationId', scheduledId);
        return scheduledId;
    } catch {
        return undefined;
    }
}

export async function scheduleTestNotification(
    title: string,
    body: string,
    secondsOffset: number = 5
): Promise<void> {
    try {
        const hasPermission = await requestNotificationPermissions();
        if (!hasPermission) return;

        const reminderSoundEnabled = await soundHapticService.getReminderSoundEnabled();

        await Notifications.scheduleNotificationAsync({
            content: {
                title,
                body,
                sound: reminderSoundEnabled ? true : false,
                priority: Notifications.AndroidNotificationPriority.MAX,
                data: { channelId: REMINDER_CHANNEL_ID },
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                seconds: Math.max(1, secondsOffset),
                repeats: false,
                channelId: REMINDER_CHANNEL_ID,
            },
        });
    } catch {
        // Test notification fallback
    }
}

/**
 * Global listener that catches incoming notifications (foreground or background trigger),
 * prepends them into persistent AsyncStorage history, and notifies listeners so the unread badge updates.
 */
export function registerNotificationReceivedListener(
    callback?: (notification: Notifications.Notification) => void
): Notifications.EventSubscription {
    return Notifications.addNotificationReceivedListener(async (notification) => {
        try {
            const email = (await AsyncStorage.getItem('userEmail')) || 'guest';
            const key = getNotificationsStorageKey(email);
            const content = notification.request.content;
            const title = (content.title as string) || 'Daily Azkar Reminder';
            const body =
                (content.body as string) ||
                'It is time for your daily Azkar. Take a moment to remember Allah.';
            const message = body;
            const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            const newNotifItem: NotificationItem = {
                id: String(Date.now()),
                title,
                message,
                body,
                timestamp: `Today, ${timeStr}`,
                read: false,
                isRead: false,
                type: 'reminder',
            };

            const raw = await AsyncStorage.getItem(key);
            let list: NotificationItem[] = [];
            if (raw) {
                try {
                    list = JSON.parse(raw);
                } catch {
                    list = [];
                }
            }

            const updated = [newNotifItem, ...list];
            await AsyncStorage.setItem(key, JSON.stringify(updated)).catch(() => {});
            await AsyncStorage.setItem('user_notifications_list', JSON.stringify(updated)).catch(() => {});

            if (callback) {
                callback(notification);
            }
        } catch {
            // Notification received listener fallback
        }
    });
}
