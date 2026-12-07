import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Coordinates, CalculationMethod, Madhab, PrayerTimes } from 'adhan';
import { Platform } from 'react-native';

export const PRAYER_CHANNEL_ADHAN = 'deen_diary_prayer_adhan_channel';
export const PRAYER_CHANNEL_TONE = 'deen_diary_prayer_tone_channel';
export const PRAYER_CHANNEL_VIBRATE = 'deen_diary_prayer_vibrate_channel';
export const PRAYER_CHANNEL_SILENT = 'deen_diary_prayer_silent_channel';

export type PrayerNotificationAlertMode = 'adhan' | 'tone' | 'silent' | 'off';

export const DEFAULT_PRAYER_ALERT_MODES: Record<PrayerKey, PrayerNotificationAlertMode> = {
    fajr: 'adhan',
    dhuhr: 'adhan',
    asr: 'adhan',
    maghrib: 'adhan',
    isha: 'adhan',
};

export async function loadPerPrayerAlertModes(userEmail?: string): Promise<Record<PrayerKey, PrayerNotificationAlertMode>> {
    try {
        const email = userEmail || (await AsyncStorage.getItem('userEmail')) || '';
        let raw: string | null = null;
        if (email) {
            raw = await AsyncStorage.getItem(`prayerAlertModes_${email}`);
        }
        if (!raw) {
            raw = await AsyncStorage.getItem('prayerAlertModes');
        }
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                fajr: (parsed.fajr as PrayerNotificationAlertMode) || 'adhan',
                dhuhr: (parsed.dhuhr as PrayerNotificationAlertMode) || 'adhan',
                asr: (parsed.asr as PrayerNotificationAlertMode) || 'adhan',
                maghrib: (parsed.maghrib as PrayerNotificationAlertMode) || 'adhan',
                isha: (parsed.isha as PrayerNotificationAlertMode) || 'adhan',
            };
        }
        const singleAlertMode = await AsyncStorage.getItem('prayerAlertMode');
        if (singleAlertMode) {
            const mode = singleAlertMode.toLowerCase() as PrayerNotificationAlertMode;
            return { fajr: mode, dhuhr: mode, asr: mode, maghrib: mode, isha: mode };
        }
        return { ...DEFAULT_PRAYER_ALERT_MODES };
    } catch {
        return { ...DEFAULT_PRAYER_ALERT_MODES };
    }
}

export async function savePerPrayerAlertModes(
    modes: Record<PrayerKey, PrayerNotificationAlertMode>,
    userEmail?: string
): Promise<void> {
    try {
        const email = userEmail || (await AsyncStorage.getItem('userEmail')) || '';
        const serialized = JSON.stringify(modes);
        await AsyncStorage.setItem('prayerAlertModes', serialized);
        if (email) {
            await AsyncStorage.setItem(`prayerAlertModes_${email}`, serialized);
        }
        const uniqueModes = Array.from(new Set(Object.values(modes)));
        if (uniqueModes.length === 1) {
            await AsyncStorage.setItem('prayerAlertMode', uniqueModes[0]);
        }
        await scheduleDailyPrayerAlerts(email);
    } catch {
        // Non-blocking save
    }
}

export interface CityCoordinate {
    latitude: number;
    longitude: number;
    nameEn: string;
    nameUr: string;
}

