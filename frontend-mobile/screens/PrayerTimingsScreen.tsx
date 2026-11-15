import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PrayerTimes } from 'adhan';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import {
    resolveLocation,
    getCalculationParameters,
} from '../services/prayerTimeService';
import { getHijriDateString } from './ReflectionDiaryScreen';

interface TimingWindowItem {
    id: string;
    titleEn: string;
    titleUr: string;
    descriptionEn: string;
    descriptionUr: string;
    start: Date;
    end: Date;
    type: 'farz' | 'recommended' | 'forbidden';
    icon: keyof typeof Ionicons.glyphMap;
    noteEn?: string;
    noteUr?: string;
}

export default function PrayerTimingsScreen() {
    const navigation = useNavigation<any>();
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [locationCity, setLocationCity] = useState('Rawalpindi');
    const [scheduleItems, setScheduleItems] = useState<TimingWindowItem[]>([]);
    const [currentWindowId, setCurrentWindowId] = useState<string | null>(null);
    const [currentTime, setCurrentTime] = useState(new Date());

    const formatClockTime = useCallback((date: Date): string => {
        return date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
    }, []);

    const formatWindowRange = useCallback((start: Date, end: Date): string => {
        const s = formatClockTime(start);
        const e = formatClockTime(end);
        return isUrdu ? `${s} تا ${e}` : `${s} to ${e}`;
    }, [formatClockTime, isUrdu]);

    const calculateDailyWindows = useCallback(async () => {
        try {
            const { coords, locationName } = await resolveLocation();
            setLocationCity(locationName);

            const calcMethodPref = (await AsyncStorage.getItem('calcMethod')) || (await AsyncStorage.getItem('prayerCalcMethod')) || 'karachi';
            const asrMethodPref = (await AsyncStorage.getItem('asrMethod')) || (await AsyncStorage.getItem('asrJuristicMethod')) || 'hanafi';
            const params = getCalculationParameters(calcMethodPref, asrMethodPref);

            const today = new Date();
            const times = new PrayerTimes(coords, today, params);

            // Previous day for last third of night calculation
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayTimes = new PrayerTimes(coords, yesterday, params);

            // Tomorrow for tonight calculation
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);
            const tomorrowTimes = new PrayerTimes(coords, tomorrow, params);

            // 1. Tahajjud: Last third of the night up to Fajr start
            const prevNightDurationMs = times.fajr.getTime() - yesterdayTimes.maghrib.getTime();
            const tahajjudStart = new Date(times.fajr.getTime() - (prevNightDurationMs / 3));
            const tahajjudEnd = times.fajr;

            // 2. Fajr: Fajr start to Sunrise
            const fajrStart = times.fajr;
            const fajrEnd = times.sunrise;

            // 3. Sunrise / Tulu-e-Aftab: Forbidden window (~18-20 mins while sun is rising)
            const sunriseStart = times.sunrise;
            const sunriseForbiddenEnd = new Date(times.sunrise.getTime() + 18 * 60 * 1000);

            // 4. Ishraq: Starts ~18-20 mins after Sunrise up to ~45 mins after sunrise
            const ishraqStart = sunriseForbiddenEnd;
            const ishraqEnd = new Date(times.sunrise.getTime() + 45 * 60 * 1000);

            // 5. Chasht / Duha: Mid-morning up to Zawal
            const zawalStart = new Date(times.dhuhr.getTime() - 15 * 60 * 1000);
            const chashtStart = ishraqEnd;
            const chashtEnd = zawalStart;

            // 6. Zawal: Solar noon forbidden window (~15 mins before Dhuhr up to Dhuhr)
            const zawalEnd = times.dhuhr;

            // 7. Dhuhr: Start to Asr start
            const dhuhrStart = times.dhuhr;
            const dhuhrEnd = times.asr;

            // 8. Asr: Start to Maghrib (Sunset)
            const asrStart = times.asr;
            const asrEnd = times.maghrib;

            // 9. Maghrib: Sunset to Isha start
            const maghribStart = times.maghrib;
            const maghribEnd = times.isha;

            // 10. Isha: Start to Midnight / Tahajjud
            const tonightDurationMs = tomorrowTimes.fajr.getTime() - times.maghrib.getTime();
            const islamicMidnight = new Date(times.maghrib.getTime() + (tonightDurationMs / 2));
            const ishaStart = times.isha;
            const ishaEnd = islamicMidnight;

            const items: TimingWindowItem[] = [
                {
                    id: 'tahajjud',
                    titleEn: 'Tahajjud (Night Vigil)',
                    titleUr: 'تہجد و قیام اللیل',
                    descriptionEn: 'Last third of the night up to Fajr start',
                    descriptionUr: 'رات کا آخری تہائی حصہ تا آغازِ فجر',
                    start: tahajjudStart,
                    end: tahajjudEnd,
                    type: 'recommended',
                    icon: 'moon-outline',
                    noteEn: 'Most virtuous voluntary prayer before dawn.',
                    noteUr: 'فجر سے پہلے رات کا سب سے افضل نفل وقت۔',
                },
                {
                    id: 'fajr',
                    titleEn: 'Fajr (Dawn Prayer)',
                    titleUr: 'فجر (صبح صادق)',
                    descriptionEn: 'Fajr start to Sunrise',
                    descriptionUr: 'صبح صادق تا طلوعِ آفتاب',
                    start: fajrStart,
                    end: fajrEnd,
                    type: 'farz',
                    icon: 'partly-sunny-outline',
                    noteEn: '2 Sunnah Muakkadah + 2 Farz.',
                    noteUr: '۲ رکعت سنت مؤکدہ + ۲ رکعت فرض۔',
                },
                {
                    id: 'sunrise',
                    titleEn: 'Sunrise (Tulu-e-Aftab)',
                    titleUr: 'طلوعِ آفتاب (مکروہ وقت)',
                    descriptionEn: 'Exact sunrise time and forbidden window',
                    descriptionUr: 'طلوع آفتاب اور ممنوعہ وقت',
                    start: sunriseStart,
                    end: sunriseForbiddenEnd,
                    type: 'forbidden',
                    icon: 'alert-circle-outline',
                    noteEn: 'Forbidden (Makrooh Tahrimi) to pray while the sun disc is rising.',
                    noteUr: 'سورج نکلنے کے دوران نماز ادا کرنا مکروہ تحریمی ہے۔',
                },
                {
                    id: 'ishraq',
                    titleEn: 'Ishraq',
                    titleUr: 'اشراق',
                    descriptionEn: 'Starts ~18 mins after Sunrise',
                    descriptionUr: 'طلوع آفتاب کے ۱۵ سے ۲۰ منٹ بعد شروع',
                    start: ishraqStart,
                    end: ishraqEnd,
                    type: 'recommended',
                    icon: 'sunny-outline',
                    noteEn: 'Reward equivalent to an accepted Hajj and Umrah.',
                    noteUr: 'حج و عمرہ کے برابر ثواب کی حامل سنت۔',
                },
                {
                    id: 'chasht',
                    titleEn: 'Chasht / Salat ad-Duha',
                    titleUr: 'چاشت / صلاۃ الضحیٰ',
                    descriptionEn: 'Mid-morning up to Zawal',
                    descriptionUr: 'سورج بلند ہونے کے بعد تا آغازِ زوال',
                    start: chashtStart,
                    end: chashtEnd,
                    type: 'recommended',
                    icon: 'sunny',
                    noteEn: 'Offered in units of 2, 4, 8, or 12 Rakats.',
                    noteUr: '۲ سے ۱۲ رکعت نفل کی صورت میں ادا کی جاتی ہے۔',
                },
                {
                    id: 'zawal',
                    titleEn: 'Zawal (Solar Noon)',
                    titleUr: 'وقتِ زوال (استوائے شمس)',
                    descriptionEn: 'Forbidden solar noon window',
                    descriptionUr: 'نصف النہار کا ممنوعہ وقت',
                    start: zawalStart,
                    end: zawalEnd,
                    type: 'forbidden',
                    icon: 'alert-circle-outline',
                    noteEn: 'Forbidden (Makrooh Tahrimi) to offer Salah at peak zenith.',
                    noteUr: 'سورج عین سر پر ہو تو نماز ادا کرنا ممنوع ہے۔',
                },
                {
                    id: 'dhuhr',
                    titleEn: 'Dhuhr (Midday Prayer)',
                    titleUr: 'ظہر (بعد زوال)',
                    descriptionEn: 'Dhuhr start to Asr start',
                    descriptionUr: 'زوالِ آفتاب تا آغازِ عصر',
                    start: dhuhrStart,
                    end: dhuhrEnd,
                    type: 'farz',
                    icon: 'sunny-outline',
                    noteEn: '4 Sunnah + 4 Farz + 2 Sunnah + 2 Nafl.',
                    noteUr: '۴ سنت + ۴ فرض + ۲ سنت + ۲ نفل۔',
                },
                {
                    id: 'asr',
                    titleEn: 'Asr (Afternoon Prayer)',
                    titleUr: 'عصر',
                    descriptionEn: 'Asr start to Maghrib (Sunset)',
                    descriptionUr: 'سایہ دو مثل تا غروبِ آفتاب',
                    start: asrStart,
                    end: asrEnd,
                    type: 'farz',
                    icon: 'cloud-outline',
                    noteEn: 'Note: ~15 mins before Sunset is Makrooh except for delayed Asr.',
                    noteUr: 'غروب سے ۱۵ منٹ قبل نفل ممنوع ہیں مگر اس دن کی عصر جائز ہے۔',
                },
                {
                    id: 'maghrib',
                    titleEn: 'Maghrib (Sunset Prayer)',
                    titleUr: 'مغرب',
                    descriptionEn: 'Sunset to Isha start',
                    descriptionUr: 'غروبِ آفتاب تا غائب شفق',
                    start: maghribStart,
                    end: maghribEnd,
                    type: 'farz',
                    icon: 'moon-outline',
                    noteEn: '3 Farz + 2 Sunnah + 2 Nafl (Salat al-Awwabin).',
                    noteUr: '۳ فرض + ۲ سنت + ۲ نفل (صلاۃ الاوابین)۔',
                },
                {
                    id: 'isha',
                    titleEn: 'Isha (Night Prayer)',
                    titleUr: 'عشاء',
                    descriptionEn: 'Isha start to Islamic Midnight',
                    descriptionUr: 'غائب شفق تا نصف شب / فجر',
                    start: ishaStart,
                    end: ishaEnd,
                    type: 'farz',
                    icon: 'moon',
                    noteEn: '4 Farz + 2 Sunnah + 3 Witr Wajib + 2 Nafl.',
                    noteUr: '۴ فرض + ۲ سنت + ۳ وتر واجب + ۲ نفل۔',
                },
            ];

            setScheduleItems(items);

            // Determine active current window
            const now = new Date();
            setCurrentTime(now);
            const active = items.find((item) => now >= item.start && now < item.end);
            setCurrentWindowId(active ? active.id : null);
        } catch {
            // Non-blocking fallback
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        calculateDailyWindows();

        // Update clock every minute
        const interval = setInterval(() => {
            const now = new Date();
            setCurrentTime(now);
            setScheduleItems((prev) => {
                const active = prev.find((item) => now >= item.start && now < item.end);
                setCurrentWindowId(active ? active.id : null);
                return prev;
            });
        }, 30000);

        return () => clearInterval(interval);
    }, [calculateDailyWindows]);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        calculateDailyWindows();
    }, [calculateDailyWindows]);

    const todayDate = useMemo(() => new Date(), []);
    const hijriString = useMemo(() => getHijriDateString(todayDate, isUrdu), [todayDate, isUrdu]);
    const gregorianString = useMemo(() => {
        return todayDate.toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    }, [todayDate, isUrdu]);

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />
            <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
                {/* Header Container */}
                <View style={[styles.header, { backgroundColor: colors.primary }]}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tracker'))}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>

                    <Text style={[styles.headerTitle, { fontFamily: fonts.bold }, isUrdu && { fontSize: 20 }]}>
                        {isUrdu ? 'اوقاتِ نماز و اوقاتِ مکروہ' : 'Prayer Timings & Windows'}
                    </Text>

                    <TouchableOpacity
                        style={styles.refreshButton}
                        onPress={onRefresh}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="refresh-outline" size={22} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
            </SafeAreaView>

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                        {isUrdu ? 'اوقات کا حساب لگایا جا رہا ہے...' : 'Calculating astronomical prayer timings...'}
                    </Text>
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
                    }
                >
                    {/* Location & Date Hero Card */}
                    <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)' }]}>
                        <View style={styles.locationRow}>
                            <View style={[styles.locationIconCircle, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                                <Ionicons name="location-outline" size={18} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1, marginLeft: 10 }}>
                                <Text style={[styles.locationCityName, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 17 }]}>
                                    {locationCity}
                                </Text>
                                <Text style={[styles.locationSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {isUrdu ? 'حنفی مسلک • فلکیاتی حسابی اوقات' : 'Hanafi Juristic • Live Calculated Schedule'}
                                </Text>
                            </View>
                        </View>

                        <View style={[styles.heroDivider, { backgroundColor: colors.borderLight }]} />

                        <View style={styles.dateRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.gregorianDateText, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                    {gregorianString}
                                </Text>
                                <Text style={[styles.hijriDateText, { color: colors.primary, fontFamily: fonts.medium }]}>
                                    {hijriString}
                                </Text>
                            </View>
                            <View style={[styles.liveIndicatorPill, { backgroundColor: isDark ? '#162b20' : '#EAF5EE', borderColor: colors.primary }]}>
                                <View style={[styles.liveDot, { backgroundColor: colors.primary }]} />
                                <Text style={[styles.liveText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {formatClockTime(currentTime)}
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* Section Header */}
                    <View style={styles.sectionHeaderRow}>
                        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 18 }]}>
                            {isUrdu ? 'مکمل ۲۴ گھنٹے کا فلکیاتی شیڈول' : 'Complete 24-Hour Schedule'}
                        </Text>
                        <Text style={[styles.sectionSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? 'تمام اوقات بلحاظ آغاز تا اختتام' : 'Chronological Start to End windows'}
                        </Text>
                    </View>

                    {/* 10 Chronological Daily Schedule Items */}
                    {scheduleItems.map((item, index) => {
                        const isActive = currentWindowId === item.id;
                        const isForbidden = item.type === 'forbidden';
                        const isFarz = item.type === 'farz';

                        return (
                            <View
                                key={item.id}
                                style={[
                                    styles.windowCard,
                                    {
                                        backgroundColor: isActive
                                            ? (isDark ? '#1C2922' : '#F0FDF4')
                                            : colors.surface,
                                        borderColor: isActive
                                            ? colors.primary
                                            : isForbidden
                                            ? (isDark ? '#422006' : '#FED7AA')
                                            : (isDark ? colors.border : 'rgba(15, 41, 30, 0.05)'),
                                        borderWidth: isActive ? 1.5 : 1,
                                    },
                                ]}
                            >
                                <View style={styles.cardHeaderRow}>
                                    {/* Icon Badge */}
                                    <View
                                        style={[
                                            styles.windowIconBadge,
                                            {
                                                backgroundColor: isForbidden
                                                    ? (isDark ? '#3E1F11' : '#FFEDD5')
                                                    : isActive
                                                    ? (isDark ? '#23382C' : '#DCFCE7')
                                                    : isDark
                                                    ? '#1E2922'
                                                    : '#F1F5F2',
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name={item.icon}
                                            size={20}
                                            color={isForbidden ? '#EA580C' : colors.primary}
                                        />
                                    </View>

                                    {/* Titles */}
                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <Text
                                                style={[
                                                    styles.windowTitle,
                                                    {
                                                        color: isForbidden ? '#C2410C' : colors.text,
                                                        fontFamily: fonts.bold,
                                                    },
                                                    isUrdu && { fontSize: 16.5 },
                                                ]}
                                            >
                                                {isUrdu ? item.titleUr : item.titleEn}
                                            </Text>

                                            {/* Status Badge */}
                                            {isActive ? (
                                                <View style={[styles.activePill, { backgroundColor: colors.primary }]}>
                                                    <Text style={[styles.activePillText, { fontFamily: fonts.bold }]}>
                                                        {isUrdu ? 'جاری وقت' : 'ACTIVE NOW'}
                                                    </Text>
                                                </View>
                                            ) : isForbidden ? (
                                                <View style={[styles.forbiddenPill, { backgroundColor: isDark ? '#431407' : '#FFEDD5', borderColor: '#EA580C' }]}>
                                                    <Text style={[styles.forbiddenPillText, { fontFamily: fonts.bold, color: '#C2410C' }]}>
                                                        {isUrdu ? 'مکروہ وقت' : 'FORBIDDEN'}
                                                    </Text>
                                                </View>
                                            ) : isFarz ? (
                                                <View style={[styles.typePill, { backgroundColor: isDark ? '#143826' : '#E8F5EE', borderColor: colors.primary }]}>
                                                    <Text style={[styles.typePillText, { fontFamily: fonts.semiBold, color: colors.primary }]}>
                                                        {isUrdu ? 'فرض نماز' : 'FARZ'}
                                                    </Text>
                                                </View>
                                            ) : (
                                                <View style={[styles.typePill, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9', borderColor: colors.borderLight }]}>
                                                    <Text style={[styles.typePillText, { fontFamily: fonts.medium, color: colors.secondaryText }]}>
                                                        {isUrdu ? 'مستحب / نفل' : 'NAFL'}
                                                    </Text>
                                                </View>
                                            )}
                                        </View>

                                        {/* Time Window Range */}
                                        <Text style={[styles.windowRangeText, { color: isForbidden ? '#9A3412' : colors.primary, fontFamily: fonts.bold }]}>
                                            {formatWindowRange(item.start, item.end)}
                                        </Text>
                                    </View>
                                </View>

                                {/* Description / Note */}
                                <View style={[styles.cardNoteBox, { borderTopColor: isDark ? '#26332C' : 'rgba(0,0,0,0.05)' }]}>
                                    <Text style={[styles.cardNoteText, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 13, lineHeight: 18 }]}>
                                        {isUrdu ? item.descriptionUr : item.descriptionEn}
                                    </Text>
                                    {Boolean(item.noteEn) && (
                                        <Text style={[styles.cardSubNoteText, { color: isForbidden ? '#C2410C' : colors.secondaryText, fontFamily: fonts.medium }, isUrdu && { fontSize: 12 }]}>
                                            {isUrdu ? item.noteUr : item.noteEn}
                                        </Text>
                                    )}
                                </View>
                            </View>
                        );
                    })}

                    <View style={{ height: 32 }} />
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    backButton: {
        padding: 4,
    },
    headerTitle: {
        fontSize: 18,
        color: '#FFFFFF',
    },
    refreshButton: {
        padding: 4,
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 16,
    },
    heroCard: {
        borderRadius: 16,
        borderWidth: 1,
        padding: 16,
        marginBottom: 16,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    locationRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    locationIconCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    locationCityName: {
        fontSize: 16,
    },
    locationSub: {
        fontSize: 12,
        marginTop: 2,
    },
    heroDivider: {
        height: 1,
        marginVertical: 12,
    },
    dateRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    gregorianDateText: {
        fontSize: 14,
    },
    hijriDateText: {
        fontSize: 13,
        marginTop: 2,
    },
    liveIndicatorPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
        borderWidth: 1,
    },
    liveDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginRight: 6,
    },
    liveText: {
        fontSize: 12.5,
    },
    sectionHeaderRow: {
        marginBottom: 12,
    },
    sectionTitle: {
        fontSize: 15,
        letterSpacing: 0.3,
    },
    sectionSubtitle: {
        fontSize: 12,
        marginTop: 2,
    },
    windowCard: {
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
        borderWidth: 1,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    windowIconBadge: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
    },
    windowTitle: {
        fontSize: 15,
        flex: 1,
        marginRight: 8,
    },
    windowRangeText: {
        fontSize: 13.5,
        marginTop: 4,
    },
    activePill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    activePillText: {
        fontSize: 10,
        color: '#FFFFFF',
        letterSpacing: 0.5,
    },
    forbiddenPill: {
        paddingHorizontal: 8,
        paddingVertical: 2.5,
        borderRadius: 8,
        borderWidth: 1,
    },
    forbiddenPillText: {
        fontSize: 10,
        letterSpacing: 0.5,
    },
    typePill: {
        paddingHorizontal: 8,
        paddingVertical: 2.5,
        borderRadius: 8,
        borderWidth: 1,
    },
    typePillText: {
        fontSize: 10,
        letterSpacing: 0.3,
    },
    cardNoteBox: {
        marginTop: 10,
        paddingTop: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    cardNoteText: {
        fontSize: 12,
    },
    cardSubNoteText: {
        fontSize: 11.5,
        marginTop: 3,
    },
});

