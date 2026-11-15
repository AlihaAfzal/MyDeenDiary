import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    ScrollView,
    ActivityIndicator,
    Share,
    Alert,
    Modal,
    Image,
    Switch,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { API_BASE_URL } from './config';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic } from '../context/ArabicContext';
import { soundHapticService, SoundPreset } from '../services/soundHapticsService';
import {
    loadReminderSettings,
    syncScheduledNotifications,
    scheduleDailyCheckInReminder,
    ReminderSetting,
} from '../services/notificationService';
import { scheduleDailyPrayerAlerts } from '../services/prayerTimeService';
import { clearSessionOnSignOut, getCustomHabitsStorageKey } from '../services/trackingService';
import WalkthroughModal from '../components/WalkthroughModal';
import TasbeehIcon from '../components/TasbeehIcon';

export default function ProfileScreen({ navigation }: any) {
    const { theme, setTheme, colors, isDark } = useTheme();
    const { language, setLanguage, t, isUrdu, fonts } = useLanguage();
    const { arabicScript, setArabicScript, arabicSize, setArabicSize, urduSize, setUrduSize, getArabicStyle, urduFontSize, getUrduStyle } = useArabic();

    // Account & User Identity States
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [memberSince, setMemberSince] = useState<string>('');
    const [profileImage, setProfileImage] = useState<string | null>(null);
    const [tempSelectedImage, setTempSelectedImage] = useState<string | null>(null);
    const [photoActionModalVisible, setPhotoActionModalVisible] = useState(false);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [editProfileModalVisible, setEditProfileModalVisible] = useState(false);
    const [walkthroughModalVisible, setWalkthroughModalVisible] = useState(false);
    const [profileMessage, setProfileMessage] = useState('');
    const [loading, setLoading] = useState(false);

    // Audio & Preferences States
    const [hapticsEnabled, setHapticsEnabled] = useState(true);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [soundPreset, setSoundPresetState] = useState<SoundPreset>('wood');
    const [reminderSoundEnabled, setReminderSoundEnabled] = useState(true);

    // Reminders & Notification States
    const [morningReminder, setMorningReminder] = useState<boolean>(true);
    const [eveningReminder, setEveningReminder] = useState<boolean>(true);
    const [fridayReminder, setFridayReminder] = useState<boolean>(true);

    // Quran & Content Settings
    const [urduEdition, setUrduEdition] = useState<'jalandhari' | 'kanzuliman'>('jalandhari');

    // Accordion Collapsible Sections State (6 Categories)
    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
        account: true,
        timings: false,
        alerts: false,
        quran: false,
        tasbeeh: false,
        about: false,
    });

    const toggleSection = (section: string) => {
        soundHapticService.triggerFeedback();
        setExpandedSections((prev) => ({
            ...prev,
            [section]: !prev[section],
        }));
    };

    // Prayer Timings & Location Settings
    const [calcMethod, setCalcMethod] = useState<'karachi' | 'isna' | 'mwl' | 'makkah'>('karachi');
    const [autoLocation, setAutoLocation] = useState<boolean>(false);
    const [locationCity, setLocationCity] = useState<string>('Rawalpindi');
    const [asrMethod, setAsrMethod] = useState<'hanafi' | 'shafii'>('hanafi');

    // Alerts & Reminders Settings
    const [prayerAlertMode, setPrayerAlertMode] = useState<'adhan' | 'tone' | 'silent' | 'off'>('adhan');
    const [perPrayerAlertModes, setPerPrayerAlertModes] = useState<Record<string, string>>({
        fajr: 'adhan',
        dhuhr: 'adhan',
        asr: 'adhan',
        maghrib: 'adhan',
        isha: 'adhan',
    });
    const [dailyCheckInTime, setDailyCheckInTime] = useState<string>('09:30 PM');
    const [dailyCheckInEnabled, setDailyCheckInEnabled] = useState<boolean>(true);

    // Audio & Volume Settings
    const [audioVolume, setAudioVolume] = useState<number>(80);

    // Modals & Inputs
    const [securityModalVisible, setSecurityModalVisible] = useState<boolean>(false);
    const [contributorModalVisible, setContributorModalVisible] = useState<boolean>(false);
    const [cityModalVisible, setCityModalVisible] = useState<boolean>(false);
    const [tempCityInput, setTempCityInput] = useState<string>('');

    // Password fields
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [passwordSuccess, setPasswordSuccess] = useState('');

    // Monthly History Modal States
    const [historyModalVisible, setHistoryModalVisible] = useState(false);
    const [selectedYear, setSelectedYear] = useState(2026);
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [historyMatrix, setHistoryMatrix] = useState<Record<string, boolean>>({});
    const [historyHabits, setHistoryHabits] = useState<Array<{ id: string; name: string }>>([]);
    const [fetchingHistory, setFetchingHistory] = useState(false);
    const [generatingReport, setGeneratingReport] = useState(false);

    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const years = [2024, 2025, 2026, 2027];

    const daysCount = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const daysInMonth = Array.from({ length: daysCount }, (_, i) => i + 1);

    const defaultHabits = [
        { id: 'fajr', name: 'Fajr' },
        { id: 'dhuhr', name: 'Dhuhr' },
        { id: 'asr', name: 'Asr' },
        { id: 'maghrib', name: 'Maghrib' },
        { id: 'isha', name: 'Isha' },
        { id: 'morning_azkar', name: 'Morning Azkar' },
        { id: 'evening_azkar', name: 'Evening Azkar' },
    ];

    useEffect(() => {
        const loadProfileAndPreferences = async () => {
            const savedEmail = await AsyncStorage.getItem('userEmail');
            const savedName = await AsyncStorage.getItem('userName');

            if (savedName) setName(savedName);

            // Audio & Haptic values
            const haptics = await soundHapticService.getHapticsEnabled();
            const sound = await soundHapticService.getSoundEnabled();
            const preset = await soundHapticService.getSoundPreset();
            const remSound = await soundHapticService.getReminderSoundEnabled();
            setHapticsEnabled(haptics);
            setSoundEnabled(sound);
            setSoundPresetState(preset);
            setReminderSoundEnabled(remSound);

            // Member since date
            const savedCreatedAt = await AsyncStorage.getItem('userCreatedAt');
            if (savedCreatedAt) {
                try {
                    const d = new Date(savedCreatedAt);
                    const str = d.toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', { month: 'short', year: 'numeric' });
                    setMemberSince(str);
                } catch {
                    setMemberSince(savedCreatedAt);
                }
            }

            // Quran translation edition
            const savedEdition = await AsyncStorage.getItem('preferredUrduEdition');
            if (savedEdition === 'jalandhari' || savedEdition === 'kanzuliman') {
                setUrduEdition(savedEdition);
            }

            // Reminders
            try {
                const rems = await loadReminderSettings();
                const morning = rems.find((r) => r.id === 'morning_azkar');
                const evening = rems.find((r) => r.id === 'evening_azkar');
                if (morning) setMorningReminder(morning.enabled);
                if (evening) setEveningReminder(evening.enabled);

                const fri = await AsyncStorage.getItem('fridayKahfReminderEnabled');
                if (fri !== null) {
                    setFridayReminder(fri === 'true');
                }
            } catch {
                // Non-blocking
            }

            if (savedEmail) {
                setEmail(savedEmail);

                // Fetch image specific to the logged-in email
                const userSpecificPic = await AsyncStorage.getItem(`userProfilePic_${savedEmail}`);
                setProfileImage(userSpecificPic || null);

                try {
                    const res = await fetch(`${API_BASE_URL}/profile/${savedEmail}`);
                    const data = await res.json();
                    if (res.ok && data.data?.name) {
                        setName(data.data.name);
                        await AsyncStorage.setItem('userName', data.data.name);
                    }
                } catch {
                    // Non-blocking fallback
                }
            } else {
                setProfileImage(null);
            }

            // Timings & Location settings
            const savedCalc = await AsyncStorage.getItem('prayerCalcMethod');
            if (savedCalc) setCalcMethod(savedCalc as any);

            const savedCity = (await AsyncStorage.getItem('prayerCity')) || (await AsyncStorage.getItem('prayerLocationCity'));
            if (savedCity) {
                setLocationCity(savedCity.split(',')[0].trim());
            }

            const savedAutoLoc = (await AsyncStorage.getItem('autoLocation')) ?? (await AsyncStorage.getItem('prayerAutoLocation'));
            if (savedAutoLoc !== null) setAutoLocation(savedAutoLoc === 'true');

            const savedAsr = await AsyncStorage.getItem('asrJuristicMethod');
            if (savedAsr) setAsrMethod(savedAsr as any);

            // Alerts mode
            const savedAlertMode = await AsyncStorage.getItem('prayerAlertMode');
            if (savedAlertMode) setPrayerAlertMode(savedAlertMode as any);

            const rawModes = await AsyncStorage.getItem('prayerAlertModes');
            if (rawModes) {
                try {
                    setPerPrayerAlertModes(JSON.parse(rawModes));
                } catch {}
            }

            const savedCheckIn = await AsyncStorage.getItem('dailyCheckInTime');
            if (savedCheckIn) setDailyCheckInTime(savedCheckIn);

            const savedCheckInEn = await AsyncStorage.getItem('dailyCheckInEnabled');
            if (savedCheckInEn !== null) setDailyCheckInEnabled(savedCheckInEn === 'true');

            // Volume
            const savedVol = await AsyncStorage.getItem('audioVolume');
            if (savedVol) setAudioVolume(parseInt(savedVol, 10));
        };
        loadProfileAndPreferences();
    }, [isUrdu]);

    const handleSelectCalcMethod = async (method: 'karachi' | 'isna' | 'mwl' | 'makkah') => {
        soundHapticService.triggerFeedback();
        setCalcMethod(method);
        await AsyncStorage.setItem('prayerCalcMethod', method);
        await AsyncStorage.setItem('calcMethod', method);
        await scheduleDailyPrayerAlerts();
    };

    const handleToggleAutoLocation = async (val: boolean) => {
        soundHapticService.triggerFeedback();
        setAutoLocation(val);
        await AsyncStorage.setItem('prayerAutoLocation', String(val));
        await AsyncStorage.setItem('autoLocation', String(val));
        await scheduleDailyPrayerAlerts();
    };

    const handleSelectAsrMethod = async (method: 'hanafi' | 'shafii') => {
        soundHapticService.triggerFeedback();
        setAsrMethod(method);
        await AsyncStorage.setItem('asrJuristicMethod', method);
        await AsyncStorage.setItem('asrMethod', method);
        await scheduleDailyPrayerAlerts();
    };

    const handleSelectAlertMode = async (mode: 'adhan' | 'tone' | 'silent' | 'off') => {
        soundHapticService.triggerFeedback();
        setPrayerAlertMode(mode);
        await AsyncStorage.setItem('prayerAlertMode', mode);
        const modesObj = { fajr: mode, dhuhr: mode, asr: mode, maghrib: mode, isha: mode };
        setPerPrayerAlertModes(modesObj);
        await AsyncStorage.setItem('prayerAlertModes', JSON.stringify(modesObj));
        await scheduleDailyPrayerAlerts();
    };

    const handleCyclePrayerAlertMode = async (prayerKey: string) => {
        soundHapticService.triggerFeedback();
        const cycleOrder: Array<'adhan' | 'tone' | 'silent' | 'off'> = ['adhan', 'tone', 'silent', 'off'];
        const current = ((perPrayerAlertModes[prayerKey] || prayerAlertMode) as 'adhan' | 'tone' | 'silent' | 'off');
        const nextIdx = (cycleOrder.indexOf(current) + 1) % cycleOrder.length;
        const nextMode = cycleOrder[nextIdx];
        const updated = { ...perPrayerAlertModes, [prayerKey]: nextMode };
        setPerPrayerAlertModes(updated);
        await AsyncStorage.setItem('prayerAlertModes', JSON.stringify(updated));
        await scheduleDailyPrayerAlerts();
    };

    const handleToggleDailyCheckIn = async (val: boolean) => {
        soundHapticService.triggerFeedback();
        setDailyCheckInEnabled(val);
        await AsyncStorage.setItem('dailyCheckInEnabled', String(val));
        await scheduleDailyCheckInReminder();
    };

    const handleCycleCheckInTime = async () => {
        soundHapticService.triggerFeedback();
        const POPULAR_TIMES = ['09:00 PM', '09:30 PM', '10:00 PM', '10:30 PM', '11:00 PM'];
        const currentIdx = POPULAR_TIMES.indexOf(dailyCheckInTime);
        const nextTime = POPULAR_TIMES[(currentIdx + 1) % POPULAR_TIMES.length];
        setDailyCheckInTime(nextTime);
        await AsyncStorage.setItem('dailyCheckInTime', nextTime);
        await scheduleDailyCheckInReminder();
    };

    const handleVolumeStep = async (step: number) => {
        soundHapticService.triggerFeedback();
        const nextVol = Math.max(0, Math.min(100, audioVolume + step));
        setAudioVolume(nextVol);
        await AsyncStorage.setItem('audioVolume', String(nextVol));
    };

    const handleChangePasswordSubmit = async () => {
        if (!newPassword || newPassword.length < 6) {
            setPasswordError(isUrdu ? 'پاس ورڈ کم از کم ۶ حروف کا ہونا چاہیے۔' : 'Password must be at least 6 characters.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordError(isUrdu ? 'پاس ورڈ کی تصدیق مماثل نہیں ہے۔' : 'Passwords do not match.');
            return;
        }
        soundHapticService.triggerFeedback();
        setPasswordError('');
        setPasswordSuccess(isUrdu ? 'پاس ورڈ کامیابی سے تبدیل ہو گیا ہے۔' : 'Password updated successfully.');
        setTimeout(() => {
            setSecurityModalVisible(false);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setPasswordSuccess('');
        }, 1200);
    };

    const handleSaveCity = async () => {
        if (!tempCityInput.trim()) return;
        soundHapticService.triggerFeedback();
        const city = tempCityInput.trim();
        const cleanCity = city.split(',')[0].trim();
        setLocationCity(cleanCity);
        setAutoLocation(false);
        await AsyncStorage.setItem('prayerLocationCity', cleanCity);
        await AsyncStorage.setItem('prayerCity', cleanCity);
        await AsyncStorage.setItem('autoLocation', 'false');
        await AsyncStorage.setItem('prayerAutoLocation', 'false');
        setCityModalVisible(false);
        await scheduleDailyPrayerAlerts();
    };

    const getInitials = (userName: string) => {
        if (!userName) return '';
        const parts = userName.trim().split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
            const init = (parts[0][0] + parts[1][0]).toUpperCase();
            if (/^[A-Z0-9]{1,3}$/.test(init)) return init;
        } else if (parts.length === 1) {
            const init = parts[0].slice(0, 2).toUpperCase();
            if (/^[A-Z0-9]{1,2}$/.test(init)) return init;
        }
        return '';
    };

    const handlePickImage = async () => {
        soundHapticService.triggerFeedback();
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
            Alert.alert(
                isUrdu ? 'اجازت درکار ہے' : 'Permission Denied',
                isUrdu ? 'پروفائل تصویر منتخب کرنے کے لیے گیلری کی اجازت ضروری ہے۔' : 'Gallery access is required to choose a profile photo.'
            );
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.8,
        });

        if (!result.canceled && result.assets && result.assets[0].uri) {
            setTempSelectedImage(result.assets[0].uri);
            setImagePreviewModal(true);
        }
    };

    const handleSelectNewPhoto = () => {
        soundHapticService.triggerFeedback();
        setPhotoActionModalVisible(false);
        setTimeout(() => {
            handlePickImage();
        }, 200);
    };

    const handleRemovePhoto = async () => {
        soundHapticService.triggerFeedback();
        setProfileImage(null);
        if (email) {
            await AsyncStorage.removeItem(`userProfilePic_${email}`).catch(() => { });
        }
        await AsyncStorage.removeItem('userProfilePic').catch(() => { });
        setPhotoActionModalVisible(false);
        setProfileMessage(isUrdu ? 'پروفائل تصویر ہٹا دی گئی۔' : 'Profile photo removed.');
        setTimeout(() => setProfileMessage(''), 3000);
    };

    const handleApplyPhoto = async () => {
        soundHapticService.triggerFeedback();
        if (!tempSelectedImage) return;
        setProfileImage(tempSelectedImage);

        if (email) {
            await AsyncStorage.setItem(`userProfilePic_${email}`, tempSelectedImage).catch(() => { });
        }
        await AsyncStorage.setItem('userProfilePic', tempSelectedImage).catch(() => { });
        setImagePreviewModal(false);
        setTempSelectedImage(null);
        setProfileMessage(isUrdu ? 'پروفائل تصویر کامیابی سے اپ ڈیٹ ہو گئی۔' : 'Profile picture updated successfully.');
        setTimeout(() => setProfileMessage(''), 3000);
    };

    const handleUpdateProfile = async () => {
        soundHapticService.triggerFeedback();
        setLoading(true);
        setProfileMessage('');

        try {
            const response = await fetch(`${API_BASE_URL}/profile/update`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name.trim(), email: email.trim() }),
            });

            const data = await response.json();

            if (response.ok) {
                await AsyncStorage.setItem('userEmail', email.trim());
                await AsyncStorage.setItem('userName', name.trim());
                setProfileMessage(isUrdu ? 'پروفائل تفصیلات محفوظ کر لی گئیں۔' : 'Profile settings updated successfully.');
                setEditProfileModalVisible(false);
            } else {
                setProfileMessage(data.detail || 'Could not update profile.');
            }
        } catch {
            setProfileMessage('Error connecting to backend server.');
        } finally {
            setLoading(false);
            setTimeout(() => setProfileMessage(''), 3000);
        }
    };

    // Notification Handlers
    const handleToggleReminderItem = async (id: 'morning_azkar' | 'evening_azkar', value: boolean) => {
        soundHapticService.triggerFeedback();
        if (id === 'morning_azkar') setMorningReminder(value);
        if (id === 'evening_azkar') setEveningReminder(value);

        try {
            const currentRems = await loadReminderSettings();
            const updated = currentRems.map((r) => (r.id === id ? { ...r, enabled: value } : r));
            await syncScheduledNotifications(updated);
        } catch {
            // Non-blocking
        }
    };

    const handleToggleFridayKahf = async (value: boolean) => {
        soundHapticService.triggerFeedback();
        setFridayReminder(value);
        await AsyncStorage.setItem('fridayKahfReminderEnabled', String(value));
        try {
            const currentRems = await loadReminderSettings();
            await syncScheduledNotifications(currentRems);
        } catch {
            // Non-blocking
        }
    };

    const handleToggleReminderSound = async (value: boolean) => {
        setReminderSoundEnabled(value);
        await soundHapticService.setReminderSoundEnabled(value);
        soundHapticService.triggerFeedback();
        try {
            const rems = await loadReminderSettings();
            await syncScheduledNotifications(rems);
        } catch {
            // Notification resync fallback
        }
    };

    // Audio & Preferences Handlers
    const handleToggleTheme = (selected: 'light' | 'dark') => {
        soundHapticService.triggerFeedback();
        setTheme(selected);
    };

    const handleToggleHaptics = async (value: boolean) => {
        setHapticsEnabled(value);
        await soundHapticService.setHapticsEnabled(value);
        if (value) soundHapticService.triggerHaptic(40);
    };

    const handleToggleSound = async (value: boolean) => {
        setSoundEnabled(value);
        await soundHapticService.setSoundEnabled(value);
        if (value) soundHapticService.playClick();
    };

    const handleSelectSoundPreset = async (preset: SoundPreset) => {
        setSoundPresetState(preset);
        await soundHapticService.setSoundPreset(preset);
        await soundHapticService.playTasbeehFeedback();
    };

    const handleToggleLanguage = (lang: 'en' | 'ur') => {
        soundHapticService.triggerFeedback();
        setLanguage(lang);
    };

    // Quran & Content Handlers
    const handleSelectTranslationEdition = async (edition: 'jalandhari' | 'kanzuliman') => {
        soundHapticService.triggerFeedback();
        setUrduEdition(edition);
        await AsyncStorage.setItem('preferredUrduEdition', edition);
    };

    // Monthly History Data & Export
    const fetchHistoryData = async () => {
        if (!email) return;
        setFetchingHistory(true);

        const habitsKey = getCustomHabitsStorageKey(email);
        let savedCustom = await AsyncStorage.getItem(habitsKey);
        if (!savedCustom) {
            savedCustom = await AsyncStorage.getItem('userCustomHabits');
        }
        let combinedHabits = [...defaultHabits];
        if (savedCustom) {
            try {
                const parsed = JSON.parse(savedCustom);
                combinedHabits = [...defaultHabits, ...parsed.map((h: any) => ({ id: h.id, name: h.name }))];
            } catch {
                // Ignore parse error
            }
        }
        setHistoryHabits(combinedHabits);

        try {
            const res = await fetch(`${API_BASE_URL}/monthly-matrix/${email}`);
            const data = await res.json();
            if (res.ok && data.matrix) {
                setHistoryMatrix(data.matrix);
            }
        } catch {
            // Non-blocking error
        } finally {
            setFetchingHistory(false);
        }
    };

    const handleOpenHistoryModal = () => {
        soundHapticService.triggerFeedback();
        setHistoryModalVisible(true);
        fetchHistoryData();
    };

    const handleExportMonthlyPDF = async () => {
        if (!email) return;
        soundHapticService.triggerFeedback();
        setGeneratingReport(true);

        try {
            let rowsHtml = '';
            daysInMonth.forEach((d) => {
                rowsHtml += `
                    <tr>
                        <td style="border: 1px solid #E5E2D9; padding: 5px; font-weight: bold; text-align: center; background: #F9F8F4;">Day ${d}</td>
                        ${historyHabits
                        .map(
                            (h) => `
                            <td style="border: 1px solid #E5E2D9; padding: 5px; text-align: center;">
                                ${historyMatrix[`${h.id}_${d}`]
                                    ? '<span style="color: #0D5C3A; font-weight: bold; font-size: 15px;">&#10003;</span>'
                                    : '<span style="color: #DDD;">-</span>'
                                }
                            </td>
                        `
                        )
                        .join('')}
                    </tr>
                `;
            });

            const htmlContent = `
                <html>
                <head>
                    <style>
                        body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; padding: 20px; color: #2C3E35; }
                        h1 { color: #0D5C3A; margin-bottom: 2px; }
                        p { color: #777; font-size: 13px; margin-top: 2px; margin-bottom: 12px; }
                        table { width: 100%; border-collapse: collapse; font-size: 11px; }
                        th { background-color: #0D5C3A; color: white; border: 1px solid #0D5C3A; padding: 6px; text-align: center; }
                    </style>
                </head>
                <body>
                    <h1>My Deen Diary | ${months[selectedMonth]} ${selectedYear}</h1>
                    <p>User: <strong>${name || 'Servant of Allah'}</strong> (${email}) | Generated on ${new Date().toLocaleDateString()}</p>
                    <table>
                        <thead>
                            <tr>
                                <th>Day</th>
                                ${historyHabits.map((h) => `<th>${h.name}</th>`).join('')}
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
            await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
        } catch {
            Alert.alert(isUrdu ? 'رپورٹ کی خرابی' : 'Export Error', isUrdu ? 'دستاویز بنانے میں رکاوٹ پیش آئی۔' : 'Could not generate document at this time.');
        } finally {
            setGeneratingReport(false);
        }
    };

    const handleInviteFriends = async () => {
        soundHapticService.triggerFeedback();
        try {
            await Share.share({
                message: isUrdu
                    ? 'السلام علیکم! میرے ساتھ مائی دین ڈائری پر روزانہ نمازوں اور اذکار کا حساب رکھیں۔'
                    : 'Assalamu Alaikum! Join me in tracking daily prayers and reflections on My Deen Diary.',
            });
        } catch {
            // Share dismissed
        }
    };

    const handleSignOut = () => {
        soundHapticService.triggerFeedback();
        Alert.alert(
            isUrdu ? 'لاگ آؤٹ کی تصدیق' : 'Sign Out',
            isUrdu ? 'کیا آپ واقعی اپنے اکاؤنٹ سے لاگ آؤٹ کرنا چاہتے ہیں؟' : 'Are you sure you want to sign out of your account?',
            [
                { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                {
                    text: isUrdu ? 'لاگ آؤٹ کریں' : 'Sign Out',
                    style: 'destructive',
                    onPress: async () => {
                        await clearSessionOnSignOut();
                        setEmail('');
                        setName('');
                        setProfileImage(null);
                        navigation.replace('Login');
                    },
                },
            ]
        );
    };

    const handleResetOnboarding = () => {
        soundHapticService.triggerFeedback();
        navigation.navigate('Onboarding', { fromSettings: true });
    };

    const handleDeleteAccount = () => {
        soundHapticService.triggerFeedback();
        Alert.alert(
            isUrdu ? 'اکاؤنٹ مستقل طور پر حذف کریں' : 'Delete Account Permanently',
            isUrdu
                ? 'کیا آپ واقعی اپنا اکاؤنٹ حذف کرنا چاہتے ہیں؟ آپ کی تمام نمازیں، معمولات اور ہسٹری مکمل ختم ہو جائیں گی۔'
                : 'Are you sure you want to permanently delete your account? All your prayers, habits, and history will be wiped.',
            [
                { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                {
                    text: isUrdu ? 'مستقل حذف کریں' : 'Delete Permanently',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            soundHapticService.triggerFeedback();
                            if (email) {
                                try {
                                    await fetch(`${API_BASE_URL}/auth/delete-account/${email}`, {
                                        method: 'DELETE',
                                    });
                                } catch {
                                    try {
                                        await fetch(`${API_BASE_URL}/delete-account/${email}`, {
                                            method: 'DELETE',
                                        });
                                    } catch {
                                        // Non-blocking
                                    }
                                }

                                await AsyncStorage.removeItem(`userAuthToken_${email}`);
                                await AsyncStorage.removeItem(`userProfilePic_${email}`);
                                await AsyncStorage.removeItem(`userStreak_${email}`);
                                await AsyncStorage.removeItem(`userBestStreak_${email}`);
                                await AsyncStorage.removeItem(`userQazaCounts_${email}`);
                                await AsyncStorage.removeItem(`userQazaHistory_${email}`);
                                await AsyncStorage.removeItem(`userQazaResolvedDates_${email}`);
                                await AsyncStorage.removeItem(`userNotifications_${email}`);
                                await AsyncStorage.removeItem(`userCustomHabits_${email}`);
                                await AsyncStorage.removeItem(`hasCompletedOnboarding_${email}`);
                                await AsyncStorage.removeItem(`hasSeenAppWalkthrough_${email}`);
                            }

                            await clearSessionOnSignOut();
                            setEmail('');
                            setName('');
                            setProfileImage(null);

                            Alert.alert(
                                isUrdu ? 'اکاؤنٹ حذف کر دیا گیا' : 'Account Deleted',
                                isUrdu ? 'آپ کا اکاؤنٹ اور تمام متعلقہ ڈیٹا صاف کر دیا گیا ہے۔' : 'Your account and personal data have been completely erased.'
                            );

                            navigation.replace('Login');
                        } catch {
                            navigation.replace('Login');
                        }
                    },
                },
            ]
        );
    };

    return (
        <View style={[styles.fullBackground, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />
            <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
                {/* Standardized Header Container */}
                <View style={[styles.headerContainer, { backgroundColor: colors.primary }]}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => (navigation?.canGoBack?.() ? navigation.goBack() : navigation.navigate('Tracker'))}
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
                        {isUrdu ? 'سیٹنگز اور ترجیحات' : 'Settings & Preferences'}
                    </Text>

                    <View style={styles.rightSpacer} />
                </View>
            </SafeAreaView>

            <View style={[styles.bodyContainer, { backgroundColor: colors.background }]}>
                {profileMessage !== '' && (
                    <View style={[styles.infoBanner, { backgroundColor: colors.primaryLight }]}>
                        <Text style={[styles.infoBannerText, { color: colors.primary, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 14 }]}>
                            {profileMessage}
                        </Text>
                    </View>
                )}

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
                    {/* =========================================================================
                        SECTION 1: ACCOUNT & PROFILE
                       ========================================================================= */}
                    <TouchableOpacity
                        style={[styles.accordionHeader, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        onPress={() => toggleSection('account')}
                        activeOpacity={0.7}
                    >
                        <View style={styles.accordionHeaderLeft}>
                            <Ionicons name="person-outline" size={19} color={colors.primary} />
                            <Text style={[styles.categoryHeaderTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16, lineHeight: 22 }]}>
                                {isUrdu ? 'اکاؤنٹ اور پروفائل' : 'Account & Profile'}
                            </Text>
                        </View>
                        <Ionicons
                            name={expandedSections.account ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={colors.secondaryText}
                        />
                    </TouchableOpacity>

                    {expandedSections.account && (
                        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            {/* Profile Header Row */}
                            <View style={styles.profileHeaderContent}>
                                <TouchableOpacity
                                    style={styles.avatarWrapper}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        setPhotoActionModalVisible(true);
                                    }}
                                    activeOpacity={0.8}
                                >
                                    {profileImage ? (
                                        <Image source={{ uri: profileImage }} style={[styles.avatarImage, { borderColor: colors.primary }]} />
                                    ) : (
                                        <View style={[styles.avatarCircle, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                            {getInitials(name) ? (
                                                <Text style={[styles.avatarInitials, { color: colors.primary, fontFamily: fonts.bold, includeFontPadding: false }]}>
                                                    {getInitials(name)}
                                                </Text>
                                            ) : (
                                                <Ionicons name="person-outline" size={28} color={colors.primary} />
                                            )}
                                        </View>
                                    )}
                                    <View style={[styles.pencilBadge, { backgroundColor: colors.primary }]}>
                                        <Ionicons name="camera-outline" size={12} color="#FFFFFF" />
                                    </View>
                                </TouchableOpacity>

                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.displayName, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 17, lineHeight: 24 }]}>
                                        {name || (isUrdu ? 'محترم صارف' : 'Profile User')}
                                    </Text>
                                    <Text style={[styles.displayEmail, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 13 }]}>
                                        {email || (isUrdu ? 'ای میل درج نہیں' : 'No email set')}
                                    </Text>
                                    <View style={styles.memberSinceRow}>
                                        <Ionicons name="calendar-outline" size={12} color={colors.secondaryText} style={{ marginRight: 4 }} />
                                        <Text style={[styles.memberSinceText, { color: colors.secondaryText, fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 12 }]}>
                                            {isUrdu ? `رکنیت: ${memberSince || 'نومبر ۲۰۲۶'}` : `Member since: ${memberSince || 'Nov 2026'}`}
                                        </Text>
                                    </View>
                                </View>

                                <TouchableOpacity
                                    style={[styles.editProfileBtn, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        setEditProfileModalVisible(true);
                                    }}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons name="create-outline" size={14} color={colors.primary} />
                                    <Text style={[styles.editProfileBtnText, { color: colors.primary, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 12 }]}>
                                        {isUrdu ? 'ترمیم' : 'Edit'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Password & Security Settings Action Row */}
                            <TouchableOpacity
                                style={styles.prefActionRow}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    setPasswordError('');
                                    setPasswordSuccess('');
                                    setSecurityModalVisible(true);
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={styles.rowLeft}>
                                    <Ionicons name="lock-closed-outline" size={19} color={colors.primary} />
                                    <View>
                                        <Text style={[styles.prefActionLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'پاس ورڈ اور سیکیورٹی سیٹنگز' : 'Password & Security Settings'}
                                        </Text>
                                        <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                            {isUrdu ? 'لاگ ان پاس ورڈ، اکاؤنٹ حفاظت اور تصدیق' : 'Manage account password & login authentication'}
                                        </Text>
                                    </View>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={colors.textPlaceholder} />
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* =========================================================================
                        APP THEME & APP LANGUAGE PREFERENCES
                       ========================================================================= */}
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 4, marginBottom: 4 }]}>
                        {/* App Theme Controls */}
                        <View style={styles.prefRow}>
                            <View style={styles.prefTextCol}>
                                <View style={styles.prefLabelRow}>
                                    <Ionicons name="color-palette-outline" size={18} color={colors.primary} />
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {isUrdu ? 'ظاہری انداز (Theme)' : 'App Theme'}
                                    </Text>
                                </View>
                            </View>

                            <View style={[styles.themeSegmentContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                <TouchableOpacity
                                    style={[
                                        styles.themeSegment,
                                        theme === 'light' && [styles.themeSegmentActive, { backgroundColor: colors.surface, borderColor: colors.border }],
                                    ]}
                                    onPress={() => handleToggleTheme('light')}
                                    activeOpacity={0.8}
                                >
                                    <Text
                                        style={[
                                            styles.themeSegmentText,
                                            { color: theme === 'light' ? colors.primary : colors.textPlaceholder, fontFamily: fonts.bold },
                                        ]}
                                    >
                                        {isUrdu ? 'روشن' : 'Light'}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[
                                        styles.themeSegment,
                                        theme === 'dark' && [styles.themeSegmentActive, { backgroundColor: colors.surface, borderColor: colors.border }],
                                    ]}
                                    onPress={() => handleToggleTheme('dark')}
                                    activeOpacity={0.8}
                                >
                                    <Text
                                        style={[
                                            styles.themeSegmentText,
                                            { color: theme === 'dark' ? colors.primary : colors.textPlaceholder, fontFamily: fonts.bold },
                                        ]}
                                    >
                                        {isUrdu ? 'تاریک' : 'Dark'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                        {/* App Language Controls */}
                        <View style={styles.prefRow}>
                            <View style={styles.prefTextCol}>
                                <View style={styles.prefLabelRow}>
                                    <Ionicons name="globe-outline" size={18} color={colors.primary} />
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {isUrdu ? 'ایپ کی زبان (Language)' : 'App Language'}
                                    </Text>
                                </View>
                            </View>

                            <View style={[styles.themeSegmentContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                <TouchableOpacity
                                    style={[
                                        styles.themeSegment,
                                        language === 'en' && [styles.themeSegmentActive, { backgroundColor: colors.surface, borderColor: colors.border }],
                                    ]}
                                    onPress={() => handleToggleLanguage('en')}
                                    activeOpacity={0.8}
                                >
                                    <Text
                                        style={[
                                            styles.themeSegmentText,
                                            { color: language === 'en' ? colors.primary : colors.textPlaceholder, fontFamily: fonts.bold },
                                        ]}
                                    >
                                        English
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[
                                        styles.themeSegment,
                                        language === 'ur' && [styles.themeSegmentActive, { backgroundColor: colors.surface, borderColor: colors.border }],
                                    ]}
                                    onPress={() => handleToggleLanguage('ur')}
                                    activeOpacity={0.8}
                                >
                                    <Text
                                        style={[
                                            styles.themeSegmentText,
                                            { color: language === 'ur' ? colors.primary : colors.textPlaceholder, fontFamily: fonts.bold },
                                        ]}
                                    >
                                        اردو
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>

                    {/* =========================================================================
                        SECTION 2: PRAYER TIMINGS & LOCATION
                       ========================================================================= */}
                    <TouchableOpacity
                        style={[styles.accordionHeader, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        onPress={() => toggleSection('timings')}
                        activeOpacity={0.7}
                    >
                        <View style={styles.accordionHeaderLeft}>
                            <Ionicons name="compass-outline" size={19} color={colors.primary} />
                            <Text style={[styles.categoryHeaderTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16, lineHeight: 22 }]}>
                                {isUrdu ? 'اوقاتِ نماز اور مقام' : 'Prayer Timings & Location'}
                            </Text>
                        </View>
                        <Ionicons
                            name={expandedSections.timings ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={colors.secondaryText}
                        />
                    </TouchableOpacity>

                    {expandedSections.timings && (
                        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            {/* Calculation Method */}
                            <View style={styles.prefSectionCol}>
                                <View style={styles.prefLabelRow}>
                                    <Ionicons name="calculator-outline" size={18} color={colors.primary} />
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {isUrdu ? 'طریقۂ حساب (Calculation Method)' : 'Calculation Method'}
                                    </Text>
                                </View>
                                <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5, marginBottom: 8 }]}>
                                    {isUrdu ? 'مستند اداروں کے طریقہ ہائے کار برائے فجر و عشاء' : 'Standard Islamic jurisprudence calculation authorities'}
                                </Text>

                                <View style={styles.optionPillGrid}>
                                    {[
                                        { id: 'karachi', labelEn: 'Karachi (UIS)', labelUr: 'کراچی (جامعۃ العلوم)' },
                                        { id: 'makkah', labelEn: 'Umm al-Qura', labelUr: 'ام القریٰ (مکہ مکرمہ)' },
                                        { id: 'isna', labelEn: 'ISNA (N. America)', labelUr: 'اسنا (شمالی امریکہ)' },
                                        { id: 'mwl', labelEn: 'Muslim World League', labelUr: 'رابطہ عالم اسلامی' },
                                    ].map((opt) => (
                                        <TouchableOpacity
                                            key={opt.id}
                                            style={[
                                                styles.optionPill,
                                                { borderColor: colors.border, backgroundColor: colors.background },
                                                calcMethod === opt.id && [styles.optionPillActive, { borderColor: colors.primary, backgroundColor: colors.primaryLight }],
                                            ]}
                                            onPress={() => handleSelectCalcMethod(opt.id as any)}
                                            activeOpacity={0.7}
                                        >
                                            <Text
                                                style={[
                                                    styles.optionPillText,
                                                    { color: calcMethod === opt.id ? colors.primary : colors.text, fontFamily: calcMethod === opt.id ? fonts.bold : fonts.medium },
                                                    isUrdu && { fontSize: 13 },
                                                ]}
                                            >
                                                {isUrdu ? opt.labelUr : opt.labelEn}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Current City / Auto-Location Toggle */}
                            <View style={styles.prefRow}>
                                <View style={styles.prefTextCol}>
                                    <View style={styles.prefLabelRow}>
                                        <Ionicons name="location-outline" size={18} color={colors.primary} />
                                        <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'مقام اور شہر' : 'Current City / Location'}
                                        </Text>
                                    </View>
                                    <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                        {locationCity} • {autoLocation ? (isUrdu ? 'خودکار GPS فعال' : 'Auto GPS Enabled') : (isUrdu ? 'دستی تعین' : 'Manual')}
                                    </Text>
                                </View>

                                <TouchableOpacity
                                    style={[styles.smallPillBtn, { borderColor: colors.primary, backgroundColor: colors.primaryLight }]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        setTempCityInput(locationCity);
                                        setCityModalVisible(true);
                                    }}
                                    activeOpacity={0.7}
                                >
                                    <Text style={[styles.smallPillBtnText, { color: colors.primary, fontFamily: fonts.bold }, isUrdu && { fontSize: 12 }]}>
                                        {isUrdu ? 'تبدیل کریں' : 'Change'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <View style={[styles.prefRow, { marginTop: 6 }]}>
                                <View style={styles.prefTextCol}>
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 14 }]}>
                                        {isUrdu ? 'خودکار مقام کی تلاش (Auto-Location)' : 'Auto-Location (GPS)'}
                                    </Text>
                                </View>
                                <Switch
                                    value={autoLocation}
                                    onValueChange={handleToggleAutoLocation}
                                    trackColor={{ false: colors.border, true: colors.primaryLight }}
                                    thumbColor={autoLocation ? colors.primary : '#FFFFFF'}
                                />
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Asr Juristic Method */}
                            <View style={styles.prefSectionCol}>
                                <View style={styles.prefLabelRow}>
                                    <Ionicons name="time-outline" size={18} color={colors.primary} />
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {isUrdu ? 'نمازِ عصر کا فقہی طریقہ' : 'Asr Juristic Method'}
                                    </Text>
                                </View>
                                <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5, marginBottom: 8 }]}>
                                    {isUrdu ? 'حنفی (سایہ دو مثل) بمقابلہ شافعی، مالکی، حنبلی (سایہ ایک مثل)' : 'Hanafi (Shadow ratio 2:1) vs Shafi/Standard (1:1)'}
                                </Text>

                                <View style={[styles.themeSegmentContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                    <TouchableOpacity
                                        style={[
                                            styles.themeSegment,
                                            asrMethod === 'hanafi' && [styles.themeSegmentActive, { backgroundColor: colors.surface }],
                                        ]}
                                        onPress={() => handleSelectAsrMethod('hanafi')}
                                        activeOpacity={0.8}
                                    >
                                        <Text
                                            style={[
                                                styles.themeSegmentText,
                                                { color: asrMethod === 'hanafi' ? colors.primary : colors.textPlaceholder, fontFamily: fonts.bold },
                                                isUrdu && { fontSize: 14 },
                                            ]}
                                        >
                                            {isUrdu ? 'حنفی (Hanafi)' : 'Hanafi'}
                                        </Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[
                                            styles.themeSegment,
                                            asrMethod === 'shafii' && [styles.themeSegmentActive, { backgroundColor: colors.surface }],
                                        ]}
                                        onPress={() => handleSelectAsrMethod('shafii')}
                                        activeOpacity={0.8}
                                    >
                                        <Text
                                            style={[
                                                styles.themeSegmentText,
                                                { color: asrMethod === 'shafii' ? colors.primary : colors.textPlaceholder, fontFamily: fonts.bold },
                                                isUrdu && { fontSize: 14 },
                                            ]}
                                        >
                                            {isUrdu ? 'شافعی / معیاری' : 'Shafi / Standard'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    )}

                    {/* =========================================================================
                        SECTION 3: ALERTS & REMINDERS
                       ========================================================================= */}
                    <TouchableOpacity
                        style={[styles.accordionHeader, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        onPress={() => toggleSection('alerts')}
                        activeOpacity={0.7}
                    >
                        <View style={styles.accordionHeaderLeft}>
                            <Ionicons name="notifications-outline" size={19} color={colors.primary} />
                            <Text style={[styles.categoryHeaderTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16, lineHeight: 22 }]}>
                                {isUrdu ? 'اطلاعات اور یاد دہانیاں' : 'Alerts & Reminders'}
                            </Text>
                        </View>
                        <Ionicons
                            name={expandedSections.alerts ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={colors.secondaryText}
                        />
                    </TouchableOpacity>

                    {expandedSections.alerts && (
                        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            {/* Prayer Adhan / Beep / Mute Mode */}
                            <View style={styles.prefSectionCol}>
                                <View style={styles.prefLabelRow}>
                                    <Ionicons name="volume-high-outline" size={18} color={colors.primary} />
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {isUrdu ? 'نماز کی اذان و اطلاعات کا طریقہ' : 'Prayer Notification & Alert Mode'}
                                    </Text>
                                </View>
                                <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5, marginBottom: 12 }]}>
                                    {isUrdu
                                        ? 'منتخب کریں کہ ہر نماز پر آپ کو کس طرح مطلع کیا جائے'
                                        : 'Choose how you wish to be notified when prayer times arrive'}
                                </Text>

                                {/* 4 Global Alert Options */}
                                <View style={{ gap: 8, marginBottom: 14 }}>
                                    {[
                                        {
                                            id: 'adhan',
                                            titleEn: 'Adhan Sound',
                                            titleUr: 'اذان کی آواز',
                                            descEn: 'Audible call to prayer and notification banner',
                                            descUr: 'مکمل اذان اور نوٹیفکیشن بینر',
                                            icon: 'volume-high',
                                        },
                                        {
                                            id: 'tone',
                                            titleEn: 'Standard Notification Tone',
                                            titleUr: 'معیاری نوٹیفکیشن ٹون',
                                            descEn: 'Standard alert chime tone and notification banner',
                                            descUr: 'عام الارم ٹون اور نوٹیفکیشن',
                                            icon: 'musical-notes',
                                        },
                                        {
                                            id: 'silent',
                                            titleEn: 'Silent Banner',
                                            titleUr: 'خاموش بینر',
                                            descEn: 'Visual notification banner without sound',
                                            descUr: 'بغیر آواز صرف سکرین پر نوٹیفکیشن',
                                            icon: 'notifications-outline',
                                        },
                                        {
                                            id: 'off',
                                            titleEn: 'Off',
                                            titleUr: 'بند',
                                            descEn: 'Disable notifications for prayer times',
                                            descUr: 'نماز کے نوٹیفکیشن غیر فعال',
                                            icon: 'notifications-off-outline',
                                        },
                                    ].map((opt) => {
                                        const isSelected = prayerAlertMode === opt.id;
                                        return (
                                            <TouchableOpacity
                                                key={opt.id}
                                                style={[
                                                    styles.alertOptionCard,
                                                    {
                                                        backgroundColor: isSelected ? (isDark ? '#16291E' : '#E8F5EE') : colors.background,
                                                        borderColor: isSelected ? colors.primary : colors.border,
                                                    },
                                                ]}
                                                onPress={() => handleSelectAlertMode(opt.id as any)}
                                                activeOpacity={0.75}
                                            >
                                                <View style={styles.alertOptionLeft}>
                                                    <View
                                                        style={[
                                                            styles.alertOptionIconBox,
                                                            { backgroundColor: isSelected ? colors.primary : (isDark ? '#222' : '#E5E7EB') },
                                                        ]}
                                                    >
                                                        <Ionicons
                                                            name={opt.icon as any}
                                                            size={17}
                                                            color={isSelected ? '#FFFFFF' : colors.secondaryText}
                                                        />
                                                    </View>
                                                    <View style={{ flex: 1 }}>
                                                        <Text
                                                            style={[
                                                                styles.alertOptionTitle,
                                                                { color: colors.text, fontFamily: fonts.semiBold },
                                                                isUrdu && { fontSize: 14.5 },
                                                            ]}
                                                        >
                                                            {isUrdu ? opt.titleUr : opt.titleEn}
                                                        </Text>
                                                        <Text
                                                            style={[
                                                                styles.alertOptionDesc,
                                                                { color: colors.secondaryText, fontFamily: fonts.regular },
                                                                isUrdu && { fontSize: 12 },
                                                            ]}
                                                        >
                                                            {isUrdu ? opt.descUr : opt.descEn}
                                                        </Text>
                                                    </View>
                                                </View>
                                                <View
                                                    style={[
                                                        styles.radioCircle,
                                                        { borderColor: isSelected ? colors.primary : colors.border },
                                                    ]}
                                                >
                                                    {isSelected && <View style={[styles.radioDot, { backgroundColor: colors.primary }]} />}
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                {/* Per-Prayer Customization Header */}
                                <View style={styles.prefLabelRow}>
                                    <Ionicons name="options-outline" size={16} color={colors.primary} />
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, fontSize: 13.5, includeFontPadding: false }]}>
                                        {isUrdu ? 'انفرادی نماز کی تخصیص (ٹیپ کر کے تبدیل کریں)' : 'Individual Prayer Overrides (Tap to cycle)'}
                                    </Text>
                                </View>

                                {/* 5 Individual Prayers List */}
                                <View style={{ marginTop: 8, gap: 6 }}>
                                    {[
                                        { key: 'fajr', nameEn: 'Fajr', nameUr: 'فجر' },
                                        { key: 'dhuhr', nameEn: 'Dhuhr', nameUr: 'ظہر' },
                                        { key: 'asr', nameEn: 'Asr', nameUr: 'عصر' },
                                        { key: 'maghrib', nameEn: 'Maghrib', nameUr: 'مغرب' },
                                        { key: 'isha', nameEn: 'Isha', nameUr: 'عشاء' },
                                    ].map((p) => {
                                        const pMode = (perPrayerAlertModes[p.key] || prayerAlertMode) as 'adhan' | 'tone' | 'silent' | 'off';
                                        const modeLabelEn =
                                            pMode === 'adhan'
                                                ? 'Adhan Sound'
                                                : pMode === 'tone'
                                                ? 'Standard Tone'
                                                : pMode === 'silent'
                                                ? 'Silent Banner'
                                                : 'Off';
                                        const modeLabelUr =
                                            pMode === 'adhan'
                                                ? 'اذان'
                                                : pMode === 'tone'
                                                ? 'ٹون'
                                                : pMode === 'silent'
                                                ? 'خاموش بینر'
                                                : 'بند';
                                        const modeIcon =
                                            pMode === 'adhan'
                                                ? 'volume-high'
                                                : pMode === 'tone'
                                                ? 'musical-notes'
                                                : pMode === 'silent'
                                                ? 'notifications-outline'
                                                : 'notifications-off-outline';

                                        return (
                                            <TouchableOpacity
                                                key={p.key}
                                                style={[
                                                    styles.perPrayerRow,
                                                    { backgroundColor: colors.background, borderColor: colors.border },
                                                ]}
                                                onPress={() => handleCyclePrayerAlertMode(p.key)}
                                                activeOpacity={0.7}
                                            >
                                                <Text style={[styles.perPrayerName, { color: colors.text, fontFamily: fonts.medium }]}>
                                                    {isUrdu ? p.nameUr : p.nameEn}
                                                </Text>
                                                <View
                                                    style={[
                                                        styles.perPrayerBadge,
                                                        {
                                                            backgroundColor:
                                                                pMode === 'off'
                                                                    ? (isDark ? '#2A1B1B' : '#FEE2E2')
                                                                    : (isDark ? '#1C2E24' : '#E8F5EE'),
                                                            borderColor: pMode === 'off' ? '#EF4444' : colors.primary,
                                                        },
                                                    ]}
                                                >
                                                    <Ionicons
                                                        name={modeIcon as any}
                                                        size={13}
                                                        color={pMode === 'off' ? '#EF4444' : colors.primary}
                                                        style={{ marginRight: 4 }}
                                                    />
                                                    <Text
                                                        style={[
                                                            styles.perPrayerBadgeText,
                                                            { color: pMode === 'off' ? '#EF4444' : colors.primary, fontFamily: fonts.bold },
                                                        ]}
                                                    >
                                                        {isUrdu ? modeLabelUr : modeLabelEn}
                                                    </Text>
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Daily Report Check-in Time */}
                            <View style={styles.prefRow}>
                                <TouchableOpacity
                                    style={styles.prefTextCol}
                                    onPress={handleCycleCheckInTime}
                                    activeOpacity={0.7}
                                >
                                    <View style={styles.prefLabelRow}>
                                        <Ionicons name="newspaper-outline" size={18} color={colors.primary} />
                                        <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'روزانہ رپورٹ چیک اِن وقت' : 'Daily Report Check-in'}
                                        </Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                                        <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                            {isUrdu ? `ہر رات ${dailyCheckInTime} بجے جائزہ` : `Nightly review at ${dailyCheckInTime}`}
                                        </Text>
                                        <View style={{ backgroundColor: isDark ? '#143323' : '#E8F5E9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: colors.primary }}>
                                            <Text style={{ fontSize: 10, color: colors.primary, fontFamily: fonts.semiBold }}>
                                                {isUrdu ? 'تبدیل کریں' : 'Change time'}
                                            </Text>
                                        </View>
                                    </View>
                                </TouchableOpacity>

                                <Switch
                                    value={dailyCheckInEnabled}
                                    onValueChange={handleToggleDailyCheckIn}
                                    trackColor={{ false: colors.border, true: colors.primaryLight }}
                                    thumbColor={dailyCheckInEnabled ? colors.primary : '#FFFFFF'}
                                />
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Morning Azkar 05:30 AM */}
                            <View style={styles.prefRow}>
                                <View style={styles.prefTextCol}>
                                    <View style={styles.prefLabelRow}>
                                        <Ionicons name="sunny-outline" size={18} color={colors.primary} />
                                        <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'صبح کے اذکار کا الارم' : 'Morning Azkar Reminder'}
                                        </Text>
                                    </View>
                                    <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                        {isUrdu ? 'روزانہ صبح 05:30 بجے (فجر کے بعد)' : 'Daily at 05:30 AM (Fajr + 30 mins)'}
                                    </Text>
                                </View>

                                <Switch
                                    value={morningReminder}
                                    onValueChange={(val) => handleToggleReminderItem('morning_azkar', val)}
                                    trackColor={{ false: colors.border, true: colors.primaryLight }}
                                    thumbColor={morningReminder ? colors.primary : '#FFFFFF'}
                                />
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Friday Kahf Reminder */}
                            <View style={styles.prefRow}>
                                <View style={styles.prefTextCol}>
                                    <View style={styles.prefLabelRow}>
                                        <Ionicons name="calendar-outline" size={18} color={colors.primary} />
                                        <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'جمعہ: سورۃ الکہف کی یاد دہانی' : 'Friday Surah Al-Kahf Alert'}
                                        </Text>
                                    </View>
                                    <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                        {isUrdu ? 'ہر جمعہ صبح 08:30 بجے بابرکت تلاوت کا الارم' : 'Recurring weekly Friday morning alert at 08:30 AM'}
                                    </Text>
                                </View>

                                <Switch
                                    value={fridayReminder}
                                    onValueChange={handleToggleFridayKahf}
                                    trackColor={{ false: colors.border, true: colors.primaryLight }}
                                    thumbColor={fridayReminder ? colors.primary : '#FFFFFF'}
                                />
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Full Notification Center Shortcut */}
                            <TouchableOpacity
                                style={styles.prefActionRow}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('Notification');
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={styles.rowLeft}>
                                    <Ionicons name="notifications-circle-outline" size={20} color={colors.primary} />
                                    <View>
                                        <Text style={[styles.prefActionLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'اطلاعات کا مکمل سینٹر' : 'Notification Center & Custom Alerts'}
                                        </Text>
                                        <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                            {isUrdu ? 'تمام اطلاعات کی تاریخ اور ذاتی اوقات' : 'View notification logs and configure custom reminders'}
                                        </Text>
                                    </View>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={colors.textPlaceholder} />
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* =========================================================================
                        SECTION 4: QURAN & TYPOGRAPHY PREFERENCES
                       ========================================================================= */}
                    <TouchableOpacity
                        style={[styles.accordionHeader, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        onPress={() => toggleSection('quran')}
                        activeOpacity={0.7}
                    >
                        <View style={styles.accordionHeaderLeft}>
                            <Ionicons name="book-outline" size={19} color={colors.primary} />
                            <Text style={[styles.categoryHeaderTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16, lineHeight: 22 }]}>
                                {isUrdu ? 'قرآن اور رسم الخط' : 'Quran & Typography Preferences'}
                            </Text>
                        </View>
                        <Ionicons
                            name={expandedSections.quran ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={colors.secondaryText}
                        />
                    </TouchableOpacity>

                    {expandedSections.quran && (
                        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            {/* Fonts & Size Settings Link */}
                            <TouchableOpacity
                                style={[styles.fontsSettingsBtn, { backgroundColor: colors.background, borderColor: colors.primary }]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('FontsAndSize');
                                }}
                                activeOpacity={0.8}
                            >
                                <View style={styles.rowLeft}>
                                    <View style={[styles.fontsIconWrap, { backgroundColor: colors.primaryLight }]}>
                                        <Ionicons name="text-outline" size={20} color={colors.primary} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.fontsSettingsTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'فونٹس اور سائز کی تفصیلی سیٹنگز' : 'Fonts & Size Customization'}
                                        </Text>
                                        <Text style={[styles.fontsSettingsSub, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]}>
                                            {isUrdu ? 'عربی و اردو فونٹس، سائز سلائیڈر اور رنگ' : 'Arabic & Urdu curated fonts, size sliders, and color theme'}
                                        </Text>
                                    </View>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={colors.primary} />
                            </TouchableOpacity>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Quran Arabic Script Selection */}
                            <View style={styles.prefSectionCol}>
                                <View style={styles.prefLabelRow}>
                                    <Ionicons name="reader-outline" size={18} color={colors.primary} />
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {isUrdu ? 'قرآنی رسم الخط (Arabic Script)' : 'Quran Arabic Script'}
                                    </Text>
                                </View>
                                <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5, marginBottom: 8 }]}>
                                    {isUrdu ? 'پاک و ہند رسم الخط (16-Line) یا عثمانی مصحف مدینہ' : 'Indo-Pak 16-line style or Madinah Uthmani script'}
                                </Text>

                                <View style={[styles.themeSegmentContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                    <TouchableOpacity
                                        style={[
                                            styles.themeSegment,
                                            arabicScript === 'indopak' && [styles.themeSegmentActive, { backgroundColor: colors.surface }],
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setArabicScript('indopak');
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        <Text
                                            style={[
                                                styles.themeSegmentText,
                                                { color: arabicScript === 'indopak' ? colors.primary : colors.textPlaceholder, fontFamily: fonts.bold },
                                                isUrdu && { fontSize: 14 },
                                            ]}
                                        >
                                            {isUrdu ? 'پاک و ہند (Indo-Pak)' : 'Indo-Pak (Madani)'}
                                        </Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[
                                            styles.themeSegment,
                                            arabicScript === 'madani' && [styles.themeSegmentActive, { backgroundColor: colors.surface }],
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setArabicScript('madani');
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        <Text
                                            style={[
                                                styles.themeSegmentText,
                                                { color: arabicScript === 'madani' ? colors.primary : colors.textPlaceholder, fontFamily: fonts.bold },
                                                isUrdu && { fontSize: 14 },
                                            ]}
                                        >
                                            {isUrdu ? 'عثمانی (Uthmani)' : 'Madinah Uthmani'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Urdu Translation Selection */}
                            <View style={styles.prefSectionCol}>
                                <View style={styles.prefLabelRow}>
                                    <Ionicons name="language-outline" size={18} color={colors.primary} />
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {isUrdu ? 'اردو ترجمہ (Urdu Translation)' : 'Urdu Translation Selection'}
                                    </Text>
                                </View>

                                <View style={{ gap: 8, marginTop: 8 }}>
                                    {[
                                        { id: 'jalandhari', nameUr: 'مولانا فتح محمد جالندھری', nameEn: 'Fateh Muhammad Jalandhari' },
                                        { id: 'kanzuliman', nameUr: 'کنز الایمان (امام احمد رضا خان)', nameEn: 'Kanzul Iman (Ahmad Raza Khan)' },
                                    ].map((ed) => (
                                        <TouchableOpacity
                                            key={ed.id}
                                            style={[
                                                styles.editionCard,
                                                { borderColor: colors.border, backgroundColor: colors.background },
                                                urduEdition === ed.id && [styles.editionCardActive, { borderColor: colors.primary, backgroundColor: colors.primaryLight }],
                                            ]}
                                            onPress={() => handleSelectTranslationEdition(ed.id as any)}
                                            activeOpacity={0.8}
                                        >
                                            <View style={styles.rowLeft}>
                                                <Ionicons
                                                    name={urduEdition === ed.id ? 'radio-button-on' : 'radio-button-off'}
                                                    size={18}
                                                    color={urduEdition === ed.id ? colors.primary : colors.textPlaceholder}
                                                />
                                                <Text
                                                    style={[
                                                        styles.editionTitle,
                                                        { color: urduEdition === ed.id ? colors.primary : colors.text, fontFamily: urduEdition === ed.id ? fonts.bold : fonts.medium },
                                                        isUrdu && { fontSize: 14 },
                                                    ]}
                                                >
                                                    {isUrdu ? ed.nameUr : ed.nameEn}
                                                </Text>
                                            </View>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Live Preview Ayat */}
                            <View style={[styles.arabicLivePreviewBox, { backgroundColor: isDark ? '#16221D' : '#F4F9F5', borderColor: colors.primary }]}>
                                <Text
                                    style={[
                                        styles.arabicLivePreviewText,
                                        getArabicStyle(),
                                        { color: colors.primary, textAlign: 'center' },
                                    ]}
                                >
                                    رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ
                                </Text>
                                <Text
                                    style={[
                                        styles.previewTranslationText,
                                        { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false },
                                        isUrdu && getUrduStyle({ isMultiLine: true, tightPadding: true }),
                                        isUrdu && { color: colors.secondaryText, textAlign: 'center' },
                                    ]}
                                >
                                    {isUrdu
                                        ? (urduEdition === 'kanzuliman'
                                            ? 'اے ہمارے رب! ہمیں دنیا میں بھلائی دے اور آخرت میں بھلائی دے اور ہمیں دوزخ کے عذاب سے بچا۔'
                                            : 'اے ہمارے رب! ہمیں دنیا میں بھی بھلائی عطا فرما اور آخرت میں بھی بھلائی عطا فرما اور ہمیں آگ کے عذاب سے بچا۔')
                                        : '"Our Lord, give us in this world that which is good and in the Hereafter that which is good and protect us from the punishment of the Fire."'}
                                </Text>
                            </View>
                        </View>
                    )}

                    {/* =========================================================================
                        SECTION 5: TASBEEH & AUDIO PREFERENCES
                       ========================================================================= */}
                    <TouchableOpacity
                        style={[styles.accordionHeader, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        onPress={() => toggleSection('tasbeeh')}
                        activeOpacity={0.7}
                    >
                        <View style={styles.accordionHeaderLeft}>
                            <TasbeehIcon size={19} color={colors.primary} />
                            <Text style={[styles.categoryHeaderTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16, lineHeight: 22 }]}>
                                {isUrdu ? 'تسبیح اور صوتی ترجیحات' : 'Tasbeeh & Audio Preferences'}
                            </Text>
                        </View>
                        <Ionicons
                            name={expandedSections.tasbeeh ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={colors.secondaryText}
                        />
                    </TouchableOpacity>

                    {expandedSections.tasbeeh && (
                        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            {/* Tap Sound Type Preset */}
                            <View style={styles.prefSectionCol}>
                                <View style={styles.prefLabelRow}>
                                    <Ionicons name="musical-notes-outline" size={18} color={colors.primary} />
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                        {isUrdu ? 'تسبیح کی صوتی آواز (Tap Sound Type)' : 'Tap Sound Type'}
                                    </Text>
                                </View>
                                <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5, marginBottom: 8 }]}>
                                    {isUrdu ? 'دانے گرنے کی فطری آواز، نرم کلک یا ارتعاش' : 'Choose natural bead sound, soft tap, or subtle vibration'}
                                </Text>

                                <View style={styles.optionPillGrid}>
                                    {[
                                        { id: 'wood', labelEn: 'Wood Bead', labelUr: 'لکڑی کے دانے' },
                                        { id: 'soft', labelEn: 'Soft Tap', labelUr: 'نرم کلک' },
                                        { id: 'haptic', labelEn: 'Subtle Vibration', labelUr: 'ہلکا ارتعاش' },
                                    ].map((snd) => (
                                        <TouchableOpacity
                                            key={snd.id}
                                            style={[
                                                styles.optionPill,
                                                { borderColor: colors.border, backgroundColor: colors.background },
                                                soundPreset === snd.id && [styles.optionPillActive, { borderColor: colors.primary, backgroundColor: colors.primaryLight }],
                                            ]}
                                            onPress={() => handleSelectSoundPreset(snd.id as any)}
                                            activeOpacity={0.7}
                                        >
                                            <Text
                                                style={[
                                                    styles.optionPillText,
                                                    { color: soundPreset === snd.id ? colors.primary : colors.text, fontFamily: soundPreset === snd.id ? fonts.bold : fonts.medium },
                                                    isUrdu && { fontSize: 13 },
                                                ]}
                                            >
                                                {isUrdu ? snd.labelUr : snd.labelEn}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Audio Volume Controls */}
                            <View style={styles.prefRow}>
                                <View style={styles.prefTextCol}>
                                    <View style={styles.prefLabelRow}>
                                        <Ionicons name="volume-medium-outline" size={18} color={colors.primary} />
                                        <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'آواز کی شدت (Audio Volume)' : 'Audio Volume'}
                                        </Text>
                                    </View>
                                    <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                        {soundEnabled ? `${audioVolume}%` : (isUrdu ? 'خاموش (Muted)' : 'Muted')}
                                    </Text>
                                </View>

                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <TouchableOpacity
                                        style={[styles.volumeStepBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
                                        onPress={() => handleVolumeStep(-20)}
                                        disabled={!soundEnabled || audioVolume <= 0}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons name="remove" size={16} color={soundEnabled ? colors.text : colors.textPlaceholder} />
                                    </TouchableOpacity>
                                    <Text style={[styles.volumeText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                        {soundEnabled ? `${audioVolume}%` : '0%'}
                                    </Text>
                                    <TouchableOpacity
                                        style={[styles.volumeStepBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
                                        onPress={() => handleVolumeStep(20)}
                                        disabled={!soundEnabled || audioVolume >= 100}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons name="add" size={16} color={soundEnabled ? colors.text : colors.textPlaceholder} />
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {/* Tap Sound Enable/Mute Toggle */}
                            <View style={[styles.prefRow, { marginTop: 6 }]}>
                                <View style={styles.prefTextCol}>
                                    <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 14 }]}>
                                        {isUrdu ? 'تسبیح کی آواز (Enable Sound)' : 'Enable Tap Sound'}
                                    </Text>
                                </View>
                                <Switch
                                    value={soundEnabled}
                                    onValueChange={handleToggleSound}
                                    trackColor={{ false: colors.border, true: colors.primaryLight }}
                                    thumbColor={soundEnabled ? colors.primary : '#FFFFFF'}
                                />
                            </View>

                            <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                            {/* Subtle Haptic Vibration Toggle */}
                            <View style={styles.prefRow}>
                                <View style={styles.prefTextCol}>
                                    <View style={styles.prefLabelRow}>
                                        <Ionicons name="phone-portrait-outline" size={18} color={colors.primary} />
                                        <Text style={[styles.prefLabel, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'ہلکی وائبریشن (Haptic Feedback)' : 'Subtle Vibration (Haptics)'}
                                        </Text>
                                    </View>
                                    <Text style={[styles.prefSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                        {isUrdu ? 'تسبیح اور بٹن دبانے پر لطیف ارتعاش' : 'Gentle physical feedback on bead tap'}
                                    </Text>
                                </View>

                                <Switch
                                    value={hapticsEnabled}
                                    onValueChange={handleToggleHaptics}
                                    trackColor={{ false: colors.border, true: colors.primaryLight }}
                                    thumbColor={hapticsEnabled ? colors.primary : '#FFFFFF'}
                                />
                            </View>
                        </View>
                    )}

                    {/* =========================================================================
                        SECTION 6: APP INFO & COMMUNITY
                       ========================================================================= */}
                    <TouchableOpacity
                        style={[styles.accordionHeader, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        onPress={() => toggleSection('about')}
                        activeOpacity={0.7}
                    >
                        <View style={styles.accordionHeaderLeft}>
                            <Ionicons name="information-circle-outline" size={19} color={colors.primary} />
                            <Text style={[styles.categoryHeaderTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16, lineHeight: 22 }]}>
                                {isUrdu ? 'معلومات اور کمیونٹی' : 'App Info & Community'}
                            </Text>
                        </View>
                        <Ionicons
                            name={expandedSections.about ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={colors.secondaryText}
                        />
                    </TouchableOpacity>

                    {expandedSections.about && (
                        <>
                            {/* App Walkthrough Guide */}
                            <TouchableOpacity
                                style={[styles.interactiveRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    navigation.navigate('Tracker', { startWalkthrough: true });
                                }}
                                activeOpacity={0.8}
                            >
                                <View style={styles.rowLeft}>
                                    <Ionicons name="help-circle-outline" size={20} color={colors.primary} />
                                    <View>
                                        <Text style={[styles.rowText, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'ایپ کا تعارف اور رہنمائی' : 'App Walkthrough Guide'}
                                        </Text>
                                        <Text style={[styles.rowSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                            {isUrdu ? 'نمازوں کا سراغ، قضا ریکوری اور خصوصیات کا تعارف' : 'Learn how to track prayers, recover Qaza, and reflect'}
                                        </Text>
                                    </View>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={colors.textPlaceholder} />
                            </TouchableOpacity>

                            {/* Contributor & Developer Info */}
                            <TouchableOpacity
                                style={[styles.interactiveRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    setContributorModalVisible(true);
                                }}
                                activeOpacity={0.8}
                            >
                                <View style={styles.rowLeft}>
                                    <Ionicons name="code-slash-outline" size={20} color={colors.primary} />
                                    <View>
                                        <Text style={[styles.rowText, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'تعاون کنندگان اور ڈویلپرز' : 'Contributor & Developer Info'}
                                        </Text>
                                        <Text style={[styles.rowSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                            {isUrdu ? 'اوپن سورس کمیونٹی اور مستند تحقیق' : 'Islamic scholarship verification & development team'}
                                        </Text>
                                    </View>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={colors.textPlaceholder} />
                            </TouchableOpacity>

                            {/* Privacy Policy & Terms */}
                            <TouchableOpacity
                                style={[styles.interactiveRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    Alert.alert(
                                        isUrdu ? 'رازداری اور ڈیٹا کا تحفظ' : 'Privacy & Data Protection',
                                        isUrdu
                                            ? 'مائی دین ڈائری آپ کی عبادات، اذکار اور ذاتی ڈائری کو مکمل محفوظ رکھتی ہے۔ ڈیٹا صرف آپ کے آلے اور کلاؤڈ اکاؤنٹ تک محدود رہتا ہے۔'
                                            : 'My Deen Diary preserves your daily prayers, reflections, and azkar securely. Your information is private and strictly tied to your account.',
                                        [{ text: isUrdu ? 'سمجھ آ گئی' : 'Understood' }]
                                    );
                                }}
                                activeOpacity={0.8}
                            >
                                <View style={styles.rowLeft}>
                                    <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
                                    <View>
                                        <Text style={[styles.rowText, { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {isUrdu ? 'رازداری اور ڈیٹا کا تحفظ' : 'Privacy & Local Storage'}
                                        </Text>
                                        <Text style={[styles.rowSubtext, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 12.5 }]}>
                                            {isUrdu ? 'ڈیٹا پالیسی اور نجی معلومات کا تحفظ' : 'Offline storage and safe cloud synchronization'}
                                        </Text>
                                    </View>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={colors.textPlaceholder} />
                            </TouchableOpacity>

                            {/* App Version Info */}
                            <View style={[styles.versionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <Ionicons name="hardware-chip-outline" size={18} color={colors.secondaryText} style={{ marginRight: 8 }} />
                                <Text style={[styles.versionText, { color: colors.secondaryText, fontFamily: fonts.medium, includeFontPadding: false }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu ? 'مائی دین ڈائری ورژن ۱.۰.۰ (تازہ ترین)' : 'My Deen Diary v1.0.0 (Build 2026.11)'}
                                </Text>
                            </View>

                            {/* Isolated Account Actions Section at the Very Bottom */}
                            <View style={[styles.accountSafetySection, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <View style={styles.accountSafetyHeader}>
                                    <Ionicons name="shield-outline" size={16} color={colors.secondaryText} style={{ marginRight: 6 }} />
                                    <Text style={[styles.accountSafetyTitle, { color: colors.secondaryText, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 13.5 }]}>
                                        {isUrdu ? 'اکاؤنٹ کے اقدامات' : 'Account Actions'}
                                    </Text>
                                </View>

                                {/* Replay Onboarding Test Helper Button */}
                                <TouchableOpacity
                                    style={[
                                        styles.outlineActionButton,
                                        { borderColor: colors.borderLight, backgroundColor: colors.background, marginBottom: 10 },
                                    ]}
                                    onPress={handleResetOnboarding}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="compass-outline" size={16} color={colors.primary} style={{ marginRight: 8 }} />
                                    <Text style={[styles.outlineActionText, { color: colors.primary, fontFamily: fonts.medium }, isUrdu && { fontSize: 14.5 }]}>
                                        {isUrdu ? 'ایپ کا تعارف دیکھیں' : 'View App Intro'}
                                    </Text>
                                </TouchableOpacity>

                                {/* Sign Out Outline Button */}
                                <TouchableOpacity
                                    style={[styles.outlineActionButton, { borderColor: colors.borderLight, backgroundColor: colors.background }]}
                                    onPress={handleSignOut}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="log-out-outline" size={16} color={colors.text} style={{ marginRight: 8 }} />
                                    <Text style={[styles.outlineActionText, { color: colors.text, fontFamily: fonts.medium }, isUrdu && { fontSize: 14.5 }]}>
                                        {t('signOut')}
                                    </Text>
                                </TouchableOpacity>

                                {/* Permanent Account Deletion Outline Button (Minimal subtle dark red outline text) */}
                                <TouchableOpacity
                                    style={[
                                        styles.outlineActionButton,
                                        {
                                            borderColor: isDark ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.3)',
                                            backgroundColor: 'transparent',
                                            marginTop: 10,
                                        },
                                    ]}
                                    onPress={handleDeleteAccount}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="trash-outline" size={16} color={isDark ? '#F87171' : '#DC2626'} style={{ marginRight: 8 }} />
                                    <Text
                                        style={[
                                            styles.outlineActionText,
                                            { color: isDark ? '#F87171' : '#DC2626', fontFamily: fonts.medium },
                                            isUrdu && { fontSize: 14.5 },
                                        ]}
                                    >
                                        {isUrdu ? 'اکاؤنٹ مستقل حذف کریں' : 'Delete Account Permanently'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </ScrollView>

                {/* =========================================================================
                    PHOTO OPTIONS MODAL (Standardized Bottom Sheet)
                   ========================================================================= */}
                <Modal
                    visible={photoActionModalVisible}
                    animationType="slide"
                    transparent={true}
                    onRequestClose={() => setPhotoActionModalVisible(false)}
                >
                    <TouchableOpacity
                        style={styles.actionSheetOverlay}
                        activeOpacity={1}
                        onPress={() => setPhotoActionModalVisible(false)}
                    >
                        <TouchableOpacity
                            activeOpacity={1}
                            style={[styles.actionSheetContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        >
                            {/* Centered Grab Handle Bar */}
                            <View style={[styles.sheetGrabHandle, { backgroundColor: isDark ? '#4B5563' : '#D1D5DB' }]} />

                            <View style={styles.sheetHeaderRow}>
                                <Text
                                    style={[
                                        styles.actionSheetTitle,
                                        { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false },
                                        isUrdu && { fontSize: 18, lineHeight: 26 },
                                    ]}
                                >
                                    {isUrdu ? 'پروفائل تصویر' : 'Profile Photo'}
                                </Text>
                                <TouchableOpacity onPress={() => setPhotoActionModalVisible(false)} style={styles.sheetCloseBtn}>
                                    <Ionicons name="close" size={22} color={colors.secondaryText} />
                                </TouchableOpacity>
                            </View>

                            <TouchableOpacity
                                style={[styles.actionSheetOption, { borderBottomColor: colors.borderLight }]}
                                onPress={handleSelectNewPhoto}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.actionSheetIconWrapper, { backgroundColor: colors.primaryLight }]}>
                                    <Ionicons name="image-outline" size={20} color={colors.primary} />
                                </View>
                                <Text
                                    style={[
                                        styles.actionSheetOptionText,
                                        { color: colors.text, fontFamily: fonts.semiBold, includeFontPadding: false },
                                        isUrdu && { fontSize: 16 },
                                    ]}
                                >
                                    {isUrdu ? 'نئی تصویر منتخب کریں' : 'Choose New Photo'}
                                </Text>
                            </TouchableOpacity>

                            {Boolean(profileImage) && (
                                <TouchableOpacity
                                    style={[styles.actionSheetOption, { borderBottomColor: colors.borderLight }]}
                                    onPress={handleRemovePhoto}
                                    activeOpacity={0.7}
                                >
                                    <View
                                        style={[
                                            styles.actionSheetIconWrapper,
                                            { backgroundColor: isDark ? 'rgba(220, 38, 38, 0.15)' : '#FEE2E2' },
                                        ]}
                                    >
                                        <Ionicons name="trash-outline" size={20} color="#DC2626" />
                                    </View>
                                    <Text
                                        style={[
                                            styles.actionSheetOptionText,
                                            { color: '#DC2626', fontFamily: fonts.semiBold, includeFontPadding: false },
                                            isUrdu && { fontSize: 16 },
                                        ]}
                                    >
                                        {isUrdu ? 'تصویر ہٹائیں' : 'Remove Photo'}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </TouchableOpacity>
                    </TouchableOpacity>
                </Modal>

                {/* =========================================================================
                    EDIT PROFILE DETAILS MODAL (Standardized Bottom Sheet)
                   ========================================================================= */}
                <Modal
                    visible={editProfileModalVisible}
                    animationType="slide"
                    transparent={true}
                    onRequestClose={() => setEditProfileModalVisible(false)}
                >
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                        style={styles.actionSheetOverlay}
                    >
                        <View style={[styles.actionSheetContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            {/* Centered Grab Handle Bar */}
                            <View style={[styles.sheetGrabHandle, { backgroundColor: isDark ? '#4B5563' : '#D1D5DB' }]} />

                            <View style={styles.sheetHeaderRow}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Ionicons name="person-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                                    <Text
                                        style={[
                                            styles.actionSheetTitle,
                                            { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false },
                                            isUrdu && { fontSize: 18 },
                                        ]}
                                    >
                                        {isUrdu ? 'پروفائل تفصیلات میں ترمیم' : 'Edit Profile Details'}
                                    </Text>
                                </View>
                                <TouchableOpacity onPress={() => setEditProfileModalVisible(false)} style={styles.sheetCloseBtn}>
                                    <Ionicons name="close" size={22} color={colors.secondaryText} />
                                </TouchableOpacity>
                            </View>

                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.bold, marginTop: 6 }]}>
                                {t('fullName')}
                            </Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, fontFamily: fonts.medium }]}
                                value={name}
                                onChangeText={setName}
                                placeholder="Enter name"
                                placeholderTextColor={colors.textPlaceholder}
                            />

                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.bold }]}>
                                {t('emailAddress')}
                            </Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, fontFamily: fonts.medium }]}
                                value={email}
                                onChangeText={setEmail}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                placeholder="Enter email"
                                placeholderTextColor={colors.textPlaceholder}
                            />

                            <TouchableOpacity
                                style={[styles.updateBtn, { backgroundColor: colors.primary, marginTop: 4 }]}
                                onPress={handleUpdateProfile}
                                disabled={loading}
                                activeOpacity={0.85}
                            >
                                {loading ? (
                                    <ActivityIndicator color="#FFFFFF" />
                                ) : (
                                    <Text style={[styles.updateBtnText, { fontFamily: fonts.bold }]}>
                                        {t('saveChanges')}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </KeyboardAvoidingView>
                </Modal>

                {/* Photo Preview Modal */}
                <Modal visible={imagePreviewModal} animationType="fade" transparent={true}>
                    <View style={styles.photoModalOverlay}>
                        <View style={[styles.photoModalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <Text style={[styles.photoModalTitle, { color: colors.primary, fontFamily: fonts.bold }]}>
                                {isUrdu ? 'پروفائل تصویر پیش منظر' : 'Profile Picture Preview'}
                            </Text>
                            <Text style={[styles.photoModalSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {isUrdu ? 'تصویر کا حتمی پیش منظر دیکھ کر محفوظ کریں' : 'Confirm how your selected picture will look'}
                            </Text>

                            {tempSelectedImage && (
                                <Image source={{ uri: tempSelectedImage }} style={[styles.previewImageRound, { borderColor: colors.primary }]} />
                            )}

                            <View style={styles.photoModalActionRow}>
                                <TouchableOpacity
                                    style={[styles.cancelPhotoBtn, { backgroundColor: colors.background }]}
                                    onPress={() => {
                                        setImagePreviewModal(false);
                                        setTempSelectedImage(null);
                                    }}
                                >
                                    <Text style={[styles.cancelPhotoBtnText, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                        {t('cancel')}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity style={[styles.applyPhotoBtn, { backgroundColor: colors.primary }]} onPress={handleApplyPhoto}>
                                    <Ionicons
                                        name="checkmark-circle-outline"
                                        size={18}
                                        color="#FFFFFF"
                                        style={{ marginRight: 6 }}
                                    />
                                    <Text style={[styles.applyPhotoBtnText, { fontFamily: fonts.bold }]}>
                                        {isUrdu ? 'تصویر محفوظ کریں' : 'Apply & Save'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>

                {/* Monthly History Modal */}
                <Modal visible={historyModalVisible} animationType="slide" transparent={false}>
                    <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: colors.primary, fontFamily: fonts.bold }]}>
                                {t('monthlyMatrixTitle')}
                            </Text>
                            <TouchableOpacity onPress={() => setHistoryModalVisible(false)}>
                                <Ionicons name="close-circle" size={28} color={colors.textPlaceholder} />
                            </TouchableOpacity>
                        </View>

                        <View style={[styles.pickerSection, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <Text style={[styles.pickerLabel, { color: colors.text, fontFamily: fonts.bold }]}>
                                {isUrdu ? 'سال منتخب کریں:' : 'Select Year:'}
                            </Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillRow}>
                                {years.map((y) => (
                                    <TouchableOpacity
                                        key={y}
                                        style={[
                                            styles.yearPill,
                                            { backgroundColor: colors.background, borderColor: colors.border },
                                            selectedYear === y && { backgroundColor: colors.primary, borderColor: colors.primary },
                                        ]}
                                        onPress={() => setSelectedYear(y)}
                                    >
                                        <Text
                                            style={[
                                                styles.pillText,
                                                { color: selectedYear === y ? '#FFFFFF' : colors.text, fontFamily: fonts.semiBold },
                                            ]}
                                        >
                                            {y}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            <Text style={[styles.pickerLabel, { color: colors.text, fontFamily: fonts.bold, marginTop: 8 }]}>
                                {isUrdu ? 'مہینہ منتخب کریں:' : 'Select Month:'}
                            </Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillRow}>
                                {months.map((m, idx) => (
                                    <TouchableOpacity
                                        key={m}
                                        style={[
                                            styles.monthPill,
                                            { backgroundColor: colors.background, borderColor: colors.border },
                                            selectedMonth === idx && { backgroundColor: colors.primary, borderColor: colors.primary },
                                        ]}
                                        onPress={() => setSelectedMonth(idx)}
                                    >
                                        <Text
                                            style={[
                                                styles.pillText,
                                                { color: selectedMonth === idx ? '#FFFFFF' : colors.text, fontFamily: fonts.semiBold },
                                            ]}
                                        >
                                            {m}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>

                        <Text style={[styles.previewTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                            {months[selectedMonth]} {selectedYear} ({daysCount} {isUrdu ? 'ایام' : 'Days'})
                        </Text>

                        {fetchingHistory ? (
                            <View style={styles.loaderArea}>
                                <ActivityIndicator size="large" color={colors.primary} />
                            </View>
                        ) : (
                            <View style={[styles.gridContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                                    <View>
                                        <View style={[styles.tableHeaderRow, { backgroundColor: colors.primary }]}>
                                            <View style={styles.habitHeaderCell}>
                                                <Text style={[styles.headerCellText, { fontFamily: fonts.bold }]}>
                                                    {isUrdu ? 'نماز / معمول' : 'HABIT / SALAH'}
                                                </Text>
                                            </View>
                                            {daysInMonth.map((d) => (
                                                <View key={d} style={styles.dayHeaderCell}>
                                                    <Text style={[styles.dayText, { color: colors.gold, fontFamily: fonts.bold }]}>{d}</Text>
                                                </View>
                                            ))}
                                        </View>

                                        <ScrollView showsVerticalScrollIndicator={false}>
                                            {historyHabits.map((habit) => (
                                                <View key={habit.id} style={[styles.tableBodyRow, { borderBottomColor: colors.border }]}>
                                                    <View style={[styles.habitBodyCell, { borderRightColor: colors.border, backgroundColor: colors.surface }]}>
                                                        <Text style={[styles.habitNameText, { color: colors.text, fontFamily: fonts.bold }]} numberOfLines={1}>
                                                            {habit.name}
                                                        </Text>
                                                    </View>
                                                    {daysInMonth.map((d) => (
                                                        <View key={d} style={[styles.matrixCell, { borderRightColor: colors.border, backgroundColor: colors.surface }]}>
                                                            {historyMatrix[`${habit.id}_${d}`] && (
                                                                <Ionicons
                                                                    name="checkmark"
                                                                    size={14}
                                                                    color={colors.primary}
                                                                />
                                                            )}
                                                        </View>
                                                    ))}
                                                </View>
                                            ))}
                                        </ScrollView>
                                    </View>
                                </ScrollView>
                            </View>
                        )}

                        <View style={styles.modalActionRow}>
                            <TouchableOpacity
                                style={[styles.exportBtn, { backgroundColor: colors.primary }]}
                                onPress={handleExportMonthlyPDF}
                                disabled={generatingReport}
                            >
                                {generatingReport ? (
                                    <ActivityIndicator color="#FFFFFF" />
                                ) : (
                                    <>
                                        <Ionicons
                                            name="share-social-outline"
                                            size={20}
                                            color="#FFFFFF"
                                            style={{ marginRight: 8 }}
                                        />
                                        <Text style={[styles.exportBtnText, { fontFamily: fonts.bold }]}>
                                            {t('exportPdf')}
                                        </Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </SafeAreaView>
                </Modal>

                {/* Security & Password Modal */}
                <Modal
                    visible={securityModalVisible}
                    animationType="slide"
                    transparent={true}
                    onRequestClose={() => setSecurityModalVisible(false)}
                >
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                        style={styles.actionSheetOverlay}
                    >
                        <View style={[styles.actionSheetContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={[styles.sheetGrabHandle, { backgroundColor: isDark ? '#4B5563' : '#D1D5DB' }]} />

                            <View style={styles.sheetHeaderRow}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                                    <Text
                                        style={[
                                            styles.actionSheetTitle,
                                            { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false },
                                            isUrdu && { fontSize: 18 },
                                        ]}
                                    >
                                        {isUrdu ? 'سیکیورٹی اور پاس ورڈ' : 'Security & Password'}
                                    </Text>
                                </View>
                                <TouchableOpacity onPress={() => setSecurityModalVisible(false)} style={styles.sheetCloseBtn}>
                                    <Ionicons name="close" size={22} color={colors.secondaryText} />
                                </TouchableOpacity>
                            </View>

                            {passwordError ? (
                                <Text style={[styles.errorNotice, { color: '#EF4444', fontFamily: fonts.medium }]}>
                                    {passwordError}
                                </Text>
                            ) : null}

                            {passwordSuccess ? (
                                <Text style={[styles.successNotice, { color: colors.primary, fontFamily: fonts.medium }]}>
                                    {passwordSuccess}
                                </Text>
                            ) : null}

                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.bold, marginTop: 4 }]}>
                                {isUrdu ? 'موجودہ پاس ورڈ' : 'Current Password'}
                            </Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, fontFamily: fonts.medium }]}
                                value={currentPassword}
                                onChangeText={setCurrentPassword}
                                secureTextEntry
                                placeholder={isUrdu ? 'موجودہ پاس ورڈ درج کریں' : 'Enter current password'}
                                placeholderTextColor={colors.textPlaceholder}
                            />

                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.bold }]}>
                                {isUrdu ? 'نیا پاس ورڈ' : 'New Password'}
                            </Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, fontFamily: fonts.medium }]}
                                value={newPassword}
                                onChangeText={setNewPassword}
                                secureTextEntry
                                placeholder={isUrdu ? 'نیا پاس ورڈ درج کریں (کم از کم ۶ حروف)' : 'Enter new password (min. 6 characters)'}
                                placeholderTextColor={colors.textPlaceholder}
                            />

                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.bold }]}>
                                {isUrdu ? 'نئے پاس ورڈ کی تصدیق' : 'Confirm New Password'}
                            </Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, fontFamily: fonts.medium }]}
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                                secureTextEntry
                                placeholder={isUrdu ? 'نئے پاس ورڈ کی دوبارہ تصدیق کریں' : 'Confirm new password'}
                                placeholderTextColor={colors.textPlaceholder}
                            />

                            <TouchableOpacity
                                style={[styles.updateBtn, { backgroundColor: colors.primary, marginTop: 4 }]}
                                onPress={handleChangePasswordSubmit}
                                activeOpacity={0.85}
                            >
                                <Text style={[styles.updateBtnText, { fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'پاس ورڈ تبدیل کریں' : 'Update Password'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </KeyboardAvoidingView>
                </Modal>

                {/* City Selection Modal */}
                <Modal
                    visible={cityModalVisible}
                    animationType="slide"
                    transparent={true}
                    onRequestClose={() => setCityModalVisible(false)}
                >
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                        style={styles.actionSheetOverlay}
                    >
                        <View style={[styles.actionSheetContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={[styles.sheetGrabHandle, { backgroundColor: isDark ? '#4B5563' : '#D1D5DB' }]} />

                            <View style={styles.sheetHeaderRow}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Ionicons name="location-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                                    <Text
                                        style={[
                                            styles.actionSheetTitle,
                                            { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false },
                                            isUrdu && { fontSize: 18 },
                                        ]}
                                    >
                                        {isUrdu ? 'شہر اور مقام کا انتخاب' : 'Select City & Location'}
                                    </Text>
                                </View>
                                <TouchableOpacity onPress={() => setCityModalVisible(false)} style={styles.sheetCloseBtn}>
                                    <Ionicons name="close" size={22} color={colors.secondaryText} />
                                </TouchableOpacity>
                            </View>

                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.bold, marginTop: 6 }]}>
                                {isUrdu ? 'شہر کا نام' : 'City Name'}
                            </Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, fontFamily: fonts.medium }]}
                                value={tempCityInput}
                                onChangeText={setTempCityInput}
                                placeholder={isUrdu ? 'مثلاً: Karachi, Lahore, Islamabad, London' : 'e.g. Karachi, Lahore, Islamabad, London'}
                                placeholderTextColor={colors.textPlaceholder}
                            />

                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                                {['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Peshawar', 'Quetta', 'Multan', 'Faisalabad'].map((c) => (
                                    <TouchableOpacity
                                        key={c}
                                        style={[
                                            styles.smallPillBtn,
                                            {
                                                borderColor: tempCityInput === c ? colors.primary : colors.border,
                                                backgroundColor: tempCityInput === c ? colors.primaryLight : colors.background,
                                            },
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setTempCityInput(c);
                                        }}
                                    >
                                        <Text style={[styles.smallPillBtnText, { color: tempCityInput === c ? colors.primary : colors.secondaryText, fontFamily: fonts.medium }]}>
                                            {c}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <TouchableOpacity
                                style={[styles.updateBtn, { backgroundColor: colors.primary }]}
                                onPress={handleSaveCity}
                                activeOpacity={0.85}
                            >
                                <Text style={[styles.updateBtnText, { fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'مقام محفوظ کریں' : 'Save Location'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </KeyboardAvoidingView>
                </Modal>

                {/* Contributor & Islamic Scholarship Sources Modal */}
                <Modal
                    visible={contributorModalVisible}
                    animationType="slide"
                    transparent={true}
                    onRequestClose={() => setContributorModalVisible(false)}
                >
                    <View style={styles.actionSheetOverlay}>
                        <View style={[styles.actionSheetContainer, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: '85%' }]}>
                            <View style={[styles.sheetGrabHandle, { backgroundColor: isDark ? '#4B5563' : '#D1D5DB' }]} />

                            <View style={styles.sheetHeaderRow}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Ionicons name="code-slash-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                                    <Text
                                        style={[
                                            styles.actionSheetTitle,
                                            { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false },
                                            isUrdu && { fontSize: 18 },
                                        ]}
                                    >
                                        {isUrdu ? 'تعاون کنندگان اور مستند ذرائع' : 'Contributors & Sources'}
                                    </Text>
                                </View>
                                <TouchableOpacity onPress={() => setContributorModalVisible(false)} style={styles.sheetCloseBtn}>
                                    <Ionicons name="close" size={22} color={colors.secondaryText} />
                                </TouchableOpacity>
                            </View>

                            <ScrollView showsVerticalScrollIndicator={false} style={{ marginVertical: 10 }}>
                                <Text style={[styles.aboutDialogSubtitle, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'مستند اسلامی مآخذ' : 'Islamic Scholarship Sources'}
                                </Text>
                                <Text style={[styles.aboutDialogBody, { color: colors.secondaryText, fontFamily: fonts.regular, marginTop: 4, lineHeight: 20 }]}>
                                    {isUrdu
                                        ? 'قرآن پاک کا مستند متن اور ترتیل تنزیل پروجیکٹ اور مجمع الملک فہد لطباعۃ المصحف الشریف (KFGQPC) سے ماخوذ ہے۔ اردو تراجم مولانا فتح محمد جالندھری اور امام احمد رضا خان بریلوی کے تصدیق شدہ مسودوں پر مبنی ہیں۔'
                                        : 'Quranic text and authentic recitation datasets are sourced from the Tanzil Project and the King Fahd Complex for the Printing of the Holy Quran (KFGQPC). Urdu translations follow verified classical manuscripts.'}
                                </Text>

                                <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                                <Text style={[styles.aboutDialogSubtitle, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'اوقاتِ نماز اور حسابی طریقہ' : 'Prayer Times Calculation'}
                                </Text>
                                <Text style={[styles.aboutDialogBody, { color: colors.secondaryText, fontFamily: fonts.regular, marginTop: 4, lineHeight: 20 }]}>
                                    {isUrdu
                                        ? 'اوقاتِ نماز جامعۃ العلوم الاسلامیہ علامہ بنوری ٹاؤن کراچی، مکہ مکرمہ ام القریٰ، اور رابطہ عالم اسلامی کے تصدیق شدہ فلکیاتی قوانین اور زاویوں کے مطابق ترتیب دیے گئے ہیں۔'
                                        : 'Prayer calculations implement certified astronomical algorithms verified by the University of Islamic Sciences (Karachi), Umm al-Qura University (Makkah), and Muslim World League.'}
                                </Text>

                                <View style={[styles.divider, { backgroundColor: colors.borderLight, marginVertical: 12 }]} />

                                <Text style={[styles.aboutDialogSubtitle, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'اوپن سورس اور رابطہ' : 'Open Source Community & Contact'}
                                </Text>
                                <Text style={[styles.aboutDialogBody, { color: colors.secondaryText, fontFamily: fonts.regular, marginTop: 4, lineHeight: 20 }]}>
                                    {isUrdu
                                        ? 'مائی دین ڈائری امت مسلمہ کے لیے صدقہ جاریہ کے جذبے سے تیار کی گئی ہے۔ کسی بھی تجویز یا رہنمائی کے لیے ہم سے رابطہ فرمائیں۔'
                                        : 'My Deen Diary is built with dedication to serve the Ummah with modern, private, and distraction-free Islamic tools.'}
                                </Text>
                                <Text style={[styles.aboutDialogBody, { color: colors.primary, fontFamily: fonts.semiBold, marginTop: 6 }]}>
                                    support@mydeendiary.com
                                </Text>
                            </ScrollView>

                            <TouchableOpacity
                                style={[styles.updateBtn, { backgroundColor: colors.primary, marginTop: 6 }]}
                                onPress={() => setContributorModalVisible(false)}
                                activeOpacity={0.85}
                            >
                                <Text style={[styles.updateBtnText, { fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'بند کریں' : 'Close'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                {/* Walkthrough Tour Modal */}
                <WalkthroughModal
                    visible={walkthroughModalVisible}
                    onClose={() => setWalkthroughModalVisible(false)}
                />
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
    backButton: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },
    headerTitle: { fontSize: 18, color: '#FFFFFF', textAlign: 'center', flex: 1 },
    rightSpacer: { width: 32 },
    bodyContainer: { flex: 1, paddingHorizontal: 16 },
    infoBanner: {
        padding: 12,
        borderRadius: 10,
        marginTop: 10,
        marginBottom: 10,
    },
    infoBannerText: { textAlign: 'center', fontSize: 13 },
    scroll: { paddingBottom: 30 },

    accordionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderRadius: 14,
        borderWidth: 1,
        marginTop: 12,
        marginBottom: 8,
    },
    accordionHeaderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },

    categoryHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 18,
        marginBottom: 10,
    },
    categoryHeaderTitle: {
        fontSize: 15,
        letterSpacing: 0.3,
    },

    profileHeaderCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: 6,
        gap: 14,
    },
    avatarWrapper: { position: 'relative' },
    avatarCircle: {
        width: 62,
        height: 62,
        borderRadius: 31,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
    },
    avatarImage: { width: 62, height: 62, borderRadius: 31, borderWidth: 1 },
    pencilBadge: {
        position: 'absolute',
        bottom: -2,
        right: -2,
        width: 22,
        height: 22,
        borderRadius: 11,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: '#FFFFFF',
    },
    displayName: { fontSize: 17 },
    displayEmail: { fontSize: 13, marginTop: 2 },
    memberSinceRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    memberSinceText: {
        fontSize: 12,
    },
    editProfileBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingVertical: 7,
        paddingHorizontal: 11,
        borderRadius: 10,
        borderWidth: 1,
    },
    editProfileBtnText: {
        fontSize: 12.5,
    },

    card: {
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        marginBottom: 8,
    },
    inputLabel: { fontSize: 12, marginBottom: 6 },
    input: {
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 10,
        fontSize: 14,
        marginBottom: 16,
        borderWidth: 1,
    },
    updateBtn: {
        height: 48,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    updateBtnText: { color: '#FFFFFF', fontSize: 15 },

    prefRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 4,
    },
    prefTextCol: {
        flex: 1,
        marginRight: 10,
    },
    prefLabelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    prefLabel: {
        fontSize: 14.5,
    },
    prefSubtext: {
        fontSize: 11.5,
        marginTop: 3,
        lineHeight: 16,
    },
    segmentedThemeContainer: {
        flexDirection: 'row',
        borderRadius: 8,
        padding: 3,
        borderWidth: 1,
    },
    themeSegment: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 6,
    },
    themeSegmentActive: {
        borderWidth: 1,
    },
    themeSegmentText: {
        fontSize: 12,
    },
    prefActionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 4,
    },
    prefActionLabel: {
        fontSize: 14,
    },
    divider: {
        height: 1,
        marginVertical: 12,
    },

    soundPresetWrap: {
        marginTop: 10,
        marginBottom: 6,
    },
    soundPresetHeading: {
        fontSize: 12.5,
        marginBottom: 8,
    },
    soundPresetRow: {
        flexDirection: 'row',
        gap: 8,
    },
    soundPresetChip: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderRadius: 8,
        borderWidth: 1,
    },
    soundPresetText: {
        fontSize: 12,
    },

    segmentedArabicControl: {
        flexDirection: 'row',
        borderRadius: 10,
        borderWidth: 1,
        padding: 4,
        marginTop: 10,
        gap: 6,
    },
    arabicSegmentBtn: {
        flex: 1,
        paddingVertical: 9,
        paddingHorizontal: 8,
        borderRadius: 7,
        alignItems: 'center',
        justifyContent: 'center',
    },
    arabicSegmentBtnActive: {
        borderWidth: 1,
    },
    arabicSegmentBtnText: {
        fontSize: 12,
    },
    previewSectionTitle: {
        fontSize: 11.5,
        letterSpacing: 0.5,
        marginBottom: 8,
    },
    arabicLivePreviewBox: {
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 14,
        alignItems: 'center',
    },
    arabicLivePreviewText: {
        marginBottom: 8,
    },
    previewTranslationText: {
        fontSize: 12,
        lineHeight: 18,
        textAlign: 'center',
    },

    fontsSettingsBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 14,
        borderRadius: 12,
        borderWidth: 1.5,
        marginBottom: 6,
    },
    fontsIconWrap: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
    },
    fontsSettingsTitle: {
        fontSize: 15,
    },
    fontsSettingsSub: {
        fontSize: 12,
        marginTop: 2,
    },

    archiveCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 10,
    },
    archiveTitle: { fontSize: 14 },
    archiveSub: { fontSize: 11, marginTop: 2 },
    interactiveRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 10,
    },
    rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
    rowText: { fontSize: 14 },
    rowSubtext: { fontSize: 11.5, marginTop: 2 },

    qrCard: {
        borderRadius: 14,
        padding: 18,
        alignItems: 'center',
        borderWidth: 1,
        marginBottom: 14,
    },
    qrTitle: { fontSize: 14, marginTop: 4 },
    qrText: {
        fontSize: 11.5,
        marginTop: 4,
        textAlign: 'center',
        lineHeight: 16,
    },

    versionWrap: {
        alignItems: 'center',
        paddingVertical: 8,
        marginBottom: 12,
    },
    versionText: {
        fontSize: 12,
    },

    accountSafetySection: {
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        marginTop: 18,
        marginBottom: 28,
    },
    accountSafetyHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    accountSafetyTitle: {
        fontSize: 13,
        letterSpacing: 0.3,
    },
    outlineActionButton: {
        height: 46,
        borderRadius: 10,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    outlineActionText: {
        fontSize: 14,
    },
    logoutButton: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        paddingVertical: 14,
        borderRadius: 12,
    },
    logoutText: { fontSize: 15 },
    deleteAccountBtn: {
        height: 48,
        borderRadius: 12,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
        marginBottom: 20,
    },
    deleteAccountText: {
        fontSize: 14,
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
        marginBottom: 14,
    },
    sheetCloseBtn: {
        padding: 4,
    },
    actionSheetOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    actionSheetContainer: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 36,
        borderWidth: 1,
        borderBottomWidth: 0,
    },
    actionSheetTitle: {
        fontSize: 16,
        textAlign: 'center',
    },
    actionSheetOption: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: 14,
    },
    actionSheetIconWrapper: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
    },
    actionSheetOptionText: {
        fontSize: 15,
    },

    photoModalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 25,
    },
    photoModalCard: {
        width: '100%',
        borderRadius: 16,
        padding: 22,
        alignItems: 'center',
        borderWidth: 1,
    },
    photoModalTitle: { fontSize: 18 },
    photoModalSub: { fontSize: 12, marginTop: 4, marginBottom: 16 },
    previewImageRound: {
        width: 140,
        height: 140,
        borderRadius: 70,
        borderWidth: 3,
        marginBottom: 20,
    },
    photoModalActionRow: { flexDirection: 'row', gap: 12, width: '100%' },
    cancelPhotoBtn: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 10,
        alignItems: 'center',
    },
    cancelPhotoBtnText: { fontSize: 14 },
    applyPhotoBtn: {
        flex: 1.5,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 12,
        borderRadius: 10,
    },
    applyPhotoBtnText: { color: '#FFFFFF', fontSize: 14 },

    modalContainer: { flex: 1, paddingHorizontal: 15, paddingTop: 10 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    modalTitle: { fontSize: 20 },
    pickerSection: {
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 12,
    },
    pickerLabel: { fontSize: 12, marginBottom: 6 },
    pillRow: { flexDirection: 'row' },
    yearPill: {
        paddingVertical: 5,
        paddingHorizontal: 14,
        borderRadius: 14,
        marginRight: 8,
        borderWidth: 1,
    },
    monthPill: {
        paddingVertical: 5,
        paddingHorizontal: 12,
        borderRadius: 14,
        marginRight: 6,
        borderWidth: 1,
    },
    pillText: { fontSize: 12 },
    previewTitle: { fontSize: 14, marginBottom: 6 },
    loaderArea: { height: 260, justifyContent: 'center', alignItems: 'center' },
    gridContainer: {
        flex: 1,
        borderRadius: 12,
        borderWidth: 1,
        overflow: 'hidden',
        marginBottom: 15,
    },
    tableHeaderRow: { flexDirection: 'row', height: 40, alignItems: 'center' },
    habitHeaderCell: { width: 130, paddingLeft: 10, justifyContent: 'center' },
    headerCellText: { color: '#FFFFFF', fontSize: 11 },
    dayHeaderCell: {
        width: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderLeftWidth: 1,
        borderLeftColor: 'rgba(229,226,217,0.3)',
    },
    dayText: { fontSize: 12 },
    tableBodyRow: {
        flexDirection: 'row',
        height: 38,
        alignItems: 'center',
        borderBottomWidth: 1,
    },
    habitBodyCell: {
        width: 130,
        paddingLeft: 10,
        justifyContent: 'center',
        height: '100%',
        borderRightWidth: 1,
    },
    habitNameText: { fontSize: 11 },
    matrixCell: {
        width: 34,
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        borderRightWidth: 1,
    },
    modalActionRow: { paddingBottom: 15 },
    exportBtn: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 14,
        borderRadius: 10,
    },
    exportBtnText: { color: '#FFFFFF', fontSize: 16 },
    avatarInitials: {
        fontSize: 22,
    },
    profileHeaderContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    prefSectionCol: {
        paddingVertical: 10,
    },
    optionPillGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 6,
    },
    optionPill: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
    },
    optionPillActive: {
        borderWidth: 1.5,
    },
    optionPillText: {
        fontSize: 12.5,
    },
    smallPillBtn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    smallPillBtnText: {
        fontSize: 12,
    },
    themeSegmentContainer: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 6,
    },
    editionCard: {
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        marginBottom: 8,
    },
    editionCardActive: {
        borderWidth: 1.5,
    },
    editionTitle: {
        fontSize: 14,
    },
    volumeStepBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    volumeText: {
        fontSize: 14,
        minWidth: 44,
        textAlign: 'center',
    },
    versionCard: {
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    aboutDialogSubtitle: {
        fontSize: 14,
        marginTop: 2,
    },
    aboutDialogBody: {
        fontSize: 13,
    },
    errorNotice: {
        fontSize: 12.5,
        marginBottom: 8,
    },
    successNotice: {
        fontSize: 12.5,
        marginBottom: 8,
    },
    alertOptionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 12,
        borderRadius: 12,
        borderWidth: 1.2,
    },
    alertOptionLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        flex: 1,
        marginRight: 10,
    },
    alertOptionIconBox: {
        width: 32,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    alertOptionTitle: {
        fontSize: 14,
        includeFontPadding: false,
    },
    alertOptionDesc: {
        fontSize: 12,
        marginTop: 2,
        includeFontPadding: false,
    },
    radioCircle: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 1.8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    radioDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    perPrayerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
    },
    perPrayerName: {
        fontSize: 14,
        includeFontPadding: false,
    },
    perPrayerBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 16,
        borderWidth: 1,
    },
    perPrayerBadgeText: {
        fontSize: 11.5,
        includeFontPadding: false,
    },
});
