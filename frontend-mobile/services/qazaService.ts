import AsyncStorage from '@react-native-async-storage/async-storage';
import { getEmailKey, getLocalDateStr } from './trackingService';
import { API_BASE_URL, fetchAccount } from '../screens/config';

export type QazaPrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'witr';

export const ALL_QAZA_PRAYER_KEYS: QazaPrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'witr'];

export interface PrayerQazaBreakdown {
    historical: number;
    appMissed: number;
    total: number;
    covered: number;
    remaining: number;
}

export interface QazaOverallStats {
    total: number;
    covered: number;
    remaining: number;
    percentage: number;
    weeklyCompleted: number;
    weeklyPace: number;
    estimatedWeeksRemaining: number | null;
}

export interface QazaCalculationsResult {
    perPrayer: Record<QazaPrayerKey, PrayerQazaBreakdown>;
    overall: QazaOverallStats;
}

export interface QazaHistoryEntry {
    id: string;
    prayerKey?: QazaPrayerKey;
    prayerName: string;
    timestamp: number;
    dateString: string;
    count: number;
}

const DEFAULT_COUNTS: Record<QazaPrayerKey, number> = {
    fajr: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
    witr: 0,
};

// Storage Key Builders
export const getHistoricalQazaKey = (email?: string | null) => `userHistoricalQaza_${getEmailKey(email)}`;
export const getAppMissedQazaKey = (email?: string | null) => `userAppMissedQazaDates_${getEmailKey(email)}`;
export const getCoveredQazaKey = (email?: string | null) => `userCoveredQaza_${getEmailKey(email)}`;
export const getLegacyQazaCountsKey = (email?: string | null) => `userQazaCounts_${getEmailKey(email)}`;
export const getQazaHistoryKey = (email?: string | null) => `userQazaHistory_${getEmailKey(email)}`;
export const getExemptDatesKey = (email?: string | null) => `userExemptDates_${getEmailKey(email)}`;

/**
 * Clear all guest Qaza keys to prevent stale test/guest data from leaking across sessions.
 */
export async function clearGuestQazaData(): Promise<void> {
    try {
        await AsyncStorage.multiRemove([
            'userHistoricalQaza_guest',
            'userAppMissedQaza_guest',
            'userCoveredQaza_guest',
            'userQazaHistory_guest',
            'userQazaCounts_guest',
            'userExemptDates_guest',
        ]);
    } catch {
        // Non-blocking
    }
}
export const getExemptSettingsKey = (email?: string | null) => `enableExemptDays_${getEmailKey(email)}`;

/**
 * Get account creation / install date boundary string (YYYY-MM-DD).
 * Pre-install dates are strictly ignored for app-tracked misses.
 */
export async function getAccountCreationDate(email?: string | null): Promise<string> {
    const emailKey = getEmailKey(email);
    try {
        const scoped = await AsyncStorage.getItem(`userCreatedAt_${emailKey}`);
        if (scoped) return scoped.split('T')[0];

        if (emailKey !== 'guest') {
            try {
                const response = await fetchAccount(`${API_BASE_URL}/profile/${encodeURIComponent(emailKey)}`);
                if (response.ok) {
                    const created = (await response.json()).data?.created_at;
                    if (typeof created === 'string' && /^\d{4}-\d{2}-\d{2}/.test(created)) {
                        const date = created.slice(0, 10);
                        await AsyncStorage.setItem(`userCreatedAt_${emailKey}`, date);
                        return date;
                    }
                }
            } catch {}
        } else {
            const globalCreated = await AsyncStorage.getItem('userCreatedAt');
            if (globalCreated) return globalCreated.split('T')[0];
        }

        // Do not persist a guessed creation date for an account while offline.
        const todayStr = getLocalDateStr();
        if (emailKey === 'guest') {
            await AsyncStorage.setItem(`userCreatedAt_${emailKey}`, todayStr).catch(() => {});
        }
        return todayStr;
    } catch {
        return getLocalDateStr();
    }
}

