import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, clearAccountSession, fetchAccount } from './api';

export interface DailyPrayers {
    [key: string]: boolean;
    fajr: boolean;
    dhuhr: boolean;
    asr: boolean;
    maghrib: boolean;
    isha: boolean;
}

export interface DailyAzkar {
    [key: string]: boolean;
    morning: boolean;
    evening: boolean;
}

export const getLocalDateStr = (d = new Date()): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const getEmailKey = (email?: string | null): string => {
    if (!email) return 'guest';
    const clean = email.trim().toLowerCase();
    return clean || 'guest';
};

export const getTodayPrayersStorageKey = (email?: string | null, dateStr = getLocalDateStr()): string => {
    return `todayPrayers_${getEmailKey(email)}_${dateStr}`;
};

export const getTodayAzkarStorageKey = (email?: string | null, dateStr = getLocalDateStr()): string => {
    return `todayAzkar_${getEmailKey(email)}_${dateStr}`;
};

export const getMonthlyMatrixStorageKey = (email?: string | null, monthStr?: string): string => {
    const baseKey = `userMonthlyMatrix_${getEmailKey(email)}`;
    return monthStr ? `${baseKey}_${monthStr.replace('-', '_')}` : baseKey;
};

export async function saveDatedPrayerProgress(
    dateStr: string,
    prayers: Record<string, boolean>,
    email?: string | null,
    exemptKeys: readonly string[] = []
): Promise<void> {
    const monthStr = dateStr.slice(0, 7);
    const day = Number(dateStr.slice(8));
    const monthlyKey = getMonthlyMatrixStorageKey(email, monthStr);
    const dailyKey = getTodayPrayersStorageKey(email, dateStr);
    const currentMonthKey = getMonthlyMatrixStorageKey(email);
    const isCurrentMonth = monthStr === getLocalDateStr().slice(0, 7);
    const [dailyRaw, monthlyRaw, currentMonthRaw] = (await AsyncStorage.multiGet([
        dailyKey, monthlyKey, ...(isCurrentMonth ? [currentMonthKey] : []),
    ])).map(([, value]) => value);

    const parseRecord = (raw?: string | null): Record<string, boolean> => {
        try {
            return JSON.parse(raw ?? '{}') ?? {};
        } catch {
            return {};
        }
    };

    const matrixUpdates: Record<string, boolean> = {};
    for (const [prayerKey, isPrayed] of Object.entries(prayers)) {
        matrixUpdates[`${prayerKey}_${day}`] = isPrayed;
    }
    for (const prayerKey of exemptKeys) {
        matrixUpdates[`${prayerKey}_${day}`] = true;
        matrixUpdates[`${prayerKey}_exempt_${day}`] = true;
    }

    const updates: [string, string][] = [
        [dailyKey, JSON.stringify({ ...parseRecord(dailyRaw), ...prayers })],
        [monthlyKey, JSON.stringify({ ...parseRecord(monthlyRaw ?? currentMonthRaw), ...matrixUpdates })],
    ];
    if (isCurrentMonth) {
        updates.push([currentMonthKey, JSON.stringify({ ...parseRecord(currentMonthRaw), ...matrixUpdates })]);
    }
    await AsyncStorage.multiSet(updates);
}

export async function savePrayerPromptProgress(
    dateStr: string,
    prayerKey: string,
    isPrayed: boolean,
    email?: string | null
): Promise<void> {
    await saveDatedPrayerProgress(dateStr, { [prayerKey]: isPrayed }, email);

    if (email) {
        void fetchAccount(`${API_BASE_URL}/save-progress`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email,
                date_str: dateStr,
                [prayerKey]: isPrayed,
                [`${prayerKey}_review_missed`]: !isPrayed,
            }),
        }).catch(() => {});
    }
}

export const getCustomHabitsStorageKey = (email?: string | null): string => {
    return `userCustomHabits_${getEmailKey(email)}`;
};

/**
 * Clean up volatile session state and generic device caches when a user signs out
 * or when preparing for a brand new user session.
 */
function sessionStorageKeys(): string[] {
    const todayStr = getLocalDateStr();
    return [
        'userEmail',
        'userName',
        'userToken',
        `todayPrayers_${todayStr}`,
        `todayAzkar_${todayStr}`,
        'todayPrayers',
        'todayAzkar',
        'userMonthlyMatrix_guest',
        'userCustomHabits',
        'userCustomHabits_guest',
        'userQazaCounts_guest',
        'userQazaHistory_guest',
        'userQazaResolvedDates_guest',
        'userReflections_guest',
        'unmarkedYesterdayPrayers',
        'shouldShowWalkthrough',
        'hasCompletedOnboarding',
    ];
}