export const PRESET_CITY_COORDINATES: Record<string, CityCoordinate> = {
    Karachi: { latitude: 24.8607, longitude: 67.0011, nameEn: 'Karachi', nameUr: 'کراچی' },
    Lahore: { latitude: 31.5497, longitude: 74.3436, nameEn: 'Lahore', nameUr: 'لاہور' },
    Islamabad: { latitude: 33.6844, longitude: 73.0479, nameEn: 'Islamabad', nameUr: 'اسلام آباد' },
    Rawalpindi: { latitude: 33.5651, longitude: 73.0169, nameEn: 'Rawalpindi', nameUr: 'راولپنڈی' },
    Peshawar: { latitude: 34.0151, longitude: 71.5249, nameEn: 'Peshawar', nameUr: 'پشاور' },
    Quetta: { latitude: 30.1798, longitude: 66.9750, nameEn: 'Quetta', nameUr: 'کوئٹہ' },
    Multan: { latitude: 30.1575, longitude: 71.5249, nameEn: 'Multan', nameUr: 'ملتان' },
    Faisalabad: { latitude: 31.4504, longitude: 73.1350, nameEn: 'Faisalabad', nameUr: 'فیصل آباد' },
    London: { latitude: 51.5074, longitude: -0.1278, nameEn: 'London', nameUr: 'لندن' },
    Makkah: { latitude: 21.4225, longitude: 39.8262, nameEn: 'Makkah', nameUr: 'مکہ مکرمہ' },
    Madinah: { latitude: 24.5247, longitude: 39.5692, nameEn: 'Madinah', nameUr: 'مدینہ منورہ' },
    Dubai: { latitude: 25.2048, longitude: 55.2708, nameEn: 'Dubai', nameUr: 'دبئی' },
};

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface CalculatedPrayerTimes {
    fajr: Date;
    sunrise: Date;
    dhuhr: Date;
    asr: Date;
    maghrib: Date;
    isha: Date;
    formatted: {
        fajr: string;
        sunrise: string;
        dhuhr: string;
        asr: string;
        maghrib: string;
        isha: string;
    };
    nextPrayerKey: PrayerKey;
    nextPrayerNameEn: string;
    nextPrayerNameUr: string;
    nextPrayerTime: Date;
    countdownTextEn: string;
    countdownTextUr: string;
    locationName: string;
}

const PRAYER_NAMES: Record<PrayerKey, { en: string; ur: string }> = {
    fajr: { en: 'Fajr', ur: 'فجر' },
    dhuhr: { en: 'Dhuhr', ur: 'ظہر' },
    asr: { en: 'Asr', ur: 'عصر' },
    maghrib: { en: 'Maghrib', ur: 'مغرب' },
    isha: { en: 'Isha', ur: 'عشاء' },
};

export async function setupPrayerNotificationChannels(): Promise<void> {
    if (Platform.OS === 'android') {
        // 1. Adhan Sound Channel (uses custom bundled adhan sound asset)
        await Notifications.setNotificationChannelAsync(PRAYER_CHANNEL_ADHAN, {
            name: 'Prayer Alerts (Adhan Sound)',
            importance: Notifications.AndroidImportance.MAX,
            sound: 'adhan.wav',
            vibrationPattern: [0, 500, 200, 500, 200, 500],
            lightColor: '#0D5C3A',
            enableVibrate: true,
            showBadge: true,
        });

        // 2. Standard Tone Channel (uses device default chime/alert)
        await Notifications.setNotificationChannelAsync(PRAYER_CHANNEL_TONE, {
            name: 'Prayer Alerts (Standard Notification Tone)',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 350, 150, 350],
            lightColor: '#0D5C3A',
            enableVibrate: true,
            showBadge: true,
        });

        // 3. Vibrate Channel
        await Notifications.setNotificationChannelAsync(PRAYER_CHANNEL_VIBRATE, {
            name: 'Prayer Alerts (Vibrate Only)',
            importance: Notifications.AndroidImportance.HIGH,
            sound: null,
            vibrationPattern: [0, 300, 200, 300],
            lightColor: '#0D5C3A',
            enableVibrate: true,
            showBadge: true,
        });

        // 4. Silent Banner Channel (visual banner without sound or vibration)
        await Notifications.setNotificationChannelAsync(PRAYER_CHANNEL_SILENT, {
            name: 'Prayer Alerts (Silent Banner)',
            importance: Notifications.AndroidImportance.DEFAULT,
            sound: null,
            enableVibrate: false,
            showBadge: true,
        });
    }
}

export function formatTimeHM(date: Date, isUrdu = false): string {
    return date.toLocaleTimeString(isUrdu ? 'ur-PK' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
    });
}

/**
 * Resolves calculation parameters based on user preference
 */
