import { queueProgressSync } from '../services/progressSync';
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    ActivityIndicator,
    Image,
    Modal,
    KeyboardAvoidingView,
    Platform,
    Animated,
    AppState,
    useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, fetchAccount } from './config';
import {
    getLocalDateStr,
    getEmailKey,
    loadTodayPrayers,
    loadTodayAzkar,
    savePrayerCheck,
    saveAzkarCheck,
    saveCustomHabitCheck,
    getCustomHabitsStorageKey,
    getMonthlyMatrixStorageKey,
} from '../services/trackingService';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic } from '../context/ArabicContext';
import { soundHapticService } from '../services/soundHapticsService';
import { getDailyAyah } from '../data/dailyAyahs';
import {
    getUnreadNotificationCount,
    registerNotificationReceivedListener,
    logPendingPrayerPrompts,
    markPendingPrayerPromptsResolvedForDate,
} from '../services/notificationService';
import SideDrawer from '../components/SideDrawer';
import WalkthroughModal, { WALKTHROUGH_DELAY_MS } from '../components/WalkthroughModal';
import PrayerAlertsSheet from '../components/PrayerAlertsSheet';
import TasbihIcon from '../components/TasbihIcon';
import QazaIcon from '../components/QazaIcon';
import { loadRawQazaRecords } from '../services/qazaService';
import UnmarkedPrayersResolutionModal, {
    ALL_FARZ_PRAYERS,
    UnmarkedPrayerItem,
} from '../components/UnmarkedPrayersResolutionModal';
import { MOOD_OPTIONS, LETTER_PROMPTS, getHijriDateString, LetterMood } from './ReflectionDiaryScreen';
import {
    calculateLivePrayerTimes,
    scheduleDailyPrayerAlerts,
    CalculatedPrayerTimes,
    PrayerKey,
} from '../services/prayerTimeService';

const PRAYERS_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

const getCalendarDayGap = (olderDate: string, newerDate: string): number => {
    const older = new Date(`${olderDate}T00:00:00`);
    const newer = new Date(`${newerDate}T00:00:00`);
    return Math.round((newer.getTime() - older.getTime()) / 86400000);
};

const PRAYER_DETAILS: Record<string, {
    titleEn: string;
    titleUr: string;
    icon: string;
    rakatsEn: string;
    rakatsUr: string;
    breakdownEn: string;
    breakdownUr: string;
    timeEn: string;
    timeUr: string;
}> = {
    fajr: {
        titleEn: 'Fajr',
        titleUr: 'فجر',
        icon: 'sunny-outline',
        rakatsEn: '4 Rakats Total',
        rakatsUr: 'کل ۴ رکعات',
        breakdownEn: '2 Sunnah Muakkadah + 2 Farz',
        breakdownUr: '۲ رکعت سنت مؤکدہ + ۲ رکعت فرض',
        timeEn: 'Dawn until just before sunrise',
        timeUr: 'صبح صادق سے طلوع آفتاب سے پہلے تک',
    },
    dhuhr: {
        titleEn: 'Dhuhr',
        titleUr: 'ظہر',
        icon: 'sunny',
        rakatsEn: '12 Rakats Total',
        rakatsUr: 'کل ۱۲ رکعات',
        breakdownEn: '4 Sunnah Muakkadah + 4 Farz + 2 Sunnah Muakkadah + 2 Nafl',
        breakdownUr: '۴ رکعت سنت مؤکدہ + ۴ رکعت فرض + ۲ سنت مؤکدہ + ۲ نفل',
        timeEn: 'After midday until mid-afternoon',
        timeUr: 'زوال آفتاب کے بعد سے عصر تک',
    },
    asr: {
        titleEn: 'Asr',
        titleUr: 'عصر',
        icon: 'cloud-outline',
        rakatsEn: '8 Rakats Total',
        rakatsUr: 'کل ۸ رکعات',
        breakdownEn: '4 Sunnah Ghair Muakkadah + 4 Farz',
        breakdownUr: '۴ رکعت سنت غیر مؤکدہ + ۴ رکعت فرض',
        timeEn: 'Late afternoon until sunset',
        timeUr: 'سایہ دو مثل ہونے سے غروب آفتاب تک',
    },
    maghrib: {
        titleEn: 'Maghrib',
        titleUr: 'مغرب',
        icon: 'moon-outline',
        rakatsEn: '7 Rakats Total',
        rakatsUr: 'کل ۷ رکعات',
        breakdownEn: '3 Farz + 2 Sunnah Muakkadah + 2 Nafl',
        breakdownUr: '۳ رکعت فرض + ۲ سنت مؤکدہ + ۲ نفل',
        timeEn: 'Immediately after sunset',
        timeUr: 'غروب آفتاب کے فوراً بعد شفق غائب ہونے تک',
    },
    isha: {
        titleEn: 'Isha',
        titleUr: 'عشاء',
        icon: 'moon',
        rakatsEn: '17 Rakats Total',
        rakatsUr: 'کل ۱۷ رکعات',
        breakdownEn: '4 Sunnah + 4 Farz + 2 Sunnah + 2 Nafl + 3 Witr Wajib + 2 Nafl',
        breakdownUr: '۴ سنت + ۴ فرض + ۲ سنت + ۲ نفل + ۳ وتر واجب + ۲ نفل',
        timeEn: 'Nightfall until midnight / Fajr',
        timeUr: 'شفق غائب ہونے سے فجر تک',
    },
};