/**
 * Check if the user has enabled the optional Exempt Days setting.
 * Off by default for discreet privacy.
 */
export async function getExemptDaysEnabled(email?: string | null): Promise<boolean> {
    const emailKey = getEmailKey(email);
    try {
        const scoped = await AsyncStorage.getItem(getExemptSettingsKey(emailKey));
        if (scoped !== null) return scoped === 'true';

        const globalSetting = await AsyncStorage.getItem('enableExemptDays');
        if (globalSetting !== null) return globalSetting === 'true';

        return false;
    } catch {
        return false;
    }
}

export async function setExemptDaysEnabled(enabled: boolean, email?: string | null): Promise<void> {
    const emailKey = getEmailKey(email);
    try {
        await AsyncStorage.setItem(getExemptSettingsKey(emailKey), enabled.toString());
        await AsyncStorage.setItem('enableExemptDays', enabled.toString());
    } catch {
        // Non-blocking fallback
    }
}

/**
 * Load raw historical, app-missed, and covered records for user
 */
export async function loadRawQazaRecords(email?: string | null): Promise<{
    historical: Record<QazaPrayerKey, number>;
    appMissedDates: Record<string, QazaPrayerKey[]>;
    covered: Record<QazaPrayerKey, number>;
    history: QazaHistoryEntry[];
    exemptDates: Record<string, QazaPrayerKey[]>;
}> {
    const emailKey = getEmailKey(email);

    let historical: Record<QazaPrayerKey, number> = { ...DEFAULT_COUNTS };
    let appMissedDates: Record<string, QazaPrayerKey[]> = {};
    let covered: Record<QazaPrayerKey, number> = { ...DEFAULT_COUNTS };
    let history: QazaHistoryEntry[] = [];
    let exemptDates: Record<string, QazaPrayerKey[]> = {};
    let legacyCounts: Record<string, any> | null = null;
    let missedDatesReady = emailKey === 'guest';

    try {
        // 1. Historical Backlog
        const rawHist = await AsyncStorage.getItem(getHistoricalQazaKey(emailKey));
        if (rawHist) {
            try {
                const parsed = JSON.parse(rawHist);
                historical = {
                    fajr: Number(parsed.fajr) || 0,
                    dhuhr: Number(parsed.dhuhr) || 0,
                    asr: Number(parsed.asr) || 0,
                    maghrib: Number(parsed.maghrib) || 0,
                    isha: Number(parsed.isha) || 0,
                    witr: Number(parsed.witr) || 0,
                };
            } catch {}
        } else {
            // Check legacy counts key for migration
            const rawLegacy = await AsyncStorage.getItem(getLegacyQazaCountsKey(emailKey));
            if (rawLegacy) {
                try {
                    legacyCounts = JSON.parse(rawLegacy);
                } catch {}
            }
        }

        // 2. App-Tracked Missed Qaza Dates
        const rawMissedDates = await AsyncStorage.getItem(getAppMissedQazaKey(emailKey));
        if (rawMissedDates) {
            try {
                appMissedDates = JSON.parse(rawMissedDates);
                missedDatesReady = true;
            } catch {}
        } else if (emailKey !== 'guest') {
            // Restore date and prayer identities before calculating totals after reinstall.
            try {
                const response = await fetchAccount(`${API_BASE_URL}/qaza/${encodeURIComponent(emailKey)}`);
                if (response.ok) {
                    const remote = (await response.json()).data?.app_missed_dates;
                    if (remote && typeof remote === 'object' && !Array.isArray(remote)) {
                        missedDatesReady = true;
                        for (const [date, prayers] of Object.entries(remote)) {
                            if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Array.isArray(prayers)) {
                                appMissedDates[date] = [...new Set(prayers.filter(
                                    (prayer): prayer is QazaPrayerKey => ALL_QAZA_PRAYER_KEYS.includes(prayer)
                                ))];
                            }
                        }
                        await AsyncStorage.setItem(getAppMissedQazaKey(emailKey), JSON.stringify(appMissedDates));
                    }
                }
            } catch {
                // Keep local records available while offline.
            }
        }

        if (legacyCounts && missedDatesReady) {
            ALL_QAZA_PRAYER_KEYS.forEach((key) => {
                const value = legacyCounts?.[key];
                if (value && typeof value === 'object') {
                    const appMissed = Object.values(appMissedDates).filter(prayers =>
                        Array.isArray(prayers) && prayers.includes(key)
                    ).length;
                    covered[key] = Math.max(0, Number(value.completed) || 0);
                    historical[key] = Math.max(0, (Number(value.remaining) || 0) + covered[key] - appMissed);
                } else if (typeof value === 'number') {
                    historical[key] = Math.max(0, value);
                }
            });
            await AsyncStorage.setItem(getHistoricalQazaKey(emailKey), JSON.stringify(historical)).catch(() => {});
            await AsyncStorage.setItem(getCoveredQazaKey(emailKey), JSON.stringify(covered)).catch(() => {});
        }

        // 3. Covered / Completed Qaza
        const rawCovered = await AsyncStorage.getItem(getCoveredQazaKey(emailKey));
        if (rawCovered) {
            try {
                const parsed = JSON.parse(rawCovered);
                covered = {
                    fajr: Number(parsed.fajr) || 0,
                    dhuhr: Number(parsed.dhuhr) || 0,
                    asr: Number(parsed.asr) || 0,
                    maghrib: Number(parsed.maghrib) || 0,
                    isha: Number(parsed.isha) || 0,
                    witr: Number(parsed.witr) || 0,
                };
            } catch {}
        }

        // 4. History Logs
        const rawHistory = await AsyncStorage.getItem(getQazaHistoryKey(emailKey));
        if (rawHistory) {
            try {
                history = JSON.parse(rawHistory);
            } catch {}
        }

        // 5. Exempt Dates
        const rawExempt = await AsyncStorage.getItem(getExemptDatesKey(emailKey));
        if (rawExempt) {
            try {
                exemptDates = JSON.parse(rawExempt);
            } catch {}
        }
    } catch {
        // Fallback gracefully
    }

    return { historical, appMissedDates, covered, history, exemptDates };
}