export function getCalculationParameters(calcMethodKey?: string, asrMethodKey?: string) {
    let params = CalculationMethod.Karachi();

    if (calcMethodKey) {
        const key = calcMethodKey.toLowerCase();
        if (key.includes('makkah') || key.includes('umm_al_qura')) {
            params = CalculationMethod.UmmAlQura();
        } else if (key.includes('isna') || key.includes('north_america')) {
            params = CalculationMethod.NorthAmerica();
        } else if (key.includes('mwl') || key.includes('muslim_world_league')) {
            params = CalculationMethod.MuslimWorldLeague();
        } else if (key.includes('dubai')) {
            params = CalculationMethod.Dubai();
        } else {
            params = CalculationMethod.Karachi();
        }
    }

    if (asrMethodKey && (asrMethodKey.toLowerCase().includes('standard') || asrMethodKey.toLowerCase().includes('shafi'))) {
        params.madhab = Madhab.Shafi;
    } else {
        params.madhab = Madhab.Hanafi;
    }

    return params;
}

interface PrayerLocation {
    coords: Coordinates;
    locationName: string;
}

let lastAutoLocation: { location: PrayerLocation; resolvedAt: number } | undefined;

/**
 * Retrieves coordinates either from device GPS or manual city preference
 */
export async function resolveLocation(cachedOnly = false): Promise<PrayerLocation> {
    try {
        const preferences = Object.fromEntries(await AsyncStorage.multiGet([
            'autoLocation', 'prayerAutoLocation', 'prayerCity', 'prayerLocationCity',
        ]));
        const isAutoLocation = (preferences.autoLocation ?? preferences.prayerAutoLocation) === 'true';
        const rawManualCity = preferences.prayerCity || preferences.prayerLocationCity || 'Rawalpindi';
        const cleanManualCity = rawManualCity.split(',')[0].trim();

        // Resolve matched preset city key case-insensitively
        const matchKey = Object.keys(PRESET_CITY_COORDINATES).find(
            (k) => k.toLowerCase() === cleanManualCity.toLowerCase()
        );
        const cityData = matchKey
            ? PRESET_CITY_COORDINATES[matchKey]
            : PRESET_CITY_COORDINATES.Rawalpindi || PRESET_CITY_COORDINATES.Karachi;
        const resolvedDisplayName = matchKey || cleanManualCity || 'Rawalpindi';

        if (isAutoLocation && cachedOnly && lastAutoLocation &&
            Date.now() - lastAutoLocation.resolvedAt < 15 * 60_000) {
            return lastAutoLocation.location;
        }

        if (isAutoLocation && !cachedOnly) {
            try {
                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status === 'granted') {
                    const loc = await Location.getCurrentPositionAsync({
                        accuracy: Location.Accuracy.Balanced,
                    });
                    let resolvedName = resolvedDisplayName;
                    try {
                        const [geo] = await Location.reverseGeocodeAsync({
                            latitude: loc.coords.latitude,
                            longitude: loc.coords.longitude,
                        });
                        if (geo?.city || geo?.subregion || geo?.region) {
                            resolvedName = geo.city || geo.subregion || geo.region || resolvedDisplayName;
                        }
                    } catch {}
                    const location = {
                        coords: new Coordinates(loc.coords.latitude, loc.coords.longitude),
                        locationName: resolvedName,
                    };
                    lastAutoLocation = { location, resolvedAt: Date.now() };
                    return location;
                }
                lastAutoLocation = undefined;
            } catch {
                // Non-blocking fallback to manual city
            }
        }

        return {
            coords: new Coordinates(cityData.latitude, cityData.longitude),
            locationName: resolvedDisplayName,
        };
    } catch {
        const fallbackData = PRESET_CITY_COORDINATES.Rawalpindi || PRESET_CITY_COORDINATES.Karachi;
        return {
            coords: new Coordinates(fallbackData.latitude, fallbackData.longitude),
            locationName: 'Rawalpindi',
        };
    }
}

/**
 * Live dynamic calculation of prayer times and next upcoming prayer
 */
