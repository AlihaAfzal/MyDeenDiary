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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from './config';
import {
    getLocalDateStr,
    getEmailKey,
    loadTodayPrayers,
    loadTodayAzkar,
    savePrayerCheck,
    saveAzkarCheck,
    saveCustomHabitCheck,
} from '../services/trackingService';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic } from '../context/ArabicContext';
import { soundHapticService } from '../services/soundHapticsService';
import { getDailyAyah } from '../data/dailyAyahs';
import { getUnreadNotificationCount, registerNotificationReceivedListener } from '../services/notificationService';
import SideDrawer from '../components/SideDrawer';
import WalkthroughModal from '../components/WalkthroughModal';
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

export default function DashboardScreen({ navigation }: any) {
    const { colors, isDark } = useTheme();
    const { t, isUrdu, fonts } = useLanguage();
    const { getArabicStyle, getUrduStyle } = useArabic();

    const [userEmail, setUserEmail] = useState('');
    const [userName, setUserName] = useState('');
    const [profileImage, setProfileImage] = useState<string | null>(null);
    const [unreadCount, setUnreadCount] = useState<number>(0);
    const [streak, setStreak] = useState(7);
    const [bestStreak, setBestStreak] = useState(14);
    const [drawerVisible, setDrawerVisible] = useState(false);
    const [walkthroughVisible, setWalkthroughVisible] = useState(false);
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
    const hasCheckedUnmarkedRef = useRef(false);

    const [prayers, setPrayers] = useState<Record<string, boolean>>({
        fajr: false,
        dhuhr: false,
        asr: false,
        maghrib: false,
        isha: false,
    });
    const [azkar, setAzkar] = useState<Record<string, boolean>>({ morning: false, evening: false });
    const [counter, setCounter] = useState(0);
    const [reflection, setReflection] = useState('');
    const [todayMood, setTodayMood] = useState<string | undefined>(undefined);
    const [prayerTimesData, setPrayerTimesData] = useState<CalculatedPrayerTimes | null>(null);
    const [uiMessage, setUiMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [reflectionSaving, setReflectionSaving] = useState(false);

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
        if (hasCheckedUnmarkedRef.current) return;
        hasCheckedUnmarkedRef.current = true;

        try {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayStr = getLocalDateStr(yesterday);
            const emailKey = getEmailKey(email);

            // Check if user account was created today or later
            const userCreatedAt = (await AsyncStorage.getItem(`userCreatedAt_${emailKey}`)) ||
                (await AsyncStorage.getItem('userCreatedAt'));
            if (userCreatedAt) {
                const createdDate = new Date(userCreatedAt);
                const createdDateStr = getLocalDateStr(createdDate);
                if (createdDateStr > yesterdayStr) {
                    return;
                }
            }

            // Check if yesterday was already resolved or dismissed
            const lastReviewed = await AsyncStorage.getItem(`lastReviewedUnmarkedDate_${emailKey}`);
            if (lastReviewed === yesterdayStr) return;

            const dismissed = await AsyncStorage.getItem(`dismissedUnmarkedReview_${yesterdayStr}`);
            if (dismissed === 'true') return;

            // Don't interrupt walkthrough guide if it's pending
            const shouldShow = await AsyncStorage.getItem('shouldShowWalkthrough');
            const hasSeen = await AsyncStorage.getItem('hasSeenWalkthrough');
            if (shouldShow === 'true' && !hasSeen) {
                return;
            }

            // Load yesterday's prayer states
            const yesterdayPrayers = await loadTodayPrayers(email, yesterdayStr);
            const unmarked = ALL_FARZ_PRAYERS.filter((p) => !yesterdayPrayers[p.key]);

            if (unmarked.length > 0) {
                setYesterdayDateObj(yesterday);
                setUnmarkedYesterdayPrayers(unmarked);
                setTimeout(() => {
                    setUnmarkedModalVisible(true);
                }, 850);
            }
        } catch {
            // Non-blocking
        }
    };

    // Load user data, profile photo, and streaks
    const loadUserData = useCallback(async () => {
        const email = await AsyncStorage.getItem('userEmail');
        const cachedName = await AsyncStorage.getItem('userName');

        if (cachedName) setUserName(cachedName);

        if (email) {
            setUserEmail(email);

            const userSpecificPic = await AsyncStorage.getItem(`userProfilePic_${email}`);
            setProfileImage(userSpecificPic || null);

            const savedStreak = await AsyncStorage.getItem(`userStreak_${email}`);
            const savedBest = await AsyncStorage.getItem(`userBestStreak_${email}`);
            if (savedStreak) setStreak(parseInt(savedStreak, 10));
            if (savedBest) setBestStreak(parseInt(savedBest, 10));

            try {
                const res = await fetch(`${API_BASE_URL}/profile/${email}`);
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
        }

        const savedHabits = await AsyncStorage.getItem('userCustomHabits');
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

        // Load today's prayers and azkar from local storage immediately (instant reactivity)
        const todayPrayers = await loadTodayPrayers(email);
        setPrayers(todayPrayers);

        const todayAzkar = await loadTodayAzkar(email);
        setAzkar(todayAzkar);

        // Dynamically fetch unread notification count
        const unread = await getUnreadNotificationCount(email || undefined);
        setUnreadCount(unread);

        // Interactive Walkthrough Guide check: displays only after user completes onboarding
        const shouldShow = await AsyncStorage.getItem('shouldShowWalkthrough');
        const hasSeen = await AsyncStorage.getItem('hasSeenWalkthrough');
        if (shouldShow === 'true' && !hasSeen) {
            setTimeout(() => {
                setWalkthroughVisible(true);
            }, 700);
            await AsyncStorage.removeItem('shouldShowWalkthrough');
        }

        // Check for yesterday's unmarked prayers
        await checkUnmarkedPrayers(email);

        // Fetch dynamic live prayer timings & sync prayer alerts
        try {
            const times = await calculateLivePrayerTimes(isUrdu);
            setPrayerTimesData(times);
            scheduleDailyPrayerAlerts().catch(() => {});
        } catch {}

        // Load today's saved reflection if available
        try {
            const todayStr = getLocalDateStr();
            const reflKey = `userReflections_${email || 'guest'}`;
            const rawRefls = await AsyncStorage.getItem(reflKey);
            if (rawRefls) {
                const parsedRefls = JSON.parse(rawRefls);
                const match = parsedRefls.find((r: any) => r.date === todayStr);
                if (match && match.text) {
                    setReflection(match.text);
                    setTodayMood(match.mood);
                } else {
                    setReflection('');
                    setTodayMood(undefined);
                }
            }
        } catch {}

        // Fetch cloud progress for today in background if logged in
        if (email) {
            try {
                const todayStr = getLocalDateStr();
                const cloudRes = await fetch(`${API_BASE_URL}/today-progress/${email}/${todayStr}`);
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
                            AsyncStorage.setItem(`todayPrayers_${getEmailKey(email)}_${todayStr}`, JSON.stringify(merged)).catch(() => {});
                            AsyncStorage.setItem(`todayPrayers_${todayStr}`, JSON.stringify(merged)).catch(() => {});
                            return merged;
                        });
                        setAzkar((prev) => {
                            const merged = {
                                morning: prev.morning || !!d.morning_azkar,
                                evening: prev.evening || !!d.evening_azkar,
                            };
                            AsyncStorage.setItem(`todayAzkar_${getEmailKey(email)}_${todayStr}`, JSON.stringify(merged)).catch(() => {});
                            AsyncStorage.setItem(`todayAzkar_${todayStr}`, JSON.stringify(merged)).catch(() => {});
                            return merged;
                        });
                        if (d.reflection_text && !reflection) {
                            setReflection(d.reflection_text);
                        }
                    }
                }
            } catch {}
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

        // First-time user onboarding walkthrough check (triggers only when user arrives from completed onboarding)
        const checkInitialWalkthrough = async () => {
            try {
                const shouldShow = await AsyncStorage.getItem('shouldShowWalkthrough');
                const hasSeen = await AsyncStorage.getItem('hasSeenWalkthrough');
                if (shouldShow === 'true' && !hasSeen) {
                    setTimeout(() => {
                        setWalkthroughVisible(true);
                    }, 700);
                    await AsyncStorage.removeItem('shouldShowWalkthrough');
                }
            } catch {
                // Non-blocking fallback
            }
        };
        checkInitialWalkthrough();

        return () => {
            sub.remove();
        };
    }, []);

    // Refresh dynamic prayer times and countdown every 60 seconds
    useEffect(() => {
        const updateTimes = async () => {
            try {
                const times = await calculateLivePrayerTimes(isUrdu);
                setPrayerTimesData(times);
            } catch {}
        };
        const timer = setInterval(updateTimes, 60000);
        return () => clearInterval(timer);
    }, [isUrdu]);

    const togglePrayer = async (name: string) => {
        soundHapticService.triggerFeedback(25);
        triggerCardPulse(prayerCardPulse);
        const nextVal = !prayers[name];
        const updated = {
            ...prayers,
            [name]: nextVal,
        };
        setPrayers(updated);

        const email = userEmail || (await AsyncStorage.getItem('userEmail')) || '';

        // Instant local persistence, monthly matrix cache & cloud sync
        await savePrayerCheck(name as any, nextVal, prayers as any, email, {
            azkar: azkar as any,
            customHabits,
            counter,
            reflection,
        });

        // Streak check
        const allPrayersDone = updated.fajr && updated.dhuhr && updated.asr && updated.maghrib && updated.isha;
        if (allPrayersDone && email) {
            const todayStr = getLocalDateStr();
            const lastStreakDate = await AsyncStorage.getItem(`lastStreakDate_${email}`);
            if (lastStreakDate !== todayStr) {
                const newStreak = streak + 1;
                const newBest = Math.max(bestStreak, newStreak);
                setStreak(newStreak);
                setBestStreak(newBest);
                await AsyncStorage.setItem(`userStreak_${email}`, newStreak.toString());
                await AsyncStorage.setItem(`userBestStreak_${email}`, newBest.toString());
                await AsyncStorage.setItem(`lastStreakDate_${email}`, todayStr);
            }
        }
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
        await saveAzkarCheck(name as any, nextVal, azkar as any, email, prayers as any);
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
        await AsyncStorage.setItem('userCustomHabits', JSON.stringify(updated)).catch(() => {});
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
            await AsyncStorage.setItem('userCustomHabits', JSON.stringify(updated)).catch(() => { });
        }
        setNewHabitText('');
    };

    const handleDeleteHabit = async (id: string) => {
        soundHapticService.triggerFeedback();
        const updated = customHabits.filter((h) => h.id !== id);
        setCustomHabits(updated);
        await AsyncStorage.setItem('userCustomHabits', JSON.stringify(updated)).catch(() => { });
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
        } catch {}

        if (userEmail) {
            try {
                await fetch(`${API_BASE_URL}/save-progress`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: userEmail,
                        date_str: todayDateStr,
                        reflection_text: reflection.trim(),
                    }),
                });
            } catch {}
        }
        setReflectionSaving(false);
        setUiMessage(isUrdu ? 'خط کامیابی سے محفوظ ہو گیا' : 'Letter saved successfully');
        setTimeout(() => setUiMessage(''), 3000);
    };

    return (
        <View style={[styles.fullBackground, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />
            <SafeAreaView style={[styles.topSafeArea, { backgroundColor: colors.primary }]} edges={['top']}>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, { backgroundColor: colors.background }]}>
                    {/* Dark Emerald Hero Banner */}
                    <View style={[styles.heroBanner, { backgroundColor: colors.primary }]}>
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
                                <Text style={[styles.heroDateText, { color: colors.goldLight, fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu
                                        ? `دن ${currentDay}/${daysInCurrentMonth} • ${formattedDate}`
                                        : `Day ${currentDay}/${daysInCurrentMonth} • ${formattedDate}`}
                                </Text>
                            </View>

                            <View style={styles.streakBadge}>
                                <Ionicons name="flame" size={13} color="#FF7A00" style={{ marginRight: 4 }} />
                                <Text style={[styles.streakBadgeText, { fontFamily: fonts.bold, includeFontPadding: false }]}>
                                    {streak} {t('dayStreak')} | {t('best')}: {bestStreak}
                                </Text>
                            </View>
                        </View>

                        {/* Ayah of the Day Card */}
                        <View style={styles.ayahCard}>
                            <View style={styles.ayahHeaderRow}>
                                <View style={styles.ayahTagPill}>
                                    <Text style={[styles.ayahTagText, { color: colors.goldLight, fontFamily: fonts.bold }]}>
                                        {t('ayahOfTheDay')}
                                    </Text>
                                </View>
                                <Text style={[styles.ayahSurah, { fontFamily: fonts.semiBold }]}>
                                    {isUrdu ? todayAyah.surahUr : todayAyah.surahEn}
                                </Text>
                            </View>
                            <Text style={[styles.ayahArabic, getArabicStyle(0.85), { color: '#FFFFFF', textAlign: 'center' }]}>
                                {todayAyah.arabic}
                            </Text>
                            <Text
                                style={[
                                    styles.ayahTranslation,
                                    { fontFamily: fonts.regular, includeFontPadding: false },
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

                        {/* Qaza Tracker Entry Banner */}
                        <TouchableOpacity
                            style={[styles.qazaBannerCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                navigation.navigate('Qaza');
                            }}
                            activeOpacity={0.85}
                        >
                            <View style={styles.qazaBannerLeft}>
                                <View style={[styles.qazaBannerIconCircle, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                    <Ionicons name="calendar-clear" size={20} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.qazaBannerTitle, { color: colors.primary, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                        {t('qazaBannerTitle')}
                                    </Text>
                                    <Text style={[styles.qazaBannerSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 15, lineHeight: 21 }]}>
                                        {t('qazaBannerSubtitle')}
                                    </Text>
                                </View>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={colors.primary} />
                        </TouchableOpacity>

                        {/* Progress & Analytics Quick Entry Banner */}
                        <TouchableOpacity
                            style={[styles.qazaBannerCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                navigation.navigate('Progress');
                            }}
                            activeOpacity={0.85}
                        >
                            <View style={styles.qazaBannerLeft}>
                                <View style={[styles.qazaBannerIconCircle, { backgroundColor: colors.surface, borderColor: isDark ? '#2A3833' : '#E5E7EB' }]}>
                                    <Ionicons name="stats-chart" size={19} color="#B45309" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.qazaBannerTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                        {isUrdu ? 'پیش رفت اور تجزیہ' : 'Progress & Analytics'}
                                    </Text>
                                    <Text style={[styles.qazaBannerSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 15, lineHeight: 21 }]}>
                                        {isUrdu ? 'قضا کا لائف ٹائم گراف، ہفتہ وار اور ۳۰ روزہ تفصیلی جائزہ' : 'Lifetime Qaza, 30 day activity matrix & completion'}
                                    </Text>
                                </View>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={colors.primary} />
                        </TouchableOpacity>

                        {/* Interactive Qibla Compass Entry Banner */}
                        <TouchableOpacity
                            style={[styles.qazaBannerCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                navigation.navigate('QiblaFinderScreen');
                            }}
                            activeOpacity={0.85}
                        >
                            <View style={styles.qazaBannerLeft}>
                                <View style={[styles.qazaBannerIconCircle, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE', borderColor: colors.primary }]}>
                                    <Ionicons name="compass" size={20} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        <Text style={[styles.qazaBannerTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                            {isUrdu ? 'قبلہ رخ کمپاس' : 'Qibla Finder'}
                                        </Text>
                                        <View style={[styles.qazaPillBadge, { backgroundColor: colors.primaryLight, borderColor: colors.primary, marginLeft: 8 }]}>
                                            <Text style={[styles.qazaPillText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                                                {isUrdu ? 'لائیو' : 'LIVE'}
                                            </Text>
                                        </View>
                                    </View>
                                    <Text style={[styles.qazaBannerSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 15, lineHeight: 21 }]}>
                                        {prayerTimesData
                                            ? (isUrdu
                                                ? `${prayerTimesData.locationName} سے قبلہ کا درست رخ اور لائیو کمپاس`
                                                : `Live compass direction towards Makkah from ${prayerTimesData.locationName}`)
                                            : (isUrdu
                                                ? 'مکہ مکرمہ کی سمت لائیو سینسر کمپاس'
                                                : 'Live sensor compass & bearing toward Makkah')}
                                    </Text>
                                </View>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={colors.primary} />
                        </TouchableOpacity>

                        {/* The Quran Entry Banner */}
                        <TouchableOpacity
                            style={[styles.qazaBannerCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                navigation.navigate('QuranScreen');
                            }}
                            activeOpacity={0.85}
                        >
                            <View style={styles.qazaBannerLeft}>
                                <View style={[styles.qazaBannerIconCircle, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE', borderColor: colors.primary }]}>
                                    <Ionicons name="book" size={20} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        <Text style={[styles.qazaBannerTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                            {isUrdu ? 'قرآن مجید' : 'The Quran'}
                                        </Text>
                                        <View style={[styles.qazaPillBadge, { backgroundColor: colors.primaryLight, borderColor: colors.primary, marginLeft: 8 }]}>
                                            <Text style={[styles.qazaPillText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                                                114 SURAHS
                                            </Text>
                                        </View>
                                    </View>
                                    <Text style={[styles.qazaBannerSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 15, lineHeight: 21 }]}>
                                        {isUrdu ? 'تلاوت قرآن اور مستند اردو ترجمہ' : 'Read with Indo-Pak script and authentic Urdu translation'}
                                    </Text>
                                </View>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.monthlyLogBanner,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                },
                            ]}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                navigation.navigate('Monthly');
                            }}
                            activeOpacity={0.8}
                        >
                            <View style={styles.monthlyLogLeft}>
                                <View style={[styles.monthlyLogIconWrap, { backgroundColor: isDark ? '#1F2C26' : '#EAF5EE', borderColor: isDark ? '#2B4037' : '#D1E7DD' }]}>
                                    <Ionicons name="calendar" size={18} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text
                                        style={[
                                            styles.monthlyLogTitle,
                                            { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false },
                                            isUrdu && { fontSize: 16, lineHeight: 22 },
                                        ]}
                                    >
                                        {isUrdu ? 'ماہانہ نماز لاگ اور تاریخ' : 'Monthly Prayer Log & History'}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.monthlyLogSub,
                                            { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false },
                                            isUrdu && { fontSize: 13, lineHeight: 18 },
                                        ]}
                                    >
                                        {isUrdu ? 'مکمل مہینے کا ریکارڈ، نمازوں کی تاریخ اور حاضری دیکھیں' : 'View full calendar attendance & habit records'}
                                    </Text>
                                </View>
                            </View>
                            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                        </TouchableOpacity>

                        {/* Farz Prayers */}
                        <View style={styles.sectionHeaderRow}>
                            <View style={{ flex: 1, marginRight: 10 }}>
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
                        <Animated.View
                            style={[
                                styles.card,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                    opacity: prayerCardPulse,
                                    transform: [{
                                        scale: prayerCardPulse.interpolate({
                                            inputRange: [0.88, 1],
                                            outputRange: [0.992, 1],
                                        }),
                                    }],
                                },
                            ]}
                        >
                            {PRAYERS_KEYS.map((key) => {
                                const isUpcoming = prayerTimesData?.nextPrayerKey === key;
                                const prayerTimeFormatted = prayerTimesData?.formatted[key as PrayerKey] || PRAYER_DETAILS[key]?.timeEn;

                                return (
                                    <View
                                        key={key}
                                        style={[
                                            styles.prayerRowContainer,
                                            isUpcoming && [
                                                styles.upcomingPrayerRow,
                                                {
                                                    backgroundColor: isDark ? '#1C2922' : '#F0F8F3',
                                                    borderColor: colors.primary,
                                                },
                                            ],
                                        ]}
                                    >
                                        {/* Left: Prayer Name & Next Pill */}
                                        <TouchableOpacity
                                            style={styles.prayerNameLeft}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setSelectedPrayerDetail(key);
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Text
                                                style={[
                                                    styles.prayerNameText,
                                                    { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false },
                                                    isUrdu && { fontSize: 16.5 },
                                                    prayers[key] && { color: colors.primary, fontFamily: fonts.bold },
                                                ]}
                                            >
                                                {t(key)}
                                            </Text>
                                            {isUpcoming && (
                                                <View style={[styles.upcomingBadgePill, { backgroundColor: colors.primaryLight, borderColor: colors.primary, marginLeft: 8 }]}>
                                                    <Text style={[styles.upcomingBadgeText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                                        {isUrdu ? 'اگلی' : 'NEXT'}
                                                    </Text>
                                                </View>
                                            )}
                                        </TouchableOpacity>

                                        {/* Middle / Right: Prayer Time, Sound Indicator, Checkbox */}
                                        <View style={styles.prayerControlsRight}>
                                            <View style={[styles.prayerTimeBadge, { backgroundColor: isDark ? '#233028' : '#F2EFEB', borderColor: colors.borderLight }]}>
                                                <Ionicons name="time-outline" size={11} color={colors.secondaryText} style={{ marginRight: 3.5 }} />
                                                <Text style={[styles.prayerTimeText, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                                    {prayerTimeFormatted}
                                                </Text>
                                            </View>

                                            <TouchableOpacity
                                                style={[styles.prayerSoundBtn, { backgroundColor: colors.background, borderColor: colors.borderLight }]}
                                                onPress={() => {
                                                    soundHapticService.triggerFeedback();
                                                    setSelectedPrayerDetail(key);
                                                }}
                                                activeOpacity={0.7}
                                            >
                                                <Ionicons name="volume-medium-outline" size={15} color={colors.secondaryText} />
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                style={styles.prayerCheckboxTarget}
                                                onPress={() => togglePrayer(key)}
                                                activeOpacity={0.7}
                                            >
                                                <View
                                                    style={[
                                                        styles.checkbox,
                                                        { borderColor: colors.primary, backgroundColor: colors.surface, marginRight: 0 },
                                                        prayers[key] && { backgroundColor: colors.primary },
                                                    ]}
                                                >
                                                    {prayers[key] && <Ionicons name="checkmark" size={15} color="#FFFFFF" />}
                                                </View>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                );
                            })}
                        </Animated.View>

                        {/* Daily Azkar */}
                        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                            {t('dailyAzkar')}
                        </Text>
                        <Animated.View
                            style={[
                                styles.card,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                    opacity: azkarCardPulse,
                                    transform: [{
                                        scale: azkarCardPulse.interpolate({
                                            inputRange: [0.88, 1],
                                            outputRange: [0.992, 1],
                                        }),
                                    }],
                                },
                            ]}
                        >
                            {/* Morning Azkar Row */}
                            <View style={styles.azkarRowContainer}>
                                <TouchableOpacity
                                    style={styles.azkarCheckboxArea}
                                    onPress={() => toggleAzkar('morning')}
                                    activeOpacity={0.7}
                                >
                                    <View
                                        style={[
                                            styles.checkbox,
                                            { borderColor: colors.primary, backgroundColor: colors.surface },
                                            azkar.morning && { backgroundColor: colors.primary },
                                        ]}
                                    >
                                        {azkar.morning && <Ionicons name="checkmark" size={15} color="#FFFFFF" />}
                                    </View>
                                    <Text
                                        style={[
                                            styles.checkboxLabel,
                                            { color: colors.text, fontFamily: fonts.medium, includeFontPadding: false },
                                            isUrdu && { fontSize: 16 },
                                            azkar.morning && { color: colors.primary, fontFamily: fonts.bold },
                                        ]}
                                    >
                                        {t('morningAzkar')}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.azkarReadNowBtn}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        navigation.navigate('Azkar', { category: 'morning', initialCategory: 'morning', title: 'Morning Azkar' });
                                    }}
                                    activeOpacity={0.7}
                                >
                                    <Text style={[styles.azkarReadNowText, { color: colors.primary, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 12.5 }]}>
                                        {isUrdu ? 'ابھی پڑھیں ›' : 'Read Now ›'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* Evening Azkar Row */}
                            <View style={[styles.azkarRowContainer, { borderBottomWidth: 0 }]}>
                                <TouchableOpacity
                                    style={styles.azkarCheckboxArea}
                                    onPress={() => toggleAzkar('evening')}
                                    activeOpacity={0.7}
                                >
                                    <View
                                        style={[
                                            styles.checkbox,
                                            { borderColor: colors.primary, backgroundColor: colors.surface },
                                            azkar.evening && { backgroundColor: colors.primary },
                                        ]}
                                    >
                                        {azkar.evening && <Ionicons name="checkmark" size={15} color="#FFFFFF" />}
                                    </View>
                                    <Text
                                        style={[
                                            styles.checkboxLabel,
                                            { color: colors.text, fontFamily: fonts.medium, includeFontPadding: false },
                                            isUrdu && { fontSize: 16 },
                                            azkar.evening && { color: colors.primary, fontFamily: fonts.bold },
                                        ]}
                                    >
                                        {t('eveningAzkar')}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.azkarReadNowBtn}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        navigation.navigate('Azkar', { category: 'evening', initialCategory: 'evening', title: 'Evening Azkar' });
                                    }}
                                    activeOpacity={0.7}
                                >
                                    <Text style={[styles.azkarReadNowText, { color: colors.primary, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 12.5 }]}>
                                        {isUrdu ? 'ابھی پڑھیں ›' : 'Read Now ›'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </Animated.View>

                        {/* Custom Routine & Good Deeds */}
                        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                            {t('customRoutine')}
                        </Text>
                        <Animated.View
                            style={[
                                styles.card,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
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

                        {/* Quick Tasbih Counter */}
                        <View style={styles.sectionHeaderRow}>
                            <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false, marginBottom: 0 }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                {t('dailyTasbih')}
                            </Text>
                            <TouchableOpacity
                                style={styles.headerTextAction}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('Tasbeeh');
                                }}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.headerTextActionLabel, { color: colors.primary, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu ? 'مکمل اسکرین ›' : 'Full Screen ›'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                        <View style={[styles.counterCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <Text style={[styles.counterNumber, { color: colors.primary, fontFamily: fonts.bold }]}>
                                {counter}
                            </Text>
                            <View style={styles.counterButtonRow}>
                                <TouchableOpacity
                                    style={[styles.countBtn, { backgroundColor: colors.primary }]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        setCounter(counter + 1);
                                    }}
                                >
                                    <Text style={[styles.btnText, { fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16 }]}>{t('countBtn')}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.resetBtn, { borderColor: colors.border }]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        setCounter(0);
                                    }}
                                >
                                    <Text style={[styles.resetBtnText, { color: colors.secondaryText, fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {t('reset')}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Letters to Allah */}
                        <View style={styles.sectionHeaderRow}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                                <Ionicons name="mail-outline" size={19} color={colors.primary} />
                                <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false, marginBottom: 0 }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                    {isUrdu ? 'اللہ کے حضور خطوط' : 'Letters to Allah'}
                                </Text>
                            </View>
                            <TouchableOpacity
                                style={styles.headerTextAction}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('ReflectionDiary');
                                }}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.headerTextActionLabel, { color: colors.primary, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu ? 'تمام خطوط ›' : 'All Letters ›'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Letters to Allah Home Card (Contemplative Ivory / Forest Green theme) */}
                        <View
                            style={[
                                styles.lettersHomeCard,
                                {
                                    backgroundColor: isDark ? '#1A231E' : '#FCFAF7',
                                    borderColor: isDark ? '#2E3B33' : '#E8E3D8',
                                },
                            ]}
                        >
                            {reflection.trim() ? (
                                <View>
                                    <View style={styles.lettersCardTopRow}>
                                        <Text style={[styles.lettersCardDateHint, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                                            {isUrdu ? 'آج کا تحریر کردہ خط' : "Today's Written Letter"}
                                        </Text>
                                        {todayMood ? (
                                            <View style={[styles.moodMiniPill, { backgroundColor: isDark ? '#22332A' : '#EAF5EE', borderColor: colors.primary }]}>
                                                <Ionicons name="heart-outline" size={11} color={colors.primary} style={{ marginRight: 4 }} />
                                                <Text style={[styles.moodMiniPillText, { color: colors.primary, fontFamily: fonts.medium }]}>
                                                    {todayMood}
                                                </Text>
                                            </View>
                                        ) : null}
                                    </View>
                                    <Text
                                        style={[
                                            styles.lettersExcerptText,
                                            { color: colors.text, fontFamily: fonts.regular },
                                            isUrdu && { textAlign: 'right', fontSize: 15, lineHeight: 24 },
                                        ]}
                                        numberOfLines={3}
                                    >
                                        {reflection}
                                    </Text>
                                    <View style={styles.lettersCardBottomRow}>
                                        <TouchableOpacity
                                            style={styles.cardInlineLink}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setReflectionDrawerVisible(true);
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[styles.cardInlineLinkText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                                                {isUrdu ? 'مکمل خط دیکھیں اور ترمیم کریں ›' : 'View & Edit Letter ›'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ) : (
                                <View>
                                    <Text style={[styles.promptTeaserLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'آج کے دن کا اشارہ:' : "Today's Prompt:"}
                                    </Text>
                                    <TouchableOpacity
                                        style={[
                                            styles.promptTeaserBox,
                                            {
                                                backgroundColor: isDark ? '#233028' : '#F5F2EB',
                                                borderColor: isDark ? '#2F3F36' : '#E2DDCF',
                                            },
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setReflection(isUrdu ? 'شکر گزاری: یا اللہ، میں تیرے اس احسان پر شکر گزار ہوں کہ ' : 'Gratitude: Ya Allah, I am grateful for ');
                                            setReflectionDrawerVisible(true);
                                        }}
                                        activeOpacity={0.75}
                                    >
                                        <Ionicons name="pencil-outline" size={14} color={colors.primary} style={{ marginRight: 8 }} />
                                        <Text style={[styles.promptTeaserText, { color: colors.text, fontFamily: fonts.medium }, isUrdu && { fontSize: 13 }]}>
                                            {isUrdu
                                                ? 'شکر گزاری: یا اللہ، میں تیرے اس احسان پر شکر گزار ہوں کہ...'
                                                : 'Gratitude: Ya Allah, I am grateful for...'}
                                        </Text>
                                    </TouchableOpacity>

                                    <View style={styles.promptTeaserFooter}>
                                        <Text style={[styles.promptTeaserSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                            {isUrdu ? 'اپنے رب سے دل کی باتیں کریں' : 'A private conversation with your Creator'}
                                        </Text>
                                        <TouchableOpacity
                                            style={[styles.writeLetterBtn, { backgroundColor: colors.primary }]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setReflectionDrawerVisible(true);
                                            }}
                                            activeOpacity={0.85}
                                        >
                                            <Ionicons name="pencil" size={13} color="#FFFFFF" style={{ marginRight: 5 }} />
                                            <Text style={[styles.writeLetterBtnText, { fontFamily: fonts.bold }]}>
                                                {isUrdu ? 'خط لکھیں' : 'Write Letter'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                        </View>
                    </View>
                </ScrollView>
            </SafeAreaView>

            {/* Slide-Out Side Navigation Drawer (65% Screen Width) */}
            <SideDrawer
                visible={drawerVisible}
                onClose={() => setDrawerVisible(false)}
                navigation={navigation}
                streak={streak}
                bestStreak={bestStreak}
                onOpenWalkthrough={() => setWalkthroughVisible(true)}
            />

            {/* Introductory App Walkthrough Modal */}
            <WalkthroughModal
                visible={walkthroughVisible}
                onClose={() => setWalkthroughVisible(false)}
            />

            {/* Next-Day Unmarked Prayer Resolution Bottom Sheet */}
            <UnmarkedPrayersResolutionModal
                visible={unmarkedModalVisible}
                yesterdayDate={yesterdayDateObj}
                unmarkedPrayers={unmarkedYesterdayPrayers}
                onClose={() => setUnmarkedModalVisible(false)}
                onSaveSuccess={() => {
                    loadUserData();
                }}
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
    scrollContent: {},
    heroBanner: {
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
        paddingBottom: 30,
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
        borderRadius: 12,
        padding: 14,
        borderWidth: 1,
        marginBottom: 8,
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
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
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
