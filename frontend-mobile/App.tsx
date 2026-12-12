import 'react-native-gesture-handler';
import React, { useEffect, useRef, useMemo } from 'react';
import { AppState, View, PanResponder } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import {
    useFonts,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
    NotoNastaliqUrdu_400Regular,
    NotoNastaliqUrdu_700Bold,
} from '@expo-google-fonts/noto-nastaliq-urdu';
import {
    Amiri_400Regular,
    Amiri_700Bold,
} from '@expo-google-fonts/amiri';
import {
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import {
    ScheherazadeNew_400Regular,
    ScheherazadeNew_700Bold,
} from '@expo-google-fonts/scheherazade-new';

import SplashScreenComponent from './screens/SplashScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import LoginScreen from './screens/LoginScreen';
import SignUpScreen from './screens/SignUpScreen';
import ForgotPasswordScreen from './screens/ForgotPasswordScreen';
import DashboardScreen from './screens/DashboardScreen';
import MonthlyScreen from './screens/MonthlyScreen';
import AzkarLibraryScreen from './screens/AzkarLibraryScreen';
import ProfileScreen from './screens/ProfileScreen';
import QazaScreen from './screens/QazaScreen';
import TasbeehScreen from './screens/TasbeehScreen';
import NotificationScreen from './screens/NotificationScreen';
import ProgressScreen from './screens/ProgressScreen';
import ReflectionDiaryScreen from './screens/ReflectionDiaryScreen';
import FontsAndSizeScreen from './screens/FontsAndSizeScreen';
import QiblaFinderScreen from './screens/QiblaFinderScreen';
import QuranScreen from './screens/QuranScreen';
import SurahReaderScreen from './screens/SurahReaderScreen';
import PrayerTimingsScreen from './screens/PrayerTimingsScreen';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ArabicProvider } from './context/ArabicContext';
import { WalkthroughProvider } from './context/WalkthroughContext';
import { onAccountSessionExpired } from './services/api';
import { clearSessionOnSignOut } from './services/trackingService';
import { flushProgressSync } from './services/progressSync';
import { flushStoredLetters } from './services/letterSync';
import {
    requestNotificationPermissions,
    registerNotificationReceivedListener,
    scheduleDailyCheckInReminder,
    refreshAzkarReminders,
} from './services/notificationService';
import TasbeehIcon from './components/TasbeehIcon';
import QazaIcon from './components/QazaIcon';

// Prevent splash screen from auto-hiding before fonts are fully loaded
SplashScreen.preventAutoHideAsync().catch(() => {});

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const MAIN_TAB_ORDER = ['Tracker', 'Qaza', 'Quran', 'Azkar', 'Profile'];

function createSwipeableTabScreen(Component: React.ComponentType<any>, routeName: string) {
    return function SwipeableScreen(props: any) {
        const { navigation } = props;
        const currentIndex = MAIN_TAB_ORDER.indexOf(routeName);

        const panResponder = useRef(
            PanResponder.create({
                onMoveShouldSetPanResponder: (_, gestureState) => {
                    // Only capture horizontal movements that are clearly intentional swipes
                    const isHorizontal = Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 2;
                    const hasMovedEnough = Math.abs(gestureState.dx) > 35;
                    return isHorizontal && hasMovedEnough;
                },
                onPanResponderRelease: (_, gestureState) => {
                    if (gestureState.dx < -50 || gestureState.vx < -0.4) {
                        // Swipe left -> advance to next tab
                        if (currentIndex >= 0 && currentIndex < MAIN_TAB_ORDER.length - 1) {
                            navigation.navigate(MAIN_TAB_ORDER[currentIndex + 1]);
                        }
                    } else if (gestureState.dx > 50 || gestureState.vx > 0.4) {
                        // Swipe right -> return to previous tab
                        if (currentIndex > 0) {
                            navigation.navigate(MAIN_TAB_ORDER[currentIndex - 1]);
                        }
                    }
                },
            })
        ).current;

        return (
            <View style={{ flex: 1 }} {...panResponder.panHandlers}>
                <Component {...props} />
            </View>
        );
    };
}

