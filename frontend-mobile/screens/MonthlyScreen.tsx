import { queueProgressSync } from '../services/progressSync';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    Modal,
    Pressable,
    TextInput,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library';
import { Directory, File, Paths } from 'expo-file-system';
import { captureRef } from 'react-native-view-shot';
import { API_BASE_URL, fetchAccount } from './config';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import WalkthroughModal, { useFirstWalkthrough } from '../components/WalkthroughModal';
import {
    getLocalDateStr,
    getEmailKey,
    getMonthlyMatrixStorageKey,
    getTodayPrayersStorageKey,
    getTodayAzkarStorageKey,
    getCustomHabitsStorageKey,
} from '../services/trackingService';
import {
    getExemptDatesKey,
    syncPrayerMissedStatusForDate,
    syncMonthMissedPrayersToQaza,
    QazaPrayerKey,
} from '../services/qazaService';

export default function MonthlyScreen({ navigation }: any) {
    const { colors, isDark } = useTheme();
    const { t, isUrdu, fonts } = useLanguage();

    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();
    const currentDay = today.getDate();
    const todayDateStr = getLocalDateStr(today);

    const [selectedYear, setSelectedYear] = useState<number>(currentYear);
    const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
    const [loading, setLoading] = useState(true);
    const loadedMatrixKey = useRef<string | null>(null);
    const [exportModalVisible, setExportModalVisible] = useState(false);
    const [exportingType, setExportingType] = useState<'pdf' | 'image' | 'gallery' | null>(null);

    const [userName, setUserName] = useState<string>('Servant of Allah');
    const [userEmail, setUserEmail] = useState<string>('Servant of Allah');

    const [addHabitModalVisible, setAddHabitModalVisible] = useState(false);
    const [newHabitInput, setNewHabitInput] = useState('');
    const spotlight = useFirstWalkthrough(loading ? null : 'monthly');

    const exportCardPreviewRef = useRef<any>(null);
    const monthlyScrollRef = useRef<any>(null);
    const gridTargetRef = useRef<any>(null);
    const qazaSyncTargetRef = useRef<any>(null);
    const habitsTargetRef = useRef<any>(null);

    const handleWalkthroughStepChange = (stepIndex: number) => {
        switch (stepIndex) {
            case 0:
                monthlyScrollRef.current?.scrollTo({ y: 0, animated: true });
                break;
            case 1:
                monthlyScrollRef.current?.scrollTo({ y: 350, animated: true });
                break;
            case 2:
                monthlyScrollRef.current?.scrollToEnd({ animated: true });
                break;
        }
    };

    const MONTHS_EN = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
    ];

    const MONTHS_UR = [
        'جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون',
        'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر',
    ];

    const months = isUrdu ? MONTHS_UR : MONTHS_EN;
    const selectedMonthStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
    const year = selectedYear;
    const daysCount = new Date(year, selectedMonth + 1, 0).getDate();
    const daysInMonth = Array.from({ length: daysCount }, (_, i) => i + 1);

    const defaultHabits = [
        { id: 'fajr', key: 'fajr' },
        { id: 'dhuhr', key: 'dhuhr' },
        { id: 'asr', key: 'asr' },
        { id: 'maghrib', key: 'maghrib' },
        { id: 'isha', key: 'isha' },
        { id: 'morning_azkar', key: 'morningAzkar' },
        { id: 'evening_azkar', key: 'eveningAzkar' },
    ];

    const [habits, setHabits] = useState(defaultHabits);
    const [matrixData, setMatrixData] = useState<Record<string, boolean>>({});
    const [exemptDatesMap, setExemptDatesMap] = useState<Record<string, string[]>>({});
    const [signupDateStr, setSignupDateStr] = useState<string>('');

    const hijriMonthYear = React.useMemo(() => {
        try {
            const midDate = new Date(selectedYear, selectedMonth, 15);
            return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
                month: 'long',
                year: 'numeric',
            }).format(midDate);
        } catch {
            return '';
        }
    }, [selectedYear, selectedMonth]);

    const fetchMatrixAndHabits = async (signal?: AbortSignal) => {
        const email = await AsyncStorage.getItem('userEmail');
        if (signal?.aborted) return;

        const specificKey = getMonthlyMatrixStorageKey(email, selectedMonthStr);
        const currentMonthSelected = selectedYear === currentYear && selectedMonth === currentMonth;
        const currentMatrixKey = getMonthlyMatrixStorageKey(email);
        const todayPrayersKey = getTodayPrayersStorageKey(email, todayDateStr);
        const todayAzkarKey = getTodayAzkarStorageKey(email, todayDateStr);
        const signupKey = `userCreatedAt_${getEmailKey(email)}`;
        const habitsKey = getCustomHabitsStorageKey(email);
        const exemptKey = getExemptDatesKey(email);
        const isGuest = getEmailKey(email) === 'guest';
        setLoading(loadedMatrixKey.current !== specificKey);

        const remoteMatrix = email
            ? fetchAccount(`${API_BASE_URL}/monthly-matrix/${encodeURIComponent(email)}?month_str=${selectedMonthStr}`, { signal })
                  .then(async response => response.ok ? (await response.json()).matrix : null)
                  .catch(() => null)
            : Promise.resolve(null);

        const cache = Object.fromEntries(await AsyncStorage.multiGet([
            'userName', signupKey, 'userCreatedAt', habitsKey, exemptKey, specificKey,
            ...(isGuest ? ['userCustomHabits'] : []),
            ...(currentMonthSelected ? [currentMatrixKey, todayPrayersKey, todayAzkarKey] : []),
        ]).catch(() => []));

        if (signal?.aborted) return;

        if (email) setUserEmail(email);
        if (cache.userName) setUserName(cache.userName);
        const savedSignup = cache[signupKey] || cache.userCreatedAt;
        if (savedSignup) setSignupDateStr(savedSignup.split('T')[0]);

        try {
            setExemptDatesMap(JSON.parse(cache[exemptKey] ?? '{}'));
        } catch {
            setExemptDatesMap({});
        }

        const savedCustom = cache[habitsKey] || (isGuest ? cache.userCustomHabits : null);
        try {
            const parsed = JSON.parse(savedCustom ?? '[]');
            const customMapped = parsed.map((h: any) => ({ id: h.id, key: h.name }));
            setHabits([...defaultHabits, ...customMapped]);
        } catch {
            setHabits(defaultHabits);
        }

        let localMatrix: Record<string, boolean> = {};
        const cachedRaw = cache[specificKey] ?? (currentMonthSelected ? cache[currentMatrixKey] : null);
        if (cachedRaw) {
            try {
                localMatrix = JSON.parse(cachedRaw) || {};
            } catch {}
        }

        // 2. Also overlay today's prayers and azkar from local storage if current month & year
        if (currentMonthSelected) {
            const todayPrayersRaw = cache[todayPrayersKey];
            if (todayPrayersRaw) {
                try {
                    const todayPrayers = JSON.parse(todayPrayersRaw);
                    Object.keys(todayPrayers).forEach((key) => {
                        localMatrix[`${key}_${currentDay}`] = !!todayPrayers[key];
                    });
                } catch {}
            }

            const todayAzkarRaw = cache[todayAzkarKey];
            if (todayAzkarRaw) {
                try {
                    const todayAzkar = JSON.parse(todayAzkarRaw);
                    if (todayAzkar.morning !== undefined) {
                        localMatrix[`morning_azkar_${currentDay}`] = !!todayAzkar.morning;
                    }
                    if (todayAzkar.evening !== undefined) {
                        localMatrix[`evening_azkar_${currentDay}`] = !!todayAzkar.evening;
                    }
                } catch {}
            }
        }

        // Render immediately with local state
        if (signal?.aborted) return;
        loadedMatrixKey.current = specificKey;
        setMatrixData(localMatrix);
        setLoading(false);

        // Auto-sync post-install unprayed days directly to Qaza App-Tracked Missed count
        const localSync = cachedRaw
            ? syncMonthMissedPrayersToQaza(localMatrix, selectedYear, selectedMonth, email).catch(() => {})
            : Promise.resolve();

        // 3. Cloud background fetch to sync remote matrix for this month
        if (email) {
            try {
                const cloudMatrix = await remoteMatrix;
                if (!signal?.aborted && cloudMatrix) {
                    const mergedMatrix = { ...cloudMatrix, ...localMatrix };
                    setMatrixData(mergedMatrix);
                    await AsyncStorage.setItem(specificKey, JSON.stringify(mergedMatrix));
                    if (selectedYear === currentYear && selectedMonth === currentMonth) {
                        await AsyncStorage.setItem(getMonthlyMatrixStorageKey(email), JSON.stringify(mergedMatrix));
                    }
                    await localSync;
                    try {
                        await syncMonthMissedPrayersToQaza(mergedMatrix, selectedYear, selectedMonth, email);
                    } catch {}
                }
            } catch {
                // Non-blocking fallback
            }
        }
        await localSync;
    };

    useFocusEffect(
        useCallback(() => {
            const controller = new AbortController();
            fetchMatrixAndHabits(controller.signal);

            return () => controller.abort();
        }, [selectedYear, selectedMonth])
    );

    const handleCreateCustomHabit = async () => {
        if (!newHabitInput.trim()) return;
        soundHapticService.triggerFeedback();
        const cleanName = newHabitInput.trim();
        const cleanId = cleanName.toLowerCase().replace(/\s+/g, '_');
        try {
            const email = await AsyncStorage.getItem('userEmail');
            const habitsKey = getCustomHabitsStorageKey(email);
            let raw = await AsyncStorage.getItem(habitsKey);
            if (!raw && getEmailKey(email) === 'guest') {
                raw = await AsyncStorage.getItem('userCustomHabits');
            }
            let currentHabits: Array<{ id: string; name: string; checked: boolean }> = [];
            if (raw) {
                try {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) currentHabits = parsed;
                } catch {}
            }
            if (!currentHabits.some((h) => h.id === cleanId)) {
                const updated = [...currentHabits, { id: cleanId, name: cleanName, checked: false }];
                await AsyncStorage.setItem(habitsKey, JSON.stringify(updated));
                if (getEmailKey(email) === 'guest') {
                    await AsyncStorage.setItem('userCustomHabits', JSON.stringify(updated));
                }
            }
            setNewHabitInput('');
            setAddHabitModalVisible(false);
            await fetchMatrixAndHabits();
        } catch {
            setNewHabitInput('');
            setAddHabitModalVisible(false);
        }
    };

    const toggleMatrixCell = async (habitId: string, day: number) => {
        soundHapticService.triggerFeedback();
        const key = `${habitId}_${day}`;
        const currentVal = !!matrixData[key];
        const nextVal = !currentVal;

        // 1. Immediately update UI
        const updatedMatrix = { ...matrixData, [key]: nextVal };
        setMatrixData(updatedMatrix);

        const email = await AsyncStorage.getItem('userEmail');
        const specificKey = getMonthlyMatrixStorageKey(email, selectedMonthStr);

        // 2. Persist to monthly matrix cache
        await AsyncStorage.setItem(specificKey, JSON.stringify(updatedMatrix)).catch(() => {});
        if (selectedYear === currentYear && selectedMonth === currentMonth) {
            await AsyncStorage.setItem(getMonthlyMatrixStorageKey(email), JSON.stringify(updatedMatrix)).catch(() => {});
        }

        // 3. Real-Time Sync: If toggling today's date in current month, sync to today's prayer/azkar storage
        if (day === currentDay && selectedMonth === currentMonth && selectedYear === currentYear) {
            if (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(habitId)) {
                try {
                    const prayerKey = getTodayPrayersStorageKey(email, todayDateStr);
                    const raw = await AsyncStorage.getItem(prayerKey);
                    const prayers = raw ? JSON.parse(raw) : {};
                    prayers[habitId] = nextVal;
                    await AsyncStorage.setItem(prayerKey, JSON.stringify(prayers));
                } catch {}
            } else if (habitId === 'morning_azkar') {
                try {
                    const azkarKey = getTodayAzkarStorageKey(email, todayDateStr);
                    const raw = await AsyncStorage.getItem(azkarKey);
                    const azkar = raw ? JSON.parse(raw) : {};
                    azkar.morning = nextVal;
                    await AsyncStorage.setItem(azkarKey, JSON.stringify(azkar));
                } catch {}
            } else if (habitId === 'evening_azkar') {
                try {
                    const azkarKey = getTodayAzkarStorageKey(email, todayDateStr);
                    const raw = await AsyncStorage.getItem(azkarKey);
                    const azkar = raw ? JSON.parse(raw) : {};
                    azkar.evening = nextVal;
                    await AsyncStorage.setItem(azkarKey, JSON.stringify(azkar));
                } catch {}
            }
        }

        // 4. Real-Time Qaza Sync: When prayer is toggled in Monthly Log, sync App-Tracked Missed Qaza
        const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        if (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(habitId)) {
            try {
                await syncPrayerMissedStatusForDate(
                    dateStr,
                    habitId as QazaPrayerKey,
                    nextVal,
                    email
                );
            } catch {}
        }

        // 5. Background cloud sync
        if (!email) return;

        try {
            await queueProgressSync({
                email,
                date_str: dateStr,
                [habitId]: nextVal,
                ...(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(habitId) && dateStr < todayDateStr
                    ? { [`${habitId}_review_missed`]: !nextVal }
                    : {}),
            });
        } catch {
            // Silently ignore
        }
    };

    const isBeforeSignup = (day: number) => {
        if (!signupDateStr) return false;
        const cellDateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        return cellDateStr < signupDateStr;
    };

    const isFutureDay = (day: number) => {
        const cellDateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        return cellDateStr > todayDateStr;
    };

    const getRowStats = (habitId: string) => {
        let count = 0;
        let applicableDays = 0;
        daysInMonth.forEach((d) => {
            if (!isBeforeSignup(d) && !isFutureDay(d)) {
                const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                const isExempt = !!matrixData[`${habitId}_exempt_${d}`] || (exemptDatesMap[dateStr]?.includes(habitId) ?? false);
                if (!isExempt) {
                    applicableDays++;
                    if (matrixData[`${habitId}_${d}`]) {
                        count++;
                    }
                } else if (matrixData[`${habitId}_${d}`]) {
                    count++;
                    applicableDays++;
                }
            }
        });
        return {
            total: applicableDays,
            prayed: count,
            missed: Math.max(0, applicableDays - count),
        };
    };

    const prayerIds = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
    let totalExpectedPrayers = 0;
    let totalPrayedCount = 0;
    let totalMissedCount = 0;
    prayerIds.forEach((id) => {
        const stats = getRowStats(id);
        totalExpectedPrayers += stats.total;
        totalPrayedCount += stats.prayed;
        totalMissedCount += stats.missed;
    });
    const prayerCompletionPercentage = totalExpectedPrayers > 0 ? (totalPrayedCount / totalExpectedPrayers) * 100 : 0;
    const isMarkedMissed = (prayerId: string, day: number) =>
        matrixData[`${prayerId}_review_missed_${day}`] === true ||
        (`${selectedMonthStr}-${String(day).padStart(2, '0')}` < todayDateStr && matrixData[`${prayerId}_${day}`] === false);
    const hasRecordsInMonth = totalPrayedCount > 0 || prayerIds.some(prayerId =>
        daysInMonth.some(day => !isBeforeSignup(day) && !isFutureDay(day) && isMarkedMissed(prayerId, day))
    );

    const buildMonthlyHtml = () => {
        let rowsHtml = '';
        daysInMonth.forEach((d) => {
            const isDis = isBeforeSignup(d) || isFutureDay(d);
            const dateObj = new Date(selectedYear, selectedMonth, d);
            const dayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const dayName = dayNamesEn[dateObj.getDay()];
            const isJumuah = dateObj.getDay() === 5;

            const fajrDone = matrixData[`fajr_${d}`];
            const dhuhrDone = matrixData[`dhuhr_${d}`];
            const asrDone = matrixData[`asr_${d}`];
            const maghribDone = matrixData[`maghrib_${d}`];
            const ishaDone = matrixData[`isha_${d}`];

            let dayDoneCount = 0;
            if (fajrDone) dayDoneCount++;
            if (dhuhrDone) dayDoneCount++;
            if (asrDone) dayDoneCount++;
            if (maghribDone) dayDoneCount++;
            if (ishaDone) dayDoneCount++;

            let statusHtml = '-';
            if (!isDis) {
                if (dayDoneCount === 5) {
                    statusHtml = '<span style="color: #059669; font-weight: 700;">5/5 Complete</span>';
                } else if (dayDoneCount > 0) {
                    statusHtml = `<span style="color: #D97706; font-weight: 600;">${dayDoneCount}/5 Prayed</span>`;
                } else {
                    statusHtml = '<span style="color: #DC2626; font-weight: 600;">Missed</span>';
                }
            }

            const cellDateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const isExempt = (pKey: string) => !!matrixData[`${pKey}_exempt_${d}`] || (exemptDatesMap[cellDateStr]?.includes(pKey) ?? false);

            const renderCell = (isDone: boolean, pKey: string) => {
                if (isDis) return '<span style="color: #9CA3AF;">-</span>';
                if (isExempt(pKey)) return '<span style="color: #8B5CF6; font-size: 11px; font-weight: 700;">&#9675;</span>';
                return isDone
                    ? '<span style="color: #059669; font-weight: bold; font-size: 13px;">&#10003;</span>'
                    : '<span style="color: #EF4444; font-size: 11px;">&#10007;</span>';
            };

            const rowBg = isJumuah ? 'background-color: #F0FDF4;' : d % 2 === 0 ? 'background-color: #F9FAFB;' : 'background-color: #FFFFFF;';

            rowsHtml += `
                <tr style="${rowBg}">
                    <td style="border: 1px solid #E5E7EB; padding: 4px 6px; font-weight: 600; text-align: center; color: #1F2937;">
                        ${String(d).padStart(2, '0')} ${months[selectedMonth].substring(0, 3)}
                    </td>
                    <td style="border: 1px solid #E5E7EB; padding: 4px 6px; text-align: center; color: ${isJumuah ? '#059669' : '#4B5563'}; font-weight: ${isJumuah ? '700' : '500'};">
                        ${dayName}
                    </td>
                    <td style="border: 1px solid #E5E7EB; padding: 4px; text-align: center;">${renderCell(fajrDone, 'fajr')}</td>
                    <td style="border: 1px solid #E5E7EB; padding: 4px; text-align: center;">${renderCell(dhuhrDone, 'dhuhr')}</td>
                    <td style="border: 1px solid #E5E7EB; padding: 4px; text-align: center;">${renderCell(asrDone, 'asr')}</td>
                    <td style="border: 1px solid #E5E7EB; padding: 4px; text-align: center;">${renderCell(maghribDone, 'maghrib')}</td>
                    <td style="border: 1px solid #E5E7EB; padding: 4px; text-align: center;">${renderCell(ishaDone, 'isha')}</td>
                    <td style="border: 1px solid #E5E7EB; padding: 4px 8px; text-align: center; font-size: 10px;">${statusHtml}</td>
                </tr>
            `;
        });

        const emptyNoticeHtml = !hasRecordsInMonth
            ? `
                <div style="background: #FFFBEB; border: 1.5px solid #F59E0B; border-radius: 8px; padding: 10px 14px; margin: 12px 0; color: #92400E; font-size: 12px;">
                    <strong>Notice:</strong> No prayer activity was marked for ${months[selectedMonth]} ${selectedYear}. Keep striving in your daily spiritual journey!
                </div>
            `
            : '';

        return `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8" />
                <title>My Deen Diary - ${months[selectedMonth]} ${selectedYear}</title>
                <style>
                    @page {
                        size: A4 portrait;
                        margin: 8mm 10mm;
                    }
                    * { box-sizing: border-box; }
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                        padding: 16px;
                        color: #1F2937;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    .header {
                        border-bottom: 2px solid #059669;
                        padding-bottom: 10px;
                        margin-bottom: 12px;
                        display: flex;
                        justify-content: space-between;
                        align-items: flex-end;
                    }
                    .title-block h1 {
                        color: #059669;
                        margin: 0 0 2px 0;
                        font-size: 22px;
                        font-weight: 700;
                        letter-spacing: 0.3px;
                    }
                    .title-block .subtitle {
                        font-size: 14px;
                        font-weight: 600;
                        color: #1F2937;
                        margin-top: 1px;
                    }
                    .meta {
                        color: #6B7280;
                        font-size: 11px;
                        margin-top: 2px;
                    }
                    .export-stamp {
                        text-align: right;
                        font-size: 10px;
                        color: #6B7280;
                    }
                    .stats-grid {
                        display: flex;
                        gap: 10px;
                        margin: 12px 0;
                    }
                    .stat-box {
                        background: #F0FDF4;
                        border: 1px solid #BBF7D0;
                        border-radius: 6px;
                        padding: 8px 10px;
                        flex: 1;
                        text-align: center;
                    }
                    .stat-val {
                        font-size: 18px;
                        font-weight: 700;
                        color: #059669;
                    }
                    .stat-lbl {
                        font-size: 9.5px;
                        color: #4B5563;
                        text-transform: uppercase;
                        font-weight: 600;
                        margin-top: 2px;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 10.5px;
                        margin-top: 8px;
                    }
                    th {
                        background-color: #059669;
                        color: white;
                        border: 1px solid #059669;
                        padding: 6px 4px;
                        text-align: center;
                        font-size: 10px;
                        font-weight: 600;
                        text-transform: uppercase;
                        letter-spacing: 0.3px;
                    }
                    .footer-summary {
                        margin-top: 14px;
                        padding: 10px 14px;
                        background: #F9FAFB;
                        border: 1px solid #E5E7EB;
                        border-radius: 6px;
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        font-size: 11px;
                    }
                    .footer-note {
                        margin-top: 12px;
                        text-align: center;
                        font-size: 10px;
                        color: #9CA3AF;
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="title-block">
                        <h1>My Deen Diary</h1>
                        <div class="subtitle">
                            Monthly Salah Record : ${months[selectedMonth]} ${selectedYear} ${hijriMonthYear ? `(${hijriMonthYear})` : ''}
                        </div>
                        <div class="meta">
                            User: <strong>${userName}</strong> (${userEmail})
                        </div>
                    </div>
                    <div class="export-stamp">
                        <div>Export Date: ${new Date().toLocaleDateString()}</div>
                        <div style="color: #059669; font-weight: 600; margin-top: 2px;">Official Attendance Sheet</div>
                    </div>
                </div>

                ${emptyNoticeHtml}

                <div class="stats-grid">
                    <div class="stat-box">
                        <div class="stat-val">${totalExpectedPrayers}</div>
                        <div class="stat-lbl">Prescribed Salah</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-val">${totalPrayedCount}</div>
                        <div class="stat-lbl">Prayed On-Time</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-val" style="color: #DC2626;">${totalMissedCount}</div>
                        <div class="stat-lbl">Missed / Qaza</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-val">${prayerCompletionPercentage.toFixed(0)}%</div>
                        <div class="stat-lbl">Consistency Rate</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-val" style="color: ${prayerCompletionPercentage >= 80 ? '#059669' : '#D97706'};">
                            ${prayerCompletionPercentage >= 80 ? 'Excellent' : prayerCompletionPercentage >= 50 ? 'Good' : 'Needs Effort'}
                        </div>
                        <div class="stat-lbl">Status</div>
                    </div>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th style="width: 14%;">Date</th>
                            <th style="width: 10%;">Day</th>
                            <th style="width: 11%;">Fajr</th>
                            <th style="width: 11%;">Dhuhr</th>
                            <th style="width: 11%;">Asr</th>
                            <th style="width: 11%;">Maghrib</th>
                            <th style="width: 11%;">Isha</th>
                            <th style="width: 21%;">Daily Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>

                <div class="footer-summary">
                    <div><strong>Total Prayers Prescribed:</strong> ${totalExpectedPrayers}</div>
                    <div><strong>Fulfilled:</strong> ${totalPrayedCount}</div>
                    <div><strong>Missed:</strong> ${totalMissedCount}</div>
                    <div><strong>Attendance Rate:</strong> ${prayerCompletionPercentage.toFixed(0)}%</div>
                </div>

                <div class="footer-note">
                    Generated from My Deen Diary : Your Personal Spiritual Companion
                </div>
            </body>
            </html>
        `;
    };

    const handleExportPDF = async () => {
        soundHapticService.triggerFeedback();
        setExportingType('pdf');
        try {
            const htmlContent = buildMonthlyHtml();
            const { uri } = await Print.printToFileAsync({ html: htmlContent });

            if (!uri || typeof uri !== 'string') {
                throw new Error('PDF generation failed to produce a valid file URI');
            }

            if (await Sharing.isAvailableAsync()) {
                const signupName = await AsyncStorage.getItem(`signupName_${userEmail.trim().toLowerCase()}`);
                const safeName = Array.from((signupName || userName).replace(/[^\p{L}\p{N}\p{M} ._-]+/gu, ' ').trim())
                    .slice(0, 60).join('').replace(/[. ]+$/, '') || 'Servant of Allah';
                const month = new Date(selectedYear, selectedMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                const directory = new Directory(Paths.cache, `monthly-prayer-log-${Date.now()}`);
                directory.create();
                const pdf = new File(directory, `Monthly Prayer Log ${month} ${safeName}.pdf`);
                await new File(uri).move(pdf);
                await Sharing.shareAsync(pdf.uri, {
                    UTI: 'com.adobe.pdf',
                    mimeType: 'application/pdf',
                    dialogTitle: `Share or Save Monthly Summary (${months[selectedMonth]} ${selectedYear})`,
                });
            } else {
                Alert.alert(
                    isUrdu ? 'رپورٹ تیار ہے' : 'PDF Generated',
                    isUrdu ? 'پی ڈی ایف رپورٹ کامیابی سے تیار کر لی گئی ہے۔' : 'Your PDF report has been generated successfully.'
                );
            }
        } catch {
            Alert.alert(
                isUrdu ? 'رپورٹ کی خرابی' : 'Export Error',
                isUrdu ? 'پی ڈی ایف بنانے میں رکاوٹ پیش آئی۔' : 'Could not generate PDF document at this time.'
            );
        } finally {
            setExportingType(null);
        }
    };

    const handleShareImage = async () => {
        soundHapticService.triggerFeedback();
        setExportingType('image');
        try {
            if (!exportCardPreviewRef.current) {
                throw new Error('Preview card not ready');
            }
            const imageUri = await captureRef(exportCardPreviewRef, {
                format: 'png',
                quality: 0.95,
            });

            if (!imageUri || typeof imageUri !== 'string') {
                throw new Error('Image capture failed to produce a valid URI');
            }

            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(imageUri, {
                    UTI: '.png',
                    mimeType: 'image/png',
                    dialogTitle: `Share Monthly Summary Image (${months[selectedMonth]} ${selectedYear})`,
                });
            } else {
                Alert.alert(
                    isUrdu ? 'تصویر تیار ہے' : 'Image Ready',
                    isUrdu ? 'ماہانہ سمری کی تصویر تیار ہو گئی ہے۔' : 'Monthly Summary image generated successfully.'
                );
            }
        } catch {
            Alert.alert(
                isUrdu ? 'خرابی' : 'Export Error',
                isUrdu ? 'تصویر برآمد کرنے میں رکاوٹ پیش آئی۔' : 'Could not generate summary image at this time.'
            );
        } finally {
            setExportingType(null);
        }
    };

    const handleSaveImageToGallery = async () => {
        soundHapticService.triggerFeedback();
        setExportingType('gallery');
        try {
            if (!exportCardPreviewRef.current) {
                throw new Error('Preview card not ready');
            }
            const imageUri = await captureRef(exportCardPreviewRef, {
                format: 'png',
                quality: 0.95,
            });

            if (!imageUri || typeof imageUri !== 'string') {
                throw new Error('Image capture failed to produce a valid URI');
            }

            const canSaveWithoutPermission = Platform.OS === 'android' && Number(Platform.Version) >= 29;
            const canSave = canSaveWithoutPermission
                || (await MediaLibrary.getPermissionsAsync(true)).granted
                || (await MediaLibrary.requestPermissionsAsync(true)).granted;

            if (canSave) {
                await MediaLibrary.Asset.create(imageUri);
                Alert.alert(
                    isUrdu ? 'کامیابی' : 'Saved to Gallery',
                    isUrdu
                        ? 'ماہانہ خلاصہ کی تصویر آپ کی گیلری میں محفوظ کر دی گئی ہے۔'
                        : 'Monthly summary image saved to your photos successfully.'
                );
            } else {
                Alert.alert(
                    isUrdu ? 'اجازت درکار ہے' : 'Permission Required',
                    isUrdu
                        ? 'گیلری میں محفوظ کرنے کے لیے اجازت درکار ہے۔ آپ اسے شیئر کر سکتے ہیں۔'
                        : 'Permission to access photo library was not granted. You can share the image instead.',
                    [
                        { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                        {
                            text: isUrdu ? 'شیئر کریں' : 'Share Image',
                            onPress: () => {
                                Sharing.shareAsync(imageUri, {
                                    UTI: '.png',
                                    mimeType: 'image/png',
                                });
                            },
                        },
                    ]
                );
            }
        } catch {
            Alert.alert(
                isUrdu ? 'خرابی' : 'Save Error',
                isUrdu ? 'تصویر گیلری میں محفوظ نہ ہو سکی۔' : 'Could not save image to gallery at this time.'
            );
        } finally {
            setExportingType(null);
        }
    };

    return (
        <View style={[styles.fullBackground, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />
            <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
                {/* Standardized Header Container */}
                <View style={[styles.headerContainer, { backgroundColor: colors.primary }]}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tracker'))}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>

                    <Text
                        style={[
                            styles.headerTitle,
                            { fontFamily: fonts.bold, includeFontPadding: false },
                            isUrdu && { fontSize: 21, lineHeight: 28 },
                        ]}
                        numberOfLines={1}
                    >
                        {isUrdu ? 'ماہانہ ریکارڈ' : 'Monthly Record'}
                    </Text>

                    <TouchableOpacity
                        style={styles.headerExportButton}
                        onPress={() => setExportModalVisible(true)}
                        activeOpacity={0.7}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="share-outline" size={22} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
            </SafeAreaView>

            <View style={[styles.bodyContainer, { backgroundColor: colors.background }]}>
                <ScrollView ref={monthlyScrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={styles.mainScrollContent}>
                    <View style={styles.headerBlock}>
                        <View style={styles.headerTopRow}>
                            <Text style={[styles.subText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {t('monthlyMatrixSub')}
                            </Text>

                            {/* Year Selector */}
                            <View style={[styles.yearSelectorBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <TouchableOpacity
                                    style={styles.yearNavBtn}
                                    onPress={() => setSelectedYear((prev) => prev - 1)}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="chevron-back" size={14} color={colors.primary} />
                                </TouchableOpacity>
                                <Text style={[styles.yearText, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {selectedYear}
                                </Text>
                                <TouchableOpacity
                                    style={styles.yearNavBtn}
                                    onPress={() => setSelectedYear((prev) => Math.min(currentYear, prev + 1))}
                                    disabled={selectedYear >= currentYear}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons
                                        name="chevron-forward"
                                        size={14}
                                        color={selectedYear >= currentYear ? colors.border : colors.primary}
                                    />
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Month Pills */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.monthPillScroll}>
                            {months.map((m, idx) => (
                                <TouchableOpacity
                                    key={m}
                                    style={[
                                        styles.monthPill,
                                        { backgroundColor: colors.border },
                                        selectedMonth === idx && { backgroundColor: colors.primary },
                                    ]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        setSelectedMonth(idx);
                                    }}
                                    activeOpacity={0.75}
                                >
                                    <Text
                                        style={[
                                            styles.monthPillText,
                                            { color: selectedMonth === idx ? '#FFFFFF' : colors.text, fontFamily: fonts.semiBold },
                                        ]}
                                    >
                                        {m}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>

                    {loading ? (
                        <View style={styles.loaderContainer}>
                            <ActivityIndicator size="small" color={colors.primary} />
                        </View>
                    ) : (
                        <View ref={gridTargetRef} style={[styles.spreadsheetContainer, { flexDirection: 'row', backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)' }]}>
                            <View>
                                <View style={[styles.tableHeaderRow, { backgroundColor: colors.primary }]}>
                                    <View style={styles.habitNameHeaderCell}>
                                        <Text style={[styles.headerCellText, { fontFamily: fonts.bold }]}>
                                            {isUrdu ? 'نماز / معمول' : 'HABIT / SALAH'}
                                        </Text>
                                    </View>
                                </View>
                                {habits.map(habit => (
                                    <View key={habit.id} style={[styles.tableBodyRow, { borderBottomColor: colors.border }]}>
                                        <View style={[styles.habitNameBodyCell, { borderRightColor: colors.border, backgroundColor: colors.surface }]}>
                                            <Text style={[styles.habitLabelText, { color: colors.text, fontFamily: fonts.semiBold }]} numberOfLines={1}>
                                                {t(habit.key, habit.key)}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                                <TouchableOpacity style={[styles.tableBodyRow, styles.addHabitTableRow, { borderBottomColor: colors.border, backgroundColor: isDark ? 'rgba(15, 41, 30, 0.25)' : '#F0FDF4' }]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        setAddHabitModalVisible(true);
                                    }}
                                >
                                    <View style={[styles.habitNameBodyCell, styles.addHabitNameCell, { borderRightColor: colors.border, backgroundColor: 'transparent' }]}>
                                        <Ionicons name="add-circle-outline" size={15} color={colors.primary} style={{ marginRight: 5 }} />
                                        <Text style={[styles.addHabitRowText, { color: colors.primary, fontFamily: fonts.bold }]} numberOfLines={1}>
                                            {isUrdu ? '+ نئی عادت شامل کریں' : '+ Add Custom Habit'}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            </View>
                            <ScrollView style={{ flex: 1 }} horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={styles.horizontalScroll}>
                                <View>
                                    <View style={[styles.tableHeaderRow, { backgroundColor: colors.primary }]}>
                                        {daysInMonth.map((day) => (
                                            <View key={day} style={styles.dayHeaderCell}>
                                                <Text style={[styles.dayCellText, { color: colors.gold, fontFamily: fonts.bold }]}>{day}</Text>
                                            </View>
                                        ))}
                                        <View style={[styles.metricHeaderCell, { backgroundColor: colors.primaryDark }]}>
                                            <Text style={[styles.metricHeaderText, { fontFamily: fonts.bold }]}>TOTAL</Text>
                                        </View>
                                        <View style={[styles.metricHeaderCell, { backgroundColor: colors.primaryDark }]}>
                                            <Text style={[styles.metricHeaderText, { fontFamily: fonts.bold }]}>DONE</Text>
                                        </View>
                                        <View style={[styles.metricHeaderCell, { backgroundColor: colors.primaryDark }]}>
                                            <Text style={[styles.metricHeaderText, { fontFamily: fonts.bold }]}>MISSED</Text>
                                        </View>
                                    </View>

                                    {habits.map((habit) => {
                                        const stats = getRowStats(habit.id);
                                        return (
                                            <View key={habit.id} style={[styles.tableBodyRow, { borderBottomColor: colors.border }]}>
                                                {daysInMonth.map((day) => {
                                                    const key = `${habit.id}_${day}`;
                                                    const isChecked = !!matrixData[key];
                                                    const cellDateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                                                    const isExempt = !!matrixData[`${habit.id}_exempt_${day}`] || (exemptDatesMap[cellDateStr]?.includes(habit.id) ?? false);
                                                    const beforeReg = isBeforeSignup(day);
                                                    const future = isFutureDay(day);
                                                    const missed = !isChecked && prayerIds.includes(habit.id) && isMarkedMissed(habit.id, day);
                                                    return (
                                                        <Pressable
                                                            key={day}
                                                            style={[
                                                                styles.matrixDataCell,
                                                                { borderRightColor: colors.border, backgroundColor: colors.surface },
                                                                (beforeReg || future) && { opacity: 0.4 },
                                                                isExempt && { backgroundColor: isDark ? 'rgba(139, 92, 246, 0.12)' : '#F5F3FF' },
                                                            ]}
                                                            onPress={() => !beforeReg && !future && toggleMatrixCell(habit.id, day)}
                                                            disabled={beforeReg || future}
                                                        >
                                                            {isExempt ? (
                                                                <View style={[styles.exemptMarkerDot, { borderColor: '#8B5CF6' }]} />
                                                            ) : isChecked ? (
                                                                <Ionicons name="checkmark" size={14} color={colors.primary} />
                                                            ) : beforeReg || future ? (
                                                                <Text style={{ color: colors.secondaryText, fontSize: 13, fontFamily: fonts.medium }}>-</Text>
                                                            ) : missed ? (
                                                                <Ionicons name="close" size={13} color={colors.danger} accessibilityLabel={isUrdu ? '???' : 'Missed'} />
                                                            ) : missed ? (
                                                                <Ionicons name="close" size={13} color={colors.danger} accessibilityLabel={isUrdu ? '???' : 'Missed'} />
                                                            ) : null}
                                                        </Pressable>
                                                    );
                                                })}
                                                <View style={[styles.metricBodyCell, { borderRightColor: colors.border, backgroundColor: colors.background }]}>
                                                    <Text style={[styles.metricTotalText, { color: colors.text, fontFamily: fonts.medium }]}>{stats.total}</Text>
                                                </View>
                                                <View style={[styles.metricBodyCell, { borderRightColor: colors.border, backgroundColor: colors.background }]}>
                                                    <Text style={[styles.metricPrayedText, { color: colors.primary, fontFamily: fonts.bold }]}>{stats.prayed}</Text>
                                                </View>
                                                <View style={[styles.metricBodyCell, { borderRightColor: colors.border, backgroundColor: colors.background }]}>
                                                    <Text style={[styles.metricMissedText, { color: colors.danger, fontFamily: fonts.bold }]}>{stats.missed}</Text>
                                                </View>
                                            </View>
                                        );
                                    })}

                                    {/* Excel-style Add Habit row at the end of the table */}
                                    <TouchableOpacity
                                        style={[
                                            styles.tableBodyRow,
                                            styles.addHabitTableRow,
                                            {
                                                borderBottomColor: colors.border,
                                                backgroundColor: isDark ? 'rgba(15, 41, 30, 0.25)' : '#F0FDF4',
                                            },
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setAddHabitModalVisible(true);
                                        }}
                                        activeOpacity={0.7}
                                    >
                                        {daysInMonth.map((day) => (
                                            <View
                                                key={`add-day-${day}`}
                                                style={[styles.matrixDataCell, { borderRightColor: colors.border, backgroundColor: 'transparent' }]}
                                            >
                                                <Ionicons name="add" size={11} color={isDark ? 'rgba(255,255,255,0.2)' : 'rgba(5, 150, 105, 0.35)'} />
                                            </View>
                                        ))}
                                        <View style={[styles.metricBodyCell, { borderRightColor: colors.border, backgroundColor: 'transparent' }]} />
                                        <View style={[styles.metricBodyCell, { borderRightColor: colors.border, backgroundColor: 'transparent' }]} />
                                        <View style={[styles.metricBodyCell, { borderRightColor: colors.border, backgroundColor: 'transparent' }]} />
                                    </TouchableOpacity>
                                </View>
                            </ScrollView>
                        </View>
                    )}

                    <Text style={[styles.summaryTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                        {months[selectedMonth]} {selectedYear} {isUrdu ? 'مجموعی نماز کارکردگی' : 'Overall Salah Analytics'}
                    </Text>
                    <View ref={qazaSyncTargetRef} style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)' }]}>
                        {!hasRecordsInMonth && (
                            <View style={[styles.emptyInlineBanner, { backgroundColor: isDark ? '#2D2415' : '#FEF3C7', borderColor: '#F59E0B' }]}>
                                <Ionicons name="information-circle-outline" size={16} color="#D97706" />
                                <Text style={[styles.emptyInlineText, { color: isDark ? '#FDE68A' : '#92400E', fontFamily: fonts.medium }]}>
                                    {isUrdu
                                        ? 'اس مہینے کے لیے کوئی نماز یا معمول درج نہیں ہے۔'
                                        : `No prayer activity was marked for ${months[selectedMonth]} ${selectedYear}.`}
                                </Text>
                            </View>
                        )}

                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, { color: colors.text, fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 15, lineHeight: 21 }]}>
                                {isUrdu ? 'کل واجب نمازیں:' : 'Total Required Prescribed Prayers:'}
                            </Text>
                            <Text style={[styles.summaryValueText, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }]}>
                                {totalExpectedPrayers}
                            </Text>
                        </View>
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, { color: colors.text, fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 15, lineHeight: 21 }]}>
                                {isUrdu ? 'ادا شدہ نمازیں:' : 'Prayed On-Time:'}
                            </Text>
                            <Text style={[styles.prayedValueText, { color: colors.primary, fontFamily: fonts.bold, includeFontPadding: false }]}>
                                {totalPrayedCount}
                            </Text>
                        </View>
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, { color: colors.text, fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 15, lineHeight: 21 }]}>
                                {isUrdu ? 'چھوٹی ہوئی نمازیں:' : 'Missed Total:'}
                            </Text>
                            <Text style={[styles.missedValueText, { color: colors.danger, fontFamily: fonts.bold, includeFontPadding: false }]}>
                                {totalMissedCount}
                            </Text>
                        </View>

                        <View style={[styles.progressContainerBlock, { borderTopColor: colors.border }]}>
                            <View style={styles.progressTextRow}>
                                <Text style={[styles.progressLabel, { color: colors.primary, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 15, lineHeight: 21 }]}>
                                    {isUrdu ? 'ماہانہ تسلسل کا تناسب:' : 'Monthly Consistency Rate:'}
                                </Text>
                                <Text style={[styles.progressPercentText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {prayerCompletionPercentage.toFixed(0)}%
                                </Text>
                            </View>
                            <View style={[styles.progressBarBackground, { backgroundColor: colors.border }]}>
                                <View style={[styles.progressBarFill, { backgroundColor: colors.primary, width: `${prayerCompletionPercentage}%` }]} />
                            </View>
                        </View>
                    </View>

                    {/* Prominent Monthly Summary & Export Action Card */}
                    <TouchableOpacity
                        ref={habitsTargetRef}
                        style={[
                            styles.exportPdfBannerCard,
                            {
                                backgroundColor: isDark ? '#1C2E24' : '#F0FDF4',
                                borderColor: colors.primary,
                            },
                        ]}
                        onPress={() => setExportModalVisible(true)}
                        activeOpacity={0.85}
                    >
                        <View style={styles.exportPdfBannerLeft}>
                            <View style={[styles.exportPdfIconCircle, { backgroundColor: colors.primary }]}>
                                <Ionicons name="share-social-outline" size={22} color="#FFFFFF" />
                            </View>
                            <View style={{ flex: 1, marginLeft: 12 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                    <Text style={[styles.exportPdfBannerTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 16.5 }]}>
                                        {isUrdu ? 'ماہانہ خلاصہ اور ایکسپورٹ' : 'Monthly Summary & Export'}
                                    </Text>
                                    <View style={[styles.formatBadge, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                        <Text style={[styles.formatBadgeText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                            PDF
                                        </Text>
                                    </View>
                                    <View style={[styles.formatBadge, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                        <Text style={[styles.formatBadgeText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                            IMAGE
                                        </Text>
                                    </View>
                                </View>
                                <Text style={[styles.exportPdfBannerSub, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu
                                        ? `${months[selectedMonth]} ${selectedYear} کا مکمل ریکارڈ پی ڈی ایف یا تصویر کے طور پر ایکسپورٹ کریں`
                                        : `Export or share ${months[selectedMonth]} ${selectedYear} prayer matrix as clean PDF, image, or save to gallery`}
                                </Text>
                            </View>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={colors.primary} />
                    </TouchableOpacity>
                </ScrollView>
            </View>

            {/* Export Action Sheet Modal */}
            <Modal
                visible={exportModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setExportModalVisible(false)}
            >
                {exportModalVisible && <View style={styles.modalBackdrop}>
                    <TouchableOpacity
                        style={StyleSheet.absoluteFill}
                        activeOpacity={1}
                        onPress={() => setExportModalVisible(false)}
                    />
                    <View
                        style={[
                            styles.modalSheet,
                            { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                    >
                        {/* Drag Handle */}
                        <View style={styles.modalHandleWrapper}>
                            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
                        </View>

                        {/* Modal Header */}
                        <View style={styles.modalHeader}>
                            <View>
                                <Text style={[styles.modalTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'ماہانہ سمری ایکسپورٹ' : 'Export Monthly Summary'}
                                </Text>
                                <Text style={[styles.modalSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {months[selectedMonth]} {selectedYear}
                                </Text>
                            </View>
                            <TouchableOpacity
                                onPress={() => setExportModalVisible(false)}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <Ionicons name="close" size={22} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            showsVerticalScrollIndicator={true}
                            nestedScrollEnabled={true}
                            contentContainerStyle={styles.modalScroll}
                        >
                            {/* Year & Month Selection Row in Modal */}
                            <Text style={[styles.modalSectionLabel, { color: colors.secondaryText, fontFamily: fonts.bold }]}>
                                {isUrdu ? 'مہینہ اور سال منتخب کریں' : 'SELECT MONTH AND YEAR'}
                            </Text>

                            <View style={styles.modalPickerRow}>
                                <View style={[styles.modalYearBox, { backgroundColor: isDark ? '#1e293b' : '#f8fafc', borderColor: colors.border }]}>
                                    <TouchableOpacity
                                        style={styles.modalYearArrow}
                                        onPress={() => setSelectedYear((prev) => prev - 1)}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons name="chevron-back" size={16} color={colors.primary} />
                                    </TouchableOpacity>
                                    <Text style={[styles.modalYearText, { color: colors.text, fontFamily: fonts.bold }]}>
                                        {selectedYear}
                                    </Text>
                                    <TouchableOpacity
                                        style={styles.modalYearArrow}
                                        onPress={() => setSelectedYear((prev) => Math.min(currentYear, prev + 1))}
                                        disabled={selectedYear >= currentYear}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons
                                            name="chevron-forward"
                                            size={16}
                                            color={selectedYear >= currentYear ? colors.border : colors.primary}
                                        />
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {/* Horizontal Month Chips */}
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalMonthScroll}>
                                {months.map((m, idx) => (
                                    <TouchableOpacity
                                        key={`modal-m-${m}`}
                                        style={[
                                            styles.modalMonthPill,
                                            { backgroundColor: colors.border },
                                            selectedMonth === idx && { backgroundColor: colors.primary },
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setSelectedMonth(idx);
                                        }}
                                        activeOpacity={0.75}
                                    >
                                        <Text
                                            style={[
                                                styles.modalMonthPillText,
                                                { color: selectedMonth === idx ? '#FFFFFF' : colors.text, fontFamily: fonts.semiBold },
                                            ]}
                                        >
                                            {m}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            {/* Live Card Snapshot Preview (Captured by react-native-view-shot) */}
                            <View style={styles.previewHeaderLabelRow}>
                                <Text style={[styles.modalSectionLabel, { color: colors.secondaryText, fontFamily: fonts.bold, marginTop: 14, marginBottom: 0 }]}>
                                    {isUrdu ? 'کارڈ اور 30 روزہ کیلنڈر ٹیبل کا پیش نظارہ' : 'SUMMARY & 30-DAY CALENDAR PREVIEW'}
                                </Text>
                                <Text style={[styles.previewScrollHint, { color: colors.primary, fontFamily: fonts.medium }]}>
                                    {isUrdu ? 'مکمل مہینہ دیکھنے کے لیے نیچے اسکرول کریں' : 'Scroll down to view all days'}
                                </Text>
                            </View>

                            <View
                                ref={exportCardPreviewRef}
                                collapsable={false}
                                style={[
                                    styles.snapshotCard,
                                    {
                                        backgroundColor: isDark ? '#16231d' : '#FFFFFF',
                                        borderColor: colors.primary,
                                    },
                                ]}
                            >
                                <View style={styles.snapshotHeader}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.snapshotBrand, { color: colors.primary, fontFamily: fonts.bold }]}>
                                            My Deen Diary
                                        </Text>
                                        <Text style={[styles.snapshotMonth, { color: colors.text, fontFamily: fonts.bold }]}>
                                            {months[selectedMonth]} {selectedYear}
                                            {hijriMonthYear ? ` (${hijriMonthYear})` : ''}
                                        </Text>
                                        <Text style={[styles.snapshotUser, { color: colors.secondaryText, fontFamily: fonts.medium }]} numberOfLines={1}>
                                            {userName}
                                        </Text>
                                    </View>
                                    <View style={[styles.snapshotBadge, { backgroundColor: isDark ? '#1f382a' : '#E8F5E9', borderColor: colors.primary }]}>
                                        <Text style={[styles.snapshotBadgeText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                            Monthly Summary
                                        </Text>
                                    </View>
                                </View>

                                {/* Notice if empty */}
                                {!hasRecordsInMonth && (
                                    <View style={[styles.snapshotNotice, { backgroundColor: isDark ? '#2D2415' : '#FEF3C7', borderColor: '#F59E0B' }]}>
                                        <Ionicons name="information-circle-outline" size={16} color="#D97706" />
                                        <Text style={[styles.snapshotNoticeText, { color: isDark ? '#FDE68A' : '#92400E', fontFamily: fonts.medium }]}>
                                            {isUrdu
                                                ? 'توجہ: اس مہینے کے لیے کوئی ریکارڈ درج نہیں ہے۔'
                                                : `Notice: No prayer activity was marked for this month.`}
                                        </Text>
                                    </View>
                                )}

                                {/* 4 Stat Boxes Grid */}
                                <View style={styles.snapshotStatsGrid}>
                                    <View style={[styles.snapshotStatBox, { backgroundColor: isDark ? '#1e2e26' : '#F0FDF4', borderColor: isDark ? '#284635' : '#BBF7D0' }]}>
                                        <Text style={[styles.snapshotStatVal, { color: colors.primary, fontFamily: fonts.bold }]}>
                                            {totalExpectedPrayers}
                                        </Text>
                                        <Text style={[styles.snapshotStatLbl, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                            {isUrdu ? 'واجب نمازیں' : 'Prescribed'}
                                        </Text>
                                    </View>

                                    <View style={[styles.snapshotStatBox, { backgroundColor: isDark ? '#1e2e26' : '#F0FDF4', borderColor: isDark ? '#284635' : '#BBF7D0' }]}>
                                        <Text style={[styles.snapshotStatVal, { color: colors.primary, fontFamily: fonts.bold }]}>
                                            {totalPrayedCount}
                                        </Text>
                                        <Text style={[styles.snapshotStatLbl, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                            {isUrdu ? 'ادا شدہ' : 'Prayed'}
                                        </Text>
                                    </View>

                                    <View style={[styles.snapshotStatBox, { backgroundColor: isDark ? '#2a1a1a' : '#FEF2F2', borderColor: isDark ? '#4c2626' : '#FECACA' }]}>
                                        <Text style={[styles.snapshotStatVal, { color: colors.danger, fontFamily: fonts.bold }]}>
                                            {totalMissedCount}
                                        </Text>
                                        <Text style={[styles.snapshotStatLbl, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                            {isUrdu ? 'قضا' : 'Missed'}
                                        </Text>
                                    </View>

                                    <View style={[styles.snapshotStatBox, { backgroundColor: isDark ? '#1e2e26' : '#F0FDF4', borderColor: isDark ? '#284635' : '#BBF7D0' }]}>
                                        <Text style={[styles.snapshotStatVal, { color: colors.primary, fontFamily: fonts.bold }]}>
                                            {prayerCompletionPercentage.toFixed(0)}%
                                        </Text>
                                        <Text style={[styles.snapshotStatLbl, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                            {isUrdu ? 'تسلسل' : 'Rate'}
                                        </Text>
                                    </View>
                                </View>

                                {/* Printable Monthly Calendar Table Grid */}
                                <View style={[styles.previewTableContainer, { borderColor: isDark ? '#284635' : '#E5E7EB' }]}>
                                    {/* Table Header */}
                                    <View style={[styles.previewTableHeader, { backgroundColor: colors.primary }]}>
                                        <Text style={[styles.previewTh, styles.previewColDate]}>Date</Text>
                                        <Text style={[styles.previewTh, styles.previewColDay]}>Day</Text>
                                        <Text style={[styles.previewTh, styles.previewColPrayer]}>Fajr</Text>
                                        <Text style={[styles.previewTh, styles.previewColPrayer]}>Dhuhr</Text>
                                        <Text style={[styles.previewTh, styles.previewColPrayer]}>Asr</Text>
                                        <Text style={[styles.previewTh, styles.previewColPrayer]}>Magh</Text>
                                        <Text style={[styles.previewTh, styles.previewColPrayer]}>Isha</Text>
                                        <Text style={[styles.previewTh, styles.previewColStatus]}>Status</Text>
                                    </View>

                                    {/* Table Rows for all days */}
                                    {daysInMonth.map((d) => {
                                        const isDis = isBeforeSignup(d) || isFutureDay(d);
                                        const dateObj = new Date(selectedYear, selectedMonth, d);
                                        const dayAbbr = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][dateObj.getDay()];
                                        const isJumuah = dateObj.getDay() === 5;
                                        const cellDateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                                        const isExempt = (pKey: string) => !!matrixData[`${pKey}_exempt_${d}`] || (exemptDatesMap[cellDateStr]?.includes(pKey) ?? false);

                                        const fajrDone = matrixData[`fajr_${d}`];
                                        const dhuhrDone = matrixData[`dhuhr_${d}`];
                                        const asrDone = matrixData[`asr_${d}`];
                                        const maghribDone = matrixData[`maghrib_${d}`];
                                        const ishaDone = matrixData[`isha_${d}`];

                                        let dayDoneCount = 0;
                                        if (fajrDone) dayDoneCount++;
                                        if (dhuhrDone) dayDoneCount++;
                                        if (asrDone) dayDoneCount++;
                                        if (maghribDone) dayDoneCount++;
                                        if (ishaDone) dayDoneCount++;

                                        return (
                                            <View
                                                key={`day-row-${d}`}
                                                style={[
                                                    styles.previewTableRow,
                                                    {
                                                        backgroundColor: isJumuah
                                                            ? isDark ? '#142e20' : '#f0fdf4'
                                                            : d % 2 === 0
                                                            ? isDark ? '#1a2923' : '#f9fafb'
                                                            : isDark ? '#16231d' : '#ffffff',
                                                        borderBottomColor: isDark ? '#284635' : '#E5E7EB',
                                                    },
                                                ]}
                                            >
                                                <Text style={[styles.previewTd, styles.previewColDate, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                                    {String(d).padStart(2, '0')}
                                                </Text>
                                                <Text style={[styles.previewTd, styles.previewColDay, { color: isJumuah ? colors.primary : colors.secondaryText, fontFamily: fonts.medium }]}>
                                                    {dayAbbr}
                                                </Text>

                                                {/* Fajr */}
                                                <View style={[styles.previewTdBox, styles.previewColPrayer]}>
                                                    {isDis ? (
                                                        <Text style={[styles.previewDash, { color: colors.secondaryText }]}>-</Text>
                                                    ) : isExempt('fajr') ? (
                                                        <Ionicons name="ellipse-outline" size={10} color="#8B5CF6" />
                                                    ) : fajrDone ? (
                                                        <Ionicons name="checkmark" size={12} color="#059669" />
                                                    ) : (
                                                        <Ionicons name="close" size={10} color="#EF4444" />
                                                    )}
                                                </View>

                                                {/* Dhuhr */}
                                                <View style={[styles.previewTdBox, styles.previewColPrayer]}>
                                                    {isDis ? (
                                                        <Text style={[styles.previewDash, { color: colors.secondaryText }]}>-</Text>
                                                    ) : isExempt('dhuhr') ? (
                                                        <Ionicons name="ellipse-outline" size={10} color="#8B5CF6" />
                                                    ) : dhuhrDone ? (
                                                        <Ionicons name="checkmark" size={12} color="#059669" />
                                                    ) : (
                                                        <Ionicons name="close" size={10} color="#EF4444" />
                                                    )}
                                                </View>

                                                {/* Asr */}
                                                <View style={[styles.previewTdBox, styles.previewColPrayer]}>
                                                    {isDis ? (
                                                        <Text style={[styles.previewDash, { color: colors.secondaryText }]}>-</Text>
                                                    ) : isExempt('asr') ? (
                                                        <Ionicons name="ellipse-outline" size={10} color="#8B5CF6" />
                                                    ) : asrDone ? (
                                                        <Ionicons name="checkmark" size={12} color="#059669" />
                                                    ) : (
                                                        <Ionicons name="close" size={10} color="#EF4444" />
                                                    )}
                                                </View>

                                                {/* Maghrib */}
                                                <View style={[styles.previewTdBox, styles.previewColPrayer]}>
                                                    {isDis ? (
                                                        <Text style={[styles.previewDash, { color: colors.secondaryText }]}>-</Text>
                                                    ) : isExempt('maghrib') ? (
                                                        <Ionicons name="ellipse-outline" size={10} color="#8B5CF6" />
                                                    ) : maghribDone ? (
                                                        <Ionicons name="checkmark" size={12} color="#059669" />
                                                    ) : (
                                                        <Ionicons name="close" size={10} color="#EF4444" />
                                                    )}
                                                </View>

                                                {/* Isha */}
                                                <View style={[styles.previewTdBox, styles.previewColPrayer]}>
                                                    {isDis ? (
                                                        <Text style={[styles.previewDash, { color: colors.secondaryText }]}>-</Text>
                                                    ) : isExempt('isha') ? (
                                                        <Ionicons name="ellipse-outline" size={10} color="#8B5CF6" />
                                                    ) : ishaDone ? (
                                                        <Ionicons name="checkmark" size={12} color="#059669" />
                                                    ) : (
                                                        <Ionicons name="close" size={10} color="#EF4444" />
                                                    )}
                                                </View>

                                                {/* Status */}
                                                <View style={[styles.previewTdBox, styles.previewColStatus]}>
                                                    {isDis ? (
                                                        <Text style={[styles.previewStatusText, { color: colors.secondaryText }]}>-</Text>
                                                    ) : dayDoneCount === 5 ? (
                                                        <Text style={[styles.previewStatusText, { color: '#059669', fontFamily: fonts.bold }]}>5/5 Done</Text>
                                                    ) : dayDoneCount > 0 ? (
                                                        <Text style={[styles.previewStatusText, { color: '#D97706', fontFamily: fonts.medium }]}>{dayDoneCount}/5</Text>
                                                    ) : (
                                                        <Text style={[styles.previewStatusText, { color: '#EF4444', fontFamily: fonts.medium }]}>Missed</Text>
                                                    )}
                                                </View>
                                            </View>
                                        );
                                    })}
                                </View>

                                <View style={styles.snapshotFooter}>
                                    <Text style={[styles.snapshotFooterText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                        Generated from My Deen Diary
                                    </Text>
                                </View>
                            </View>

                            {/* 3 Clear Action Buttons */}
                            <View style={styles.modalActionButtons}>
                                {/* [ Share / Save as PDF ] */}
                                <TouchableOpacity
                                    style={[styles.actionBtn, styles.actionBtnPrimary, { backgroundColor: colors.primary }]}
                                    onPress={handleExportPDF}
                                    disabled={exportingType !== null}
                                    activeOpacity={0.8}
                                >
                                    {exportingType === 'pdf' ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <Ionicons name="document-text-outline" size={19} color="#FFFFFF" />
                                    )}
                                    <Text style={[styles.actionBtnText, { color: '#FFFFFF', fontFamily: fonts.bold }]}>
                                        {isUrdu ? 'پی ڈی ایف شیئر یا محفوظ کریں' : 'Share / Save as PDF'}
                                    </Text>
                                </TouchableOpacity>

                                {/* [ Share as Image ] */}
                                <TouchableOpacity
                                    style={[styles.actionBtn, styles.actionBtnSecondary, { borderColor: colors.primary, backgroundColor: isDark ? '#1e293b' : '#F8FAFC' }]}
                                    onPress={handleShareImage}
                                    disabled={exportingType !== null}
                                    activeOpacity={0.8}
                                >
                                    {exportingType === 'image' ? (
                                        <ActivityIndicator size="small" color={colors.primary} />
                                    ) : (
                                        <Ionicons name="share-social-outline" size={19} color={colors.primary} />
                                    )}
                                    <Text style={[styles.actionBtnText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                        {isUrdu ? 'بطور تصویر شیئر کریں' : 'Share as Image'}
                                    </Text>
                                </TouchableOpacity>

                                {/* [ Save Image to Gallery ] */}
                                <TouchableOpacity
                                    style={[styles.actionBtn, styles.actionBtnSecondary, { borderColor: colors.border, backgroundColor: isDark ? '#1e293b' : '#F8FAFC' }]}
                                    onPress={handleSaveImageToGallery}
                                    disabled={exportingType !== null}
                                    activeOpacity={0.8}
                                >
                                    {exportingType === 'gallery' ? (
                                        <ActivityIndicator size="small" color={colors.text} />
                                    ) : (
                                        <Ionicons name="download-outline" size={19} color={colors.text} />
                                    )}
                                    <Text style={[styles.actionBtnText, { color: colors.text, fontFamily: fonts.bold }]}>
                                        {isUrdu ? 'تصویر گیلری میں محفوظ کریں' : 'Save Image to Gallery'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </ScrollView>
                    </View>
                </View>}
            </Modal>

            {/* Add Custom Habit Modal Sheet */}
            <Modal
                visible={addHabitModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setAddHabitModalVisible(false)}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.modalBackdrop}
                >
                    <TouchableOpacity
                        style={StyleSheet.absoluteFill}
                        activeOpacity={1}
                        onPress={() => setAddHabitModalVisible(false)}
                    />
                    <View
                        style={[
                            styles.habitModalSheet,
                            { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                    >
                        {/* Drag Handle */}
                        <View style={styles.modalHandleWrapper}>
                            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
                        </View>

                        {/* Modal Header */}
                        <View style={styles.modalHeader}>
                            <View>
                                <Text style={[styles.modalTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'نئی عادت شامل کریں' : 'Add Custom Habit'}
                                </Text>
                                <Text style={[styles.modalSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {isUrdu ? 'روزمرہ کی ذاتی عادت یا نفل عبادت درج کریں' : 'Track personal daily deen goals or nafl habits'}
                                </Text>
                            </View>
                            <TouchableOpacity
                                onPress={() => setAddHabitModalVisible(false)}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <Ionicons name="close" size={22} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.habitModalBody}>
                            <Text style={[styles.habitInputLabel, { color: colors.secondaryText, fontFamily: fonts.semiBold }]}>
                                {isUrdu ? 'عادت کا نام' : 'HABIT NAME'}
                            </Text>
                            <TextInput
                                style={[
                                    styles.habitTextInput,
                                    {
                                        backgroundColor: isDark ? '#1e293b' : '#F8FAFC',
                                        borderColor: colors.border,
                                        color: colors.text,
                                        fontFamily: fonts.regular,
                                    },
                                ]}
                                placeholder={isUrdu ? 'مثال کے طور پر: تہجد، سورۃ الملک، صدقہ' : 'e.g., Tahajjud, Surah Al-Mulk, Daily Sadaqah'}
                                placeholderTextColor={colors.secondaryText}
                                value={newHabitInput}
                                onChangeText={setNewHabitInput}
                                autoFocus={true}
                                maxLength={30}
                            />

                            <View style={styles.habitModalActions}>
                                <TouchableOpacity
                                    style={[styles.habitCancelBtn, { borderColor: colors.border }]}
                                    onPress={() => {
                                        setNewHabitInput('');
                                        setAddHabitModalVisible(false);
                                    }}
                                    activeOpacity={0.7}
                                >
                                    <Text style={[styles.habitCancelBtnText, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'منسوخ کریں' : 'Cancel'}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[
                                        styles.habitSaveBtn,
                                        {
                                            backgroundColor: newHabitInput.trim() ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
                                        },
                                    ]}
                                    onPress={handleCreateCustomHabit}
                                    disabled={!newHabitInput.trim()}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons
                                        name="checkmark"
                                        size={18}
                                        color={newHabitInput.trim() ? '#FFFFFF' : colors.secondaryText}
                                    />
                                    <Text
                                        style={[
                                            styles.habitSaveBtnText,
                                            {
                                                color: newHabitInput.trim() ? '#FFFFFF' : colors.secondaryText,
                                                fontFamily: fonts.bold,
                                            },
                                        ]}
                                    >
                                        {isUrdu ? 'محفوظ کریں' : 'Add Habit'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Monthly Log Spotlight Walkthrough */}
            <WalkthroughModal
                {...spotlight}
                screenKey="monthly"
                targetRefs={{
                    grid: gridTargetRef,
                    qazasync: qazaSyncTargetRef,
                    habits: habitsTargetRef,
                }}
                onStepChange={handleWalkthroughStepChange}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    fullBackground: { flex: 1 },
    headerContainer: {
        height: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
    },
    backButton: {
        width: 32,
        height: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        color: '#FFFFFF',
        textAlign: 'center',
        flex: 1,
        paddingHorizontal: 8,
    },
    headerExportButton: {
        width: 32,
        height: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    bodyContainer: {
        flex: 1,
        paddingHorizontal: 16,
        paddingTop: 10,
    },
    mainScrollContent: { paddingBottom: 16 },
    headerBlock: { marginBottom: 8 },
    headerTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 2,
    },
    subText: { fontSize: 12, flex: 1, marginRight: 8 },
    yearSelectorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 6,
        paddingVertical: 3,
    },
    yearNavBtn: {
        padding: 4,
    },
    yearText: {
        fontSize: 13,
        paddingHorizontal: 6,
    },
    monthPillScroll: { marginTop: 10 },
    monthPill: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 14, marginRight: 6 },
    monthPillText: { fontSize: 12 },
    loaderContainer: { height: 80, justifyContent: 'center', alignItems: 'center' },
    spreadsheetContainer: {
        borderRadius: 12,
        borderWidth: 1,
        overflow: 'hidden',
        marginVertical: 12,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    horizontalScroll: { paddingRight: 20 },
    tableHeaderRow: { flexDirection: 'row', height: 42, alignItems: 'center' },
    habitNameHeaderCell: { width: 140, paddingLeft: 10, justifyContent: 'center' },
    headerCellText: { color: '#FFFFFF', fontSize: 10, letterSpacing: 0.5 },
    dayHeaderCell: { width: 36, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: 'rgba(229,226,217,0.3)' },
    dayCellText: { fontSize: 12 },
    metricHeaderCell: { width: 48, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.2)' },
    metricHeaderText: { color: '#FFFFFF', fontSize: 9, letterSpacing: 0.5 },
    tableBodyRow: { flexDirection: 'row', height: 40, alignItems: 'center', borderBottomWidth: 1 },
    habitNameBodyCell: { width: 140, paddingLeft: 10, justifyContent: 'center', height: '100%', borderRightWidth: 1 },
    habitLabelText: { fontSize: 11 },
    matrixDataCell: { width: 36, height: '100%', alignItems: 'center', justifyContent: 'center', borderRightWidth: 1 },
    metricBodyCell: { width: 48, height: '100%', alignItems: 'center', justifyContent: 'center', borderRightWidth: 1 },
    metricTotalText: { fontSize: 11 },
    metricPrayedText: { fontSize: 11 },
    metricMissedText: { fontSize: 11 },
    addHabitTableRow: {
        height: 38,
    },
    addHabitNameCell: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    addHabitRowText: {
        fontSize: 10.5,
    },
    summaryTitle: { fontSize: 14, marginVertical: 10, letterSpacing: 0.3 },
    summaryCard: {
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    emptyInlineBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        marginBottom: 10,
    },
    emptyInlineText: {
        fontSize: 12,
        flex: 1,
    },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
    summaryLabel: { fontSize: 13 },
    summaryValueText: { fontSize: 13 },
    prayedValueText: { fontSize: 13 },
    missedValueText: { fontSize: 13 },
    progressContainerBlock: { marginTop: 12, borderTopWidth: 1, paddingTop: 12 },
    progressTextRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    progressLabel: { fontSize: 13 },
    progressPercentText: { fontSize: 13 },
    progressBarBackground: { height: 8, borderRadius: 4, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 4 },
    exportPdfBannerCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        borderRadius: 14,
        borderWidth: 1,
        marginTop: 16,
        marginBottom: 28,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    exportPdfBannerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: 10,
    },
    exportPdfIconCircle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    exportPdfBannerTitle: {
        fontSize: 15,
    },
    formatBadge: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 5,
        borderWidth: 1,
    },
    formatBadgeText: {
        fontSize: 9.5,
        letterSpacing: 0.5,
    },
    exportPdfBannerSub: {
        fontSize: 12,
        lineHeight: 16,
        marginTop: 2,
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalSheet: {
        borderTopLeftRadius: 22,
        borderTopRightRadius: 22,
        borderWidth: 1,
        borderBottomWidth: 0,
        maxHeight: '92%',
        paddingBottom: 24,
    },
    modalHandleWrapper: {
        alignItems: 'center',
        paddingVertical: 10,
    },
    modalHandle: {
        width: 38,
        height: 4,
        borderRadius: 2,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingBottom: 12,
    },
    modalTitle: {
        fontSize: 17,
    },
    modalSubtitle: {
        fontSize: 12,
        marginTop: 2,
    },
    modalScroll: {
        paddingHorizontal: 20,
        paddingBottom: 24,
    },
    previewHeaderLabelRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        marginBottom: 8,
    },
    previewScrollHint: {
        fontSize: 11,
    },
    modalSectionLabel: {
        fontSize: 11,
        letterSpacing: 0.8,
        marginBottom: 8,
    },
    modalPickerRow: {
        marginBottom: 10,
    },
    modalYearBox: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    modalYearArrow: {
        padding: 4,
    },
    modalYearText: {
        fontSize: 15,
    },
    modalMonthScroll: {
        marginBottom: 10,
    },
    modalMonthPill: {
        paddingVertical: 6,
        paddingHorizontal: 14,
        borderRadius: 14,
        marginRight: 6,
    },
    modalMonthPillText: {
        fontSize: 12,
    },
    snapshotCard: {
        borderRadius: 14,
        padding: 16,
        borderWidth: 1.5,
        marginBottom: 16,
    },
    snapshotHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    snapshotBrand: {
        fontSize: 13,
        letterSpacing: 0.5,
        textTransform: 'uppercase',
    },
    snapshotMonth: {
        fontSize: 18,
        marginTop: 2,
    },
    snapshotUser: {
        fontSize: 12,
        marginTop: 2,
    },
    snapshotBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
        borderWidth: 1,
    },
    snapshotBadgeText: {
        fontSize: 10,
    },
    snapshotNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        marginBottom: 12,
    },
    snapshotNoticeText: {
        fontSize: 11.5,
        flex: 1,
    },
    snapshotStatsGrid: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: 12,
    },
    snapshotStatBox: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
    },
    snapshotStatVal: {
        fontSize: 16,
    },
    snapshotStatLbl: {
        fontSize: 10,
        marginTop: 2,
        textTransform: 'uppercase',
    },
    snapshotFooter: {
        alignItems: 'center',
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: '#E5E7EB',
        paddingTop: 8,
    },
    snapshotFooterText: {
        fontSize: 10.5,
    },
    modalActionButtons: {
        gap: 10,
        marginTop: 4,
    },
    actionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 13,
        borderRadius: 12,
        gap: 8,
    },
    actionBtnPrimary: {},
    actionBtnSecondary: {
        borderWidth: 1.5,
    },
    actionBtnText: {
        fontSize: 14,
    },
    previewTableContainer: {
        borderWidth: 1,
        borderRadius: 8,
        overflow: 'hidden',
        marginBottom: 12,
    },
    previewTableHeader: {
        flexDirection: 'row',
        height: 26,
        alignItems: 'center',
    },
    previewTh: {
        color: '#FFFFFF',
        fontSize: 9.5,
        fontWeight: '700',
        textAlign: 'center',
    },
    previewTableRow: {
        flexDirection: 'row',
        height: 22,
        alignItems: 'center',
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    previewTd: {
        fontSize: 9,
        textAlign: 'center',
    },
    previewTdBox: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    previewColDate: {
        width: 32,
    },
    previewColDay: {
        width: 26,
    },
    previewColPrayer: {
        flex: 1,
    },
    previewColStatus: {
        width: 58,
    },
    previewStatusText: {
        fontSize: 8.5,
        textAlign: 'center',
    },
    previewDash: {
        fontSize: 10,
        textAlign: 'center',
    },
    addCustomHabitCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        borderRadius: 14,
        borderWidth: 1.5,
        marginBottom: 28,
    },
    addCustomHabitLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: 10,
    },
    addCustomHabitIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    addCustomHabitTitle: {
        fontSize: 15,
    },
    addCustomHabitSub: {
        fontSize: 12,
        lineHeight: 16,
        marginTop: 2,
    },
    habitModalSheet: {
        borderTopLeftRadius: 22,
        borderTopRightRadius: 22,
        borderWidth: 1,
        borderBottomWidth: 0,
        paddingBottom: 28,
    },
    habitModalBody: {
        paddingHorizontal: 20,
        paddingTop: 8,
    },
    habitInputLabel: {
        fontSize: 11,
        letterSpacing: 0.8,
        marginBottom: 8,
    },
    habitTextInput: {
        height: 48,
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 14,
        fontSize: 14,
        marginBottom: 16,
    },
    habitModalActions: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 12,
    },
    habitCancelBtn: {
        paddingVertical: 11,
        paddingHorizontal: 18,
        borderRadius: 10,
        borderWidth: 1,
    },
    habitCancelBtnText: {
        fontSize: 13,
    },
    habitSaveBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 11,
        paddingHorizontal: 20,
        borderRadius: 10,
        gap: 6,
    },
    habitSaveBtnText: {
        fontSize: 13,
    },
    exemptMarkerDot: {
        width: 9,
        height: 9,
        borderRadius: 4.5,
        borderWidth: 1.8,
    },
});