export default function DashboardScreen({ navigation, route }: any) {
    const { colors, isDark } = useTheme();
    const { t, isUrdu, fonts } = useLanguage();
    const { getArabicStyle, getUrduStyle } = useArabic();
    const { width: screenWidth } = useWindowDimensions();
    const gridCardWidth = Math.max(98, Math.floor((screenWidth - 40 - 20) / 3));

    const [userEmail, setUserEmail] = useState('');
    const [userName, setUserName] = useState('');
    const [profileImage, setProfileImage] = useState<string | null>(null);
    const [unreadCount, setUnreadCount] = useState<number>(0);
    const [streak, setStreak] = useState(7);
    const [bestStreak, setBestStreak] = useState(14);
    const [drawerVisible, setDrawerVisible] = useState(false);
    const [guideVisible, setGuideVisible] = useState(false);
    const [streakHistoryVisible, setStreakHistoryVisible] = useState(false);
    const [prayerCelebrationVisible, setPrayerCelebrationVisible] = useState(false);
    const streakFloat = useRef(new Animated.Value(0)).current;
    const [walkthroughVisible, setWalkthroughVisible] = useState(false);
    const walkthroughActive = useRef(false);
    const shouldLaunchWalkthrough = route?.params?.startWalkthrough === true;
    const signupWalkthroughEmail = route?.params?.signupWalkthroughEmail;

    useFocusEffect(useCallback(() => {
        if ((!shouldLaunchWalkthrough && !signupWalkthroughEmail) || walkthroughActive.current) return;

        walkthroughActive.current = true;
        let active = true;
        const timer = setTimeout(async () => {
            try {
                if (signupWalkthroughEmail && !shouldLaunchWalkthrough) {
                    const email = await AsyncStorage.getItem('userEmail');
                    const key = `hasSeenAppWalkthrough_${signupWalkthroughEmail}`;
                    if (!active) return;
                    if (email !== signupWalkthroughEmail || await AsyncStorage.getItem(key) === 'true') {
                        if (active) navigation.setParams({ signupWalkthroughEmail: undefined });
                        return;
                    }
                    if (!active) return;
                    await AsyncStorage.setItem(key, 'true');
                }
                if (active) {
                    setWalkthroughVisible(true);
                    navigation.setParams({ startWalkthrough: undefined, signupWalkthroughEmail: undefined });
                }
            } catch {
                if (active) navigation.setParams({ signupWalkthroughEmail: undefined });
            } finally {
                if (active) walkthroughActive.current = false;
            }
        }, WALKTHROUGH_DELAY_MS);

        return () => {
            active = false;
            clearTimeout(timer);
            walkthroughActive.current = false;
        };
    }, [navigation, shouldLaunchWalkthrough, signupWalkthroughEmail]));
    const dashboardScrollRef = useRef<any>(null);
    const heroTargetRef = useRef<any>(null);
    const prayersTargetRef = useRef<any>(null);
    const toolsTargetRef = useRef<any>(null);

    const handleWalkthroughStepChange = (stepIndex: number) => {
        switch (stepIndex) {
            case 0:
                dashboardScrollRef.current?.scrollTo({ y: 0, animated: true });
                break;
            case 1:
                dashboardScrollRef.current?.scrollTo({ y: 150, animated: true });
                break;
            case 2:
                dashboardScrollRef.current?.scrollTo({ y: 400, animated: true });
                break;
        }
    };
    const [selectedPrayerDetail, setSelectedPrayerDetail] = useState<string | null>(null);
    const [reflectionDrawerVisible, setReflectionDrawerVisible] = useState(false);

    // Next-Day Unmarked Prayer Resolution Bottom Sheet
    const [unmarkedModalVisible, setUnmarkedModalVisible] = useState(false);
    const [unmarkedYesterdayPrayers, setUnmarkedYesterdayPrayers] = useState<UnmarkedPrayerItem[]>([]);
    const [yesterdayDateObj, setYesterdayDateObj] = useState<Date>(() => {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        return d;
    });
    const lastUnmarkedCheck = useRef('');
    const latestPrayersRef = useRef<Record<string, boolean>>({
        fajr: false,
        dhuhr: false,
        asr: false,
        maghrib: false,
        isha: false,
    });
    const prayerSaveQueueRef = useRef<Promise<void>>(Promise.resolve());

    const [prayers, setPrayers] = useState<Record<string, boolean>>({
        fajr: false,
        dhuhr: false,
        asr: false,
        maghrib: false,
        isha: false,
    });
    const [prayersReady, setPrayersReady] = useState(false);
    const [azkar, setAzkar] = useState<Record<string, boolean>>({ morning: false, evening: false });
    const [reflection, setReflection] = useState('');
    const [todayMood, setTodayMood] = useState<string | undefined>(undefined);
    const [prayerTimesData, setPrayerTimesData] = useState<CalculatedPrayerTimes | null>(null);
    const [uiMessage, setUiMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [reflectionSaving, setReflectionSaving] = useState(false);
    const [prayerAlertsSheetVisible, setPrayerAlertsSheetVisible] = useState(false);

    // Subtle tactile card pulse on checkbox save
    const prayerCardPulse = useRef(new Animated.Value(1)).current;
    const azkarCardPulse = useRef(new Animated.Value(1)).current;
    const habitCardPulse = useRef(new Animated.Value(1)).current;

    const triggerCardPulse = (anim: Animated.Value) => {
        Animated.sequence([
            Animated.timing(anim, {
                toValue: 0.88,
                duration: 65,
                useNativeDriver: true,
            }),
            Animated.timing(anim, {
                toValue: 1,
                duration: 110,
                useNativeDriver: true,
            }),
        ]).start();
    };

    const [customHabits, setCustomHabits] = useState<Array<{ id: string; name: string; checked: boolean }>>([]);
    const [newHabitText, setNewHabitText] = useState('');

    const today = new Date();
    const currentDay = today.getDate();
    const daysInCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const formattedDate = today.toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    });

    const todayAyah = getDailyAyah(today);

    const getInitials = (nameStr: string) => {
        if (!nameStr) return '';
        const parts = nameStr.trim().split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
            const init = (parts[0][0] + parts[1][0]).toUpperCase();
            if (/^[A-Z0-9]{1,3}$/.test(init)) return init;
        } else if (parts.length === 1) {
            const init = parts[0].slice(0, 2).toUpperCase();
            if (/^[A-Z0-9]{1,2}$/.test(init)) return init;
        }
        return '';
    };

    // Check if yesterday has any unmarked Farz prayers and trigger resolution bottom sheet
    const checkUnmarkedPrayers = async (email: string | null) => {
        const today = getLocalDateStr();
        const firstUseKey = 'prayerReviewFirstLocalUseDate';
        const firstUse = await AsyncStorage.getItem(firstUseKey).catch(() => null);
        if (!firstUse) {
            await AsyncStorage.setItem(firstUseKey, today).catch(() => {});
            return;
        }
        const checkKey = `${getEmailKey(email)}_${today}`;
        if (lastUnmarkedCheck.current === checkKey || walkthroughActive.current) return;
        lastUnmarkedCheck.current = checkKey;

        try {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayStr = getLocalDateStr(yesterday);
            if (yesterdayStr < firstUse) return;
            const emailKey = getEmailKey(email);

            // Check if yesterday was already resolved or dismissed
            const lastReviewed = await AsyncStorage.getItem(`lastReviewedUnmarkedDate_${emailKey}`);
            if (lastReviewed === yesterdayStr) return;

            const dismissed = await AsyncStorage.getItem(`dismissedUnmarkedReview_${emailKey}_${yesterdayStr}`);
            if (dismissed === 'true') return;

            // Restore yesterday's saved status before deciding which slots need a prompt.
            let savedMatrix: Record<string, boolean> = {};
            const monthStr = yesterdayStr.slice(0, 7);
            const matrixKey = getMonthlyMatrixStorageKey(email, monthStr);
            const cachedMatrix = await AsyncStorage.getItem(matrixKey);
            if (cachedMatrix) {
                try { savedMatrix = JSON.parse(cachedMatrix); } catch {}
            }
            if (email) {
                try {
                    const response = await fetchAccount(`${API_BASE_URL}/monthly-matrix/${encodeURIComponent(email)}?month_str=${monthStr}`);
                    if (response.ok) {
                        savedMatrix = { ...(await response.json()).matrix, ...savedMatrix };
                        await AsyncStorage.setItem(matrixKey, JSON.stringify(savedMatrix));
                    }
                } catch {
                    // Locally tracked prayers are still available offline.
                }
            }

            const yesterdayPrayers = await loadTodayPrayers(email, yesterdayStr);
            const { appMissedDates, exemptDates } = await loadRawQazaRecords(email);
            const day = yesterday.getDate();

            // Load already logged missed/qaza records for yesterday
            const qazaResolvedRaw = await AsyncStorage.getItem(`userQazaResolvedDates_${email || 'guest'}`);
            let qazaResolved: string[] = [];
            if (qazaResolvedRaw) {
                try {
                    qazaResolved = JSON.parse(qazaResolvedRaw);
                } catch { }
            }

            // A prayer slot is unmarked if it is neither prayed nor already logged as missed/qaza
            const unmarked = ALL_FARZ_PRAYERS.filter((p) => {
                const isPrayed = !!yesterdayPrayers[p.key];
                const isAlreadyQaza = qazaResolved.includes(`${yesterdayStr}_${p.key}`) ||
                    appMissedDates[yesterdayStr]?.includes(p.key) ||
                    savedMatrix[`${p.key}_review_missed_${day}`] === true;
                const isExempt = exemptDates[yesterdayStr]?.includes(p.key) ||
                    savedMatrix[`${p.key}_exempt_${day}`] === true;
                return !isPrayed && savedMatrix[`${p.key}_${day}`] !== true && !isAlreadyQaza && !isExempt;
            });

            if (unmarked.length > 0) {
                setYesterdayDateObj(yesterday);
                setUnmarkedYesterdayPrayers(unmarked);
                logPendingPrayerPrompts(yesterdayStr, unmarked, email || undefined).then(() => {
                    getUnreadNotificationCount(email || undefined).then(setUnreadCount).catch(() => {});
                }).catch(() => {});
                setTimeout(() => {
                    setUnmarkedModalVisible(true);
                }, 850);
            }
        } catch {
            // Non-blocking
        }
    };

    const checkUnmarkedPrayersRef = useRef(checkUnmarkedPrayers);
    checkUnmarkedPrayersRef.current = checkUnmarkedPrayers;
    useFocusEffect(useCallback(() => {
        const check = () => {
            if (AppState.currentState !== 'active') return;
            void AsyncStorage.getItem('userEmail').then(checkUnmarkedPrayersRef.current).catch(() => {});
        };
        const subscription = AppState.addEventListener('change', check);
        const interval = setInterval(check, 60000);
        return () => {
            subscription.remove();
            clearInterval(interval);
        };
    }, []));

    // Load user data, profile photo, and streaks
    const loadUserData = useCallback(async () => {
        const email = await AsyncStorage.getItem('userEmail');
        const emailKey = getEmailKey(email);
        const [todayPrayers, todayAzkar] = await Promise.all([loadTodayPrayers(email), loadTodayAzkar(email)]);
        latestPrayersRef.current = todayPrayers;
        setPrayers(todayPrayers);
        setAzkar(todayAzkar);
        setPrayersReady(true);
        const cachedName = await AsyncStorage.getItem('userName');

        setUserName(cachedName || (email ? email.split('@')[0] : 'Servant of Allah'));
        setUserEmail(email || '');

        if (email) {
            const userSpecificPic = await AsyncStorage.getItem(`userProfilePic_${email}`);
            setProfileImage(userSpecificPic || null);

            const savedStreak = await AsyncStorage.getItem(`userStreak_${email}`);
            const savedBest = await AsyncStorage.getItem(`userBestStreak_${email}`);
            const lastStreakDate = await AsyncStorage.getItem(`lastStreakDate_${email}`);
            const todayStr = getLocalDateStr();
            const currentStreak = savedStreak ? parseInt(savedStreak, 10) : 0;
            const streakIsContinuous = !lastStreakDate || getCalendarDayGap(lastStreakDate, todayStr) <= 1;
            setStreak(streakIsContinuous ? currentStreak : 0);
            setBestStreak(savedBest ? parseInt(savedBest, 10) : 0);

            try {
                const res = await fetchAccount(`${API_BASE_URL}/profile/${encodeURIComponent(email)}`);
                const data = await res.json();
                if (res.ok && data.data?.name) {
                    setUserName(data.data.name);
                    await AsyncStorage.setItem('userName', data.data.name);
                }
            } catch {
                // Non-blocking fallback
            }
        } else {
            setProfileImage(null);
            setStreak(0);
            setBestStreak(0);
        }

        // Strictly scoped custom habits per user
        const habitsKey = getCustomHabitsStorageKey(email);
        let savedHabits = await AsyncStorage.getItem(habitsKey);
        if (!savedHabits && emailKey === 'guest') {
            savedHabits = await AsyncStorage.getItem('userCustomHabits');
        }
        if (savedHabits) {
            try {
                const parsed = JSON.parse(savedHabits);
                const clean = Array.isArray(parsed) ? parsed.filter((h: any) => h && h.id !== 'water') : [];
                setCustomHabits(clean);
            } catch {
                setCustomHabits([]);
            }
        } else {
            setCustomHabits([]);
        }

        // Dynamically fetch unread notification count
        const unread = await getUnreadNotificationCount(email || undefined);
        setUnreadCount(unread);

        // Check for yesterday's unmarked prayers
        await checkUnmarkedPrayers(email);

        // Load today's saved reflection if available
        try {
            const todayStr = getLocalDateStr();
            const reflKey = `userReflections_${email || 'guest'}`;
            const rawRefls = await AsyncStorage.getItem(reflKey);
            let foundReflection = false;
            if (rawRefls) {
                const parsedRefls = JSON.parse(rawRefls);
                const match = parsedRefls.find((r: any) => r.date === todayStr);
                if (match && match.text) {
                    setReflection(match.text);
                    setTodayMood(match.mood);
                    foundReflection = true;
                }
            }
            if (!foundReflection) {
                setReflection('');
                setTodayMood(undefined);
            }
        } catch {
            setReflection('');
            setTodayMood(undefined);
        }

        // Fetch cloud progress for today in background if logged in
        if (email) {
            try {
                const todayStr = getLocalDateStr();
                const cloudRes = await fetchAccount(`${API_BASE_URL}/today-progress/${encodeURIComponent(email)}/${todayStr}`);
                if (cloudRes.ok) {
                    const cloudData = await cloudRes.json();
                    if (cloudData?.data) {
                        const d = cloudData.data;
                        setPrayers((prev) => {
                            const merged = {
                                fajr: prev.fajr || !!d.fajr,
                                dhuhr: prev.dhuhr || !!d.dhuhr,
                                asr: prev.asr || !!d.asr,
                                maghrib: prev.maghrib || !!d.maghrib,
                                isha: prev.isha || !!d.isha,
                            };
                            latestPrayersRef.current = merged;
                            AsyncStorage.setItem(`todayPrayers_${getEmailKey(email)}_${todayStr}`, JSON.stringify(merged)).catch(() => { });
                            return merged;
                        });
                        setAzkar((prev) => {
                            const merged = {
                                morning: prev.morning || !!d.morning_azkar,
                                evening: prev.evening || !!d.evening_azkar,
                            };
                            AsyncStorage.setItem(`todayAzkar_${getEmailKey(email)}_${todayStr}`, JSON.stringify(merged)).catch(() => { });
                            return merged;
                        });
                        if (d.reflection_text && !reflection) {
                            setReflection(d.reflection_text);
                        }
                    }
                }
            } catch { }
        }
    }, [isUrdu, reflection]);

    useFocusEffect(
        useCallback(() => {
            loadUserData();
        }, [loadUserData])
    );

    useEffect(() => {
        const sub = registerNotificationReceivedListener(async () => {
            const email = await AsyncStorage.getItem('userEmail');
            const unread = await getUnreadNotificationCount(email || undefined);
            setUnreadCount(unread);
        });

        return () => {
            sub.remove();
        };
    }, []);

    useFocusEffect(
        useCallback(() => {
            let active = true;
            let liveReady = false;
            const showCachedTimes = async () => {
                const times = await calculateLivePrayerTimes(isUrdu, new Date(), true);
                if (active && !liveReady) setPrayerTimesData(times);
            };

            void showCachedTimes().catch(() => {});
            void calculateLivePrayerTimes(isUrdu).then((times) => {
                if (!active) return;
                liveReady = true;
                setPrayerTimesData(times);
                return scheduleDailyPrayerAlerts();
            }).catch(() => {});

            const timer = setInterval(() => {
                const update = liveReady ? calculateLivePrayerTimes(isUrdu) : showCachedTimes();
                void update.then((times) => {
                    if (active && times) setPrayerTimesData(times);
                }).catch(() => {});
            }, 60_000);

            return () => {
                active = false;
                clearInterval(timer);
            };
        }, [isUrdu])
    );

    const togglePrayer = (name: string) => {
        // Immediate tactile feedback (ultra-light haptic)
        soundHapticService.triggerFeedback(15);

        // Optimistic UI state update on the very first frame (0ms delay)
        const currentLatest = latestPrayersRef.current;
        const nextVal = !currentLatest[name];
        const updated = {
            ...currentLatest,
            [name]: nextVal,
        };
        latestPrayersRef.current = updated;
        setPrayers(updated);

        // Sequential non-blocking background persistence so rapid consecutive taps never race
        prayerSaveQueueRef.current = prayerSaveQueueRef.current.then(async () => {
            try {
                const email = userEmail || (await AsyncStorage.getItem('userEmail')) || '';
                await savePrayerCheck(name as any, nextVal, updated as any, email);

                // Streak check
                const allPrayersDone = updated.fajr && updated.dhuhr && updated.asr && updated.maghrib && updated.isha;
                if (allPrayersDone && email) {
                    const todayStr = getLocalDateStr();
                    const celebrationKey = `prayerCelebration_${email}_${todayStr}`;
                    const lastStreakDate = await AsyncStorage.getItem(`lastStreakDate_${email}`);
                    if (lastStreakDate !== todayStr) {
                        const newStreak = lastStreakDate && getCalendarDayGap(lastStreakDate, todayStr) === 1
                            ? streak + 1
                            : 1;
                        const newBest = Math.max(bestStreak, newStreak);
                        setStreak(newStreak);
                        setBestStreak(newBest);
                        await AsyncStorage.setItem(`userStreak_${email}`, newStreak.toString());
                        await AsyncStorage.setItem(`userBestStreak_${email}`, newBest.toString());
                        await AsyncStorage.setItem(`lastStreakDate_${email}`, todayStr);
                        if (!(await AsyncStorage.getItem(celebrationKey))) {
                            await AsyncStorage.setItem(celebrationKey, '1');
                            streakFloat.setValue(0);
                            setPrayerCelebrationVisible(true);
                            Animated.sequence([
                                Animated.timing(streakFloat, { toValue: 1, duration: 700, useNativeDriver: true }),
                                Animated.delay(1600),
                                Animated.timing(streakFloat, { toValue: 0, duration: 300, useNativeDriver: true }),
                            ]).start(() => setPrayerCelebrationVisible(false));
                        }
                    }
                } else if (!allPrayersDone && email) {
                    const todayStr = getLocalDateStr();
                    const lastStreakDate = await AsyncStorage.getItem(`lastStreakDate_${email}`);
                    if (lastStreakDate === todayStr) {
                        const revertedStreak = Math.max(0, streak - 1);
                        setStreak(revertedStreak);
                        await AsyncStorage.setItem(`userStreak_${email}`, revertedStreak.toString());
                        if (bestStreak === streak) {
                            setBestStreak(revertedStreak);
                            await AsyncStorage.setItem(`userBestStreak_${email}`, revertedStreak.toString());
                        }
                        if (revertedStreak > 0) {
                            const yesterday = new Date();
                            yesterday.setDate(yesterday.getDate() - 1);
                            const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
                            await AsyncStorage.setItem(`lastStreakDate_${email}`, yStr);
                        } else {
                            await AsyncStorage.removeItem(`lastStreakDate_${email}`);
                        }
                    }
                }
            } catch {
                // Non-blocking fallback
            }
        });
    };

    const toggleAzkar = async (name: string) => {
        soundHapticService.triggerFeedback(25);
        triggerCardPulse(azkarCardPulse);
        const nextVal = !azkar[name];
        const updated = {
            ...azkar,
            [name]: nextVal,
        };
        setAzkar(updated);

        const email = userEmail || (await AsyncStorage.getItem('userEmail')) || '';
        await saveAzkarCheck(name as any, nextVal, azkar as any, email);
    };

    const toggleCustomHabit = async (id: string) => {
        soundHapticService.triggerFeedback(25);
        triggerCardPulse(habitCardPulse);
        let toggledVal = false;
        const updated = customHabits.map((h) => {
            if (h.id === id) {
                toggledVal = !h.checked;
                return { ...h, checked: toggledVal };
            }
            return h;
        });
        setCustomHabits(updated);

        const email = userEmail || (await AsyncStorage.getItem('userEmail')) || '';
        const habitsKey = getCustomHabitsStorageKey(email);
        await AsyncStorage.setItem(habitsKey, JSON.stringify(updated)).catch(() => { });
        if (getEmailKey(email) === 'guest') {
            await AsyncStorage.setItem('userCustomHabits', JSON.stringify(updated)).catch(() => { });
        }
        await saveCustomHabitCheck(id, toggledVal, email);
    };

    const handleAddHabit = async () => {
        if (!newHabitText.trim()) return;
        soundHapticService.triggerFeedback();
        const cleanName = newHabitText.trim();
        const cleanId = cleanName.toLowerCase().replace(/\s+/g, '_');
        if (!customHabits.some((h) => h.id === cleanId)) {
            const updated = [...customHabits, { id: cleanId, name: cleanName, checked: false }];
            setCustomHabits(updated);
            const email = userEmail || (await AsyncStorage.getItem('userEmail')) || '';
            const habitsKey = getCustomHabitsStorageKey(email);
            await AsyncStorage.setItem(habitsKey, JSON.stringify(updated)).catch(() => { });
            if (getEmailKey(email) === 'guest') {
                await AsyncStorage.setItem('userCustomHabits', JSON.stringify(updated)).catch(() => { });
            }
        }
        setNewHabitText('');
    };

    const handleDeleteHabit = async (id: string) => {
        soundHapticService.triggerFeedback();
        const updated = customHabits.filter((h) => h.id !== id);
        setCustomHabits(updated);
        const email = userEmail || (await AsyncStorage.getItem('userEmail')) || '';
        const habitsKey = getCustomHabitsStorageKey(email);
        await AsyncStorage.setItem(habitsKey, JSON.stringify(updated)).catch(() => { });
        if (getEmailKey(email) === 'guest') {
            await AsyncStorage.setItem('userCustomHabits', JSON.stringify(updated)).catch(() => { });
        }
    };

    const handleSaveReflection = async () => {
        if (!reflection.trim()) return;
        soundHapticService.triggerFeedback();
        setReflectionSaving(true);
        const todayDateStr = getLocalDateStr();
        const emailKey = getEmailKey(userEmail);

        try {
            const reflKey = `userReflections_${emailKey}`;
            const rawRefls = await AsyncStorage.getItem(reflKey);
            let reflList = rawRefls ? JSON.parse(rawRefls) : [];
            const existingIdx = reflList.findIndex((r: any) => r.date === todayDateStr);
            const item = {
                id: existingIdx >= 0 ? reflList[existingIdx].id : `letter_${Date.now()}`,
                date: todayDateStr,
                text: reflection.trim(),
                mood: todayMood,
                hijriDate: getHijriDateString(new Date(), isUrdu),
                updatedAt: new Date().toISOString(),
            };
            if (existingIdx >= 0) {
                reflList[existingIdx] = item;
            } else {
                reflList = [item, ...reflList];
            }
            await AsyncStorage.setItem(reflKey, JSON.stringify(reflList));
        } catch { }

        if (userEmail) {
            try {
                await queueProgressSync({
                    email: userEmail,
                    date_str: todayDateStr,
                    reflection_text: reflection.trim(),
                });
            } catch { }
        }
        setReflectionSaving(false);
        setUiMessage(isUrdu ? 'خط کامیابی سے محفوظ ہو گیا' : 'Letter saved successfully');
        setTimeout(() => setUiMessage(''), 3000);
    };

    return (
        <View style={[styles.fullBackground, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />
            <SafeAreaView style={[styles.topSafeArea, { backgroundColor: '#174B39' }]} edges={['top']}>
                <ScrollView ref={dashboardScrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, { backgroundColor: colors.background }]}>
                    {/* Dark Emerald Hero Banner */}
                    <View style={styles.heroBanner}>
                        {/* Top Navigation Bar */}
                        <View style={styles.topNavBar}>
                            <TouchableOpacity
                                style={styles.menuButton}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    setDrawerVisible(true);
                                }}
                                activeOpacity={0.75}
                            >
                                <Ionicons name="menu-outline" size={26} color="#FFFFFF" />
                            </TouchableOpacity>

                            <View style={styles.topNavRight}>
                                <TouchableOpacity
                                    style={styles.bellButton}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        navigation.navigate('Notification');
                                    }}
                                    activeOpacity={0.75}
                                >
                                    <Ionicons name="notifications-outline" size={24} color="#FFFFFF" />
                                    {unreadCount > 0 && (
                                        <View style={[styles.unreadBadge, { borderColor: colors.primary }]}>
                                            <Text style={[styles.unreadBadgeText, { fontFamily: fonts.bold }]}>
                                                {unreadCount > 99 ? '99+' : unreadCount}
                                            </Text>
                                        </View>
                                    )}
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.profileBtn}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        navigation.navigate('Profile');
                                    }}
                                    activeOpacity={0.8}
                                >
                                    {profileImage ? (
                                        <Image source={{ uri: profileImage }} style={styles.topAvatarImage} />
                                    ) : (
                                        <View style={styles.topAvatarFallback}>
                                            {getInitials(userName) ? (
                                                <Text style={{ color: '#FFFFFF', fontSize: 13, fontFamily: fonts.bold, includeFontPadding: false }}>
                                                    {getInitials(userName)}
                                                </Text>
                                            ) : (
                                                <Ionicons name="person-outline" size={17} color="#FFFFFF" />
                                            )}
                                        </View>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Greeting & Streak Badge */}
                        <View style={styles.heroMiddleRow}>
                            <View style={{ flex: 1, marginRight: 10 }}>
                                <Text style={[styles.heroGreeting, { fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 17, lineHeight: 24 }]}>
                                    {t('assalamuAlaikum')}
                                </Text>
                                <Text style={[styles.heroUserName, { fontFamily: fonts.bold, includeFontPadding: false }]} numberOfLines={1}>
                                    {userName || t('believer')}
                                </Text>
                                <Text style={[styles.heroDateText, { color: '#F4E7BF', fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu
                                        ? `دن ${currentDay}/${daysInCurrentMonth} • ${formattedDate}`
                                        : `Day ${currentDay}/${daysInCurrentMonth} • ${formattedDate}`}
                                </Text>
                            </View>

                            <TouchableOpacity style={styles.streakBadge} onPress={() => setStreakHistoryVisible(true)} activeOpacity={0.75}>
                                <Ionicons name="flame" size={13} color="#FF7A00" style={{ marginRight: 4 }} />
                                <Text style={[styles.streakBadgeText, { fontFamily: fonts.bold, includeFontPadding: false }]}>
                                    {streak} {t('dayStreak')} | {t('best')}: {bestStreak}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Ayah of the Day Card */}
                        <View ref={heroTargetRef} collapsable={false} style={styles.ayahCard}>
                            <View style={styles.ayahHeaderRow}>
                                <View style={styles.ayahTagPill}>
                                    <Text style={[styles.ayahTagText, { color: '#FFFFFF', fontFamily: fonts.bold }]}>
                                        {t('ayahOfTheDay')}
                                    </Text>
                                </View>
                                <Text style={[styles.ayahSurah, { fontFamily: fonts.semiBold }]}>
                                    {isUrdu ? todayAyah.surahUr : todayAyah.surahEn}
                                </Text>
                            </View>
                            <Text style={[styles.ayahArabic, getArabicStyle(0.85), { fontSize: 20, lineHeight: 40, color: '#FFFFFF', textAlign: 'center' }]}>
                                {todayAyah.arabic}
                            </Text>
                            <Text
                                style={[
                                    styles.ayahTranslation,
                                    { fontFamily: fonts.regular, includeFontPadding: false, textAlign: 'center' },
                                    isUrdu && getUrduStyle({ isMultiLine: true, tightPadding: true }),
                                    isUrdu && { color: 'rgba(255, 255, 255, 0.95)', textAlign: 'center' },
                                ]}
                            >
                                "{isUrdu ? todayAyah.translationUr : todayAyah.translationEn}"
                            </Text>
                        </View>
                    </View>

                    {/* Content Section below Hero Banner */}
                    <View style={[styles.bodyContent, { backgroundColor: colors.background }]}>
                        {uiMessage !== '' && (
                            <View style={[styles.messageBanner, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                <Ionicons
                                    name="checkmark-circle-outline"
                                    size={18}
                                    color={colors.primary}
                                    style={{ marginRight: 6 }}
                                />
                                <Text style={[styles.messageBannerText, { color: colors.primary, fontFamily: fonts.medium }]}>
                                    {uiMessage}
                                </Text>
                            </View>
                        )}

                        {/* Farz Prayers */}
                        <View ref={prayersTargetRef} collapsable={false}>
                            <View style={styles.sectionHeaderRow}>
                            <View style={{ flex: 1, marginRight: 8 }}>
                                <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false, marginBottom: 0 }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                    {t('farzPrayers')}
                                </Text>
                                {prayerTimesData && (
                                    <View style={styles.prayerSubtitleRow}>
                                        <Ionicons name="time-outline" size={12} color={colors.primary} />
                                        <Text style={[styles.countdownLabel, { color: colors.primary, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 11.5 }]}>
                                            {isUrdu ? prayerTimesData.countdownTextUr : prayerTimesData.countdownTextEn}
                                        </Text>
                                        <Text style={[styles.locationLabel, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                            • {prayerTimesData.locationName}
                                        </Text>
                                    </View>
                                )}
                            </View>

                            <View style={styles.prayerHeaderRightActions}>
                                {/* Bell Icon Button for Prayer Alerts Bottom Sheet */}
                                <TouchableOpacity
                                    style={[
                                        styles.prayerAlertBellButton,
                                        {
                                            backgroundColor: isDark ? 'rgba(52, 211, 153, 0.12)' : 'rgba(13, 92, 58, 0.08)',
                                            borderColor: isDark ? 'rgba(52, 211, 153, 0.25)' : 'rgba(13, 92, 58, 0.18)',
                                        },
                                    ]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        setPrayerAlertsSheetVisible(true);
                                    }}
                                    activeOpacity={0.7}
                                    accessibilityLabel="Prayer Alert Settings"
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                >
                                    <Ionicons
                                        name="notifications-outline"
                                        size={17}
                                        color={colors.primary}
                                    />
                                    <View style={[styles.prayerAlertDot, { backgroundColor: colors.primary }]} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.headerTextAction}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        navigation.navigate('Monthly');
                                    }}
                                    activeOpacity={0.7}
                                >
                                    <Text style={[styles.headerTextActionLabel, { color: colors.primary, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 13 }]}>
                                        {isUrdu ? 'ماہانہ لاگ ›' : 'Monthly Log ›'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                        {/* Single Horizontal Single-Row Layout for Farz Prayers (5 Equal-Width Compact Tiles) */}
                        <Animated.View
                            style={[
                                styles.horizontalPrayersRow,
                                {
                                    opacity: prayerCardPulse,
                                    transform: [{
                                        scale: prayerCardPulse.interpolate({
                                            inputRange: [0.88, 1],
                                            outputRange: [0.985, 1],
                                        }),
                                    }],
                                },
                            ]}
                        >
                            {PRAYERS_KEYS.map((key) => {
                                const isUpcoming = prayerTimesData?.nextPrayerKey === key;
                                const rawTime = prayerTimesData?.formatted[key as PrayerKey] || '';
                                const cleanTime = rawTime.replace(/\s*(AM|PM|am|pm|صبح|شام|رات)/g, '').trim();
                                const isChecked = Boolean(prayers[key]);

                                return (
                                    <TouchableOpacity
                                        key={key}
                                        style={[
                                            styles.prayerTile,
                                            {
                                                backgroundColor: isUpcoming
                                                    ? (isDark ? '#1C2922' : '#F0F8F3')
                                                    : colors.surface,
                                                borderColor: isUpcoming ? colors.primary : colors.border,
                                                borderWidth: isUpcoming ? 1.5 : 1,
                                            },
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setSelectedPrayerDetail(key);
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        {/* Top: Prayer Name */}
                                        <Text
                                            style={[
                                                styles.prayerTileName,
                                                {
                                                    color: isUpcoming ? colors.primary : colors.text,
                                                    fontFamily: isUpcoming || isChecked ? fonts.bold : fonts.semiBold,
                                                },
                                                isUrdu && { fontSize: 13, lineHeight: 17 },
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {t(key)}
                                        </Text>

                                        {/* Middle: Calculated Time (e.g. 05:15) */}
                                        <Text
                                            style={[
                                                styles.prayerTileTime,
                                                {
                                                    color: isUpcoming ? colors.primary : colors.secondaryText,
                                                    fontFamily: fonts.medium,
                                                },
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {cleanTime || '--:--'}
                                        </Text>

                                        {/* Bottom: Interactive Circular Checkbox */}
                                        <TouchableOpacity
                                            style={styles.prayerTileCheckboxTouch}
                                            onPress={() => togglePrayer(key)}
                                            disabled={!prayersReady}
                                            activeOpacity={0.7}
                                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        >
                                            <View
                                                style={[
                                                    styles.prayerTileCheckbox,
                                                    {
                                                        borderColor: prayersReady ? colors.primary : colors.border,
                                                        backgroundColor: colors.surface,
                                                    },
                                                    isChecked && { backgroundColor: colors.primary },
                                                ]}
                                            >
                                                {!prayersReady ? (
                                                    <ActivityIndicator size="small" color={colors.primary} />
                                                ) : isChecked && (
                                                    <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                                                )}
                                            </View>
                                        </TouchableOpacity>
                                    </TouchableOpacity>
                                );
                            })}
                        </Animated.View>
                        </View>

                        {/* Daily Azkar */}
                        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                            {t('dailyAzkar')}
                        </Text>

                        {/* Side-by-Side Morning Azkar and Evening Azkar Split Cards */}
                        <View style={styles.azkarSplitRow}>
                            {/* Morning Azkar Card */}
                            <Animated.View
                                style={[
                                    styles.azkarSplitCard,
                                    {
                                        backgroundColor: colors.surface,
                                        borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)',
                                        opacity: azkarCardPulse,
                                        transform: [{
                                            scale: azkarCardPulse.interpolate({
                                                inputRange: [0.88, 1],
                                                outputRange: [0.985, 1],
                                            }),
                                        }],
                                    },
                                ]}
                            >
                                <View style={styles.azkarCardContent}>
                                    <View style={styles.azkarCardLeft}>
                                        <Text
                                            style={[
                                                styles.azkarSplitTitle,
                                                { color: azkar.morning ? colors.primary : colors.text, fontFamily: azkar.morning ? fonts.bold : fonts.semiBold },
                                                isUrdu && { fontSize: 14.5 },
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {t('morningAzkar')}
                                        </Text>

                                        <TouchableOpacity
                                            style={styles.azkarSplitBottomLink}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                navigation.navigate('Azkar', { category: 'morning', initialCategory: 'morning', title: 'Morning Azkar' });
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[styles.azkarReadNowText, { color: colors.primary, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 12 }]}>
                                                {isUrdu ? 'ابھی پڑھیں ›' : 'Read Now ›'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>

                                    {/* Right Circular Checkbox matching Farz Prayer style */}
                                    <TouchableOpacity
                                        style={styles.azkarCheckboxTouch}
                                        onPress={() => toggleAzkar('morning')}
                                        disabled={!prayersReady}
                                        activeOpacity={0.7}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                    >
                                        <View
                                            style={[
                                                styles.azkarCircularCheckbox,
                                                {
                                                    borderColor: colors.primary,
                                                    backgroundColor: colors.surface,
                                                },
                                                azkar.morning && { backgroundColor: colors.primary },
                                            ]}
                                        >
                                            {azkar.morning && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            </Animated.View>

                            {/* Evening Azkar Card */}
                            <Animated.View
                                style={[
                                    styles.azkarSplitCard,
                                    {
                                        backgroundColor: colors.surface,
                                        borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)',
                                        opacity: azkarCardPulse,
                                        transform: [{
                                            scale: azkarCardPulse.interpolate({
                                                inputRange: [0.88, 1],
                                                outputRange: [0.985, 1],
                                            }),
                                        }],
                                    },
                                ]}
                            >
                                <View style={styles.azkarCardContent}>
                                    <View style={styles.azkarCardLeft}>
                                        <Text
                                            style={[
                                                styles.azkarSplitTitle,
                                                { color: azkar.evening ? colors.primary : colors.text, fontFamily: azkar.evening ? fonts.bold : fonts.semiBold },
                                                isUrdu && { fontSize: 14.5 },
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {t('eveningAzkar')}
                                        </Text>

                                        <TouchableOpacity
                                            style={styles.azkarSplitBottomLink}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                navigation.navigate('Azkar', { category: 'evening', initialCategory: 'evening', title: 'Evening Azkar' });
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[styles.azkarReadNowText, { color: colors.primary, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 12 }]}>
                                                {isUrdu ? 'ابھی پڑھیں ›' : 'Read Now ›'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>

                                    {/* Right Circular Checkbox matching Farz Prayer style */}
                                    <TouchableOpacity
                                        style={styles.azkarCheckboxTouch}
                                        onPress={() => toggleAzkar('evening')}
                                        disabled={!prayersReady}
                                        activeOpacity={0.7}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                    >
                                        <View
                                            style={[
                                                styles.azkarCircularCheckbox,
                                                {
                                                    borderColor: colors.primary,
                                                    backgroundColor: colors.surface,
                                                },
                                                azkar.evening && { backgroundColor: colors.primary },
                                            ]}
                                        >
                                            {azkar.evening && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            </Animated.View>
                        </View>

                        {/* 3-Column x 2-Row Square Feature Grid (6 Cards) */}
                        <View ref={toolsTargetRef} collapsable={false}>
                            <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                {isUrdu ? 'اہم خصوصیات' : 'Quick Access'}
                            </Text>
                        <View style={styles.featureGridRow}>
                            {/* Card 1: Letters to Allah */}
                            <TouchableOpacity
                                style={[
                                    styles.featureCard,
                                    {
                                        width: gridCardWidth,
                                        backgroundColor: colors.surface,
                                        borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)',
                                    },
                                ]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('ReflectionDiary');
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.featureIconBadge, { backgroundColor: isDark ? '#162b20' : '#EAF5EE' }]}>
                                    <Ionicons name="mail-open-outline" size={22} color={colors.primary} />
                                </View>
                                <Text
                                    style={[
                                        styles.featureCardText,
                                        { color: colors.text, fontFamily: fonts.semiBold },
                                        isUrdu && { fontSize: 13, lineHeight: 17 },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {isUrdu ? 'اللہ کو خطوط' : 'Letters to Allah'}
                                </Text>
                            </TouchableOpacity>

                            {/* Card 2: Tasbeeh */}
                            <TouchableOpacity
                                style={[
                                    styles.featureCard,
                                    {
                                        width: gridCardWidth,
                                        backgroundColor: colors.surface,
                                        borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)',
                                    },
                                ]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('Tasbeeh');
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.featureIconBadge, { backgroundColor: isDark ? '#162b20' : '#EAF5EE' }]}>
                                    <TasbihIcon size={24} color={colors.primary} strokeWidth={1.75} />
                                </View>
                                <Text
                                    style={[
                                        styles.featureCardText,
                                        { color: colors.text, fontFamily: fonts.semiBold },
                                        isUrdu && { fontSize: 13, lineHeight: 17 },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {isUrdu ? 'تسبیح' : 'Tasbeeh'}
                                </Text>
                            </TouchableOpacity>

                            {/* Card 3: Qibla Finder */}
                            <TouchableOpacity
                                style={[
                                    styles.featureCard,
                                    {
                                        width: gridCardWidth,
                                        backgroundColor: colors.surface,
                                        borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)',
                                    },
                                ]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('QiblaFinderScreen');
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.featureIconBadge, { backgroundColor: isDark ? '#162b20' : '#EAF5EE' }]}>
                                    <Ionicons name="compass-outline" size={22} color={colors.primary} />
                                </View>
                                <Text
                                    style={[
                                        styles.featureCardText,
                                        { color: colors.text, fontFamily: fonts.semiBold },
                                        isUrdu && { fontSize: 13, lineHeight: 17 },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {isUrdu ? 'قبلہ نما' : 'Qibla Finder'}
                                </Text>
                            </TouchableOpacity>

                            {/* Card 4: Qaza Tracker */}
                            <TouchableOpacity
                                style={[
                                    styles.featureCard,
                                    {
                                        width: gridCardWidth,
                                        backgroundColor: colors.surface,
                                        borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)',
                                    },
                                ]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('Qaza');
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.featureIconBadge, { backgroundColor: isDark ? '#162b20' : '#EAF5EE' }]}>
                                    <QazaIcon size={24} color={colors.primary} strokeWidth={1.75} />
                                </View>
                                <Text
                                    style={[
                                        styles.featureCardText,
                                        { color: colors.text, fontFamily: fonts.semiBold },
                                        isUrdu && { fontSize: 13, lineHeight: 17 },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {isUrdu ? 'قضا ٹریکر' : 'Qaza Tracker'}
                                </Text>
                            </TouchableOpacity>

                            {/* Card 5: Monthly Log */}
                            <TouchableOpacity
                                style={[
                                    styles.featureCard,
                                    {
                                        width: gridCardWidth,
                                        backgroundColor: colors.surface,
                                        borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)',
                                    },
                                ]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('Monthly');
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.featureIconBadge, { backgroundColor: isDark ? '#162b20' : '#EAF5EE' }]}>
                                    <Ionicons name="calendar-outline" size={22} color={colors.primary} />
                                </View>
                                <Text
                                    style={[
                                        styles.featureCardText,
                                        { color: colors.text, fontFamily: fonts.semiBold },
                                        isUrdu && { fontSize: 13, lineHeight: 17 },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {isUrdu ? 'ماہانہ لاگ' : 'Monthly Log'}
                                </Text>
                            </TouchableOpacity>

                            {/* Card 6: Prayer Timings */}
                            <TouchableOpacity
                                style={[
                                    styles.featureCard,
                                    {
                                        width: gridCardWidth,
                                        backgroundColor: colors.surface,
                                        borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)',
                                    },
                                ]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('PrayerTimings');
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.featureIconBadge, { backgroundColor: isDark ? '#162b20' : '#EAF5EE' }]}>
                                    <Ionicons name="time-outline" size={22} color={colors.primary} />
                                </View>
                                <Text
                                    style={[
                                        styles.featureCardText,
                                        { color: colors.text, fontFamily: fonts.semiBold },
                                        isUrdu && { fontSize: 13, lineHeight: 17 },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {isUrdu ? 'اوقات نماز' : 'Prayer Timings'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                        </View>

                        {/* Custom Routine & Good Deeds */}
                        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                            {t('customRoutine')}
                        </Text>
                        <Animated.View
                            style={[
                                styles.card,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: isDark ? colors.border : 'rgba(15, 41, 30, 0.05)',
                                    opacity: habitCardPulse,
                                    transform: [{
                                        scale: habitCardPulse.interpolate({
                                            inputRange: [0.88, 1],
                                            outputRange: [0.992, 1],
                                        }),
                                    }],
                                },
                            ]}
                        >
                            {customHabits.map((h) => (
                                <View key={h.id} style={styles.customRowContainer}>
                                    <TouchableOpacity
                                        style={styles.customCheckboxArea}
                                        onPress={() => toggleCustomHabit(h.id)}
                                        activeOpacity={0.7}
                                    >
                                        <View
                                            style={[
                                                styles.checkbox,
                                                { borderColor: colors.primary, backgroundColor: colors.surface },
                                                h.checked && { backgroundColor: colors.primary },
                                            ]}
                                        >
                                            {h.checked && <Ionicons name="checkmark" size={15} color="#FFFFFF" />}
                                        </View>
                                        <Text
                                            style={[
                                                styles.checkboxLabel,
                                                { color: colors.text, fontFamily: fonts.medium, includeFontPadding: false },
                                                isUrdu && { fontSize: 16 },
                                                h.checked && { color: colors.primary, fontFamily: fonts.bold },
                                            ]}
                                        >
                                            {h.name}
                                        </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => handleDeleteHabit(h.id)} style={styles.trashBtn}>
                                        <Ionicons name="trash-outline" size={17} color={colors.textPlaceholder} />
                                    </TouchableOpacity>
                                </View>
                            ))}

                            <View style={[styles.inlineAddRow, { borderTopColor: colors.borderLight }]}>
                                <TextInput
                                    style={[
                                        styles.inlineInput,
                                        {
                                            backgroundColor: colors.background,
                                            borderColor: colors.border,
                                            color: colors.text,
                                            fontFamily: fonts.regular,
                                        },
                                    ]}
                                    placeholder={t('addHabitPlaceholder')}
                                    placeholderTextColor={colors.textPlaceholder}
                                    value={newHabitText}
                                    onChangeText={setNewHabitText}
                                />
                                <TouchableOpacity
                                    style={[styles.inlineAddBtn, { backgroundColor: colors.primary }]}
                                    onPress={handleAddHabit}
                                >
                                    <Ionicons name="add" size={16} color="#FFFFFF" />
                                    <Text style={[styles.inlineAddBtnText, { fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {t('add')}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </Animated.View>
                    </View>
                </ScrollView>
            </SafeAreaView>

            <Modal visible={prayerCelebrationVisible} transparent animationType="fade" onRequestClose={() => setPrayerCelebrationVisible(false)}>
                <View style={styles.prayerCelebrationBackdrop}>
                    {['#F59E0B', '#10B981', '#3B82F6', '#EF4444', '#A855F7', '#14B8A6'].map((color, index) => (
                        <Animated.View key={color} style={[styles.confettiDot, { backgroundColor: color, transform: [{ translateY: streakFloat.interpolate({ inputRange: [0, 1], outputRange: [30, -90 - index * 12] }) }, { translateX: (index - 2.5) * 28 }] }]} />
                    ))}
                    <View style={[styles.prayerCelebrationCard, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.prayerCelebrationTitle, { color: colors.primary, fontFamily: fonts.bold }]}>{isUrdu ? 'ماشاءاللہ' : 'MashaAllah'}</Text>
                        <Text style={[styles.prayerCelebrationText, { color: colors.text, fontFamily: fonts.medium }]}>{isUrdu ? 'آپ نے آج کی پانچوں نمازیں مکمل کر لیں۔' : 'All five prayers completed for today.'}</Text>
                        <Animated.Text style={[styles.streakFloatText, { color: colors.primary, fontFamily: fonts.bold, opacity: streakFloat, transform: [{ translateY: streakFloat.interpolate({ inputRange: [0, 1], outputRange: [12, -18] }) }] }]}>+1</Animated.Text>
                    </View>
                </View>
            </Modal>

            {/* Slide-Out Side Navigation Drawer (65% Screen Width) */}
            <SideDrawer
                visible={drawerVisible}
                onClose={() => setDrawerVisible(false)}
                navigation={navigation}
                streak={streak}
                bestStreak={bestStreak}
                onOpenWalkthrough={() => setWalkthroughVisible(true)}
                onOpenGuide={() => setGuideVisible(true)}
            />

            <Modal visible={streakHistoryVisible} transparent animationType="slide" onRequestClose={() => setStreakHistoryVisible(false)}>
                <View style={styles.infoModalBackdrop}>
                    <View style={[styles.infoModalCard, { backgroundColor: colors.surface }]}>
                        <View style={styles.infoModalHeader}>
                            <Text style={[styles.infoModalTitle, { color: colors.text, fontFamily: fonts.bold }]}>{isUrdu ? 'اسٹریک کی تفصیل' : 'Streak History'}</Text>
                            <TouchableOpacity onPress={() => setStreakHistoryVisible(false)}><Ionicons name="close" size={22} color={colors.secondaryText} /></TouchableOpacity>
                        </View>
                        <Text style={[styles.infoModalBody, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? `موجودہ اسٹریک: ${streak} دن\nبہترین اسٹریک: ${bestStreak} دن\nپانچوں فرض نمازیں مکمل کرنے پر دن میں ایک اضافہ ہوتا ہے۔` : `Current streak: ${streak} days\nBest streak: ${bestStreak} days\nComplete all five prayers to earn one streak day. A missed day breaks the current streak.`}
                        </Text>
                    </View>
                </View>
            </Modal>

            <Modal visible={guideVisible} statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={() => setGuideVisible(false)}>
                <SafeAreaView style={[styles.guideScreen, { backgroundColor: colors.primary }]} edges={['top', 'bottom']}>
                    <StatusBar style="light" />
                    <View style={[styles.guideHeader, { backgroundColor: colors.primary }]}>
                        <TouchableOpacity onPress={() => setGuideVisible(false)}><Ionicons name="arrow-back" size={23} color="#FFFFFF" /></TouchableOpacity>
                        <Text style={[styles.guideTitle, { color: '#FFFFFF', fontFamily: fonts.bold }]}>{isUrdu ? 'ایپ رہنما' : 'My Deen Diary Guide'}</Text>
                        <View style={{ width: 23 }} />
                    </View>
                    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.guideContent}>
                        {(isUrdu ? [
                            ['نماز کا ریکارڈ', 'ہر ادا کی گئی فرض نماز درج کریں۔ ایک دن کی پانچوں نمازیں مکمل کرنے سے تسلسل میں ایک دن کا اضافہ ہوتا ہے۔'],
                            ['ماہانہ ریکارڈ', 'تاریخ کے لحاظ سے نماز اور اذکار کا ریکارڈ دیکھیں اور تبدیل کریں۔'],
                            ['قضا', 'چھوٹ جانے والی نمازیں تاریخ اور نماز کے وقت کے مطابق درج ہوتی ہیں۔'],
                            ['اذکار', 'صبح، شام، سونے سے پہلے یا نماز کے بعد کے اذکار کھولیں اور گنتی کے لیے دبائیں۔'],
                            ['قرآن', 'کارڈ یا مصحف کا انداز منتخب کریں۔ رسم الخط، تحریر کا سائز، ترجمہ اور رنگ مطالعے کی ترتیبات میں تبدیل کریں۔'],
                            ['یاد دہانیاں', 'ترتیبات میں نماز، اذکار اور روزانہ جائزے کی یاد دہانیاں مقرر کریں۔'],
                            ['ظاہری انداز اور زبان', 'ترتیبات میں ہلکا یا گہرا انداز، زبان اور مطالعے کی ترجیحات تبدیل کریں۔'],
                        ] : [
                            ['Prayer tracking', 'Mark each Farz prayer as prayed. Completing all five on a date earns one continuous streak day.'],
                            ['Monthly Log', 'Review and update prayer and Azkar records by date.'],
                            ['Qaza', 'Missed past prayers are tracked by date and prayer slot without duplicate entries.'],
                            ['Azkar', 'Open Morning, Evening, Before Sleep, or After Salah and use Tap to count.'],
                            ['Quran', 'Choose Card or Mushaf mode and adjust script, font size, translation, and colors in reading settings.'],
                            ['Reminders', 'Configure prayer, Azkar, and daily review reminders from Settings.'],
                            ['Themes and language', 'Change light or dark theme, language, and reading preferences in Settings.'],
                        ]).map(([title, description]) => (
                            <View key={title} style={[styles.guideItem, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                                <Text style={[styles.guideItemTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { textAlign: 'right', writingDirection: 'rtl' }]}>{title}</Text>
                                <Text style={[styles.guideItemDescription, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { textAlign: 'right', writingDirection: 'rtl' }]}>{description}</Text>
                            </View>
                        ))}
                    </ScrollView>
                </SafeAreaView>
            </Modal>

            {/* Introductory App Walkthrough Modal */}
            <WalkthroughModal
                visible={walkthroughVisible}
                screenKey="home"
                onClose={() => {
                    walkthroughActive.current = false;
                    setWalkthroughVisible(false);
                }}
                targetRefs={{
                    hero: heroTargetRef,
                    prayers: prayersTargetRef,
                    tools: toolsTargetRef,
                }}
                onStepChange={handleWalkthroughStepChange}
            />

            {/* Next-Day Unmarked Prayer Resolution Bottom Sheet */}
            <UnmarkedPrayersResolutionModal
                visible={unmarkedModalVisible}
                yesterdayDate={yesterdayDateObj}
                unmarkedPrayers={unmarkedYesterdayPrayers}
                onClose={() => setUnmarkedModalVisible(false)}
                onSaveSuccess={() => {
                    const yStr = getLocalDateStr(yesterdayDateObj);
                    markPendingPrayerPromptsResolvedForDate(yStr, userEmail || undefined).then(() => {
                        getUnreadNotificationCount(userEmail || undefined).then(setUnreadCount).catch(() => {});
                    }).catch(() => {});
                    loadUserData();
                }}
            />

            {/* Per-Prayer Notification Alerts Bottom Sheet */}
            <PrayerAlertsSheet
                visible={prayerAlertsSheetVisible}
                onClose={() => setPrayerAlertsSheetVisible(false)}
                userEmail={userEmail}
            />

            {/* =========================================================================
                PRAYER DETAIL BOTTOM SHEET (Standardized Drawer)
               ========================================================================= */}
            <Modal
                visible={selectedPrayerDetail !== null}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setSelectedPrayerDetail(null)}
            >
                <TouchableOpacity
                    style={styles.sheetOverlay}
                    activeOpacity={1}
                    onPress={() => setSelectedPrayerDetail(null)}
                >
                    <TouchableOpacity
                        activeOpacity={1}
                        style={[styles.sheetContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                        {/* Centered Grab Handle Bar */}
                        <View style={[styles.sheetGrabHandle, { backgroundColor: isDark ? '#4B5563' : '#D1D5DB' }]} />

                        {selectedPrayerDetail && PRAYER_DETAILS[selectedPrayerDetail] && (
                            <>
                                <View style={styles.sheetHeaderRow}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                        <View style={[styles.prayerSheetIconWrap, { backgroundColor: colors.primaryLight }]}>
                                            <Ionicons name={PRAYER_DETAILS[selectedPrayerDetail].icon as any} size={22} color={colors.primary} />
                                        </View>
                                        <View>
                                            <Text style={[styles.sheetTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 20 }]}>
                                                {isUrdu ? PRAYER_DETAILS[selectedPrayerDetail].titleUr : PRAYER_DETAILS[selectedPrayerDetail].titleEn}
                                            </Text>
                                            <Text style={[styles.sheetSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                {isUrdu ? PRAYER_DETAILS[selectedPrayerDetail].rakatsUr : PRAYER_DETAILS[selectedPrayerDetail].rakatsEn}
                                            </Text>
                                        </View>
                                    </View>
                                    <TouchableOpacity onPress={() => setSelectedPrayerDetail(null)} style={styles.sheetCloseBtn}>
                                        <Ionicons name="close" size={24} color={colors.secondaryText} />
                                    </TouchableOpacity>
                                </View>

                                {/* Rakats Breakdown Card */}
                                <View style={[styles.prayerInfoCard, { backgroundColor: colors.background, borderColor: colors.borderLight }]}>
                                    <Text style={[styles.prayerInfoCardLabel, { color: colors.primary, fontFamily: fonts.bold }, isUrdu && { fontSize: 13 }]}>
                                        {isUrdu ? 'رکعات کی تفصیل:' : 'Rakat Breakdown:'}
                                    </Text>
                                    <Text style={[styles.prayerInfoCardVal, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 14.5 }]}>
                                        {isUrdu ? PRAYER_DETAILS[selectedPrayerDetail].breakdownUr : PRAYER_DETAILS[selectedPrayerDetail].breakdownEn}
                                    </Text>

                                    <View style={[styles.sheetDivider, { backgroundColor: colors.borderLight }]} />

                                    <Text style={[styles.prayerInfoCardLabel, { color: colors.secondaryText, fontFamily: fonts.bold }, isUrdu && { fontSize: 13 }]}>
                                        {isUrdu ? 'وقت کی مدت:' : 'Time Window:'}
                                    </Text>
                                    <Text style={[styles.prayerInfoCardVal, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 13 }]}>
                                        {prayerTimesData?.formatted[selectedPrayerDetail as PrayerKey]
                                            ? `${isUrdu ? 'آج کا وقت: ' : 'Today: '}${prayerTimesData.formatted[selectedPrayerDetail as PrayerKey]} (${prayerTimesData.locationName})`
                                            : (isUrdu ? PRAYER_DETAILS[selectedPrayerDetail].timeUr : PRAYER_DETAILS[selectedPrayerDetail].timeEn)}
                                    </Text>
                                </View>

                                {/* Status & Toggle Button */}
                                <TouchableOpacity
                                    style={[
                                        styles.sheetActionBtn,
                                        prayers[selectedPrayerDetail]
                                            ? { backgroundColor: '#10B981' }
                                            : { backgroundColor: colors.primary },
                                    ]}
                                    onPress={() => {
                                        togglePrayer(selectedPrayerDetail);
                                    }}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons
                                        name={prayers[selectedPrayerDetail] ? 'checkmark-circle' : 'ellipse-outline'}
                                        size={20}
                                        color="#FFFFFF"
                                        style={{ marginRight: 8 }}
                                    />
                                    <Text style={[styles.sheetActionBtnText, { fontFamily: fonts.bold }]}>
                                        {prayers[selectedPrayerDetail]
                                            ? (isUrdu ? 'نماز ادا ہو چکی ہے (مکمل)' : 'Prayer Completed')
                                            : (isUrdu ? 'نماز ادا کر لی ہے (نشان لگائیں)' : 'Mark as Prayed')}
                                    </Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>

            {/* =========================================================================
                LETTERS TO ALLAH DRAWER BOTTOM SHEET (Standardized Drawer)
               ========================================================================= */}
            <Modal
                visible={reflectionDrawerVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setReflectionDrawerVisible(false)}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.sheetOverlay}
                >
                    <View style={[styles.sheetContainer, { backgroundColor: isDark ? '#1C2621' : '#FCFAF7', borderColor: isDark ? '#2E3B33' : '#E8E3D8' }]}>
                        {/* Centered Grab Handle Bar */}
                        <View style={[styles.sheetGrabHandle, { backgroundColor: isDark ? '#4B5563' : '#D1D5DB' }]} />

                        <View style={styles.sheetHeaderRow}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                <View style={[styles.prayerSheetIconWrap, { backgroundColor: isDark ? '#22332A' : '#EAF5EE' }]}>
                                    <Ionicons name="mail-outline" size={20} color={colors.primary} />
                                </View>
                                <View>
                                    <Text style={[styles.sheetTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 18 }]}>
                                        {isUrdu ? 'اللہ کے حضور خط' : 'Letter to Allah'}
                                    </Text>
                                    <Text style={[styles.sheetSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                        {formattedDate} • {getHijriDateString(new Date(), isUrdu)}
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity onPress={() => setReflectionDrawerVisible(false)} style={styles.sheetCloseBtn}>
                                <Ionicons name="close" size={24} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>

                        {/* Interactive Prompts */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.drawerPromptsScroll}>
                            {LETTER_PROMPTS.map((p) => (
                                <TouchableOpacity
                                    key={p.id}
                                    style={[
                                        styles.drawerPromptChip,
                                        {
                                            backgroundColor: isDark ? '#24332B' : '#F3EFE7',
                                            borderColor: isDark ? '#33473D' : '#DDD8CB',
                                        },
                                    ]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        const starter = isUrdu ? p.starterUr : p.starterEn;
                                        if (!reflection.trim()) {
                                            setReflection(starter);
                                        } else if (reflection.endsWith('\n') || reflection.endsWith(' ')) {
                                            setReflection(reflection + starter);
                                        } else {
                                            setReflection(reflection + '\n\n' + starter);
                                        }
                                    }}
                                >
                                    <Text style={[styles.drawerPromptChipText, { color: colors.primary, fontFamily: fonts.medium }]}>
                                        + {isUrdu ? p.chipUr : p.chipEn}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        {/* Mood Selector */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.drawerMoodRow}>
                            {MOOD_OPTIONS.map((m) => {
                                const isSelected = todayMood === m.id;
                                return (
                                    <TouchableOpacity
                                        key={m.id}
                                        style={[
                                            styles.drawerMoodChip,
                                            {
                                                borderColor: isSelected ? m.color : isDark ? '#2E3B33' : '#DDD8CB',
                                                backgroundColor: isSelected
                                                    ? isDark
                                                        ? '#22382C'
                                                        : '#EAF5EE'
                                                    : isDark
                                                        ? '#1F2A24'
                                                        : '#F9F7F3',
                                            },
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setTodayMood(isSelected ? undefined : m.id);
                                        }}
                                        activeOpacity={0.75}
                                    >
                                        <Ionicons
                                            name={m.icon}
                                            size={13}
                                            color={isSelected ? m.color : colors.secondaryText}
                                            style={{ marginRight: 4 }}
                                        />
                                        <Text
                                            style={[
                                                styles.drawerMoodChipText,
                                                {
                                                    color: isSelected ? m.color : colors.text,
                                                    fontFamily: isSelected ? fonts.bold : fonts.regular,
                                                },
                                            ]}
                                        >
                                            {isUrdu ? m.labelUr : m.labelEn}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>

                        <TextInput
                            style={[
                                styles.drawerReflectionInput,
                                {
                                    backgroundColor: isDark ? '#141D18' : '#FFFFFF',
                                    borderColor: isDark ? '#2E3B33' : '#E8E3D8',
                                    color: colors.text,
                                    fontFamily: fonts.regular,
                                },
                                isUrdu && { textAlign: 'right', fontSize: 16, lineHeight: 26 },
                            ]}
                            placeholder={t('reflectionPlaceholder')}
                            placeholderTextColor={colors.textPlaceholder}
                            multiline
                            value={reflection}
                            onChangeText={setReflection}
                        />

                        <View style={styles.reflectionFooterRow}>
                            <Text style={[styles.charCountText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {reflection.length} {isUrdu ? 'حروف' : 'characters'}
                            </Text>
                            <TouchableOpacity
                                style={[styles.saveReflectionBtn, { backgroundColor: colors.primary }]}
                                onPress={async () => {
                                    await handleSaveReflection();
                                    setReflectionDrawerVisible(false);
                                }}
                                disabled={reflectionSaving}
                                activeOpacity={0.85}
                            >
                                <Ionicons name="save-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                                <Text style={[styles.saveReflectionBtnText, { fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'خط محفوظ کریں' : 'Save Letter'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    fullBackground: {
        flex: 1,
    },
    topSafeArea: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: 16,
    },
    heroBanner: {
        backgroundColor: '#174B39',
        backgroundImage: 'linear-gradient(115deg, #222D29 0%, #164D3C 62%, #0D6547 100%)',
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 22,
        borderBottomLeftRadius: 26,
        borderBottomRightRadius: 26,
    },
    topNavBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    menuButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.14)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    topNavRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    bellButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.14)',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
    },
    unreadBadge: {
        position: 'absolute',
        top: 6,
        right: 6,
        backgroundColor: '#FF4D4D',
        borderRadius: 8,
        width: 16,
        height: 16,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
    },
    unreadBadgeText: {
        fontSize: 9,
        color: '#FFFFFF',
    },
    profileBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    topAvatarImage: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: '#FFFFFF',
    },
    topAvatarFallback: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: '#FFFFFF',
    },
    heroMiddleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    heroGreeting: {
        fontSize: 14,
        color: 'rgba(255, 255, 255, 0.85)',
        letterSpacing: 0.2,
    },
    heroUserName: {
        fontSize: 22,
        color: '#FFFFFF',
        letterSpacing: 0.3,
        marginTop: 1,
    },
    heroDateText: {
        fontSize: 11,
        marginTop: 3,
    },
    streakBadge: {
        backgroundColor: 'rgba(255, 255, 255, 0.18)',
        borderRadius: 20,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.25)',
        flexDirection: 'row',
        alignItems: 'center',
    },
    streakBadgeText: {
        fontSize: 11.5,
        color: '#FFFFFF',
        letterSpacing: 0.2,
    },
    prayerCelebrationBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.32)' },
    prayerCelebrationCard: { width: 285, borderRadius: 22, padding: 26, alignItems: 'center', elevation: 8 },
    prayerCelebrationTitle: { fontSize: 26, marginTop: 8 },
    prayerCelebrationText: { fontSize: 14, textAlign: 'center', marginTop: 8 },
    streakFloatText: { fontSize: 25, marginTop: 10 },
    confettiDot: { position: 'absolute', width: 9, height: 14, borderRadius: 3 },
    infoModalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
    infoModalCard: { padding: 22, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
    infoModalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
    infoModalTitle: { fontSize: 19 },
    infoModalBody: { fontSize: 15, lineHeight: 24, paddingBottom: 12 },
    guideScreen: { flex: 1 },
    guideHeader: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
    guideTitle: { fontSize: 18 },
    guideContent: { padding: 18, gap: 12 },
    guideItem: { borderWidth: 1, borderRadius: 14, padding: 15 },
    guideItemTitle: { fontSize: 16, marginBottom: 5 },
    guideItemDescription: { fontSize: 14, lineHeight: 21 },
    ayahCard: {
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.22)',
    },
    ayahHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    ayahTagPill: {
        backgroundColor: 'rgba(223, 177, 91, 0.2)',
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 3,
    },
    ayahTagText: {
        fontSize: 9.5,
        letterSpacing: 0.5,
    },
    ayahSurah: {
        fontSize: 11,
        color: 'rgba(255, 255, 255, 0.9)',
    },
    ayahArabic: {
        fontFamily: 'Amiri_400Regular',
        fontSize: 20,
        lineHeight: 36,
        color: '#FFFFFF',
        textAlign: 'center',
        marginVertical: 6,
    },
    ayahTranslation: {
        fontSize: 12,
        lineHeight: 18,
        color: 'rgba(255, 255, 255, 0.9)',
        marginTop: 4,
    },
    bodyContent: {
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 4,
    },
    messageBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 10,
        padding: 10,
        marginBottom: 12,
    },
    messageBannerText: {
        fontSize: 13,
        flex: 1,
    },
    qazaBannerCard: {
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    qazaBannerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: 10,
    },
    qazaBannerIconCircle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
        borderWidth: 1,
    },
    qazaBadgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    qazaBannerTitle: {
        fontSize: 14,
    },
    qazaPillBadge: {
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: 6,
        paddingVertical: 1,
    },
    qazaPillText: {
        fontSize: 9,
        letterSpacing: 0.5,
    },
    qazaBannerSubtitle: {
        fontSize: 12,
        marginTop: 2,
    },
    sectionTitle: {
        fontSize: 13,
        letterSpacing: 0.5,
        marginTop: 10,
        marginBottom: 8,
    },
    tasbeehSectionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 8,
    },
    viewCounterLink: {
        fontSize: 12,
        textDecorationLine: 'underline',
    },
    card: {
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        marginBottom: 8,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    checkboxRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
    },
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 1.5,
        marginRight: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkboxLabel: {
        fontSize: 14,
    },
    customRowContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 6,
    },
    customCheckboxArea: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    trashBtn: {
        padding: 6,
    },
    inlineAddRow: {
        flexDirection: 'row',
        marginTop: 10,
        paddingTop: 10,
        borderTopWidth: 1,
        gap: 8,
    },
    inlineInput: {
        flex: 1,
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        fontSize: 13,
        borderWidth: 1,
    },
    inlineAddBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        borderRadius: 8,
    },
    inlineAddBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
        marginLeft: 2,
    },
    counterCard: {
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
        borderWidth: 1,
        marginBottom: 8,
    },
    counterNumber: {
        fontSize: 42,
        marginBottom: 10,
    },
    counterButtonRow: {
        flexDirection: 'row',
        gap: 12,
    },
    countBtn: {
        paddingVertical: 9,
        paddingHorizontal: 22,
        borderRadius: 8,
    },
    resetBtn: {
        backgroundColor: 'transparent',
        paddingVertical: 9,
        paddingHorizontal: 18,
        borderRadius: 8,
        borderWidth: 1,
    },
    btnText: {
        color: '#FFFFFF',
        fontSize: 13,
    },
    resetBtnText: {
        fontSize: 13,
    },
    journalInput: {
        borderRadius: 12,
        padding: 14,
        fontSize: 13,
        borderWidth: 1,
        textAlignVertical: 'top',
        height: 85,
        marginBottom: 16,
    },
    saveButton: {
        height: 50,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    saveButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        letterSpacing: 0.3,
    },
    monthlyLogBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 16,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
    },
    monthlyLogLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    monthlyLogIconWrap: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
    },
    monthlyLogTitle: {
        fontSize: 14.5,
    },
    monthlyLogSub: {
        fontSize: 12,
        marginTop: 2,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    prayerHeaderRightActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    prayerAlertBellButton: {
        width: 32,
        height: 32,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    prayerAlertDot: {
        position: 'absolute',
        top: 5,
        right: 5,
        width: 5,
        height: 5,
        borderRadius: 2.5,
    },
    headerTextAction: {
        paddingVertical: 4,
        paddingHorizontal: 2,
    },
    headerTextActionLabel: {
        fontSize: 13,
    },
    sectionHeaderPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 14,
        borderWidth: 1,
    },
    sectionHeaderPillText: {
        fontSize: 12,
    },
    horizontalPrayersRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 6,
        marginBottom: 10,
    },
    prayerTile: {
        flex: 1,
        borderRadius: 14,
        paddingVertical: 10,
        paddingHorizontal: 3,
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 90,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    prayerTileName: {
        fontSize: 12,
        textAlign: 'center',
    },
    prayerTileTime: {
        fontSize: 11,
        textAlign: 'center',
        marginVertical: 4,
    },
    prayerTileCheckboxTouch: {
        paddingTop: 2,
    },
    prayerTileCheckbox: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    prayerRowContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(0,0,0,0.06)',
    },
    prayerNameLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        paddingVertical: 4,
    },
    prayerNameText: {
        fontSize: 15,
    },
    prayerControlsRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    prayerSoundBtn: {
        width: 32,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    prayerCheckboxTarget: {
        paddingVertical: 4,
        paddingLeft: 4,
        alignItems: 'center',
        justifyContent: 'center',
    },
    azkarRowContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(0,0,0,0.06)',
    },
    azkarCheckboxArea: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    azkarReadNowBtn: {
        paddingVertical: 4,
        paddingHorizontal: 8,
    },
    azkarReadNowText: {
        fontSize: 12.5,
    },
    azkarSplitRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 10,
    },
    azkarSplitCard: {
        flex: 1,
        borderRadius: 12,
        borderWidth: 0,
        paddingVertical: 9,
        paddingHorizontal: 12,
        justifyContent: 'center',
        minHeight: 64,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    azkarCardContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    azkarCardLeft: {
        flex: 1,
        marginRight: 8,
        justifyContent: 'center',
    },
    azkarSplitTitle: {
        fontSize: 13.5,
    },
    azkarSplitBottomLink: {
        marginTop: 3,
        alignSelf: 'flex-start',
    },
    azkarCircularCheckbox: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    azkarCheckboxTouch: {
        padding: 2,
    },
    featureGridRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 12,
    },
    featureCard: {
        borderRadius: 16,
        borderWidth: 0,
        paddingVertical: 14,
        paddingHorizontal: 6,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 102,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    featureIconBadge: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    featureCardText: {
        fontSize: 12,
        textAlign: 'center',
        lineHeight: 16,
    },
    prayerDetailBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: 8,
        borderWidth: 1,
    },
    prayerDetailRakatText: {
        fontSize: 12,
    },
    sheetOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    sheetContainer: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 36,
        borderWidth: 1,
        borderBottomWidth: 0,
    },
    sheetGrabHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: 14,
    },
    sheetHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    sheetCloseBtn: {
        padding: 4,
    },
    sheetTitle: {
        fontSize: 18,
    },
    sheetSub: {
        fontSize: 12.5,
        marginTop: 2,
    },
    prayerSheetIconWrap: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
    },
    prayerInfoCard: {
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        marginBottom: 16,
    },
    prayerInfoCardLabel: {
        fontSize: 12,
        marginBottom: 4,
    },
    prayerInfoCardVal: {
        fontSize: 13.5,
        lineHeight: 19,
    },
    sheetDivider: {
        height: 1,
        marginVertical: 10,
    },
    sheetActionBtn: {
        height: 48,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    sheetActionBtnText: {
        color: '#FFFFFF',
        fontSize: 15,
    },
    drawerReflectionInput: {
        borderRadius: 12,
        padding: 14,
        fontSize: 14,
        borderWidth: 1,
        textAlignVertical: 'top',
        height: 160,
        marginBottom: 14,
    },
    reflectionFooterRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    charCountText: {
        fontSize: 12,
    },
    saveReflectionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 18,
        borderRadius: 10,
    },
    saveReflectionBtnText: {
        color: '#FFFFFF',
        fontSize: 14,
    },
    lettersHomeCard: {
        borderWidth: 1,
        borderRadius: 14,
        padding: 16,
        marginBottom: 16,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    lettersCardTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    lettersCardDateHint: {
        fontSize: 12.5,
    },
    moodMiniPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 12,
        borderWidth: 1,
    },
    moodMiniPillText: {
        fontSize: 11,
    },
    lettersExcerptText: {
        fontSize: 14,
        lineHeight: 22,
    },
    lettersCardBottomRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 10,
    },
    cardInlineLink: {
        paddingVertical: 2,
    },
    cardInlineLinkText: {
        fontSize: 12.5,
    },
    promptTeaserLabel: {
        fontSize: 12,
        marginBottom: 6,
    },
    promptTeaserBox: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
    },
    promptTeaserText: {
        fontSize: 13,
        flex: 1,
    },
    promptTeaserFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 12,
    },
    promptTeaserSub: {
        fontSize: 12,
        flex: 1,
        marginRight: 10,
    },
    writeLetterBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 10,
    },
    writeLetterBtnText: {
        color: '#FFFFFF',
        fontSize: 12.5,
    },
    drawerPromptsScroll: {
        marginBottom: 10,
    },
    drawerPromptChip: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 14,
        borderWidth: 1,
        marginRight: 6,
    },
    drawerPromptChipText: {
        fontSize: 11.5,
    },
    drawerMoodRow: {
        marginBottom: 12,
    },
    drawerMoodChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 14,
        borderWidth: 1,
        marginRight: 6,
    },
    drawerMoodChipText: {
        fontSize: 11.5,
    },
    prayerSubtitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 2,
    },
    countdownLabel: {
        fontSize: 12,
    },
    locationLabel: {
        fontSize: 11.5,
    },
    upcomingPrayerRow: {
        borderWidth: 1.5,
        borderRadius: 10,
        paddingHorizontal: 8,
        marginHorizontal: -4,
        marginVertical: 2,
    },
    upcomingBadgePill: {
        paddingHorizontal: 6,
        paddingVertical: 1.5,
        borderRadius: 6,
        borderWidth: 1,
    },
    upcomingBadgeText: {
        fontSize: 9.5,
        letterSpacing: 0.5,
    },
    prayerTimeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 7,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
    },
    prayerTimeText: {
        fontSize: 11.5,
    },
});