function TabNavigator() {
    const insets = useSafeAreaInsets();
    const { colors } = useTheme();
    const { t, fonts, isUrdu } = useLanguage();

    const SwipeableTracker = useMemo(() => createSwipeableTabScreen(DashboardScreen, 'Tracker'), []);
    const SwipeableQaza = useMemo(() => createSwipeableTabScreen(QazaScreen, 'Qaza'), []);
    const SwipeableQuran = useMemo(() => createSwipeableTabScreen(QuranScreen, 'Quran'), []);
    const SwipeableAzkar = useMemo(() => createSwipeableTabScreen(AzkarLibraryScreen, 'Azkar'), []);
    const SwipeableProfile = useMemo(() => createSwipeableTabScreen(ProfileScreen, 'Profile'), []);

    return (
        <Tab.Navigator
            id="HomeTabs"
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarHideOnKeyboard: true,
                animation: 'shift',
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.secondaryText,
                tabBarStyle: {
                    backgroundColor: colors.surface,
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                    height: 56 + Math.max(insets.bottom, 10),
                    paddingBottom: Math.max(insets.bottom, 8),
                    paddingTop: 3,
                },
                tabBarLabelStyle: {
                    fontFamily: fonts.semiBold,
                    fontSize: isUrdu ? 13 : 11.5,
                    includeFontPadding: false,
                },
                tabBarIcon: ({ focused, color }) => {
                    const iconSize = 20;
                    if (route.name === 'Qaza') {
                        return <QazaIcon focused={focused} size={iconSize} color={color} strokeWidth={1.75} />;
                    }
                    let iconName: any;
                    if (route.name === 'Tracker' || route.name === 'Home') {
                        iconName = focused ? 'home' : 'home-outline';
                    } else if (route.name === 'Quran') {
                        iconName = focused ? 'book' : 'book-outline';
                    } else if (route.name === 'Azkar') {
                        iconName = focused ? 'heart-circle' : 'heart-circle-outline';
                    } else if (route.name === 'Profile' || route.name === 'Settings') {
                        iconName = focused ? 'settings' : 'settings-outline';
                    }

                    return <Ionicons name={iconName} size={iconSize} color={color} />;
                },
            })}
        >
            <Tab.Screen
                name="Tracker"
                component={SwipeableTracker}
                options={{ tabBarLabel: isUrdu ? 'ہوم' : 'Home' }}
            />
            <Tab.Screen
                name="Qaza"
                component={SwipeableQaza}
                options={{ tabBarLabel: isUrdu ? 'قضا' : 'Qaza' }}
            />
            <Tab.Screen
                name="Quran"
                component={SwipeableQuran}
                options={{ tabBarLabel: isUrdu ? 'قرآن' : 'Quran' }}
            />
            <Tab.Screen
                name="Azkar"
                component={SwipeableAzkar}
                options={{ tabBarLabel: isUrdu ? 'اذکار' : 'Azkar' }}
            />
            <Tab.Screen
                name="Profile"
                component={SwipeableProfile}
                options={{ tabBarLabel: isUrdu ? 'سیٹنگز' : 'Settings' }}
            />
        </Tab.Navigator>
    );
}

export const navigationRef = createNavigationContainerRef<any>();