/**
 * Compute unified Qaza totals and statistics:
 * - Total Qaza = Historical Qaza + App-Tracked Missed Qaza
 * - Remaining Qaza = Math.max(0, Total Qaza - Covered Qaza)
 * - Completion Percentage = Total > 0 ? Math.round((Covered / Total) * 100) : 0
 */
export async function calculateQazaStats(email?: string | null): Promise<QazaCalculationsResult> {
    const creationDateStr = await getAccountCreationDate(email);
    const { historical, appMissedDates, covered, history } = await loadRawQazaRecords(email);

    // Sum app-tracked misses per prayer, strictly excluding dates before creation date
    const appMissedSums: Record<QazaPrayerKey, number> = { ...DEFAULT_COUNTS };
    Object.entries(appMissedDates).forEach(([dateStr, prayerList]) => {
        if (dateStr >= creationDateStr && dateStr < getLocalDateStr() && Array.isArray(prayerList)) {
            new Set(prayerList).forEach((pk) => {
                if (ALL_QAZA_PRAYER_KEYS.includes(pk)) {
                    appMissedSums[pk] = (appMissedSums[pk] || 0) + 1;
                }
            });
        }
    });

    const perPrayer: Record<QazaPrayerKey, PrayerQazaBreakdown> = {
        fajr: { historical: 0, appMissed: 0, total: 0, covered: 0, remaining: 0 },
        dhuhr: { historical: 0, appMissed: 0, total: 0, covered: 0, remaining: 0 },
        asr: { historical: 0, appMissed: 0, total: 0, covered: 0, remaining: 0 },
        maghrib: { historical: 0, appMissed: 0, total: 0, covered: 0, remaining: 0 },
        isha: { historical: 0, appMissed: 0, total: 0, covered: 0, remaining: 0 },
        witr: { historical: 0, appMissed: 0, total: 0, covered: 0, remaining: 0 },
    };

    let overallTotal = 0;
    let overallCovered = 0;
    let overallRemaining = 0;

    ALL_QAZA_PRAYER_KEYS.forEach((key) => {
        const hist = Math.max(0, historical[key] || 0);
        const missed = Math.max(0, appMissedSums[key] || 0);
        const total = hist + missed;
        const cov = Math.min(total, Math.max(0, covered[key] || 0));
        const rem = Math.max(0, total - cov);

        perPrayer[key] = {
            historical: hist,
            appMissed: missed,
            total,
            covered: cov,
            remaining: rem,
        };

        overallTotal += total;
        overallCovered += cov;
        overallRemaining += rem;
    });

    const percentage = overallTotal > 0
        ? Math.min(100, Math.max(0, Math.round((overallCovered / overallTotal) * 100)))
        : 0;

    // Weekly Completed (records logged in past 7 days)
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weeklyCompleted = history
        .filter((r) => r.timestamp >= sevenDaysAgo)
        .reduce((sum, r) => sum + (r.count || 1), 0);

    // Weekly pace estimation
    const weeklyPace = weeklyCompleted;
    let estimatedWeeksRemaining: number | null = null;
    if (weeklyPace > 0 && overallRemaining > 0) {
        estimatedWeeksRemaining = Math.ceil(overallRemaining / weeklyPace);
    }

    return {
        perPrayer,
        overall: {
            total: overallTotal,
            covered: overallCovered,
            remaining: overallRemaining,
            percentage,
            weeklyCompleted,
            weeklyPace,
            estimatedWeeksRemaining,
        },
    };
}

