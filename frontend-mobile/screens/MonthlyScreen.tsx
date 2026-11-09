import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { API_BASE_URL } from './config';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import {
    getLocalDateStr,
    getEmailKey,
    getMonthlyMatrixStorageKey,
    getTodayPrayersStorageKey,
    getTodayAzkarStorageKey,
} from '../services/trackingService';

export default function MonthlyScreen({ navigation }: any) {
    const { colors, isDark } = useTheme();
    const { t, isUrdu, fonts } = useLanguage();

    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [loading, setLoading] = useState(false);

    const MONTHS_EN = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
    ];

    const MONTHS_UR = [
        'جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون',
        'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر',
    ];

    const months = isUrdu ? MONTHS_UR : MONTHS_EN;
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();
    const currentDay = today.getDate();
    const todayDateStr = getLocalDateStr(today);

    const year = currentYear;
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
    const [signupDateStr, setSignupDateStr] = useState<string>('');

    const fetchMatrixAndHabits = async () => {
        const userEmail = await AsyncStorage.getItem('userEmail');

        const savedSignup = await AsyncStorage.getItem('userCreatedAt');
        if (savedSignup) setSignupDateStr(savedSignup);

        const savedCustom = await AsyncStorage.getItem('userCustomHabits');
        if (savedCustom) {
            try {
                const parsed = JSON.parse(savedCustom);
                const customMapped = parsed.map((h: any) => ({ id: h.id, key: h.name }));
                setHabits([...defaultHabits, ...customMapped]);
            } catch {
                // Ignore parse error
            }
        }

        // 1. Instantly read local matrix from AsyncStorage (zero delay)
        let localMatrix: Record<string, boolean> = {};
        const cachedRaw = await AsyncStorage.getItem(getMonthlyMatrixStorageKey(userEmail));
        if (cachedRaw) {
            try {
                localMatrix = JSON.parse(cachedRaw) || {};
            } catch {}
        }

        // 2. Also overlay today's prayers and azkar from local storage
        if (selectedMonth === currentMonth) {
            const todayPrayersRaw = await AsyncStorage.getItem(getTodayPrayersStorageKey(userEmail, todayDateStr));
            if (todayPrayersRaw) {
                try {
                    const todayPrayers = JSON.parse(todayPrayersRaw);
                    Object.keys(todayPrayers).forEach((key) => {
                        localMatrix[`${key}_${currentDay}`] = !!todayPrayers[key];
                    });
                } catch {}
            }

            const todayAzkarRaw = await AsyncStorage.getItem(getTodayAzkarStorageKey(userEmail, todayDateStr));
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

        // Render immediately with local state!
        setMatrixData(localMatrix);

        // 3. Cloud background fetch to sync remote matrix
        if (userEmail) {
            try {
                const response = await fetch(`${API_BASE_URL}/monthly-matrix/${userEmail}`);
                const data = await response.json();
                if (response.ok && data.matrix) {
                    const mergedMatrix = { ...data.matrix, ...localMatrix };
                    setMatrixData(mergedMatrix);
                    await AsyncStorage.setItem(getMonthlyMatrixStorageKey(userEmail), JSON.stringify(mergedMatrix));
                }
            } catch {
                // Non-blocking fallback
            }
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchMatrixAndHabits();
        }, [selectedMonth])
    );

    const toggleMatrixCell = async (habitId: string, day: number) => {
        soundHapticService.triggerFeedback();
        const key = `${habitId}_${day}`;
        const currentVal = !!matrixData[key];
        const nextVal = !currentVal;

        // 1. Immediately update UI
        const updatedMatrix = { ...matrixData, [key]: nextVal };
        setMatrixData(updatedMatrix);

        const userEmail = await AsyncStorage.getItem('userEmail');

        // 2. Persist to monthly matrix cache
        await AsyncStorage.setItem(getMonthlyMatrixStorageKey(userEmail), JSON.stringify(updatedMatrix)).catch(() => {});

        // 3. Real-Time Sync: If toggling today's date in current month, sync to today's prayer/azkar storage!
        if (day === currentDay && selectedMonth === currentMonth) {
            if (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(habitId)) {
                try {
                    const prayerKey = getTodayPrayersStorageKey(userEmail, todayDateStr);
                    const raw = await AsyncStorage.getItem(prayerKey);
                    const prayers = raw ? JSON.parse(raw) : {};
                    prayers[habitId] = nextVal;
                    await AsyncStorage.setItem(prayerKey, JSON.stringify(prayers));
                } catch {}
            } else if (habitId === 'morning_azkar') {
                try {
                    const azkarKey = getTodayAzkarStorageKey(userEmail, todayDateStr);
                    const raw = await AsyncStorage.getItem(azkarKey);
                    const azkar = raw ? JSON.parse(raw) : {};
                    azkar.morning = nextVal;
                    await AsyncStorage.setItem(azkarKey, JSON.stringify(azkar));
                } catch {}
            } else if (habitId === 'evening_azkar') {
                try {
                    const azkarKey = getTodayAzkarStorageKey(userEmail, todayDateStr);
                    const raw = await AsyncStorage.getItem(azkarKey);
                    const azkar = raw ? JSON.parse(raw) : {};
                    azkar.evening = nextVal;
                    await AsyncStorage.setItem(azkarKey, JSON.stringify(azkar));
                } catch {}
            }
        }

        // 4. Background cloud sync
        if (!userEmail) return;

        const dateStr = `${year}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

        try {
            await fetch(`${API_BASE_URL}/save-progress`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: userEmail,
                    date_str: dateStr,
                    [habitId]: nextVal,
                }),
            });
        } catch {
            // Silently ignore or rollback if needed
        }
    };

    const isBeforeSignup = (day: number) => {
        if (!signupDateStr) return false;
        const cellDateStr = `${year}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        return cellDateStr < signupDateStr;
    };

    const isFutureDay = (day: number) => {
        if (year > currentYear) return true;
        if (year === currentYear && selectedMonth > currentMonth) return true;
        if (year === currentYear && selectedMonth === currentMonth && day > currentDay) return true;
        return false;
    };

    const getRowStats = (habitId: string) => {
        let count = 0;
        let applicableDays = 0;
        daysInMonth.forEach((d) => {
            if (!isBeforeSignup(d) && !isFutureDay(d)) {
                applicableDays++;
                if (matrixData[`${habitId}_${d}`]) {
                    count++;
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
    let totalApplicableDays = 0;
    daysInMonth.forEach((d) => {
        if (!isBeforeSignup(d) && !isFutureDay(d)) totalApplicableDays++;
    });
    const totalExpectedPrayers = totalApplicableDays * 5;
    let totalPrayedCount = 0;
    prayerIds.forEach((id) => {
        totalPrayedCount += getRowStats(id).prayed;
    });
    const totalMissedCount = Math.max(0, totalExpectedPrayers - totalPrayedCount);
    const prayerCompletionPercentage = totalExpectedPrayers > 0 ? (totalPrayedCount / totalExpectedPrayers) * 100 : 0;

    const [exportingPdf, setExportingPdf] = useState(false);

    const handleExportMonthlyPDF = async () => {
        soundHapticService.triggerFeedback();
        setExportingPdf(true);

        try {
            const userEmail = (await AsyncStorage.getItem('userEmail')) || 'Servant of Allah';
            const userName = (await AsyncStorage.getItem('userName')) || 'Servant of Allah';

            let rowsHtml = '';
            daysInMonth.forEach((d) => {
                const isDis = isBeforeSignup(d) || isFutureDay(d);
                rowsHtml += `
                    <tr>
                        <td style="border: 1px solid #E5E7EB; padding: 6px; font-weight: bold; text-align: center; background: #F9FAFB;">Day ${d}</td>
                        ${habits
                        .map((h) => {
                            if (isDis) {
                                return '<td style="border: 1px solid #E5E7EB; padding: 6px; text-align: center; color: #CCC;">-</td>';
                            }
                            const isDone = matrixData[`${h.id}_${d}`];
                            return `
                                <td style="border: 1px solid #E5E7EB; padding: 6px; text-align: center;">
                                    ${isDone
                                        ? '<span style="color: #059669; font-weight: bold; font-size: 14px;">&#10003;</span>'
                                        : '<span style="color: #EF4444; font-size: 11px;">&#10007;</span>'
                                    }
                                </td>
                            `;
                        })
                        .join('')}
                    </tr>
                `;
            });

            const htmlContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="utf-8" />
                    <style>
                        body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; padding: 24px; color: #1F2937; }
                        .header { border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 16px; }
                        h1 { color: #059669; margin: 0 0 4px 0; font-size: 24px; }
                        .meta { color: #6B7280; font-size: 13px; margin: 0; }
                        .stats-grid { display: flex; gap: 16px; margin: 16px 0; }
                        .stat-box { background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 8px; padding: 10px 14px; flex: 1; text-align: center; }
                        .stat-val { font-size: 20px; font-weight: bold; color: #059669; }
                        .stat-lbl { font-size: 11px; color: #4B5563; text-transform: uppercase; margin-top: 2px; }
                        table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 14px; }
                        th { background-color: #059669; color: white; border: 1px solid #059669; padding: 8px 4px; text-align: center; font-size: 10px; }
                        tr:nth-child(even) { background-color: #F9FAFB; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <h1>My Deen Diary | ${months[selectedMonth]} ${year}</h1>
                        <p class="meta">Account: <strong>${userName}</strong> (${userEmail}) | Exported on ${new Date().toLocaleDateString()}</p>
                    </div>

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
                            <div class="stat-lbl">Missed</div>
                        </div>
                        <div class="stat-box">
                            <div class="stat-val">${prayerCompletionPercentage.toFixed(0)}%</div>
                            <div class="stat-lbl">Consistency</div>
                        </div>
                    </div>

                    <table>
                        <thead>
                            <tr>
                                <th>Day</th>
                                ${habits.map((h) => `<th>${t(h.key, h.key).toUpperCase()}</th>`).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                </body>
                </html>
            `;

            const { uri } = await Print.printToFileAsync({ html: htmlContent });
            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
            } else {
                Alert.alert(
                    isUrdu ? 'رپورٹ تیار ہے' : 'PDF Generated',
                    isUrdu ? 'پی ڈی ایف فائل تیار کر لی گئی ہے۔' : 'Your PDF report has been generated successfully.'
                );
            }
        } catch {
            Alert.alert(
                isUrdu ? 'رپورٹ کی خرابی' : 'Export Error',
                isUrdu ? 'دستاویز بنانے میں رکاوٹ پیش آئی۔' : 'Could not generate PDF document at this time.'
            );
        } finally {
            setExportingPdf(false);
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

                    <View style={styles.rightSpacer} />
                </View>
            </SafeAreaView>

            <View style={[styles.bodyContainer, { backgroundColor: colors.background }]}>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.mainScrollContent}>
                    <View style={styles.headerBlock}>
                        <Text style={[styles.subText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {t('monthlyMatrixSub')}
                        </Text>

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
                            <ActivityIndicator size="large" color={colors.primary} />
                        </View>
                    ) : (
                        <View style={[styles.spreadsheetContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={styles.horizontalScroll}>
                                <View>
                                    <View style={[styles.tableHeaderRow, { backgroundColor: colors.primary }]}>
                                        <View style={styles.habitNameHeaderCell}>
                                            <Text style={[styles.headerCellText, { fontFamily: fonts.bold }]}>
                                                {isUrdu ? 'نماز / معمول' : 'HABIT / SALAH'}
                                            </Text>
                                        </View>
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
                                        const labelText = t(habit.key, habit.key);
                                        return (
                                            <View key={habit.id} style={[styles.tableBodyRow, { borderBottomColor: colors.border }]}>
                                                <View style={[styles.habitNameBodyCell, { borderRightColor: colors.border, backgroundColor: colors.surface }]}>
                                                    <Text style={[styles.habitLabelText, { color: colors.text, fontFamily: fonts.semiBold }]} numberOfLines={1}>
                                                        {labelText}
                                                    </Text>
                                                </View>
                                                {daysInMonth.map((day) => {
                                                    const key = `${habit.id}_${day}`;
                                                    const isChecked = !!matrixData[key];
                                                    const beforeReg = isBeforeSignup(day);
                                                    const future = isFutureDay(day);
                                                    return (
                                                        <TouchableOpacity
                                                            key={day}
                                                            style={[
                                                                styles.matrixDataCell,
                                                                { borderRightColor: colors.border, backgroundColor: colors.surface },
                                                                (beforeReg || future) && { opacity: 0.4 },
                                                            ]}
                                                            onPress={() => !beforeReg && !future && toggleMatrixCell(habit.id, day)}
                                                            disabled={beforeReg || future}
                                                            activeOpacity={0.7}
                                                        >
                                                            {isChecked ? (
                                                                <Ionicons name="checkmark" size={14} color={colors.primary} />
                                                            ) : beforeReg || future ? (
                                                                <Text style={{ color: colors.secondaryText, fontSize: 13, fontFamily: fonts.medium }}>-</Text>
                                                            ) : null}
                                                        </TouchableOpacity>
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
                                </View>
                            </ScrollView>
                        </View>
                    )}

                    <Text style={[styles.summaryTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                        {months[selectedMonth]} {isUrdu ? 'مجموعی نماز کارکردگی' : 'Overall Salah Analytics'}
                    </Text>
                    <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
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

                    {/* Prominent Monthly Summary & Export PDF Card */}
                    <TouchableOpacity
                        style={[
                            styles.exportPdfBannerCard,
                            {
                                backgroundColor: isDark ? '#1C2E24' : '#F0FDF4',
                                borderColor: colors.primary,
                            },
                        ]}
                        onPress={handleExportMonthlyPDF}
                        disabled={exportingPdf}
                        activeOpacity={0.85}
                    >
                        <View style={styles.exportPdfBannerLeft}>
                            <View style={[styles.exportPdfIconCircle, { backgroundColor: colors.primary }]}>
                                {exportingPdf ? (
                                    <ActivityIndicator size="small" color="#FFFFFF" />
                                ) : (
                                    <Ionicons name="document-text-outline" size={22} color="#FFFFFF" />
                                )}
                            </View>
                            <View style={{ flex: 1, marginLeft: 12 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Text style={[styles.exportPdfBannerTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 16.5 }]}>
                                        {isUrdu ? 'ماہانہ خلاصہ اور پی ڈی ایف ایکسپورٹ' : 'Monthly Summary & Export PDF'}
                                    </Text>
                                    <View style={[styles.pdfFormatBadge, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                        <Text style={[styles.pdfFormatBadgeText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                            PDF
                                        </Text>
                                    </View>
                                </View>
                                <Text style={[styles.exportPdfBannerSub, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu
                                        ? `${months[selectedMonth]} ${year} کا مکمل ریکارڈ پرنٹ یا شیئر کریں`
                                        : `Export or share ${months[selectedMonth]} ${year} prayer matrix as a clean PDF`}
                                </Text>
                            </View>
                        </View>
                        <Ionicons name="share-outline" size={20} color={colors.primary} />
                    </TouchableOpacity>
                </ScrollView>
            </View>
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
        width: 24,
        height: 24,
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
    rightSpacer: {
        width: 24,
    },
    bodyContainer: {
        flex: 1,
        paddingHorizontal: 16,
        paddingTop: 10,
    },
    mainScrollContent: { paddingBottom: 25 },
    headerBlock: { marginBottom: 8 },
    subText: { fontSize: 12, marginTop: 2 },
    monthPillScroll: { marginTop: 10 },
    monthPill: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 14, marginRight: 6 },
    monthPillText: { fontSize: 12 },
    loaderContainer: { height: 240, justifyContent: 'center', alignItems: 'center' },
    spreadsheetContainer: { borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginVertical: 12 },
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
    summaryTitle: { fontSize: 14, marginVertical: 10, letterSpacing: 0.3 },
    summaryCard: { borderRadius: 14, padding: 16, borderWidth: 1 },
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
        borderWidth: 1.5,
        marginTop: 16,
        marginBottom: 28,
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
        marginBottom: 2,
    },
    pdfFormatBadge: {
        marginLeft: 8,
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 5,
        borderWidth: 1,
    },
    pdfFormatBadgeText: {
        fontSize: 9.5,
        letterSpacing: 0.5,
    },
    exportPdfBannerSub: {
        fontSize: 12,
        lineHeight: 16,
    },
});
