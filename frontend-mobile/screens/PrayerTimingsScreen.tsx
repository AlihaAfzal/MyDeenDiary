import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    Modal,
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
import { QIBLA_PRESET_CITIES, QiblaCity } from './QiblaFinderScreen';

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
    const [previewCity, setPreviewCity] = useState<QiblaCity | null>(null);
    const [cityPickerVisible, setCityPickerVisible] = useState(false);
    const [expandedWindowId, setExpandedWindowId] = useState<string | null>(null);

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
            const resolved = previewCity
                ? { coords: { latitude: previewCity.latitude, longitude: previewCity.longitude }, locationName: previewCity.nameEn }
                : await resolveLocation();
            const { coords, locationName } = resolved;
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
    }, [previewCity]);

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
                        <TouchableOpacity
                            style={styles.locationRow}
                            onPress={() => setCityPickerVisible(true)}
                            accessibilityRole="button"
                            accessibilityLabel={isUrdu ? 'شہر منتخب کریں' : 'Choose a city to preview timings'}
                            activeOpacity={0.75}
                        >
                            <View style={[styles.locationIconCircle, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                                <Ionicons name="location-outline" size={18} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1, marginLeft: 10 }}>
                                <Text style={[styles.locationCityName, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 17 }]}>
                                    {locationCity}
                                </Text>
                                <Text style={[styles.locationSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {isUrdu ? 'دوسرے شہر کے اوقات دیکھنے کے لیے دبائیں' : 'Tap to view another city'}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={colors.secondaryText} />
                        </TouchableOpacity>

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

                    {/* Compact time rows with optional details */}
                    <View style={[styles.scheduleList, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                        {scheduleItems.map((item) => {
                            const isActive = currentWindowId === item.id;
                            const expanded = expandedWindowId === item.id;
                            const isForbidden = item.type === 'forbidden';
                            return (
                                <View key={item.id} style={[styles.scheduleRow, { borderBottomColor: colors.borderLight }]}>
                                    <TouchableOpacity
                                        style={styles.scheduleRowButton}
                                        onPress={() => setExpandedWindowId(expanded ? null : item.id)}
                                        accessibilityRole="button"
                                        accessibilityState={{ expanded }}
                                        activeOpacity={0.75}
                                    >
                                        <View style={[styles.scheduleMarker, { backgroundColor: isActive ? colors.primary : isForbidden ? '#C47B43' : colors.border }]} />
                                        <View style={styles.scheduleNameGroup}>
                                            <Text style={[styles.scheduleName, { color: colors.text, fontFamily: isActive ? fonts.bold : fonts.semiBold }]} numberOfLines={1}>
                                                {isUrdu ? item.titleUr : item.titleEn}
                                            </Text>
                                            {isActive && <Text style={[styles.scheduleActiveText, { color: colors.primary, fontFamily: fonts.medium }]}>{isUrdu ? 'ابھی' : 'Now'}</Text>}
                                        </View>
                                        <Text style={[styles.scheduleTime, { color: isActive ? colors.primary : colors.secondaryText, fontFamily: fonts.semiBold }]}>
                                            {formatClockTime(item.start)}
                                        </Text>
                                        <Ionicons name={expanded ? 'chevron-down' : 'chevron-forward'} size={17} color={colors.secondaryText} />
                                    </TouchableOpacity>
                                    {expanded && (
                                        <View style={styles.scheduleDetail}>
                                            <Text style={[styles.scheduleDetailRange, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                                                {formatWindowRange(item.start, item.end)}
                                            </Text>
                                            <Text style={[styles.scheduleDetailText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                {isUrdu ? item.descriptionUr : item.descriptionEn}
                                            </Text>
                                            {item.noteEn ? (
                                                <Text style={[styles.scheduleDetailText, { color: isForbidden ? '#C47B43' : colors.secondaryText, fontFamily: fonts.regular }]}>
                                                    {isUrdu ? item.noteUr : item.noteEn}
                                                </Text>
                                            ) : null}
                                        </View>
                                    )}
                                </View>
                            );
                        })}
                    </View>

                    <View style={{ height: 32 }} />
                </ScrollView>
            )}
            <Modal visible={cityPickerVisible} transparent animationType="fade" onRequestClose={() => setCityPickerVisible(false)}>
                <View style={styles.cityModalOverlay}>
                    <View style={[styles.cityModalCard, { backgroundColor: colors.surface }]}>
                        <View style={styles.cityModalHeader}>
                            <View>
                                <Text style={[styles.cityModalTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'شہر منتخب کریں' : 'View another city'}
                                </Text>
                                <Text style={[styles.cityModalSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {isUrdu ? 'صرف اس صفحے کے اوقات بدلیں گے' : 'Only the times on this page will change'}
                                </Text>
                            </View>
                            <TouchableOpacity onPress={() => setCityPickerVisible(false)} accessibilityLabel="Close city picker">
                                <Ionicons name="close" size={22} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>
                        <ScrollView showsVerticalScrollIndicator={false}>
                            <TouchableOpacity
                                style={[styles.cityOption, { borderBottomColor: colors.borderLight }]}
                                onPress={() => { setPreviewCity(null); setCityPickerVisible(false); }}
                            >
                                <Text style={[styles.cityOptionText, { color: colors.text, fontFamily: fonts.medium }]}>
                                    {isUrdu ? 'موجودہ مقام' : 'Current location'}
                                </Text>
                                {!previewCity && <Ionicons name="checkmark" size={18} color={colors.primary} />}
                            </TouchableOpacity>
                            {QIBLA_PRESET_CITIES.map(city => (
                                <TouchableOpacity
                                    key={city.nameEn}
                                    style={[styles.cityOption, { borderBottomColor: colors.borderLight }]}
                                    onPress={() => { setPreviewCity(city); setCityPickerVisible(false); }}
                                >
                                    <Text style={[styles.cityOptionText, { color: colors.text, fontFamily: fonts.medium }]}>
                                        {isUrdu ? city.nameUr : city.nameEn}
                                    </Text>
                                    {previewCity?.nameEn === city.nameEn && <Ionicons name="checkmark" size={18} color={colors.primary} />}
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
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
    scheduleList: {
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    scheduleRow: {
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    scheduleRowButton: {
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        gap: 12,
    },
    scheduleMarker: {
        width: 4,
        height: 26,
        borderRadius: 2,
    },
    scheduleNameGroup: { flex: 1 },
    scheduleName: { fontSize: 14 },
    scheduleActiveText: { fontSize: 11, marginTop: 2 },
    scheduleTime: { fontSize: 13 },
    scheduleDetail: {
        paddingLeft: 30,
        paddingRight: 16,
        paddingBottom: 15,
        gap: 5,
    },
    scheduleDetailRange: { fontSize: 12.5 },
    scheduleDetailText: { fontSize: 12.5, lineHeight: 19 },
    cityModalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        justifyContent: 'center',
        padding: 22,
    },
    cityModalCard: {
        maxHeight: '78%',
        borderRadius: 18,
        padding: 18,
    },
    cityModalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    cityModalTitle: { fontSize: 17 },
    cityModalSubtitle: { fontSize: 12, marginTop: 3 },
    cityOption: {
        minHeight: 46,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    cityOptionText: { fontSize: 14 },
});