export async function clearSessionOnSignOut(): Promise<void> {
    await clearAccountSession();
    await AsyncStorage.multiRemove(sessionStorageKeys()).catch(() => {});
}

export async function clearDeletedAccountData(email: string): Promise<void> {
    const accounts = [...new Set([email.trim(), getEmailKey(email)])];
    const scopedPrefixes = [
        'userAuthToken', 'userProfilePic', 'userStreak', 'userBestStreak', 'lastStreakDate',
        'userCreatedAt', 'signupName', 'userNotifications', 'userCustomHabits', 'userCustomDuas', 'prayerAlertModes',
        'userQazaCounts', 'userQazaHistory', 'userQazaResolvedDates', 'userHistoricalQaza',
        'userAppMissedQazaDates', 'userCoveredQaza', 'userExemptDates', 'enableExemptDays',
        'userAutoWitrMissed', 'userReflections', 'pendingReflectionDeletes', 'quranFavoriteSurahs',
        'userTasbeehHistory', 'userTasbeehRecentZikr', 'userTasbeehState',
        'userMonthlyMatrix', 'lastReviewedUnmarkedDate',
        'hasCompletedOnboarding', 'hasSeenAppWalkthrough',
        ...[
            'home', 'quran', 'qaza', 'monthly', 'surah_reader', 'progress', 'azkar',
            'azkar_category', 'letters', 'qibla', 'tasbeeh',
            'azkar_category_morning', 'azkar_category_evening', 'azkar_category_after_salah',
            'azkar_category_sleep', 'azkar_category_everyday_duas', 'azkar_category_hardship_anxiety',
        ].map(visit => `hasSeenSpotlight_${visit}`),
    ];
    const keys = await AsyncStorage.getAllKeys();
    const accountKeys = keys.filter(key => accounts.some(account => {
        if (scopedPrefixes.some(prefix => key === `${prefix}_${account}`)) return true;
        const monthPrefix = `userMonthlyMatrix_${account}_`;
        if (key.startsWith(monthPrefix) && /^\d{4}_\d{2}$/.test(key.slice(monthPrefix.length))) return true;
        return ['todayPrayers', 'todayAzkar'].some(prefix => {
            const datedPrefix = `${prefix}_${account}_`;
            return key.startsWith(datedPrefix) && /^\d{4}-\d{2}-\d{2}$/.test(key.slice(datedPrefix.length));
        });
    }));
    await clearAccountSession();
    await AsyncStorage.multiRemove([...new Set([
        ...sessionStorageKeys(), ...accountKeys, 'userCreatedAt', 'userProfilePic', 'user_notifications_list',
    ])]);
}

/**
 * Load today's prayers strictly isolated per user account:
 * - Authenticated users load only from their own scoped keys.
 * - Guest mode loads from guest keys with fallback to generic device cache.
 */
export async function loadTodayPrayers(email?: string | null, dateStr = getLocalDateStr()): Promise<DailyPrayers> {
    const emailKey = getEmailKey(email);
    const isAuthenticated = emailKey !== 'guest';
    const userSpecificKey = `todayPrayers_${emailKey}_${dateStr}`;

    // 1. Check user-specific today storage
    try {
        const raw = await AsyncStorage.getItem(userSpecificKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return {
                    fajr: !!parsed.fajr,
                    dhuhr: !!parsed.dhuhr,
                    asr: !!parsed.asr,
                    maghrib: !!parsed.maghrib,
                    isha: !!parsed.isha,
                };
            }
        }
    } catch {}

    // Use the requested date's month and day for the matrix fallback.
    const todayStr = getLocalDateStr();
    const monthStr = dateStr.slice(0, 7);
    const day = Number(dateStr.slice(8));
    const datedMatrixKey = getMonthlyMatrixStorageKey(email, monthStr);
    const currentMatrixKey = getMonthlyMatrixStorageKey(email);
    const matrixKeys = dateStr === todayStr
        ? [currentMatrixKey, datedMatrixKey]
        : monthStr === todayStr.slice(0, 7) ? [datedMatrixKey, currentMatrixKey] : [datedMatrixKey];
    try {
        const matrices = await AsyncStorage.multiGet(matrixKeys);
        for (const [, matrixRaw] of matrices) {
            if (!matrixRaw) continue;
            const matrix = JSON.parse(matrixRaw);
            const prayers = {
                fajr: !!matrix[`fajr_${day}`],
                dhuhr: !!matrix[`dhuhr_${day}`],
                asr: !!matrix[`asr_${day}`],
                maghrib: !!matrix[`maghrib_${day}`],
                isha: !!matrix[`isha_${day}`],
            };
            if (dateStr === todayStr ? Object.values(prayers).some(Boolean) : Object.keys(prayers).some(
                key => typeof matrix[`${key}_${day}`] === 'boolean'
            )) {
                return prayers;
            }
        }
    } catch {}

    // 3. For guest (unauthenticated) only, check generic device cache
    if (!isAuthenticated) {
        const genericKey = `todayPrayers_${dateStr}`;
        try {
            const rawGen = await AsyncStorage.getItem(genericKey);
            if (rawGen) {
                const parsed = JSON.parse(rawGen);
                if (parsed && typeof parsed === 'object') {
                    return {
                        fajr: !!parsed.fajr,
                        dhuhr: !!parsed.dhuhr,
                        asr: !!parsed.asr,
                        maghrib: !!parsed.maghrib,
                        isha: !!parsed.isha,
                    };
                }
            }
        } catch {}

    }

    return { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };
}