function RootNavigator() {
    const { colors } = useTheme();

    return (
        <NavigationContainer ref={navigationRef}>
            <Stack.Navigator
                id="RootStack"
                initialRouteName="Splash"
                screenLayout={({ route, children }) => {
                    if (['MainHub', 'Home', 'HomeScreen', 'Onboarding'].includes(route.name)) return children;
                    return (
                        <SafeAreaView edges={['bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
                            {children}
                        </SafeAreaView>
                    );
                }}
                screenOptions={{
                    headerShown: false,
                    cardStyle: { backgroundColor: colors.background },
                }}
            >
                <Stack.Screen name="Splash" component={SplashScreenComponent} />
                <Stack.Screen name="Onboarding" component={OnboardingScreen} />
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="SignUp" component={SignUpScreen} />
                <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
                <Stack.Screen name="MainHub" component={TabNavigator} />
                <Stack.Screen name="Home" component={TabNavigator} />
                <Stack.Screen name="HomeScreen" component={TabNavigator} />
                <Stack.Screen name="Monthly" component={MonthlyScreen} />
                <Stack.Screen name="Qaza" component={QazaScreen} />
                <Stack.Screen name="QazaScreen" component={QazaScreen} />
                <Stack.Screen name="Tasbeeh" component={TasbeehScreen} />
                <Stack.Screen name="TasbeehScreen" component={TasbeehScreen} />
                <Stack.Screen name="DuaScreen" component={AzkarLibraryScreen} />
                <Stack.Screen name="AzkarScreen" component={AzkarLibraryScreen} />
                <Stack.Screen name="Notification" component={NotificationScreen} />
                <Stack.Screen name="NotificationScreen" component={NotificationScreen} />
                <Stack.Screen name="Progress" component={ProgressScreen} />
                <Stack.Screen name="ProgressScreen" component={ProgressScreen} />
                <Stack.Screen name="ReflectionDiary" component={ReflectionDiaryScreen} />
                <Stack.Screen name="ReflectionDiaryScreen" component={ReflectionDiaryScreen} />
                <Stack.Screen name="LettersToAllah" component={ReflectionDiaryScreen} />
                <Stack.Screen name="FontsAndSize" component={FontsAndSizeScreen} />
                <Stack.Screen name="FontsAndSizeScreen" component={FontsAndSizeScreen} />
                <Stack.Screen name="Qibla" component={QiblaFinderScreen} />
                <Stack.Screen name="QiblaFinder" component={QiblaFinderScreen} />
                <Stack.Screen name="QiblaFinderScreen" component={QiblaFinderScreen} />
                <Stack.Screen name="Quran" component={QuranScreen} />
                <Stack.Screen name="QuranScreen" component={QuranScreen} />
                <Stack.Screen name="SurahReader" component={SurahReaderScreen} />
                <Stack.Screen name="SurahReaderScreen" component={SurahReaderScreen} />
                <Stack.Screen name="PrayerTimings" component={PrayerTimingsScreen} />
                <Stack.Screen name="PrayerTimingsScreen" component={PrayerTimingsScreen} />
            </Stack.Navigator>
        </NavigationContainer>
    );
}

export default function App() {
    useEffect(() => {
        const sync = () => {
            if (AppState.currentState !== 'active') return;
            void flushProgressSync().catch(() => {});
            void flushStoredLetters().catch(() => {});
        };
        const subscription = AppState.addEventListener('change', sync);
        const interval = setInterval(sync, 15000);
        sync();
        return () => {
            subscription.remove();
            clearInterval(interval);
        };
    }, []);
    useEffect(() => onAccountSessionExpired(() => {
        void clearSessionOnSignOut().finally(() => {
            if (navigationRef.isReady()) navigationRef.resetRoot({ index: 0, routes: [{ name: 'Login' }] });
        }).catch(() => {});
    }), []);

    const [fontsLoaded] = useFonts({
        PlusJakartaSans_400Regular,
        PlusJakartaSans_500Medium,
        PlusJakartaSans_600SemiBold,
        PlusJakartaSans_700Bold,
        PlayfairDisplay_600SemiBold,
        PlayfairDisplay_700Bold,
        NotoNastaliqUrdu_400Regular,
        NotoNastaliqUrdu_700Bold,
        Amiri_400Regular,
        Amiri_700Bold,
        ScheherazadeNew_400Regular,
        ScheherazadeNew_700Bold,
        PDMS_Saleem_Quran: require('./assets/fonts/PDMS_Saleem_Quran.ttf'),
        IndopakNastaleeq: require('./assets/Quran/HQ/HQ/APPCODE/assets/fonts/IndopakNastaleeq.ttf'),
        KFGQPC_Uthman_Taha_Naskh: require('./assets/fonts/KFGQPC_Uthman_Taha_Naskh.otf'),
        Jameel_Noori_Nastaleeq: require('./assets/fonts/Jameel_Noori_Nastaleeq.ttf'),
        MehrNastaleeq: require('./assets/fonts/MehrNastaleeq.ttf'),
        // Curated Typography Aliases for Arabic & Urdu
        NooreHira: require('./assets/fonts/KFGQPC_Uthman_Taha_Naskh.otf'),
        AmiriQuran: Amiri_400Regular,
        ScheherazadeNew: ScheherazadeNew_400Regular,
        Nafees: require('./assets/fonts/MehrNastaleeq.ttf'),
        NotoNastaliqUrdu: NotoNastaliqUrdu_400Regular,
        // Dubai font ('Dubai-W23' / modern translation & bilingual UI labels)
        'Dubai-W23': require('./assets/fonts/Dubai-Regular.ttf'),
        'Dubai-Regular': require('./assets/fonts/Dubai-Regular.ttf'),
        'Dubai-Medium': require('./assets/fonts/Dubai-Medium.ttf'),
        'Dubai-Bold': require('./assets/fonts/Dubai-Bold.ttf'),
    });

    useEffect(() => {
        if (fontsLoaded) {
            SplashScreen.hideAsync().catch(() => {});
        }
        requestNotificationPermissions().then((granted) => {
            scheduleDailyCheckInReminder().catch(() => {});
            if (granted) refreshAzkarReminders().catch(() => {});
        }).catch(() => {});
        const subscription = registerNotificationReceivedListener();

        // Listen for user tapping a scheduled or received push notification
        const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
            try {
                const data = response.notification.request.content.data;
                const text = `${data?.reminderId || ''} ${data?.title || ''}`.toLowerCase();
                const isEvening = text.includes('evening') || data?.category === 'evening';
                const isMorning = text.includes('morning') || data?.category === 'morning';
                const isCheckIn = data?.reminderId === 'daily_prayer_review' || text.includes('prayer review');

                if (isMorning || isEvening) {
                    if (navigationRef.isReady()) {
                        navigationRef.navigate('MainHub', {
                            screen: 'Azkar',
                            params: { category: isEvening ? 'evening' : 'morning', initialTab: isEvening ? 'evening' : 'morning' },
                        });
                    }
                } else if (isCheckIn) {
                    if (navigationRef.isReady()) {
                        navigationRef.navigate('MainHub', {
                            screen: 'Tracker',
                        });
                    }
                }
            } catch {
                // Non-blocking fallback
            }
        });

        return () => {
            subscription.remove();
            responseSub.remove();
        };
    }, [fontsLoaded]);

    if (!fontsLoaded) {
        return null;
    }

    return (
        <SafeAreaProvider>
            <ThemeProvider>
                <LanguageProvider>
                    <ArabicProvider>
                        <WalkthroughProvider>
                            <RootNavigator />
                        </WalkthroughProvider>
                    </ArabicProvider>
                </LanguageProvider>
            </ThemeProvider>
        </SafeAreaProvider>
    );
}