/**
 * Record a fulfilled Qaza prayer:
 * Increments covered count (capped at total) and re-syncs legacy state & cloud
 */
export async function recordQazaFulfilled(
    prayerKey: QazaPrayerKey,
    prayerName: string,
    email?: string | null,
    count = 1
): Promise<{ newRecord: QazaHistoryEntry; updatedStats: QazaCalculationsResult }> {
    const emailKey = getEmailKey(email);
    const { covered, history } = await loadRawQazaRecords(email);

    // Increment covered
    const nextCovered = {
        ...covered,
        [prayerKey]: (covered[prayerKey] || 0) + count,
    };
    await AsyncStorage.setItem(getCoveredQazaKey(emailKey), JSON.stringify(nextCovered));

    // Append to history
    const now = new Date();
    const newRecord: QazaHistoryEntry = {
        id: `qaza_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        prayerKey,
        prayerName,
        timestamp: Date.now(),
        dateString: now.toISOString().split('T')[0],
        count,
    };
    const updatedHistory = [newRecord, ...history];
    await AsyncStorage.setItem(getQazaHistoryKey(emailKey), JSON.stringify(updatedHistory));

    // Recompute stats and sync legacy structure
    const updatedStats = await calculateQazaStats(email);
    await syncLegacyQazaCounts(updatedStats, emailKey);

    return { newRecord, updatedStats };
}

/**
 * Undo or revert a fulfilled Qaza entry
 */
export async function undoQazaFulfilled(
    prayerKey: QazaPrayerKey,
    historyId: string,
    email?: string | null,
    count = 1
): Promise<QazaCalculationsResult> {
    const emailKey = getEmailKey(email);
    const { covered, history } = await loadRawQazaRecords(email);

    const nextCovered = {
        ...covered,
        [prayerKey]: Math.max(0, (covered[prayerKey] || 0) - count),
    };
    await AsyncStorage.setItem(getCoveredQazaKey(emailKey), JSON.stringify(nextCovered));

    const updatedHistory = history.filter((h) => h.id !== historyId);
    await AsyncStorage.setItem(getQazaHistoryKey(emailKey), JSON.stringify(updatedHistory));

    const updatedStats = await calculateQazaStats(email);
    await syncLegacyQazaCounts(updatedStats, emailKey);
    return updatedStats;
}

/**
 * Set or update historical backlog counts entered manually on Qaza screen
 */
export async function updateHistoricalQazaCounts(
    counts: Record<QazaPrayerKey, number>,
    email?: string | null
): Promise<QazaCalculationsResult> {
    const emailKey = getEmailKey(email);
    await AsyncStorage.setItem(getHistoricalQazaKey(emailKey), JSON.stringify(counts));

    const updatedStats = await calculateQazaStats(email);
    await syncLegacyQazaCounts(updatedStats, emailKey);
    return updatedStats;
}

/**
 * Add incremental amount to historical backlog for a single prayer
 */
export async function addHistoricalBacklog(
    prayerKey: QazaPrayerKey,
    amount: number,
    email?: string | null
): Promise<QazaCalculationsResult> {
    const emailKey = getEmailKey(email);
    const { historical } = await loadRawQazaRecords(email);

    const updatedHistorical = {
        ...historical,
        [prayerKey]: Math.max(0, (historical[prayerKey] || 0) + amount),
    };
    await AsyncStorage.setItem(getHistoricalQazaKey(emailKey), JSON.stringify(updatedHistorical));

    const updatedStats = await calculateQazaStats(email);
    await syncLegacyQazaCounts(updatedStats, emailKey);
    return updatedStats;
}

/**
 * Record app-tracked missed daily prayers keyed by date (YYYY-MM-DD).
 * Prevents duplicates when a date is revisited or reviewed.
 * Strictly ignores dates prior to account creation date.
 */
export async function recordAppMissedPrayersForDate(
    dateStr: string,
    missedPrayers: QazaPrayerKey[],
    email?: string | null
): Promise<QazaCalculationsResult> {
    const emailKey = getEmailKey(email);
    const creationDateStr = await getAccountCreationDate(email);

    if (dateStr < creationDateStr || dateStr >= getLocalDateStr()) {
        return calculateQazaStats(email);
    }

    const { appMissedDates } = await loadRawQazaRecords(email);
    const updatedDates = {
        ...appMissedDates,
        [dateStr]: [...new Set([...(appMissedDates[dateStr] || []), ...missedPrayers])],
    };

    await AsyncStorage.setItem(getAppMissedQazaKey(emailKey), JSON.stringify(updatedDates));

    const updatedStats = await calculateQazaStats(email);
    await syncLegacyQazaCounts(updatedStats, emailKey);
    return updatedStats;
}

/**
 * Synchronize a prayer's prayed/missed state from the Monthly Log directly to Qaza counts.
 * If isPrayed is true, removes the prayer from App-Tracked Missed Qaza.
 * If isPrayed is false (and not exempt and post-install date), registers the prayer as Missed Qaza.
 */
export async function syncPrayerMissedStatusForDate(
    dateStr: string,
    prayerKey: QazaPrayerKey,
    isPrayed: boolean,
    email?: string | null
): Promise<QazaCalculationsResult> {
    const emailKey = getEmailKey(email);
    const todayStr = getLocalDateStr();
    const creationDateStr = await getAccountCreationDate(email);

    // Never mark future dates or today as missed Qaza
    if (dateStr < creationDateStr || dateStr >= todayStr) {
        return calculateQazaStats(email);
    }

    const { appMissedDates, exemptDates } = await loadRawQazaRecords(email);
    const hanafiWitr = !(await isWitrOptional(email));
    const autoWitrDates = await loadAutoWitrMissedDates(email);
    const isExempt = !!exemptDates[dateStr]?.includes(prayerKey);

    const currentMissedForDate = new Set<QazaPrayerKey>(appMissedDates[dateStr] || []);

    if (isPrayed || isExempt) {
        currentMissedForDate.delete(prayerKey);
    } else {
        currentMissedForDate.add(prayerKey);
    }

    // In Hanafi fiqh, an Isha miss also creates one Witr Qaza for that date.
    // Track only automatic Witr entries so manual Witr edits are never removed.
    if (hanafiWitr && prayerKey === 'isha') {
        if (!isPrayed && !isExempt) {
            currentMissedForDate.add('witr');
            autoWitrDates[dateStr] = true;
        } else if (autoWitrDates[dateStr]) {
            currentMissedForDate.delete('witr');
            delete autoWitrDates[dateStr];
        }
        await saveAutoWitrMissedDates(email, autoWitrDates);
    }

    const updatedMissedDates = {
        ...appMissedDates,
    };

    if (currentMissedForDate.size > 0) {
        updatedMissedDates[dateStr] = Array.from(currentMissedForDate);
    } else {
        delete updatedMissedDates[dateStr];
    }

    await AsyncStorage.setItem(getAppMissedQazaKey(emailKey), JSON.stringify(updatedMissedDates));

    const updatedStats = await calculateQazaStats(email);
    await syncLegacyQazaCounts(updatedStats, emailKey);
    return updatedStats;
}

/**
 * Scans past dates of a month (since account creation date up to yesterday)
 * and ensures all unprayed and non-exempt prayers in the monthly matrix are recorded
 * as App-Tracked Missed Qaza, keeping Monthly Log and Qaza screen 100% in sync.
 */
export async function syncMonthMissedPrayersToQaza(
    matrix: Record<string, boolean>,
    year: number,
    month: number, // 0-indexed month
    email?: string | null
): Promise<QazaCalculationsResult> {
    const emailKey = getEmailKey(email);
    const creationDateStr = await getAccountCreationDate(email);
    const todayStr = getLocalDateStr();
    const daysInMonthCount = new Date(year, month + 1, 0).getDate();

    const { appMissedDates, exemptDates } = await loadRawQazaRecords(email);
    const updatedMissedDates = { ...appMissedDates };
    const hanafiWitr = !(await isWitrOptional(email));
    const autoWitrDates = await loadAutoWitrMissedDates(email);
    let hasChanges = false;

    const prayersToTrack: QazaPrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

    for (let d = 1; d <= daysInMonthCount; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

        // Strictly ignore future dates or today
        if (dateStr >= todayStr) {
            continue;
        }

        if (dateStr < creationDateStr) {
            continue;
        }

        const existingMisses = new Set<QazaPrayerKey>(updatedMissedDates[dateStr] || []);
        const originalMisses = [...existingMisses].sort().join(',');

        prayersToTrack.forEach((pKey) => {
            const isChecked = !!matrix[`${pKey}_${d}`];
            const isExempt = !!matrix[`${pKey}_exempt_${d}`] || (exemptDates[dateStr]?.includes(pKey) ?? false);

            if (isChecked || isExempt) {
                existingMisses.delete(pKey);
            } else {
                existingMisses.add(pKey);
            }
        });

        if (hanafiWitr) {
            const isIshaMissed = existingMisses.has('isha');
            if (isIshaMissed) {
                existingMisses.add('witr');
                autoWitrDates[dateStr] = true;
            } else if (autoWitrDates[dateStr]) {
                existingMisses.delete('witr');
                delete autoWitrDates[dateStr];
            }
        }

        if ([...existingMisses].sort().join(',') !== originalMisses) {
            if (existingMisses.size > 0) {
                updatedMissedDates[dateStr] = Array.from(existingMisses);
            } else {
                delete updatedMissedDates[dateStr];
            }
            hasChanges = true;
        }
    }

    if (hasChanges) {
        await AsyncStorage.setItem(getAppMissedQazaKey(emailKey), JSON.stringify(updatedMissedDates));
    }
    if (hanafiWitr) {
        await saveAutoWitrMissedDates(email, autoWitrDates);
    }

    const updatedStats = await calculateQazaStats(email);
    await syncLegacyQazaCounts(updatedStats, emailKey);
    return updatedStats;
}

/**
 * Record exempt status for a date or prayer list
 */
export async function recordExemptPrayersForDate(
    dateStr: string,
    exemptPrayers: QazaPrayerKey[],
    email?: string | null
): Promise<void> {
    const emailKey = getEmailKey(email);
    const { exemptDates } = await loadRawQazaRecords(email);

    const updated = {
        ...exemptDates,
        [dateStr]: exemptPrayers,
    };
    await AsyncStorage.setItem(getExemptDatesKey(emailKey), JSON.stringify(updated));
}

export async function isDateOrPrayerExempt(
    dateStr: string,
    prayerKey?: QazaPrayerKey,
    email?: string | null
): Promise<boolean> {
    const { exemptDates } = await loadRawQazaRecords(email);
    const list = exemptDates[dateStr];
    if (!list) return false;
    if (!prayerKey) return list.length > 0;
    return list.includes(prayerKey);
}

/**
 * Check user fiqh preference to determine if Witr is Optional (Non-Hanafi)
 */
export async function isWitrOptional(email?: string | null): Promise<boolean> {
    try {
        const asrMethod = (await AsyncStorage.getItem('asrMethod')) ||
            (await AsyncStorage.getItem('asrJuristicMethod')) ||
            'hanafi';
        const madhab = (await AsyncStorage.getItem('madhab')) || '';

        const isNonHanafi = asrMethod.toLowerCase().includes('shafi') ||
            asrMethod.toLowerCase().includes('standard') ||
            (madhab && !madhab.toLowerCase().includes('hanafi'));

        return Boolean(isNonHanafi);
    } catch {
        return false;
    }
}

const getAutoWitrMissedKey = (email?: string | null): string =>
    `userAutoWitrMissed_${getEmailKey(email)}`;

async function loadAutoWitrMissedDates(email?: string | null): Promise<Record<string, boolean>> {
    try {
        const raw = await AsyncStorage.getItem(getAutoWitrMissedKey(email));
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

async function saveAutoWitrMissedDates(email: string | null | undefined, dates: Record<string, boolean>): Promise<void> {
    await AsyncStorage.setItem(getAutoWitrMissedKey(email), JSON.stringify(dates)).catch(() => {});
}

/**
 * Sync calculated counts into legacy `userQazaCounts_${emailKey}` so existing components
 * remain 100% backward-compatible without any screen layout regressions.
 */
let qazaCloudSaveQueue: Promise<void> = Promise.resolve();

async function syncLegacyQazaCounts(stats: QazaCalculationsResult, emailKey: string): Promise<void> {
    try {
        const legacyFormat = {
            fajr: { remaining: stats.perPrayer.fajr.remaining, completed: stats.perPrayer.fajr.covered },
            dhuhr: { remaining: stats.perPrayer.dhuhr.remaining, completed: stats.perPrayer.dhuhr.covered },
            asr: { remaining: stats.perPrayer.asr.remaining, completed: stats.perPrayer.asr.covered },
            maghrib: { remaining: stats.perPrayer.maghrib.remaining, completed: stats.perPrayer.maghrib.covered },
            isha: { remaining: stats.perPrayer.isha.remaining, completed: stats.perPrayer.isha.covered },
            witr: { remaining: stats.perPrayer.witr.remaining, completed: stats.perPrayer.witr.covered },
        };
        await AsyncStorage.setItem(getLegacyQazaCountsKey(emailKey), JSON.stringify(legacyFormat)).catch(() => {});

        // Background cloud sync if email is authenticated
        if (emailKey !== 'guest') {
            const savedDates = await AsyncStorage.getItem(getAppMissedQazaKey(emailKey));
            const payload = {
                email: emailKey,
                fajr: stats.perPrayer.fajr.remaining,
                dhuhr: stats.perPrayer.dhuhr.remaining,
                asr: stats.perPrayer.asr.remaining,
                maghrib: stats.perPrayer.maghrib.remaining,
                isha: stats.perPrayer.isha.remaining,
                witr: stats.perPrayer.witr.remaining,
                ...(savedDates ? { app_missed_dates: JSON.parse(savedDates) } : {}),
            };
            qazaCloudSaveQueue = qazaCloudSaveQueue.then(async () => {
                await fetchAccount(`${API_BASE_URL}/qaza/save`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
            }).catch(() => {});
        }
    } catch {
        // Non-blocking fallback
    }
}