/**
 * Load today's azkar strictly isolated per user account:
 * - Authenticated users load only from their own scoped keys.
 * - Guest mode loads from guest keys with fallback to generic device cache.
 */
export async function loadTodayAzkar(email?: string | null, dateStr = getLocalDateStr()): Promise<DailyAzkar> {
    const emailKey = getEmailKey(email);
    const isAuthenticated = emailKey !== 'guest';
    const userSpecificKey = `todayAzkar_${emailKey}_${dateStr}`;

    // 1. Check user-specific today storage
    try {
        const raw = await AsyncStorage.getItem(userSpecificKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return {
                    morning: !!parsed.morning,
                    evening: !!parsed.evening,
                };
            }
        }
    } catch {}

    // 2. Check user-specific monthly matrix cache for current day
    const currentDay = new Date().getDate();
    try {
        const matrixRaw = await AsyncStorage.getItem(getMonthlyMatrixStorageKey(email));
        if (matrixRaw) {
            const matrix = JSON.parse(matrixRaw);
            const morning = !!matrix[`morning_azkar_${currentDay}`];
            const evening = !!matrix[`evening_azkar_${currentDay}`];
            if (morning || evening) {
                return { morning, evening };
            }
        }
    } catch {}

    // 3. For guest (unauthenticated) only, check generic device cache
    if (!isAuthenticated) {
        const genericKey = `todayAzkar_${dateStr}`;
        try {
            const rawGen = await AsyncStorage.getItem(genericKey);
            if (rawGen) {
                const parsed = JSON.parse(rawGen);
                if (parsed && typeof parsed === 'object') {
                    return {
                        morning: !!parsed.morning,
                        evening: !!parsed.evening,
                    };
                }
            }
        } catch {}

        try {
            const guestMatrixRaw = await AsyncStorage.getItem('userMonthlyMatrix_guest');
            if (guestMatrixRaw) {
                const matrix = JSON.parse(guestMatrixRaw);
                const morning = !!matrix[`morning_azkar_${currentDay}`];
                const evening = !!matrix[`evening_azkar_${currentDay}`];
                if (morning || evening) {
                    return { morning, evening };
                }
            }
        } catch {}
    }

    return { morning: false, evening: false };
}

/**
 * Persist today's prayer check isolated to the active account and sync to monthly matrix & cloud
 */
export async function savePrayerCheck(
    prayerKey: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha',
    value: boolean,
    allPrayers: DailyPrayers,
    email?: string | null,
    extraData?: {
        azkar?: DailyAzkar;
        customHabits?: Array<{ id: string; checked: boolean }>;
        counter?: number;
        reflection?: string;
    }
): Promise<void> {
    const dateStr = getLocalDateStr();
    const currentDay = new Date().getDate();
    const emailKey = getEmailKey(email);
    const isAuthenticated = emailKey !== 'guest';

    // 1. Build updated prayers object
    const updatedPrayers: DailyPrayers = {
        ...allPrayers,
        [prayerKey]: value,
    };

    // 2. Persist locally to user-specific key
    await AsyncStorage.setItem(`todayPrayers_${emailKey}_${dateStr}`, JSON.stringify(updatedPrayers)).catch(() => {});
    await AsyncStorage.setItem('lastActiveDate', dateStr).catch(() => {});

    // Only update generic device key if guest
    if (!isAuthenticated) {
        await AsyncStorage.setItem(`todayPrayers_${dateStr}`, JSON.stringify(updatedPrayers)).catch(() => {});
    }

    // 3. Persist to user-specific monthly matrix cache
    try {
        const matrixRaw = await AsyncStorage.getItem(getMonthlyMatrixStorageKey(email));
        const matrix = matrixRaw ? JSON.parse(matrixRaw) : {};
        matrix[`${prayerKey}_${currentDay}`] = value;
        await AsyncStorage.setItem(getMonthlyMatrixStorageKey(email), JSON.stringify(matrix));

        if (!isAuthenticated) {
            const guestMatrixRaw = await AsyncStorage.getItem('userMonthlyMatrix_guest');
            const guestMatrix = guestMatrixRaw ? JSON.parse(guestMatrixRaw) : {};
            guestMatrix[`${prayerKey}_${currentDay}`] = value;
            await AsyncStorage.setItem('userMonthlyMatrix_guest', JSON.stringify(guestMatrix));
        }
    } catch {}

    // 4. Cloud background sync
    if (email) {
        try {
            const customPayload: Record<string, boolean> = {};
            extraData?.customHabits?.forEach((h) => {
                customPayload[h.id] = h.checked;
            });

            fetchAccount(`${API_BASE_URL}/save-progress`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email,
                    date_str: dateStr,
                    fajr: updatedPrayers.fajr,
                    dhuhr: updatedPrayers.dhuhr,
                    asr: updatedPrayers.asr,
                    maghrib: updatedPrayers.maghrib,
                    isha: updatedPrayers.isha,
                    morning_azkar: extraData?.azkar?.morning ?? false,
                    evening_azkar: extraData?.azkar?.evening ?? false,
                    tasbehat_count: extraData?.counter ?? 0,
                    reflection_text: extraData?.reflection ?? '',
                    ...customPayload,
                }),
            }).catch(() => {});
        } catch {}
    }
}

