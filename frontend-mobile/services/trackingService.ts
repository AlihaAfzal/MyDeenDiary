import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from './api';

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

export const getMonthlyMatrixStorageKey = (email?: string | null): string => {
    return `userMonthlyMatrix_${getEmailKey(email)}`;
};

export const getCustomHabitsStorageKey = (email?: string | null): string => {
    return `userCustomHabits_${getEmailKey(email)}`;
};

/**
 * Clean up volatile session state and generic device caches when a user signs out
 * or when preparing for a brand new user session.
 */
export async function clearSessionOnSignOut(): Promise<void> {
    const todayStr = getLocalDateStr();
    const keysToRemove = [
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
    await AsyncStorage.multiRemove(keysToRemove).catch(() => {});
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

    // 2. Check user-specific monthly matrix cache for current day
    const currentDay = new Date().getDate();
    try {
        const matrixRaw = await AsyncStorage.getItem(getMonthlyMatrixStorageKey(email));
        if (matrixRaw) {
            const matrix = JSON.parse(matrixRaw);
            const fajr = !!matrix[`fajr_${currentDay}`];
            const dhuhr = !!matrix[`dhuhr_${currentDay}`];
            const asr = !!matrix[`asr_${currentDay}`];
            const maghrib = !!matrix[`maghrib_${currentDay}`];
            const isha = !!matrix[`isha_${currentDay}`];
            if (fajr || dhuhr || asr || maghrib || isha) {
                return { fajr, dhuhr, asr, maghrib, isha };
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

        try {
            const guestMatrixRaw = await AsyncStorage.getItem('userMonthlyMatrix_guest');
            if (guestMatrixRaw) {
                const matrix = JSON.parse(guestMatrixRaw);
                const fajr = !!matrix[`fajr_${currentDay}`];
                const dhuhr = !!matrix[`dhuhr_${currentDay}`];
                const asr = !!matrix[`asr_${currentDay}`];
                const maghrib = !!matrix[`maghrib_${currentDay}`];
                const isha = !!matrix[`isha_${currentDay}`];
                if (fajr || dhuhr || asr || maghrib || isha) {
                    return { fajr, dhuhr, asr, maghrib, isha };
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

            fetch(`${API_BASE_URL}/save-progress`, {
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
            fetch(`${API_BASE_URL}/save-progress`, {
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
            fetch(`${API_BASE_URL}/save-progress`, {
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
