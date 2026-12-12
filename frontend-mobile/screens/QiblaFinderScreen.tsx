import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Modal,
    ScrollView,
    Animated,
    Dimensions,
    Platform,
    ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Line, Text as SvgText, G, Polygon, Rect, Path } from 'react-native-svg';
import WalkthroughModal, { useFirstWalkthrough } from '../components/WalkthroughModal';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import { scheduleDailyPrayerAlerts } from '../services/prayerTimeService';
import { refreshDefaultPrayerBasedAzkarReminders } from '../services/notificationService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COMPASS_SIZE = Math.min(SCREEN_WIDTH - 64, 300);
const RADIUS = COMPASS_SIZE / 2;

// Exact Kaaba Holy Mosque Coordinates (Makkah al-Mukarramah)
export const KAABA_COORDINATES = {
    latitude: 21.4225,
    longitude: 39.8262,
};

export interface QiblaCity {
    nameEn: string;
    nameUr: string;
    countryEn: string;
    countryUr: string;
    latitude: number;
    longitude: number;
}

export const QIBLA_PRESET_CITIES: QiblaCity[] = [
    { nameEn: 'Karachi', nameUr: 'کراچی', countryEn: 'Pakistan', countryUr: 'پاکستان', latitude: 24.8607, longitude: 67.0011 },
    { nameEn: 'Lahore', nameUr: 'لاہور', countryEn: 'Pakistan', countryUr: 'پاکستان', latitude: 31.5497, longitude: 74.3436 },
    { nameEn: 'Islamabad', nameUr: 'اسلام آباد', countryEn: 'Pakistan', countryUr: 'پاکستان', latitude: 33.6844, longitude: 73.0479 },
    { nameEn: 'Rawalpindi', nameUr: 'راولپنڈی', countryEn: 'Pakistan', countryUr: 'پاکستان', latitude: 33.5651, longitude: 73.0169 },
    { nameEn: 'Peshawar', nameUr: 'پشاور', countryEn: 'Pakistan', countryUr: 'پاکستان', latitude: 34.0151, longitude: 71.5249 },
    { nameEn: 'Quetta', nameUr: 'کوئٹہ', countryEn: 'Pakistan', countryUr: 'پاکستان', latitude: 30.1798, longitude: 66.9750 },
    { nameEn: 'Multan', nameUr: 'ملتان', countryEn: 'Pakistan', countryUr: 'پاکستان', latitude: 30.1575, longitude: 71.5249 },
    { nameEn: 'Faisalabad', nameUr: 'فیصل آباد', countryEn: 'Pakistan', countryUr: 'پاکستان', latitude: 31.4504, longitude: 73.1350 },
    { nameEn: 'Dubai', nameUr: 'دبئی', countryEn: 'UAE', countryUr: 'امارات', latitude: 25.2048, longitude: 55.2708 },
    { nameEn: 'Makkah', nameUr: 'مکہ مکرمہ', countryEn: 'Saudi Arabia', countryUr: 'سعودی عرب', latitude: 21.4225, longitude: 39.8262 },
    { nameEn: 'Madinah', nameUr: 'مدینہ منورہ', countryEn: 'Saudi Arabia', countryUr: 'سعودی عرب', latitude: 24.5247, longitude: 39.5692 },
    { nameEn: 'London', nameUr: 'لندن', countryEn: 'United Kingdom', countryUr: 'برطانیہ', latitude: 51.5074, longitude: -0.1278 },
    { nameEn: 'New York', nameUr: 'نیویارک', countryEn: 'United States', countryUr: 'امریکہ', latitude: 40.7128, longitude: -74.0060 },
    { nameEn: 'Dallas', nameUr: 'ڈلاس', countryEn: 'United States', countryUr: 'امریکہ', latitude: 32.7767, longitude: -96.7970 },
    { nameEn: 'Istanbul', nameUr: 'استنبول', countryEn: 'Turkey', countryUr: 'ترکی', latitude: 41.0082, longitude: 28.9784 },
    { nameEn: 'Toronto', nameUr: 'ٹورنٹو', countryEn: 'Canada', countryUr: 'کینیڈا', latitude: 43.6532, longitude: -79.3832 },
    { nameEn: 'Kuala Lumpur', nameUr: 'کوالالمپور', countryEn: 'Malaysia', countryUr: 'ملائیشیا', latitude: 3.1390, longitude: 101.6869 },
    { nameEn: 'Sydney', nameUr: 'سڈنی', countryEn: 'Australia', countryUr: 'آسٹریلیا', latitude: -33.8688, longitude: 151.2093 },
];

/**
 * Calculates forward azimuth / true bearing to Kaaba from coordinates using spherical trigonometry
 */