export async function calculateLivePrayerTimes(
    isUrdu = false,
    date = new Date(),
    cachedOnly = false
): Promise<CalculatedPrayerTimes> {
    const [{ coords, locationName }, entries] = await Promise.all([
        resolveLocation(cachedOnly),
        AsyncStorage.multiGet(['calcMethod', 'prayerCalcMethod', 'asrMethod', 'asrJuristicMethod']),
    ]);
    const preferences = Object.fromEntries(entries);
    const calcMethodPref = preferences.calcMethod || preferences.prayerCalcMethod || 'karachi';
    const asrMethodPref = preferences.asrMethod || preferences.asrJuristicMethod || 'hanafi';

    const params = getCalculationParameters(calcMethodPref, asrMethodPref);
    const times = new PrayerTimes(coords, date, params);

    // Calculate tomorrow times in case all prayers for today are done
    const tomorrow = new Date(date);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowTimes = new PrayerTimes(coords, tomorrow, params);

    const now = new Date();
    let nextKey: PrayerKey = 'fajr';
    let nextTime: Date = times.fajr;

    if (now < times.fajr) {
        nextKey = 'fajr';
        nextTime = times.fajr;
    } else if (now < times.dhuhr) {
        nextKey = 'dhuhr';
        nextTime = times.dhuhr;
    } else if (now < times.asr) {
        nextKey = 'asr';
        nextTime = times.asr;
    } else if (now < times.maghrib) {
        nextKey = 'maghrib';
        nextTime = times.maghrib;
    } else if (now < times.isha) {
        nextKey = 'isha';
        nextTime = times.isha;
    } else {
        // Next is tomorrow Fajr
        nextKey = 'fajr';
        nextTime = tomorrowTimes.fajr;
    }

    const diffMs = Math.max(0, nextTime.getTime() - now.getTime());
    const totalMinutes = Math.floor(diffMs / (1000 * 60));
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;

    let countdownEn = '';
    let countdownUr = '';

    if (hours > 0) {
        countdownEn = `Next prayer in ${hours}h ${mins}m`;
        countdownUr = `اگلی نماز ${hours} گھنٹے ${mins} منٹ میں`;
    } else {
        countdownEn = `Next prayer in ${mins}m`;
        countdownUr = `اگلی نماز ${mins} منٹ میں`;
    }

    return {
        fajr: times.fajr,
        sunrise: times.sunrise,
        dhuhr: times.dhuhr,
        asr: times.asr,
        maghrib: times.maghrib,
        isha: times.isha,
        formatted: {
            fajr: formatTimeHM(times.fajr, isUrdu),
            sunrise: formatTimeHM(times.sunrise, isUrdu),
            dhuhr: formatTimeHM(times.dhuhr, isUrdu),
            asr: formatTimeHM(times.asr, isUrdu),
            maghrib: formatTimeHM(times.maghrib, isUrdu),
            isha: formatTimeHM(times.isha, isUrdu),
        },
        nextPrayerKey: nextKey,
        nextPrayerNameEn: PRAYER_NAMES[nextKey].en,
        nextPrayerNameUr: PRAYER_NAMES[nextKey].ur,
        nextPrayerTime: nextTime,
        countdownTextEn: countdownEn,
        countdownTextUr: countdownUr,
        locationName,
    };
}

/**
 * Automatically schedule daily local prayer alerts according to user modes (Tone, Vibrate, Silent)
 */
let prayerAlertScheduleQueue: Promise<void> = Promise.resolve();

export function scheduleDailyPrayerAlerts(userEmail?: string): Promise<void> {
    const next = prayerAlertScheduleQueue.then(() => scheduleDailyPrayerAlertsOnce(userEmail));
    prayerAlertScheduleQueue = next.catch(() => {});
    return next;
}