/**
 * Persist today's azkar check isolated to the active account
 */
export async function saveAzkarCheck(
    azkarKey: 'morning' | 'evening',
    value: boolean,
    allAzkar: DailyAzkar,
    email?: string | null,
    prayers?: DailyPrayers
): Promise<void> {
    const dateStr = getLocalDateStr();
    const currentDay = new Date().getDate();
    const emailKey = getEmailKey(email);
    const isAuthenticated = emailKey !== 'guest';

    // 1. Build updated azkar object
    const updatedAzkar: DailyAzkar = {
        ...allAzkar,
        [azkarKey]: value,
    };

    // 2. Persist locally to user-specific key
    await AsyncStorage.setItem(`todayAzkar_${emailKey}_${dateStr}`, JSON.stringify(updatedAzkar)).catch(() => {});
    await AsyncStorage.setItem('lastActiveDate', dateStr).catch(() => {});

    // Only update generic device key if guest
    if (!isAuthenticated) {
        await AsyncStorage.setItem(`todayAzkar_${dateStr}`, JSON.stringify(updatedAzkar)).catch(() => {});
    }

    // 3. Persist to user-specific monthly matrix cache
    try {
        const matrixRaw = await AsyncStorage.getItem(getMonthlyMatrixStorageKey(email));
        const matrix = matrixRaw ? JSON.parse(matrixRaw) : {};
        const mKey = azkarKey === 'morning' ? `morning_azkar_${currentDay}` : `evening_azkar_${currentDay}`;
        matrix[mKey] = value;
        await AsyncStorage.setItem(getMonthlyMatrixStorageKey(email), JSON.stringify(matrix));

        if (!isAuthenticated) {
            const guestMatrixRaw = await AsyncStorage.getItem('userMonthlyMatrix_guest');
            const guestMatrix = guestMatrixRaw ? JSON.parse(guestMatrixRaw) : {};
            guestMatrix[mKey] = value;
            await AsyncStorage.setItem('userMonthlyMatrix_guest', JSON.stringify(guestMatrix));
        }
    } catch {}

    // 4. Cloud background sync
    if (email) {
        try {
            fetchAccount(`${API_BASE_URL}/save-progress`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email,
                    date_str: dateStr,
                    fajr: prayers?.fajr ?? false,
                    dhuhr: prayers?.dhuhr ?? false,
                    asr: prayers?.asr ?? false,
                    maghrib: prayers?.maghrib ?? false,
                    isha: prayers?.isha ?? false,
                    morning_azkar: updatedAzkar.morning,
                    evening_azkar: updatedAzkar.evening,
                }),
            }).catch(() => {});
        } catch {}
    }
}

/**
 * Persist custom habit check
 */
export async function saveCustomHabitCheck(
    habitId: string,
    value: boolean,
    email?: string | null
): Promise<void> {
    const dateStr = getLocalDateStr();
    const currentDay = new Date().getDate();

    // Update monthly matrix cache
    try {
        const matrixRaw = await AsyncStorage.getItem(getMonthlyMatrixStorageKey(email));
        const matrix = matrixRaw ? JSON.parse(matrixRaw) : {};
        matrix[`${habitId}_${currentDay}`] = value;
        await AsyncStorage.setItem(getMonthlyMatrixStorageKey(email), JSON.stringify(matrix));
    } catch {}

    // Cloud sync
    if (email) {
        try {
            fetchAccount(`${API_BASE_URL}/save-progress`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email,
                    date_str: dateStr,
                    [habitId]: value,
                }),
            }).catch(() => {});
        } catch {}
    }
}