export function calculateQiblaBearing(latitude: number, longitude: number): number {
    const lat1 = (latitude * Math.PI) / 180;
    const lon1 = (longitude * Math.PI) / 180;
    const lat2 = (KAABA_COORDINATES.latitude * Math.PI) / 180;
    const lon2 = (KAABA_COORDINATES.longitude * Math.PI) / 180;

    const dLon = lon2 - lon1;
    const y = Math.sin(dLon) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

    let bearing = (Math.atan2(y, x) * 180) / Math.PI;
    return (bearing + 360) % 360;
}

/**
 * Calculates great-circle distance to Kaaba in kilometers
 */
export function calculateDistanceToKaaba(latitude: number, longitude: number): number {
    const R = 6371; // Earth mean radius in km
    const dLat = ((KAABA_COORDINATES.latitude - latitude) * Math.PI) / 180;
    const dLon = ((KAABA_COORDINATES.longitude - longitude) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((latitude * Math.PI) / 180) *
        Math.cos((KAABA_COORDINATES.latitude * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
}

/**
 * Computes shortest angular difference between two angles in [-180, 180]
 */
function getShortestAngleDiff(target: number, source: number): number {
    let diff = (target - source + 180) % 360 - 180;
    return diff < -180 ? diff + 360 : diff;
}

export default function QiblaFinderScreen({ navigation }: any) {
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();

    // Coordinates and Location state
    const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
    const [locationName, setLocationName] = useState<string>('Karachi');
    const [permissionStatus, setPermissionStatus] = useState<'granted' | 'denied' | 'checking'>('checking');
    const [cityModalVisible, setCityModalVisible] = useState(false);

    const compassRef = useRef<React.ComponentRef<typeof View>>(null);
    const qiblaSpotlight = useFirstWalkthrough(permissionStatus === 'checking' || cityModalVisible ? null : 'qibla');

    // Sensor State
    const [heading, setHeading] = useState<number>(0);
    const [headingReliable, setHeadingReliable] = useState(false);
    const [isSensorAvailable, setIsSensorAvailable] = useState<boolean>(true);
    const [isAligned, setIsAligned] = useState<boolean>(false);

    // Animation references for continuous smooth rotation
    const accumulatedCompass = useRef<number>(0);
    const lastReportedCompass = useRef<number>(0);
    const compassAnim = useRef(new Animated.Value(0)).current;

    const accumulatedNeedle = useRef<number>(0);
    const lastReportedNeedle = useRef<number>(0);
    const needleAnim = useRef(new Animated.Value(0)).current;

    const pulseAnim = useRef(new Animated.Value(1)).current;
    const hasTriggeredAlignmentHaptic = useRef<boolean>(false);

    // Initial Location & Sensor Setup
    useEffect(() => {
        setupLocation();
    }, []);

    useEffect(() => {
        if (permissionStatus === 'checking') return;
        let cancelled = false;
        let subscription: Location.LocationSubscription | undefined;
        setHeadingReliable(false);
        setIsSensorAvailable(true);

        Location.watchHeadingAsync(({ trueHeading, magHeading, accuracy }) => {
            if (cancelled) return;
            const hasTrueHeading = Number.isFinite(trueHeading) && trueHeading !== -1;
            const degrees = hasTrueHeading ? trueHeading : magHeading;
            if (!Number.isFinite(degrees) || (!hasTrueHeading && degrees < 0)) return;
            setHeading((Math.round(degrees) + 360) % 360);
            setHeadingReliable(hasTrueHeading && accuracy >= 2);
        }, () => {
            if (!cancelled) {
                setHeadingReliable(false);
                setIsSensorAvailable(false);
            }
        }).then(result => {
            if (cancelled) result.remove();
            else subscription = result;
        }).catch(() => {
            if (!cancelled) setIsSensorAvailable(false);
        });

        return () => {
            cancelled = true;
            subscription?.remove();
        };
    }, [permissionStatus]);

    const setupLocation = async () => {
        try {
            setPermissionStatus('checking');
            const { status } = await Location.getForegroundPermissionsAsync();

            if (status === 'granted') {
                setPermissionStatus('granted');
                fetchPosition();
            } else {
                const req = await Location.requestForegroundPermissionsAsync();
                if (req.status === 'granted') {
                    setPermissionStatus('granted');
                    fetchPosition();
                } else {
                    setPermissionStatus('denied');
                    applySavedOrFallbackCity();
                }
            }
        } catch {
            setPermissionStatus('denied');
            applySavedOrFallbackCity();
        }
    };

    const fetchPosition = async () => {
        try {
            const loc = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
            });
            setUserCoords({
                latitude: loc.coords.latitude,
                longitude: loc.coords.longitude,
            });

            try {
                const [geo] = await Location.reverseGeocodeAsync({
                    latitude: loc.coords.latitude,
                    longitude: loc.coords.longitude,
                });
                if (geo?.city || geo?.subregion || geo?.region) {
                    const resolvedCity = geo.city || geo.subregion || geo.region || 'Current Location';
                    setLocationName(resolvedCity);
                }
            } catch {
                setLocationName('Current Location');
            }
        } catch {
            applySavedOrFallbackCity();
        }
    };

    const applySavedOrFallbackCity = async () => {
        const savedCity = (await AsyncStorage.getItem('prayerCity')) || (await AsyncStorage.getItem('prayerLocationCity')) || 'Rawalpindi';
        const match = QIBLA_PRESET_CITIES.find(
            (c) => c.nameEn.toLowerCase() === savedCity.toLowerCase()
        ) || QIBLA_PRESET_CITIES.find((c) => c.nameEn === 'Rawalpindi') || QIBLA_PRESET_CITIES[0];

        setLocationName(match.nameEn);
        setUserCoords({
            latitude: match.latitude,
            longitude: match.longitude,
        });
    };

    // Calculate Bearing and Distance
    const activeCoords = userCoords || { latitude: 24.8607, longitude: 67.0011 };
    const qiblaBearing = Math.round(calculateQiblaBearing(activeCoords.latitude, activeCoords.longitude));
    const distanceKm = calculateDistanceToKaaba(activeCoords.latitude, activeCoords.longitude);

    // Compute relative needle angle (Qibla direction relative to top of phone)
    const relativeNeedleAngle = (qiblaBearing - heading + 360) % 360;
    const alignmentDifference = Math.abs(getShortestAngleDiff(qiblaBearing, heading));
    const currentlyAligned = headingReliable && alignmentDifference <= 3;

    // Smooth Continuous Animations
    useEffect(() => {
        // Smooth Compass Dial Rotation (rotates opposite to phone heading)
        const targetCompassAngle = -heading;
        const compassDiff = getShortestAngleDiff(targetCompassAngle, lastReportedCompass.current);
        accumulatedCompass.current += compassDiff;
        lastReportedCompass.current = targetCompassAngle;

        Animated.spring(compassAnim, {
            toValue: accumulatedCompass.current,
            friction: 7,
            tension: 40,
            useNativeDriver: true,
        }).start();

        // Smooth Qibla Needle Rotation (points directly to Qibla relative to phone)
        const targetNeedleAngle = relativeNeedleAngle;
        const needleDiff = getShortestAngleDiff(targetNeedleAngle, lastReportedNeedle.current);
        accumulatedNeedle.current += needleDiff;
        lastReportedNeedle.current = targetNeedleAngle;

        Animated.spring(needleAnim, {
            toValue: accumulatedNeedle.current,
            friction: 7,
            tension: 40,
            useNativeDriver: true,
        }).start();
    }, [heading, relativeNeedleAngle]);

    // Handle Alignment Haptics and Glow
    useEffect(() => {
        setIsAligned(currentlyAligned);

        if (currentlyAligned) {
            if (!hasTriggeredAlignmentHaptic.current) {
                soundHapticService.triggerFeedback();
                hasTriggeredAlignmentHaptic.current = true;
            }

            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, {
                        toValue: 1.05,
                        duration: 800,
                        useNativeDriver: true,
                    }),
                    Animated.timing(pulseAnim, {
                        toValue: 1,
                        duration: 800,
                        useNativeDriver: true,
                    }),
                ])
            ).start();
        } else {
            hasTriggeredAlignmentHaptic.current = false;
            pulseAnim.setValue(1);
        }
    }, [currentlyAligned]);

    const handleSelectCity = (city: QiblaCity) => {
        soundHapticService.triggerFeedback();
        setLocationName(city.nameEn);
        setUserCoords({
            latitude: city.latitude,
            longitude: city.longitude,
        });
        void Promise.all([
            AsyncStorage.setItem('prayerCity', city.nameEn),
            AsyncStorage.setItem('prayerLocationCity', city.nameEn),
            AsyncStorage.setItem('autoLocation', 'false'),
            AsyncStorage.setItem('prayerAutoLocation', 'false'),
        ]).then(async () => {
            await scheduleDailyPrayerAlerts();
            await refreshDefaultPrayerBasedAzkarReminders();
        }).catch(() => {});
        setCityModalVisible(false);
    };

    // Guidance text
    const getGuidanceInfo = () => {
        if (!headingReliable) {
            return {
                titleEn: 'Calculated Qibla bearing',
                titleUr: 'قبلے کا حسابی زاویہ',
                subtitleEn: `${qiblaBearing}° from true north. Waiting for a reliable compass reading.`,
                subtitleUr: `حقیقی شمال سے ${qiblaBearing}°۔ قابل اعتماد کمپاس ریڈنگ کا انتظار ہے۔`,
            };
        }
        if (currentlyAligned) {
            return {
                titleEn: 'Facing Qibla',
                titleUr: 'قبلہ کے روبرو',
                subtitleEn: 'You are pointing directly toward the Holy Kaaba in Makkah.',
                subtitleUr: 'آپ کا رخ براہ راست مکہ مکرمہ میں خانہ کعبہ کی سمت ہے۔',
            };
        }

        const diff = getShortestAngleDiff(qiblaBearing, heading);
        const absDiff = Math.abs(diff);

        if (diff > 0) {
            return {
                titleEn: `Turn right by ${absDiff}°`,
                titleUr: `دائیں جانب ${absDiff}° مڑیں`,
                subtitleEn: `Rotate phone slightly clockwise to align with Qibla (${qiblaBearing}°).`,
                subtitleUr: `قبلہ رخ (${qiblaBearing}°) کے لیے فون کو دائیں طرف موڑیں۔`,
            };
        } else {
            return {
                titleEn: `Turn left by ${absDiff}°`,
                titleUr: `بائیں جانب ${absDiff}° مڑیں`,
                subtitleEn: `Rotate phone slightly counter-clockwise to align with Qibla (${qiblaBearing}°).`,
                subtitleUr: `قبلہ رخ (${qiblaBearing}°) کے لیے فون کو بائیں طرف موڑیں۔`,
            };
        }
    };

    const guidance = getGuidanceInfo();

    // Generate degree tick marks for SVG compass dial
    const renderCompassTicks = () => {
        const ticks = [];
        const tickRadius = RADIUS - 18;
        for (let deg = 0; deg < 360; deg += 15) {
            const isMajor = deg % 30 === 0;
            const isCardinal = deg % 90 === 0;
            const len = isCardinal ? 14 : isMajor ? 10 : 5;
            const strokeColor = isCardinal ? '#10B981' : isMajor ? '#34D399' : '#065F46';
            const strokeWidth = isCardinal ? 2.2 : isMajor ? 1.5 : 1;

            const rad = ((deg - 90) * Math.PI) / 180;
            const x1 = RADIUS + tickRadius * Math.cos(rad);
            const y1 = RADIUS + tickRadius * Math.sin(rad);
            const x2 = RADIUS + (tickRadius - len) * Math.cos(rad);
            const y2 = RADIUS + (tickRadius - len) * Math.sin(rad);

            ticks.push(
                <Line
                    key={`tick-${deg}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                />
            );
        }
        return ticks;
    };

    return (
        <View style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />

            {/* Standardized Deep Forest-Green Header */}
            <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
                <View style={[styles.header, { backgroundColor: colors.primary }]}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => {
                            soundHapticService.triggerFeedback();
                            navigation.goBack();
                        }}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>

                    <View style={styles.headerCenter}>
                        <Text style={[styles.headerTitle, { color: '#FFFFFF', fontFamily: fonts.bold, includeFontPadding: false }]}>
                            {isUrdu ? 'قبلہ رخ' : 'Qibla Finder'}
                        </Text>
                        <TouchableOpacity
                            style={styles.locationPill}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setCityModalVisible(true);
                            }}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="location-outline" size={13} color="#D1FAE5" style={{ marginRight: 4 }} />
                            <Text style={[styles.locationPillText, { color: '#ECFDF5', fontFamily: fonts.medium }]}>
                                {locationName}
                            </Text>
                            <Ionicons name="chevron-down" size={12} color="#D1FAE5" style={{ marginLeft: 3 }} />
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                        style={styles.cityActionBtn}
                        onPress={() => {
                            soundHapticService.triggerFeedback();
                            setCityModalVisible(true);
                        }}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="list-outline" size={22} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
            </SafeAreaView>

            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Permission Request Alert Card (if location denied) */}
                {permissionStatus === 'denied' && (
                    <View style={[styles.permissionCard, { backgroundColor: isDark ? '#1C2922' : '#F0FDF4', borderColor: colors.primary }]}>
                        <View style={styles.permissionTopRow}>
                            <View style={[styles.permissionIconCircle, { backgroundColor: colors.primaryLight }]}>
                                <Ionicons name="location" size={18} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.permissionTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'مقام کی اجازت درکار ہے' : 'Location Access Recommended'}
                                </Text>
                                <Text style={[styles.permissionBody, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {isUrdu
                                        ? 'خودکار اور درست قبلہ رخ کے لیے مقام کی اجازت فعال کریں، یا نیچے سے اپنا شہر منتخب کریں۔'
                                        : 'Enable GPS for exact live coordinates, or choose your city manually.'}
                                </Text>
                            </View>
                        </View>
                        <View style={styles.permissionButtonRow}>
                            <TouchableOpacity
                                style={[styles.enableLocationBtn, { backgroundColor: colors.primary }]}
                                onPress={setupLocation}
                                activeOpacity={0.8}
                            >
                                <Text style={[styles.enableLocationBtnText, { fontFamily: fonts.semiBold }]}>
                                    {isUrdu ? 'اجازت دیں' : 'Enable Location'}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.chooseCityBtn}
                                onPress={() => setCityModalVisible(true)}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.chooseCityBtnText, { color: colors.primary, fontFamily: fonts.medium }]}>
                                    {isUrdu ? 'شہر منتخب کریں' : 'Choose Manually'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* Sensor Calibration Tip if Not Available */}
                {!isSensorAvailable && (
                    <View style={[styles.sensorWarningBox, { backgroundColor: isDark ? '#2D2418' : '#FEF3C7', borderColor: '#F59E0B' }]}>
                        <Ionicons name="information-circle-outline" size={18} color="#D97706" style={{ marginRight: 8 }} />
                        <Text style={[styles.sensorWarningText, { color: isDark ? '#FDE68A' : '#92400E', fontFamily: fonts.regular }]}>
                            {isUrdu
                                ? 'کمپاس سینسر دستیاب نہیں ہے۔ منتخب کردہ شہر کے لیے قبلہ کی مستقل سمت دکھائی جا رہی ہے۔'
                                : 'Compass magnetometer sensor unavailable. Displaying calculated bearing for selected city.'}
                        </Text>
                    </View>
                )}

                {isSensorAvailable && !headingReliable && permissionStatus !== 'checking' && (
                    <Text style={[styles.sensorWarningText, { color: colors.secondaryText, fontFamily: fonts.regular, textAlign: 'center' }]}>
                        {isUrdu ? '\u062f\u0631\u0633\u062a \u0633\u0645\u062a \u06a9\u06d2 \u0644\u06cc\u06d2 \u06a9\u0645\u067e\u0627\u0633 \u06a9\u06cc \u062a\u0631\u062a\u06cc\u0628 \u062f\u0631\u0633\u062a \u06a9\u0631\u06cc\u06ba\u06d4' : 'Compass accuracy is low. Enable location, move away from metal, and calibrate the phone.'}
                    </Text>
                )}

                {/* Alignment Status Banner */}
                <Animated.View
                    style={[
                        styles.alignmentBanner,
                        {
                            backgroundColor: isAligned ? (isDark ? '#0F3822' : '#ECFDF5') : (isDark ? '#1C2621' : '#F9FAFB'),
                            borderColor: isAligned ? '#10B981' : (isDark ? '#2A3B31' : '#E5E7EB'),
                            transform: [{ scale: pulseAnim }],
                        },
                    ]}
                >
                    <View style={styles.alignmentBannerContent}>
                        <View style={[styles.alignmentBadge, { backgroundColor: isAligned ? '#10B981' : (isDark ? '#24332B' : '#E5E7EB') }]}>
                            <Ionicons
                                name={isAligned ? 'checkmark-circle' : 'compass-outline'}
                                size={18}
                                color={isAligned ? '#FFFFFF' : colors.primary}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.alignmentTitle, { color: isAligned ? '#059669' : colors.text, fontFamily: fonts.bold }]}>
                                {isUrdu ? guidance.titleUr : guidance.titleEn}
                            </Text>
                            <Text style={[styles.alignmentSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {isUrdu ? guidance.subtitleUr : guidance.subtitleEn}
                            </Text>
                        </View>
                    </View>
                </Animated.View>

                {/* Circular Compass Dial Container */}
                <View style={styles.compassContainer}>
                    {/* Glowing outer shadow ring when aligned */}
                    <View
                        ref={compassRef}
                        collapsable={false}
                        style={[
                            styles.compassOuterRing,
                            {
                                width: COMPASS_SIZE + 24,
                                height: COMPASS_SIZE + 24,
                                borderRadius: (COMPASS_SIZE + 24) / 2,
                                borderColor: isAligned ? '#10B981' : (isDark ? '#1C2E23' : '#E0E7E2'),
                                backgroundColor: isDark ? '#0A1810' : '#0B1C13',
                            },
                        ]}
                    >
                        {/* Rotating Compass Disc (Rotates with negative heading) */}
                        <Animated.View
                            style={[
                                styles.compassDial,
                                {
                                    width: COMPASS_SIZE,
                                    height: COMPASS_SIZE,
                                    borderRadius: RADIUS,
                                    transform: [
                                        {
                                            rotate: compassAnim.interpolate({
                                                inputRange: [-360, 360],
                                                outputRange: ['-360deg', '360deg'],
                                            }),
                                        },
                                    ],
                                },
                            ]}
                        >
                            <Svg width={COMPASS_SIZE} height={COMPASS_SIZE}>
                                {/* Background Disc */}
                                <Circle
                                    cx={RADIUS}
                                    cy={RADIUS}
                                    r={RADIUS - 2}
                                    fill="#091810"
                                    stroke="#133324"
                                    strokeWidth={3}
                                />
                                <Circle
                                    cx={RADIUS}
                                    cy={RADIUS}
                                    r={RADIUS - 16}
                                    fill="none"
                                    stroke="#0E281C"
                                    strokeWidth={1.5}
                                    strokeDasharray="4 4"
                                />

                                {/* Degree Ticks */}
                                {renderCompassTicks()}

                                {/* Cardinal Direction Labels */}
                                <SvgText
                                    x={RADIUS}
                                    y={34}
                                    fill="#34D399"
                                    fontSize="15"
                                    fontWeight="bold"
                                    textAnchor="middle"
                                >
                                    N
                                </SvgText>
                                <SvgText
                                    x={COMPASS_SIZE - 24}
                                    y={RADIUS + 5}
                                    fill="#6EE7B7"
                                    fontSize="14"
                                    fontWeight="600"
                                    textAnchor="middle"
                                >
                                    E
                                </SvgText>
                                <SvgText
                                    x={RADIUS}
                                    y={COMPASS_SIZE - 22}
                                    fill="#6EE7B7"
                                    fontSize="14"
                                    fontWeight="600"
                                    textAnchor="middle"
                                >
                                    S
                                </SvgText>
                                <SvgText
                                    x={24}
                                    y={RADIUS + 5}
                                    fill="#6EE7B7"
                                    fontSize="14"
                                    fontWeight="600"
                                    textAnchor="middle"
                                >
                                    W
                                </SvgText>

                                {/* Fixed Kaaba Direction Marker on Perimeter */}
                                <G
                                    origin={`${RADIUS}, ${RADIUS}`}
                                    rotation={qiblaBearing}
                                >
                                    {/* Emerald Dot & Notch marking Makkah direction on the dial */}
                                    <Circle
                                        cx={RADIUS}
                                        cy={12}
                                        r={5}
                                        fill="#10B981"
                                    />
                                    <Polygon
                                        points={`${RADIUS - 4},12 ${RADIUS + 4},12 ${RADIUS},22`}
                                        fill="#10B981"
                                    />
                                </G>
                            </Svg>
                        </Animated.View>

                        {/* Top Reference Heading Triangle (Device orientation pointer) */}
                        <View style={styles.topReferenceNotch}>
                            <Ionicons name="caret-down" size={18} color={isAligned ? '#10B981' : '#F59E0B'} />
                        </View>

                        {/* Rotating Qibla Needle (Rotates smoothly toward Kaaba) */}
                        <Animated.View
                            style={[
                                styles.needleOverlay,
                                {
                                    width: COMPASS_SIZE,
                                    height: COMPASS_SIZE,
                                    transform: [
                                        {
                                            rotate: needleAnim.interpolate({
                                                inputRange: [-360, 360],
                                                outputRange: ['-360deg', '360deg'],
                                            }),
                                        },
                                    ],
                                },
                            ]}
                            pointerEvents="none"
                        >
                            <Svg width={COMPASS_SIZE} height={COMPASS_SIZE}>
                                {/* North / Kaaba Pointer (Emerald Arrow with gold accents) */}
                                <G>
                                    {/* Luminous Emerald Blade Pointing to Qibla */}
                                    <Polygon
                                        points={`${RADIUS - 7},${RADIUS - 12} ${RADIUS},${RADIUS - 110} ${RADIUS + 7},${RADIUS - 12}`}
                                        fill={isAligned ? '#10B981' : '#34D399'}
                                    />
                                    <Polygon
                                        points={`${RADIUS},${RADIUS - 12} ${RADIUS},${RADIUS - 110} ${RADIUS + 7},${RADIUS - 12}`}
                                        fill={isAligned ? '#059669' : '#059669'}
                                    />

                                    {/* Tail of the needle */}
                                    <Polygon
                                        points={`${RADIUS - 5},${RADIUS + 12} ${RADIUS},${RADIUS + 75} ${RADIUS + 5},${RADIUS + 12}`}
                                        fill="#1E3A2F"
                                    />

                                    {/* Kaaba Symbol Icon at Needle Peak */}
                                    <Rect
                                        x={RADIUS - 8}
                                        y={RADIUS - 122}
                                        width={16}
                                        height={16}
                                        rx={2}
                                        fill="#05130D"
                                        stroke={isAligned ? '#10B981' : '#F59E0B'}
                                        strokeWidth={1.8}
                                    />
                                    {/* Golden Kiswa band */}
                                    <Line
                                        x1={RADIUS - 8}
                                        y1={RADIUS - 117}
                                        x2={RADIUS + 8}
                                        y2={RADIUS - 117}
                                        stroke="#F59E0B"
                                        strokeWidth={2}
                                    />
                                </G>

                                {/* Center Pivot Hub */}
                                <Circle
                                    cx={RADIUS}
                                    cy={RADIUS}
                                    r={16}
                                    fill="#04120A"
                                    stroke={isAligned ? '#10B981' : '#34D399'}
                                    strokeWidth={2.5}
                                />
                                <Circle
                                    cx={RADIUS}
                                    cy={RADIUS}
                                    r={7}
                                    fill={isAligned ? '#10B981' : '#059669'}
                                />
                            </Svg>
                        </Animated.View>
                    </View>
                </View>

                {/* Primary Metrics Row */}
                <View style={[styles.metricsContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.metricItem}>
                        <Text style={[styles.metricLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                            {isUrdu ? 'قبلہ رخ' : 'Qibla Bearing'}
                        </Text>
                        <Text style={[styles.metricValue, { color: colors.primary, fontFamily: fonts.bold }]}>
                            {qiblaBearing}°
                        </Text>
                        <Text style={[styles.metricSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? 'شمال سے' : 'from North'}
                        </Text>
                    </View>

                    <View style={[styles.metricDivider, { backgroundColor: colors.borderLight }]} />

                    <View style={styles.metricItem}>
                        <Text style={[styles.metricLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                            {isUrdu ? 'فون کی سمت' : 'Current Heading'}
                        </Text>
                        <Text style={[styles.metricValue, { color: colors.text, fontFamily: fonts.bold }]}>
                            {heading}°
                        </Text>
                        <Text style={[styles.metricSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isAligned ? (isUrdu ? 'مکمل مماثل' : 'Aligned') : `${Math.abs(getShortestAngleDiff(qiblaBearing, heading))}° off`}
                        </Text>
                    </View>

                    <View style={[styles.metricDivider, { backgroundColor: colors.borderLight }]} />

                    <View style={styles.metricItem}>
                        <Text style={[styles.metricLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                            {isUrdu ? 'خانہ کعبہ' : 'Distance'}
                        </Text>
                        <Text style={[styles.metricValue, { color: colors.text, fontFamily: fonts.bold }]}>
                            {distanceKm.toLocaleString()}
                        </Text>
                        <Text style={[styles.metricSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? 'کلومیٹر' : 'km'}
                        </Text>
                    </View>
                </View>

                {/* Instructions & Calibration Tip */}
                <View style={[styles.instructionsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.instructionRow}>
                        <View style={[styles.instructionIconBox, { backgroundColor: colors.background }]}>
                            <Ionicons name="phone-portrait-outline" size={16} color={colors.primary} />
                        </View>
                        <Text style={[styles.instructionText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu
                                ? 'فون کو بالکل سیدھا اور ہموار سطح پر رکھیں تاکہ سینسر درست پڑھ سکے۔'
                                : 'Hold your device flat and level on your palm for best compass precision.'}
                        </Text>
                    </View>

                    <View style={[styles.instructionRow, { marginTop: 10 }]}>
                        <View style={[styles.instructionIconBox, { backgroundColor: colors.background }]}>
                            <Ionicons name="refresh-outline" size={16} color={colors.primary} />
                        </View>
                        <Text style={[styles.instructionText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu
                                ? 'اگر سوئی غیر مستحکم ہو تو فون کو آٹھ (8) کے انداز میں ہوا میں گھما کر کیلیبریٹ کریں۔'
                                : 'Wave phone in a smooth figure 8 pattern to calibrate magnetic sensors.'}
                        </Text>
                    </View>
                </View>
            </ScrollView>

            {/* City Selector Modal */}
            <Modal
                visible={cityModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setCityModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
                        <View style={styles.modalHeader}>
                            <View>
                                <Text style={[styles.modalTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'شہر منتخب کریں' : 'Select City'}
                                </Text>
                                <Text style={[styles.modalSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {isUrdu
                                        ? 'قبلہ کے درست زاویے کے لیے اپنا شہر منتخب کریں'
                                        : 'Calculate exact Qibla bearing for your location'}
                                </Text>
                            </View>
                            <TouchableOpacity
                                style={styles.modalCloseBtn}
                                onPress={() => setCityModalVisible(false)}
                            >
                                <Ionicons name="close" size={22} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={styles.cityList} showsVerticalScrollIndicator={false}>
                            {/* Current GPS Position Option */}
                            <TouchableOpacity
                                style={[
                                    styles.cityItemRow,
                                    { borderBottomColor: colors.borderLight },
                                    locationName === 'Current Location' && { backgroundColor: isDark ? '#192C22' : '#F0FDF4' },
                                ]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    setCityModalVisible(false);
                                    setupLocation();
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.cityIconCircle, { backgroundColor: colors.primaryLight }]}>
                                    <Ionicons name="navigate" size={16} color={colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.cityName, { color: colors.primary, fontFamily: fonts.bold }]}>
                                        {isUrdu ? 'موجودہ مقام (جی پی ایس)' : 'Use Live GPS Location'}
                                    </Text>
                                    <Text style={[styles.cityCountry, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                        {isUrdu ? 'آلہ کے سینسر سے خودکار دریافت' : 'Detect coordinates automatically'}
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                            </TouchableOpacity>

                            {/* Preset Cities */}
                            {QIBLA_PRESET_CITIES.map((city) => {
                                const isSelected = locationName.toLowerCase() === city.nameEn.toLowerCase();
                                const cityQibla = Math.round(calculateQiblaBearing(city.latitude, city.longitude));

                                return (
                                    <TouchableOpacity
                                        key={city.nameEn}
                                        style={[
                                            styles.cityItemRow,
                                            { borderBottomColor: colors.borderLight },
                                            isSelected && { backgroundColor: isDark ? '#192C22' : '#F0FDF4' },
                                        ]}
                                        onPress={() => handleSelectCity(city)}
                                        activeOpacity={0.7}
                                    >
                                        <View style={[styles.cityIconCircle, { backgroundColor: colors.background }]}>
                                            <Ionicons name="location-outline" size={16} color={isSelected ? colors.primary : colors.secondaryText} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.cityName, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                                {isUrdu ? city.nameUr : city.nameEn}
                                            </Text>
                                            <Text style={[styles.cityCountry, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                {isUrdu ? city.countryUr : city.countryEn} • Qibla: {cityQibla}°
                                            </Text>
                                        </View>
                                        {isSelected && (
                                            <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                                        )}
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
            <WalkthroughModal
                {...qiblaSpotlight}
                screenKey="qibla"
                targetRefs={{ compass: compassRef }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    backButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerCenter: {
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 17,
    },
    locationPill: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
        paddingHorizontal: 8,
        paddingVertical: 2,
    },
    locationPillText: {
        fontSize: 12.5,
    },
    cityActionBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 40,
        alignItems: 'center',
    },
    permissionCard: {
        width: '100%',
        padding: 14,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 14,
    },
    permissionTopRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    permissionIconCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    permissionTitle: {
        fontSize: 14.5,
        marginBottom: 2,
    },
    permissionBody: {
        fontSize: 12.5,
        lineHeight: 18,
    },
    permissionButtonRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 12,
        paddingLeft: 46,
    },
    enableLocationBtn: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 8,
        marginRight: 12,
    },
    enableLocationBtnText: {
        color: '#FFFFFF',
        fontSize: 12.5,
    },
    chooseCityBtn: {
        paddingVertical: 7,
    },
    chooseCityBtnText: {
        fontSize: 12.5,
    },
    sensorWarningBox: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        marginBottom: 14,
    },
    sensorWarningText: {
        flex: 1,
        fontSize: 12,
        lineHeight: 17,
    },
    alignmentBanner: {
        width: '100%',
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 16,
    },
    alignmentBannerContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    alignmentBadge: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    alignmentTitle: {
        fontSize: 15,
        marginBottom: 2,
    },
    alignmentSubtitle: {
        fontSize: 12.5,
        lineHeight: 17,
    },
    compassContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginVertical: 10,
    },
    compassOuterRing: {
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        position: 'relative',
    },
    compassDial: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    topReferenceNotch: {
        position: 'absolute',
        top: 2,
        alignSelf: 'center',
        zIndex: 10,
    },
    needleOverlay: {
        position: 'absolute',
        top: 12,
        left: 12,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 5,
    },
    metricsContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        width: '100%',
        paddingVertical: 16,
        paddingHorizontal: 8,
        borderRadius: 14,
        borderWidth: 1,
        marginTop: 18,
    },
    metricItem: {
        flex: 1,
        alignItems: 'center',
    },
    metricLabel: {
        fontSize: 11.5,
        marginBottom: 4,
    },
    metricValue: {
        fontSize: 20,
        marginBottom: 2,
    },
    metricSub: {
        fontSize: 11,
    },
    metricDivider: {
        width: 1,
        height: 36,
    },
    instructionsCard: {
        width: '100%',
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        marginTop: 14,
    },
    instructionRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    instructionIconBox: {
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    instructionText: {
        flex: 1,
        fontSize: 12.5,
        lineHeight: 18,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingTop: 18,
        paddingBottom: 32,
        paddingHorizontal: 16,
        maxHeight: '80%',
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: 14,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    modalTitle: {
        fontSize: 17,
        marginBottom: 2,
    },
    modalSub: {
        fontSize: 12.5,
    },
    modalCloseBtn: {
        padding: 6,
    },
    cityList: {
        marginTop: 10,
    },
    cityItemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 8,
        borderBottomWidth: 1,
        borderRadius: 8,
    },
    cityIconCircle: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    cityName: {
        fontSize: 14.5,
        marginBottom: 2,
    },
    cityCountry: {
        fontSize: 12,
    },
});