async function scheduleDailyPrayerAlertsOnce(userEmail?: string): Promise<void> {
    try {
        const { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') {
            return;
        }

        await setupPrayerNotificationChannels();

        // 1. Cancel every pending prayer alert, including orphaned duplicates from earlier runs.
        const rawOldIds = await AsyncStorage.getItem('prayer_alert_notification_ids');
        const oldIds = new Set<string>();
        if (rawOldIds) {
            try {
                const ids: string[] = JSON.parse(rawOldIds);
                if (Array.isArray(ids)) {
                    ids.forEach((id) => oldIds.add(id));
                }
            } catch {}
        }
        const pending = await Notifications.getAllScheduledNotificationsAsync();
        for (const request of pending) {
            const data = request.content.data;
            const isPrayerAlert = typeof data?.scheduledFor === 'string' &&
                ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(String(data?.prayerKey));
            const isLegacyPrayerAlert = /^(?:Adhan:\s*)?(?:Fajr|Dhuhr|Zuhr|Asr|Maghrib|Isha) Prayer Time$/i
                .test(request.content.title || '');
            if (oldIds.has(request.identifier) || isPrayerAlert || isLegacyPrayerAlert) {
                await Notifications.cancelScheduledNotificationAsync(request.identifier);
            }
        }

        // 2. Load per-prayer alert preferences (scoped per user)
        const alertModes = await loadPerPrayerAlertModes(userEmail);

        const { coords, locationName } = await resolveLocation();
        const calcMethodPref = (await AsyncStorage.getItem('calcMethod')) || (await AsyncStorage.getItem('prayerCalcMethod')) || 'karachi';
        const asrMethodPref = (await AsyncStorage.getItem('asrMethod')) || (await AsyncStorage.getItem('asrJuristicMethod')) || 'hanafi';
        const params = getCalculationParameters(calcMethodPref, asrMethodPref);

        const now = new Date();
        const todayTimes = new PrayerTimes(coords, now, params);

        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowTimes = new PrayerTimes(coords, tomorrow, params);

        const newScheduledIds: string[] = [];

        const prayersToSchedule: { key: PrayerKey; name: string; time: Date }[] = [
            { key: 'fajr', name: 'Fajr', time: now < todayTimes.fajr ? todayTimes.fajr : tomorrowTimes.fajr },
            { key: 'dhuhr', name: 'Dhuhr', time: now < todayTimes.dhuhr ? todayTimes.dhuhr : tomorrowTimes.dhuhr },
            { key: 'asr', name: 'Asr', time: now < todayTimes.asr ? todayTimes.asr : tomorrowTimes.asr },
            { key: 'maghrib', name: 'Maghrib', time: now < todayTimes.maghrib ? todayTimes.maghrib : tomorrowTimes.maghrib },
            { key: 'isha', name: 'Isha', time: now < todayTimes.isha ? todayTimes.isha : tomorrowTimes.isha },
        ];

        for (const item of prayersToSchedule) {
            const rawMode = (alertModes[item.key] || 'adhan').toLowerCase();
            if (rawMode === 'off' || rawMode === 'none' || rawMode === 'disabled') {
                continue; // User turned off alert for this prayer
            }

            const isSilent = rawMode === 'silent' || rawMode === 'mute';
            const isAdhan = rawMode === 'adhan';
            const channelId = isSilent
                ? PRAYER_CHANNEL_SILENT
                : isAdhan
                ? PRAYER_CHANNEL_ADHAN
                : PRAYER_CHANNEL_TONE;

            const timeStr = formatTimeHM(item.time, false);

            const notifId = await Notifications.scheduleNotificationAsync({
                content: {
                    title: `${item.name} Prayer Time`,
                    body: `It is now time for ${item.name} Salah in ${locationName} (${timeStr}).`,
                    sound: isSilent ? false : (isAdhan ? 'adhan.wav' : true),
                    priority: isSilent
                        ? Notifications.AndroidNotificationPriority.DEFAULT
                        : Notifications.AndroidNotificationPriority.MAX,
                    data: {
                        prayerKey: item.key,
                        mode: rawMode,
                        channelId,
                        scheduledFor: item.time.toISOString(),
                    },
                },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                    date: item.time,
                    channelId,
                },
            });

            if (notifId) {
                newScheduledIds.push(notifId);
            }
        }

        await AsyncStorage.setItem('prayer_alert_notification_ids', JSON.stringify(newScheduledIds));
    } catch {
        // Non-blocking notification scheduling error
    }
}
