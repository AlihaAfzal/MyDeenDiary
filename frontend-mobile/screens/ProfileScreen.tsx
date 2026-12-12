import React, { useState, useEffect, useCallback, useRef } from 'react';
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
    Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import { captureRef } from 'react-native-view-shot';
import { API_BASE_URL, fetchAccount, fetchWithTimeout } from './config';
import { isValidPassword, PASSWORD_LENGTH_MESSAGE, PASSWORD_MAX_LENGTH } from '../constants/passwordRules';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic } from '../context/ArabicContext';
import { soundHapticService, SoundPreset } from '../services/soundHapticsService';
import { clearGuestQazaData } from '../services/qazaService';
import {
    DEFAULT_REMINDERS,
    loadReminderSettings,
    saveReminderSettings,
    parseTimeStringToHourMinute,
    syncScheduledNotifications,
    scheduleDailyCheckInReminder,
    refreshDefaultPrayerBasedAzkarReminders,
    getUserScopedKey,
} from '../services/notificationService';
import { scheduleDailyPrayerAlerts } from '../services/prayerTimeService';
import { clearDeletedAccountData, clearSessionOnSignOut, getCustomHabitsStorageKey } from '../services/trackingService';
import { getExemptDaysEnabled, setExemptDaysEnabled } from '../services/qazaService';
import ClockTimePicker, { createClockTime, formatClockTime, parseClockTime } from '../components/ClockTimePicker';
import WalkthroughModal from '../components/WalkthroughModal';
import PrayerAlertsSheet from '../components/PrayerAlertsSheet';
import TasbeehIcon from '../components/TasbeehIcon';

type ReminderEditorId = 'daily_check_in' | 'morning_azkar' | 'evening_azkar' | 'friday_kahf';
const PHOTO_PREVIEW_SIZE = 140;
const CENTERED_PHOTO = { scale: 1, x: 0, y: 0 };

function limitPhotoCrop(scale: number, x: number, y: number) {
    const limit = PHOTO_PREVIEW_SIZE * (scale - 1) / 2;
    return { scale, x: Math.max(-limit, Math.min(limit, x)), y: Math.max(-limit, Math.min(limit, y)) };
}

function removeManagedPhoto(uri: string | null) {
    if (!uri?.startsWith(Paths.document.uri + 'profile-photo-')) return;
    try {
        const file = new File(uri);
        if (file.exists) file.delete();
    } catch {
        // The profile still uses the newly saved photo.
    }
}

const REMINDER_OPTIONS = [
    { id: 'daily_check_in', icon: 'newspaper-outline', title: 'Daily Report Check-in', titleUr: 'روزانہ رپورٹ چیک اِن', presetHours: [21, 21.5, 22] },
    { id: 'morning_azkar', icon: 'sunny-outline', title: 'Morning Azkar Reminder', titleUr: 'صبح کے اذکار کی یاد دہانی', presetHours: [5.5, 6, 7] },
    { id: 'evening_azkar', icon: 'moon-outline', title: 'Evening Azkar Reminder', titleUr: 'شام کے اذکار کی یاد دہانی', presetHours: [17.5, 18, 19] },
    { id: 'friday_kahf', icon: 'book-outline', title: 'Friday Surah Al-Kahf Alert', titleUr: 'جمعہ: سورۃ الکہف کی یاد دہانی', presetHours: [8.5, 10, 12] },
] as const;

export default function ProfileScreen({ navigation }: any) {
    const { theme, setTheme, colors, isDark, reloadThemeForUser } = useTheme();
    const { language, setLanguage, t, isUrdu, fonts, reloadLanguageForUser } = useLanguage();
    const { arabicScript, setArabicScript, arabicSize, setArabicSize, urduSize, setUrduSize, getArabicStyle, urduFontSize, getUrduStyle } = useArabic();

    // Account & User Identity States
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [memberSince, setMemberSince] = useState<string>('');
    const [profileImage, setProfileImage] = useState<string | null>(null);
    const [tempSelectedImage, setTempSelectedImage] = useState<string | null>(null);
    const [photoActionModalVisible, setPhotoActionModalVisible] = useState(false);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [editingPhotoCrop, setEditingPhotoCrop] = useState(false);
    const [savingPhoto, setSavingPhoto] = useState(false);
    const [photoCrop, setPhotoCrop] = useState(CENTERED_PHOTO);
    const photoPreviewRef = useRef<React.ComponentRef<typeof View>>(null);
    const cropDrag = useRef({ pageX: 0, pageY: 0, x: 0, y: 0 });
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
    const [azkarReminders, setAzkarReminders] = useState(DEFAULT_REMINDERS);
    const [fridayReminder, setFridayReminder] = useState<boolean>(true);
    const [fridayKahfHour, setFridayKahfHour] = useState<number>(8);
    const [fridayKahfMinute, setFridayKahfMinute] = useState<number>(30);
    const [presetTapped, setPresetTapped] = useState<boolean>(false);

    // Quran & Content Settings
    const [urduEdition, setUrduEdition] = useState<'jalandhari' | 'kanzuliman'>('jalandhari');

    // State for which row has its inline options expanded (calcMethod, asrMethod, theme, language, script, translation, soundPreset, volume)
    const [expandedRow, setExpandedRow] = useState<string | null>(null);
    const [prayerAlertsSheetVisible, setPrayerAlertsSheetVisible] = useState(false);

    // Auto-collapse expanded row whenever user navigates away and returns later
    useFocusEffect(
        useCallback(() => {
            setExpandedRow(null);
        }, [])
    );

    const toggleExpandedRow = (rowKey: string) => {
        soundHapticService.triggerFeedback();
        setExpandedRow((prev) => (prev === rowKey ? null : rowKey));
    };

    // Prayer Timings & Location Settings
    const [calcMethod, setCalcMethod] = useState<'karachi' | 'isna' | 'mwl' | 'makkah'>('karachi');
    const [autoLocation, setAutoLocation] = useState<boolean>(false);
    const [locationCity, setLocationCity] = useState<string>('Rawalpindi');
    const [asrMethod, setAsrMethod] = useState<'hanafi' | 'shafii'>('hanafi');
    const [enableExemptDays, setEnableExemptDays] = useState<boolean>(false);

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
    const [reminderEditor, setReminderEditor] = useState<ReminderEditorId | null>(null);
    const [reminderDraft, setReminderDraft] = useState(() => createClockTime(21, 30));
    const [savingReminder, setSavingReminder] = useState(false);
    const reminderSaveLock = useRef(false);
    const reminderOption = REMINDER_OPTIONS.find(option => option.id === reminderEditor);
    const selectedReminderTime = parseClockTime(reminderDraft);
    const morningUsesFajr = azkarReminders.find(item => item.id === 'morning_azkar')?.timeMode === 'fajr_offset';
    const eveningUsesAsr = azkarReminders.find(item => item.id === 'evening_azkar')?.timeMode === 'asr_offset';

    // Audio & Volume Settings
    const [audioVolume, setAudioVolume] = useState<number>(80);

    // Modals & Inputs
    const [deletionVisible, setDeletionVisible] = useState(false);
    const [deletionPassword, setDeletionPassword] = useState('');
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [serverDeletionConfirmed, setServerDeletionConfirmed] = useState(false);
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
    const [passwordSaving, setPasswordSaving] = useState(false);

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
                    const str = d.toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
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
                setAzkarReminders(await loadReminderSettings());

                const fri = await AsyncStorage.getItem(await getUserScopedKey('fridayKahfReminderEnabled'));
                if (fri !== null) {
                    setFridayReminder(fri === 'true');
                }
                const friH = Number(await AsyncStorage.getItem(await getUserScopedKey('fridayKahfHour')));
                const friM = Number(await AsyncStorage.getItem(await getUserScopedKey('fridayKahfMinute')));
                if (Number.isFinite(friH) && friH >= 0 && friH <= 23) setFridayKahfHour(friH);
                if (Number.isFinite(friM) && friM >= 0 && friM <= 59) setFridayKahfMinute(friM);
            } catch {
                // Non-blocking
            }

            if (savedEmail) {
                setEmail(savedEmail);

                // Fetch image specific to the logged-in email
                const userSpecificPic = await AsyncStorage.getItem(`userProfilePic_${savedEmail}`);
                setProfileImage(userSpecificPic || null);

                try {
                    const res = await fetchAccount(`${API_BASE_URL}/profile/${encodeURIComponent(savedEmail)}`);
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

            const savedExempt = await getExemptDaysEnabled(savedEmail);
            setEnableExemptDays(savedExempt);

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
        await refreshDefaultPrayerBasedAzkarReminders();
    };

    const handleToggleAutoLocation = async (val: boolean) => {
        soundHapticService.triggerFeedback();
        setAutoLocation(val);
        await AsyncStorage.setItem('prayerAutoLocation', String(val));
        await AsyncStorage.setItem('autoLocation', String(val));
        await scheduleDailyPrayerAlerts();
        await refreshDefaultPrayerBasedAzkarReminders();
    };

    const handleSelectAsrMethod = async (method: 'hanafi' | 'shafii') => {
        soundHapticService.triggerFeedback();
        setAsrMethod(method);
        await AsyncStorage.setItem('asrJuristicMethod', method);
        await AsyncStorage.setItem('asrMethod', method);
        await scheduleDailyPrayerAlerts();
        await refreshDefaultPrayerBasedAzkarReminders();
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

    const handleToggleExemptDays = async (val: boolean) => {
        soundHapticService.triggerFeedback();
        setEnableExemptDays(val);
        await setExemptDaysEnabled(val, email);
    };

    const openReminderEditor = (id: ReminderEditorId, hour: number, minute: number) => {
        soundHapticService.triggerFeedback();
        setReminderDraft(createClockTime(hour, minute));
        setReminderEditor(id);
    };

    const updateReminder = async (id: ReminderEditorId, change: { hour: number; minute: number } | { enabled: boolean } | { timeMode: 'fajr_offset' | 'asr_offset' }) => {
        if (reminderSaveLock.current) return;
        reminderSaveLock.current = true;
        setSavingReminder(true);
        soundHapticService.triggerFeedback();
        try {
            if (id === 'daily_check_in') {
                if ('enabled' in change) {
                    await AsyncStorage.setItem(await getUserScopedKey('dailyCheckInEnabled'), String(change.enabled));
                    setDailyCheckInEnabled(change.enabled);
                } else if ('hour' in change) {
                    const time = formatClockTime(change.hour, change.minute);
                    await AsyncStorage.setItem(await getUserScopedKey('dailyCheckInTime'), time);
                    setDailyCheckInTime(time);
                }
            } else if (id === 'friday_kahf') {
                if ('enabled' in change) {
                    await AsyncStorage.setItem(await getUserScopedKey('fridayKahfReminderEnabled'), String(change.enabled));
                    setFridayReminder(change.enabled);
                    const currentRems = await loadReminderSettings();
                    await syncScheduledNotifications(currentRems);
                } else if ('hour' in change) {
                    setFridayKahfHour(change.hour);
                    setFridayKahfMinute(change.minute);
                    await AsyncStorage.setItem(await getUserScopedKey('fridayKahfHour'), String(change.hour));
                    await AsyncStorage.setItem(await getUserScopedKey('fridayKahfMinute'), String(change.minute));
                    if (fridayReminder) {
                        const currentRems = await loadReminderSettings();
                        await syncScheduledNotifications(currentRems);
                    }
                }
            } else {
                const currentReminders = await loadReminderSettings();
                const existing = currentReminders.find(reminder => reminder.id === id)
                    ?? DEFAULT_REMINDERS.find(reminder => reminder.id === id);
                if (!existing) return;
                const updatedReminder = {
                    ...existing,
                    ...change,
                    ...('hour' in change && (id === 'morning_azkar' || id === 'evening_azkar') ? { timeMode: 'fixed' as const } : {}),
                    ...('timeMode' in change ? { subtitle: change.timeMode === 'fajr_offset' ? '30 minutes after Fajr' : '15 minutes after Asr' } : {}),
                };
                const updated = currentReminders.some(reminder => reminder.id === id)
                    ? currentReminders.map(reminder => reminder.id === id ? updatedReminder : reminder)
                    : [...currentReminders, updatedReminder];
                await saveReminderSettings(updated);
                setAzkarReminders(updated);
                setAzkarReminders(await syncScheduledNotifications(updated, id));
            }

            if (!('enabled' in change)) setReminderEditor(current => current === id ? null : current);
            if (id === 'daily_check_in') await scheduleDailyCheckInReminder();
        } catch {
            Alert.alert(
                isUrdu ? 'یاد دہانی محفوظ نہیں ہو سکی' : 'Could not save reminder',
                isUrdu ? 'دوبارہ کوشش کریں۔' : 'Please try again.'
            );
        } finally {
            reminderSaveLock.current = false;
            setSavingReminder(false);
        }
    };

    const handleVolumeStep = async (step: number) => {
        soundHapticService.triggerFeedback();
        const nextVol = Math.max(0, Math.min(100, audioVolume + step));
        setAudioVolume(nextVol);
        await AsyncStorage.setItem('audioVolume', String(nextVol));
    };

    const handleChangePasswordSubmit = async () => {
        const accountEmail = await AsyncStorage.getItem('userEmail');
        if (!accountEmail || !isValidPassword(currentPassword)) {
            setPasswordError(isUrdu ? 'موجودہ پاس ورڈ درج کریں۔' : 'Enter your current password.');
            return;
        }
        if (!isValidPassword(newPassword)) {
            setPasswordError(PASSWORD_LENGTH_MESSAGE);
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordError(isUrdu ? 'پاس ورڈ کی تصدیق مماثل نہیں ہے۔' : 'Passwords do not match.');
            return;
        }
        if (currentPassword === newPassword) {
            setPasswordError('Choose a new password different from your current password.');
            return;
        }
        soundHapticService.triggerFeedback();
        setPasswordError('');
        setPasswordSaving(true);
        try {
            const response = await fetchWithTimeout(`${API_BASE_URL}/change-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: accountEmail, current_password: currentPassword, new_password: newPassword }),
            });
            const data = await response.json();
            if (!response.ok) {
                setPasswordError(data.detail || 'Could not update password. Please try again.');
                return;
            }
            setPasswordSuccess(isUrdu ? 'پاس ورڈ کامیابی سے تبدیل ہو گیا ہے۔' : 'Password updated successfully.');
            setTimeout(() => {
                setSecurityModalVisible(false);
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
                setPasswordSuccess('');
            }, 1200);
        } catch {
            setPasswordError('Could not connect to the server. Please try again.');
        } finally {
            setPasswordSaving(false);
        }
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
        await refreshDefaultPrayerBasedAzkarReminders();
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
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });

        if (!result.canceled && result.assets && result.assets[0].uri) {
            setPhotoCrop(CENTERED_PHOTO);
            setEditingPhotoCrop(false);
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
        const previousPhoto = await AsyncStorage.getItem(email ? `userProfilePic_${email}` : 'userProfilePic').catch(() => null);
        setProfileImage(null);
        if (email) {
            await AsyncStorage.removeItem(`userProfilePic_${email}`).catch(() => { });
        }
        await AsyncStorage.removeItem('userProfilePic').catch(() => { });
        removeManagedPhoto(previousPhoto);
        setPhotoActionModalVisible(false);
        setProfileMessage(isUrdu ? 'پروفائل تصویر ہٹا دی گئی۔' : 'Profile photo removed.');
        setTimeout(() => setProfileMessage(''), 3000);
    };

    const handleApplyPhoto = async () => {
        soundHapticService.triggerFeedback();
        if (!tempSelectedImage || savingPhoto) return;
        setSavingPhoto(true);
        try {
            const previousPhoto = await AsyncStorage.getItem(email ? `userProfilePic_${email}` : 'userProfilePic').catch(() => null);
            const source = photoCrop.scale > 1 && photoPreviewRef.current
                ? await captureRef(photoPreviewRef.current, { format: 'jpg', quality: 0.9 })
                : tempSelectedImage;
            const sourceFile = new File(source);
            const extension = sourceFile.extension || '.jpg';
            const photoFile = new File(Paths.document, `profile-photo-${Date.now()}${extension}`);
            sourceFile.copy(photoFile);
            const updates: [string, string][] = [['userProfilePic', photoFile.uri]];
            if (email) updates.push([`userProfilePic_${email}`, photoFile.uri]);
            await AsyncStorage.multiSet(updates);
            removeManagedPhoto(previousPhoto);
            setProfileImage(photoFile.uri);
            setImagePreviewModal(false);
            setTempSelectedImage(null);
        } catch {
            Alert.alert(isUrdu ? 'تصویر محفوظ نہیں ہو سکی' : 'Could not save profile picture', isUrdu ? 'دوبارہ کوشش کریں۔' : 'Please try again.');
            return;
        } finally {
            setSavingPhoto(false);
        }
        setProfileMessage(isUrdu ? 'پروفائل تصویر کامیابی سے اپ ڈیٹ ہو گئی۔' : 'Profile picture updated successfully.');
        setTimeout(() => setProfileMessage(''), 3000);
    };

    const handleUpdateProfile = async () => {
        soundHapticService.triggerFeedback();
        setLoading(true);
        setProfileMessage('');

        try {
            const response = await fetchAccount(`${API_BASE_URL}/profile/update`, {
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
            const res = await fetchAccount(`${API_BASE_URL}/monthly-matrix/${encodeURIComponent(email)}`);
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
                        await clearGuestQazaData();
                        await Promise.all([
                            reloadThemeForUser(null),
                            reloadLanguageForUser(null),
                        ]);
                        setEmail('');
                        setName('');
                        setProfileImage(null);
                        (navigation.getParent('RootStack') ?? navigation).reset({ index: 0, routes: [{ name: 'Login' }] });
                    },
                },
            ]
        );
    };

    const handleResetOnboarding = () => {
        soundHapticService.triggerFeedback();
        navigation.navigate('Onboarding', { fromSettings: true });
    };

    const handleDeleteAccount = async () => {
        if (!email || deletingAccount || (!serverDeletionConfirmed && !deletionPassword)) return;
        setDeletingAccount(true);
        try {
            if (!serverDeletionConfirmed) {
                const response = await fetchWithTimeout(
                    `${API_BASE_URL}/auth/confirm-account-deletion/${encodeURIComponent(email)}`,
                    {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email, password: deletionPassword }),
                    }
                );
                const result = await response.json();
                if (!response.ok || result.status !== 'success') {
                    Alert.alert(
                        isUrdu ? 'اکاؤنٹ حذف نہیں ہوا' : 'Account deletion failed',
                        response.status === 401
                            ? (isUrdu ? 'موجودہ پاس ورڈ درست نہیں ہے۔' : 'Your current password is incorrect.')
                            : (isUrdu ? 'براہ کرم دوبارہ کوشش کریں۔' : 'Deletion could not be confirmed. Please try again.')
                    );
                    return;
                }
                setServerDeletionConfirmed(true);
                setDeletionPassword('');
            }

            const deletedPhoto = await AsyncStorage.getItem(`userProfilePic_${email}`).catch(() => null);
            await clearDeletedAccountData(email);
            removeManagedPhoto(deletedPhoto);
            setDeletionVisible(false);
            setEmail('');
            setName('');
            setProfileImage(null);
            (navigation.getParent('RootStack') ?? navigation).reset({ index: 0, routes: [{ name: 'Login' }] });
            Alert.alert(isUrdu ? 'اکاؤنٹ حذف کر دیا گیا' : 'Account Deleted');
        } catch {
            Alert.alert(
                isUrdu ? 'حذف مکمل نہیں ہوا' : 'Deletion could not be completed',
                isUrdu ? 'براہ کرم دوبارہ کوشش کریں۔' : 'Please try again to finish account deletion.'
            );
        } finally {
            setDeletingAccount(false);
        }
    };

    const closeDeletion = () => {
        if (deletingAccount || serverDeletionConfirmed) return;
        setDeletionPassword('');
        setDeletionVisible(false);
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
                    <Text style={[styles.sectionHeading, { color: colors.secondaryText, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'اکاؤنٹ اور پروفائل' : 'ACCOUNT & PROFILE'}
                    </Text>
                    <View style={[styles.groupedCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                        {/* Profile Info Row */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setEditProfileModalVisible(true);
                            }}
                            activeOpacity={0.7}
                        >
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
                                    <View style={[styles.avatarCircle, { backgroundColor: isDark ? '#143323' : '#E8F5E9', borderColor: colors.primary }]}>
                                        {getInitials(name) ? (
                                            <Text style={[styles.avatarInitials, { color: colors.primary, fontFamily: fonts.bold, includeFontPadding: false }]}>
                                                {getInitials(name)}
                                            </Text>
                                        ) : (
                                            <Ionicons name="person-outline" size={20} color={colors.primary} />
                                        )}
                                    </View>
                                )}
                                <View style={[styles.pencilBadge, { backgroundColor: colors.primary }]}>
                                    <Ionicons name="camera-outline" size={10} color="#FFFFFF" />
                                </View>
                            </TouchableOpacity>

                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 16 }]} numberOfLines={1}>
                                    {name || (isUrdu ? 'محترم صارف' : 'Profile User')}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {email || (isUrdu ? 'ای میل درج نہیں' : 'No email set')}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular, fontSize: 12, marginTop: 2 }, isUrdu && { fontSize: 12 }]} numberOfLines={1}>
                                    {isUrdu ? `رکنیت: ${memberSince || 'نومبر ۲۰۲۶'}` : `Member since: ${memberSince || 'Nov 2026'}`}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Password & Security */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setPasswordError('');
                                setPasswordSuccess('');
                                setSecurityModalVisible(true);
                            }}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="lock-closed-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'پاس ورڈ اور سیکیورٹی' : 'Password & Security'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {isUrdu ? 'لاگ ان پاس ورڈ اور اکاؤنٹ تصدیق' : 'Manage account password & login'}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* App Theme */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => toggleExpandedRow('theme')}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="color-palette-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'ظاہری انداز (Theme)' : 'App Theme'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {theme === 'light' ? (isUrdu ? 'روشن موڈ فعال ہے' : 'Light mode active') : (isUrdu ? 'تاریک موڈ فعال ہے' : 'Dark mode active')}
                                </Text>
                            </View>
                            <Ionicons
                                name={expandedRow === 'theme' ? 'chevron-down' : 'chevron-forward'}
                                size={17}
                                color={expandedRow === 'theme' ? colors.primary : colors.textPlaceholder}
                            />
                        </TouchableOpacity>

                        {expandedRow === 'theme' && (
                            <View style={styles.inlineExpandedContainer}>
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
                        )}

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* App Language */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => toggleExpandedRow('language')}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="globe-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'ایپ کی زبان (Language)' : 'App Language'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {language === 'ur' ? 'اردو (Urdu) منتخب ہے' : 'English active'}
                                </Text>
                            </View>
                            <Ionicons
                                name={expandedRow === 'language' ? 'chevron-down' : 'chevron-forward'}
                                size={17}
                                color={expandedRow === 'language' ? colors.primary : colors.textPlaceholder}
                            />
                        </TouchableOpacity>

                        {expandedRow === 'language' && (
                            <View style={styles.inlineExpandedContainer}>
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
                        )}
                    </View>

                    {/* =========================================================================
                        SECTION 2: PRAYER TIMINGS & LOCATION
                       ========================================================================= */}
                    <Text style={[styles.sectionHeading, { color: colors.secondaryText, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'اوقاتِ نماز اور مقام' : 'PRAYER TIMINGS & LOCATION'}
                    </Text>
                    <View style={[styles.groupedCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                        {/* Calculation Method */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => toggleExpandedRow('calcMethod')}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="calculator-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'طریقۂ حساب (Method)' : 'Calculation Method'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {calcMethod === 'karachi'
                                        ? (isUrdu ? 'جامعۃ العلوم الاسلامیہ کراچی' : 'Karachi (UIS)')
                                        : calcMethod === 'makkah'
                                        ? (isUrdu ? 'ام القریٰ (مکہ مکرمہ)' : 'Umm al-Qura')
                                        : calcMethod === 'isna'
                                        ? (isUrdu ? 'اسنا (شمالی امریکہ)' : 'ISNA (N. America)')
                                        : (isUrdu ? 'رابطہ عالم اسلامی' : 'Muslim World League')}
                                </Text>
                            </View>
                            <Ionicons
                                name={expandedRow === 'calcMethod' ? 'chevron-down' : 'chevron-forward'}
                                size={17}
                                color={expandedRow === 'calcMethod' ? colors.primary : colors.textPlaceholder}
                            />
                        </TouchableOpacity>

                        {expandedRow === 'calcMethod' && (
                            <View style={styles.inlineExpandedContainer}>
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
                        )}

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Current City / Location */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setTempCityInput(locationCity);
                                setCityModalVisible(true);
                            }}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="location-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'مقام اور شہر' : 'Current City / Location'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {locationCity} • {autoLocation ? (isUrdu ? 'خودکار GPS فعال' : 'Auto GPS Enabled') : (isUrdu ? 'دستی تعین' : 'Manual')}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Auto-Location (GPS) Toggle */}
                        <View style={styles.settingRow}>
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="navigate-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'خودکار مقام کی تلاش' : 'Auto-Location (GPS)'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {autoLocation ? (isUrdu ? 'آلے کے GPS سے خودکار ہم آہنگی' : 'Syncing coordinates via GPS') : (isUrdu ? 'دستی منتخب شدہ شہر' : 'Using manually selected city')}
                                </Text>
                            </View>
                            <Switch
                                value={autoLocation}
                                onValueChange={handleToggleAutoLocation}
                                trackColor={{ false: colors.border, true: colors.primaryLight }}
                                thumbColor={autoLocation ? colors.primary : '#FFFFFF'}
                            />
                        </View>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Asr Juristic Method */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => toggleExpandedRow('asrMethod')}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="time-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'نمازِ عصر کا طریقہ' : 'Asr Juristic Method'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {asrMethod === 'hanafi' ? (isUrdu ? 'حنفی (سایہ دو مثل)' : 'Hanafi (Shadow ratio 2:1)') : (isUrdu ? 'شافعی / معیاری (سایہ ایک مثل)' : 'Shafi / Standard (1:1)')}
                                </Text>
                            </View>
                            <Ionicons
                                name={expandedRow === 'asrMethod' ? 'chevron-down' : 'chevron-forward'}
                                size={17}
                                color={expandedRow === 'asrMethod' ? colors.primary : colors.textPlaceholder}
                            />
                        </TouchableOpacity>

                        {expandedRow === 'asrMethod' && (
                            <View style={styles.inlineExpandedContainer}>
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
                        )}

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Discreet Exempt Days Toggle */}
                        <View style={styles.settingRow}>
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="calendar-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'رخصت کے ایام' : 'Enable Exempt Days'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {isUrdu ? 'حیض و نفاس کے ایام کے لیے اختیاری سہولت' : 'Discreet opt-in for monthly pauses'}
                                </Text>
                            </View>
                            <Switch
                                value={enableExemptDays}
                                onValueChange={handleToggleExemptDays}
                                trackColor={{ false: colors.border, true: colors.primaryLight }}
                                thumbColor={enableExemptDays ? colors.primary : '#FFFFFF'}
                            />
                        </View>
                    </View>

                    {/* =========================================================================
                        SECTION 3: NOTIFICATIONS & ALERTS
                       ========================================================================= */}
                    <Text style={[styles.sectionHeading, { color: colors.secondaryText, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'اطلاعات اور یاد دہانیاں' : 'NOTIFICATIONS & ALERTS'}
                    </Text>
                    <View style={[styles.groupedCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                        {/* Prayer Alerts Row */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setPrayerAlertsSheetVisible(true);
                            }}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="notifications-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'نمازوں کے نوٹیفکیشن الرٹس' : 'Prayer Notification Alerts'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {prayerAlertMode === 'adhan'
                                        ? (isUrdu ? 'اذان کی آواز (تمام ۵ نمازیں)' : 'Adhan Sound (All 5 Prayers)')
                                        : prayerAlertMode === 'tone'
                                        ? (isUrdu ? 'معیاری ٹون' : 'Standard Tone')
                                        : prayerAlertMode === 'silent'
                                        ? (isUrdu ? 'خاموش بینر' : 'Silent Banner')
                                        : (isUrdu ? 'الرٹس بند' : 'Alerts Disabled')}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {REMINDER_OPTIONS.map((option) => {
                            const reminder = azkarReminders.find(item => item.id === option.id)
                                ?? DEFAULT_REMINDERS.find(item => item.id === option.id);
                            const { hour, minute } = option.id === 'daily_check_in'
                                ? parseTimeStringToHourMinute(dailyCheckInTime)
                                : option.id === 'friday_kahf'
                                    ? { hour: fridayKahfHour, minute: fridayKahfMinute }
                                    : { hour: reminder?.hour ?? 0, minute: reminder?.minute ?? 0 };
                            const enabled = option.id === 'daily_check_in'
                                ? dailyCheckInEnabled
                                : option.id === 'friday_kahf'
                                    ? fridayReminder
                                    : reminder?.enabled ?? false;
                            const title = isUrdu ? option.titleUr : option.title;
                            const time = formatClockTime(hour, minute);

                            return (
                                <React.Fragment key={option.id}>
                                    <View style={styles.settingRow}>
                                        <TouchableOpacity
                                            style={styles.reminderEditRow}
                                            onPress={() => openReminderEditor(option.id, hour, minute)}
                                            activeOpacity={0.7}
                                            accessibilityRole="button"
                                            accessibilityLabel={title}
                                            accessibilityHint={isUrdu ? 'یاد دہانی کا وقت تبدیل کریں' : 'Edit reminder time'}
                                        >
                                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                                <Ionicons name={option.icon} size={19} color={colors.primary} />
                                            </View>
                                            <View style={styles.rowContent}>
                                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                                    {title}
                                                </Text>
                                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                    {option.id === 'morning_azkar' && reminder?.timeMode === 'fajr_offset'
                                                        ? (enabled ? (isUrdu ? 'فجر کے ۳۰ منٹ بعد' : '30 min after Fajr') : (isUrdu ? 'بند (فجر کے ۳۰ منٹ بعد)' : 'Off (30 min after Fajr)'))
                                                        : option.id === 'evening_azkar' && reminder?.timeMode === 'asr_offset'
                                                        ? (enabled ? (isUrdu ? 'عصر کے ۱۵ منٹ بعد' : '15 min after Asr') : (isUrdu ? 'بند (عصر کے ۱۵ منٹ بعد)' : 'Off (15 min after Asr)'))
                                                        : option.id === 'friday_kahf'
                                                        ? (enabled ? (isUrdu ? `ہر جمعہ ${time}` : `Every Friday at ${time}`) : (isUrdu ? `بند (${time})` : `Off (${time})`))
                                                        : enabled
                                                            ? (isUrdu ? `روزانہ ${time}` : `Daily at ${time}`)
                                                            : (isUrdu ? `بند (${time})` : `Off (${time})`)}
                                                </Text>
                                            </View>
                                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                                        </TouchableOpacity>
                                    </View>
                                    <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />
                                </React.Fragment>
                            );
                        })}

                        {/* Full Notification Center Shortcut */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                navigation.navigate('Notification');
                            }}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="notifications-circle-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'اطلاعات کا مکمل سینٹر' : 'Notification Center'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {isUrdu ? 'تمام اطلاعات کی تاریخ اور ذاتی اوقات' : 'View notification logs & custom alerts'}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>
                    </View>

                    {/* =========================================================================
                        SECTION 4: QURAN & TYPOGRAPHY PREFERENCES
                       ========================================================================= */}
                    <Text style={[styles.sectionHeading, { color: colors.secondaryText, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'قرآن اور رسم الخط' : 'QURAN & TYPOGRAPHY'}
                    </Text>
                    <View style={[styles.groupedCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                        {/* Fonts & Size Settings Link */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                navigation.navigate('FontsAndSize');
                            }}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="text-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'فونٹس اور سائز کی تفصیلی سیٹنگز' : 'Fonts & Size Customization'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {arabicScript === 'indopak' ? 'Indo-Pak' : 'Uthmani'} • Arabic {arabicSize}px • Urdu {urduSize}px
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Quran Arabic Script Selection */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => toggleExpandedRow('script')}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="reader-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'قرآنی رسم الخط (Arabic Script)' : 'Quran Arabic Script'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {arabicScript === 'indopak' ? (isUrdu ? 'پاک و ہند (۱۶ سطری)' : 'Indo-Pak (16-Line)') : (isUrdu ? 'عثمانی مصحف مدینہ' : 'Madinah Uthmani')}
                                </Text>
                            </View>
                            <Ionicons
                                name={expandedRow === 'script' ? 'chevron-down' : 'chevron-forward'}
                                size={17}
                                color={expandedRow === 'script' ? colors.primary : colors.textPlaceholder}
                            />
                        </TouchableOpacity>

                        {expandedRow === 'script' && (
                            <View style={styles.inlineExpandedContainer}>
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
                        )}

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Urdu Translation Selection */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => toggleExpandedRow('translation')}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="language-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'اردو ترجمہ (Urdu Translation)' : 'Urdu Translation Selection'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {urduEdition === 'kanzuliman' ? (isUrdu ? 'کنز الایمان (امام احمد رضا خان)' : 'Kanzul Iman (Ahmad Raza Khan)') : (isUrdu ? 'مولانا فتح محمد جالندھری' : 'Fateh Muhammad Jalandhari')}
                                </Text>
                            </View>
                            <Ionicons
                                name={expandedRow === 'translation' ? 'chevron-down' : 'chevron-forward'}
                                size={17}
                                color={expandedRow === 'translation' ? colors.primary : colors.textPlaceholder}
                            />
                        </TouchableOpacity>

                        {expandedRow === 'translation' && (
                            <View style={styles.inlineExpandedContainer}>
                                {[
                                    { id: 'jalandhari', nameUr: 'مولانا فتح محمد جالندھری', nameEn: 'Fateh Muhammad Jalandhari' },
                                    { id: 'kanzuliman', nameUr: 'کنز الایمان (امام احمد رضا خان)', nameEn: 'Kanzul Iman (Ahmad Raza Khan)' },
                                ].map((ed, idx) => (
                                    <TouchableOpacity
                                        key={ed.id}
                                        style={[
                                            styles.flatSelectableRow,
                                            idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderLight },
                                        ]}
                                        onPress={() => handleSelectTranslationEdition(ed.id as any)}
                                        activeOpacity={0.7}
                                    >
                                        <View style={styles.rowLeft}>
                                            <Ionicons
                                                name={urduEdition === ed.id ? 'radio-button-on' : 'radio-button-off'}
                                                size={18}
                                                color={urduEdition === ed.id ? colors.primary : colors.textPlaceholder}
                                            />
                                            <Text
                                                style={[
                                                    styles.flatSelectableText,
                                                    { color: urduEdition === ed.id ? colors.primary : colors.text, fontFamily: urduEdition === ed.id ? fonts.bold : fonts.medium },
                                                    isUrdu && { fontSize: 14 },
                                                ]}
                                            >
                                                {isUrdu ? ed.nameUr : ed.nameEn}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                ))}

                                <Text
                                    style={[
                                        getUrduStyle({ isMultiLine: true, tightPadding: true }),
                                        { color: colors.text, textAlign: 'right', writingDirection: 'rtl', marginTop: 12 },
                                    ]}
                                >
                                    {urduEdition === 'kanzuliman' ? 'اے ہمارے رب! ہمیں دنیا میں بھلائی دے اور آخرت میں بھلائی دے اور ہمیں دوزخ کے عذاب سے بچا۔' : 'اے ہمارے رب! ہمیں دنیا میں بھی بھلائی عطا فرما اور آخرت میں بھی بھلائی عطا فرما اور ہمیں آگ کے عذاب سے بچا۔'}
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* =========================================================================
                        SECTION 5: TASBEEH & AUDIO PREFERENCES
                       ========================================================================= */}
                    <Text style={[styles.sectionHeading, { color: colors.secondaryText, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'تسبیح اور صوتی ترجیحات' : 'TASBIH & AUDIO'}
                    </Text>
                    <View style={[styles.groupedCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                        {/* Tap Sound Type Preset */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => toggleExpandedRow('soundPreset')}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="musical-notes-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'تسبیح کی صوتی آواز' : 'Tap Sound Type'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {soundPreset === 'wood' ? (isUrdu ? 'لکڑی کے دانے' : 'Wood Bead') : soundPreset === 'soft' ? (isUrdu ? 'نرم کلک' : 'Soft Tap') : (isUrdu ? 'ہلکا ارتعاش' : 'Subtle Vibration')}
                                </Text>
                            </View>
                            <Ionicons
                                name={expandedRow === 'soundPreset' ? 'chevron-down' : 'chevron-forward'}
                                size={17}
                                color={expandedRow === 'soundPreset' ? colors.primary : colors.textPlaceholder}
                            />
                        </TouchableOpacity>

                        {expandedRow === 'soundPreset' && (
                            <View style={styles.inlineExpandedContainer}>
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
                        )}

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Audio Volume Controls */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => toggleExpandedRow('volume')}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="volume-medium-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'آواز کی شدت' : 'Audio Volume'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {soundEnabled ? `${audioVolume}%` : (isUrdu ? 'خاموش (Muted)' : 'Muted')}
                                </Text>
                            </View>
                            <Ionicons
                                name={expandedRow === 'volume' ? 'chevron-down' : 'chevron-forward'}
                                size={17}
                                color={expandedRow === 'volume' ? colors.primary : colors.textPlaceholder}
                            />
                        </TouchableOpacity>

                        {expandedRow === 'volume' && (
                            <View style={styles.inlineExpandedContainer}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingVertical: 6 }}>
                                    <TouchableOpacity
                                        style={[styles.volumeStepBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
                                        onPress={() => handleVolumeStep(-20)}
                                        disabled={!soundEnabled || audioVolume <= 0}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons name="remove" size={18} color={soundEnabled ? colors.text : colors.textPlaceholder} />
                                    </TouchableOpacity>
                                    <Text style={[styles.volumeText, { color: colors.primary, fontFamily: fonts.bold, fontSize: 18, minWidth: 60, textAlign: 'center' }]}>
                                        {soundEnabled ? `${audioVolume}%` : '0%'}
                                    </Text>
                                    <TouchableOpacity
                                        style={[styles.volumeStepBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
                                        onPress={() => handleVolumeStep(20)}
                                        disabled={!soundEnabled || audioVolume >= 100}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons name="add" size={18} color={soundEnabled ? colors.text : colors.textPlaceholder} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Tap Sound Enable/Mute Toggle */}
                        <View style={styles.settingRow}>
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="volume-high-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'تسبیح کی آواز' : 'Enable Tap Sound'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {soundEnabled ? (isUrdu ? 'فعال' : 'Enabled') : (isUrdu ? 'خاموش' : 'Muted')}
                                </Text>
                            </View>
                            <Switch
                                value={soundEnabled}
                                onValueChange={handleToggleSound}
                                trackColor={{ false: colors.border, true: colors.primaryLight }}
                                thumbColor={soundEnabled ? colors.primary : '#FFFFFF'}
                            />
                        </View>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Subtle Haptic Vibration Toggle */}
                        <View style={styles.settingRow}>
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="phone-portrait-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'ہلکی وائبریشن (Haptics)' : 'Subtle Vibration (Haptics)'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {hapticsEnabled ? (isUrdu ? 'تسبیح اور بٹن دبانے پر لطیف ارتعاش' : 'Gentle physical feedback on bead tap') : (isUrdu ? 'غیر فعال' : 'Disabled')}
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

                    {/* =========================================================================
                        SECTION 6: APP INFO & COMMUNITY
                       ========================================================================= */}
                    <Text style={[styles.sectionHeading, { color: colors.secondaryText, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'معلومات اور کمیونٹی' : 'APP INFO & SUPPORT'}
                    </Text>
                    <View style={[styles.groupedCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                        {/* View App Intro */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={handleResetOnboarding}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="compass-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'ایپ کا تعارف دیکھیں' : 'View App Intro'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {isUrdu ? 'تعارفی اسکرینز اور بنیادی رہنمائی' : 'Take a quick tour of the app'}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* App Walkthrough Guide */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                navigation.navigate('Tracker', { startWalkthrough: true });
                            }}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="help-circle-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'ایپ کا تعارف اور رہنمائی' : 'App Walkthrough Guide'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {isUrdu ? 'نمازوں کا سراغ، قضا ریکوری اور خصوصیات کا تعارف' : 'Learn how to track prayers, recover Qaza, and reflect'}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Contributor & Developer Info */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setContributorModalVisible(true);
                            }}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="code-slash-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'تعاون کنندگان اور ڈویلپرز' : 'Contributor & Developer Info'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {isUrdu ? 'اوپن سورس کمیونٹی اور مستند تحقیق' : 'Islamic scholarship verification & development team'}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* Privacy Policy & Terms */}
                        <TouchableOpacity
                            style={styles.settingRow}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                void Linking.openURL('https://alihaafzal.github.io/MyDeenDiary/privacy-policy/').catch(() =>
                                    Alert.alert(isUrdu ? 'رازداری کی پالیسی نہیں کھل سکی' : 'Could not open the privacy policy')
                                );
                            }}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="shield-checkmark-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'رازداری کی پالیسی' : 'Privacy policy'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {isUrdu ? 'معلومات اور اکاؤنٹ حذف کرنے کی تفصیل' : 'Data use and account deletion'}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={17} color={colors.textPlaceholder} />
                        </TouchableOpacity>

                        <View style={[styles.hairlineDivider, { backgroundColor: colors.borderLight }]} />

                        {/* App Version Info */}
                        <View style={styles.settingRow}>
                            <View style={[styles.iconContainer, { backgroundColor: isDark ? '#143323' : '#E8F5E9' }]}>
                                <Ionicons name="hardware-chip-outline" size={19} color={colors.primary} />
                            </View>
                            <View style={styles.rowContent}>
                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'ایپ ورژن' : 'App Version'}
                                </Text>
                                <Text style={[styles.rowSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]} numberOfLines={1}>
                                    {isUrdu ? 'مائی دین ڈائری ورژن ۱.۰.۰ (تازہ ترین)' : 'My Deen Diary v1.0.0 (Build 2026.11)'}
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* Account actions */}
                    <View style={styles.standaloneSection}>
                        <TouchableOpacity
                            style={styles.standaloneButton}
                            onPress={handleSignOut}
                            activeOpacity={0.7}
                        >
                            <Text style={[styles.standaloneButtonText, { color: colors.text, fontFamily: fonts.medium }, isUrdu && { fontSize: 15 }]}>
                                {t('signOut')}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.standaloneButton}
                            onPress={() => setDeletionVisible(true)}
                            activeOpacity={0.7}
                        >
                            <Text style={[styles.standaloneButtonText, { color: colors.danger, fontFamily: fonts.medium }, isUrdu && { fontSize: 15 }]}>
                                {isUrdu ? 'اکاؤنٹ مستقل حذف کریں' : 'Delete Account Permanently'}
                            </Text>
                        </TouchableOpacity>
                    </View>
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
                        behavior="padding"
                        style={styles.actionSheetOverlay}
                    >
                        <View style={[styles.actionSheetContainer, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: '90%' }]}>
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

                            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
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
                                keyboardType="email-address"
                                autoCapitalize="none"
                                editable={false}
                                selectTextOnFocus={false}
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
                            </ScrollView>
                        </View>
                    </KeyboardAvoidingView>
                </Modal>

                <Modal
                    visible={reminderOption !== undefined}
                    animationType="slide"
                    transparent
                    onRequestClose={() => {
                        if (presetTapped && reminderEditor && selectedReminderTime) {
                            Alert.alert(
                                isUrdu ? 'وقت کی تبدیلی محفوظ کریں؟' : 'Save time change?',
                                isUrdu ? 'کیا آپ نیا وقت محفوظ کرنا چاہتے ہیں؟' : 'Do you want to save the new reminder time?',
                                [
                                    { text: isUrdu ? 'نہیں' : 'No', style: 'cancel', onPress: () => { setPresetTapped(false); setReminderEditor(null); } },
                                    { text: isUrdu ? 'ہاں' : 'Yes', onPress: () => { setPresetTapped(false); void updateReminder(reminderEditor, { hour: selectedReminderTime.hour, minute: selectedReminderTime.minute }); } },
                                ]
                            );
                        } else {
                            setPresetTapped(false);
                            setReminderEditor(null);
                        }
                    }}
                >
                    <KeyboardAvoidingView behavior="padding" style={styles.actionSheetOverlay}>
                        <SafeAreaView
                            edges={['bottom']}
                            style={[styles.actionSheetContainer, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: '90%' }]}
                        >
                            <View style={[styles.sheetGrabHandle, { backgroundColor: colors.border }]} />
                            <View style={styles.sheetHeaderRow}>
                                <Text style={[styles.actionSheetTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {isUrdu ? reminderOption?.titleUr : reminderOption?.title}
                                </Text>
                                <TouchableOpacity
                                    style={styles.sheetCloseBtn}
                                    onPress={() => {
                                        if (presetTapped && reminderEditor && selectedReminderTime) {
                                            Alert.alert(
                                                isUrdu ? 'وقت کی تبدیلی محفوظ کریں؟' : 'Save time change?',
                                                isUrdu ? 'کیا آپ نیا وقت محفوظ کرنا چاہتے ہیں؟' : 'Do you want to save the new reminder time?',
                                                [
                                                    { text: isUrdu ? 'نہیں' : 'No', style: 'cancel', onPress: () => { setPresetTapped(false); setReminderEditor(null); } },
                                                    { text: isUrdu ? 'ہاں' : 'Yes', onPress: () => { setPresetTapped(false); void updateReminder(reminderEditor, { hour: selectedReminderTime.hour, minute: selectedReminderTime.minute }); } },
                                                ]
                                            );
                                        } else {
                                            setPresetTapped(false);
                                            setReminderEditor(null);
                                        }
                                    }}
                                    accessibilityLabel={isUrdu ? 'بند کریں' : 'Close'}
                                >
                                    <Ionicons name="close" size={22} color={colors.secondaryText} />
                                </TouchableOpacity>
                            </View>
                            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                                {reminderEditor && (() => {
                                    const editorEnabled = reminderEditor === 'daily_check_in'
                                        ? dailyCheckInEnabled
                                        : reminderEditor === 'friday_kahf'
                                            ? fridayReminder
                                            : Boolean(azkarReminders.find(item => item.id === reminderEditor)?.enabled);
                                    return (
                                        <View style={[styles.settingRow, { paddingHorizontal: 0, paddingTop: 4, paddingBottom: 12, marginBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight }]}>
                                            <View style={styles.rowContent}>
                                                <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                                    {isUrdu ? 'یاد دہانی فعال کریں' : 'Enable reminder'}
                                                </Text>
                                            </View>
                                            <Switch
                                                value={editorEnabled}
                                                disabled={savingReminder}
                                                onValueChange={value => updateReminder(reminderEditor, { enabled: value })}
                                                accessibilityLabel={isUrdu ? 'یاد دہانی فعال کریں' : 'Enable reminder'}
                                                trackColor={{ false: colors.border, true: colors.primaryLight }}
                                                thumbColor={editorEnabled ? colors.primary : '#FFFFFF'}
                                            />
                                        </View>
                                    );
                                })()}
                                <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'مجوزہ اوقات' : 'Suggested times'}
                                </Text>
                                <View style={styles.optionPillGrid}>
                                    {reminderEditor === 'morning_azkar' && (
                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            style={[styles.optionPill, {
                                                borderColor: (morningUsesFajr && !presetTapped) ? colors.primary : colors.border,
                                                backgroundColor: (morningUsesFajr && !presetTapped) ? colors.primaryLight : colors.background,
                                            }]}
                                            onPress={() => { setPresetTapped(false); void updateReminder('morning_azkar', { timeMode: 'fajr_offset' }); }}
                                        >
                                            <Text style={[styles.optionPillText, { color: (morningUsesFajr && !presetTapped) ? colors.primary : colors.text, fontFamily: fonts.semiBold }]}>{isUrdu ? 'فجر کے ۳۰ منٹ بعد' : '30 min after Fajr'}</Text>
                                        </TouchableOpacity>
                                    )}
                                    {reminderEditor === 'evening_azkar' && (
                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            style={[styles.optionPill, {
                                                borderColor: (eveningUsesAsr && !presetTapped) ? colors.primary : colors.border,
                                                backgroundColor: (eveningUsesAsr && !presetTapped) ? colors.primaryLight : colors.background,
                                            }]}
                                            onPress={() => { setPresetTapped(false); void updateReminder('evening_azkar', { timeMode: 'asr_offset' }); }}
                                        >
                                            <Text style={[styles.optionPillText, { color: (eveningUsesAsr && !presetTapped) ? colors.primary : colors.text, fontFamily: fonts.semiBold }]}>15 min after Asr</Text>
                                        </TouchableOpacity>
                                    )}
                                    {reminderOption?.presetHours.map((value) => {
                                        const hour = Math.floor(value);
                                        const minute = value % 1 ? 30 : 0;
                                        const offsetActive = !presetTapped && ((reminderEditor === 'morning_azkar' && morningUsesFajr) || (reminderEditor === 'evening_azkar' && eveningUsesAsr));
                                        const selected = !offsetActive && selectedReminderTime?.hour === hour && selectedReminderTime.minute === minute;
                                        return (
                                            <TouchableOpacity
                                                key={value}
                                                accessibilityRole="radio"
                                                accessibilityState={{ selected }}
                                                style={[styles.optionPill, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primaryLight : colors.background }]}
                                                onPress={() => { setPresetTapped(true); setReminderDraft(createClockTime(hour, minute)); }}
                                            >
                                                <Text style={[styles.optionPillText, { color: selected ? colors.primary : colors.text, fontFamily: fonts.semiBold }]}>
                                                    {formatClockTime(hour, minute)}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                {reminderOption && <ClockTimePicker value={reminderDraft} onChange={setReminderDraft} />}

                                <TouchableOpacity
                                    style={[styles.updateBtn, { backgroundColor: colors.primary, opacity: selectedReminderTime && !savingReminder ? 1 : 0.5 }]}
                                    disabled={!selectedReminderTime || savingReminder}
                                    onPress={() => {
                                        if (reminderEditor && selectedReminderTime) {
                                            void updateReminder(reminderEditor, selectedReminderTime);
                                        }
                                    }}
                                >
                                    <Text style={[styles.updateBtnText, { fontFamily: fonts.bold }]}>
                                        {isUrdu ? 'وقت محفوظ کریں' : 'Save time'}
                                    </Text>
                                </TouchableOpacity>
                            </ScrollView>
                        </SafeAreaView>
                    </KeyboardAvoidingView>
                </Modal>

                {/* Photo Preview Modal */}
                <Modal
                    visible={imagePreviewModal}
                    animationType="slide"
                    transparent
                    onRequestClose={() => {
                        if (savingPhoto) return;
                        setImagePreviewModal(false);
                        setTempSelectedImage(null);
                    }}
                >
                    <View style={styles.actionSheetOverlay}>
                        <SafeAreaView edges={['bottom']} style={[styles.actionSheetContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={[styles.sheetGrabHandle, { backgroundColor: colors.border }]} />
                            <Text style={[styles.actionSheetTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                {isUrdu ? 'پروفائل تصویر پیش منظر' : 'Profile Picture Preview'}
                            </Text>
                            <Text style={[styles.photoModalSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {isUrdu ? 'تصویر کا حتمی پیش منظر دیکھ کر محفوظ کریں' : 'Confirm how your selected picture will look'}
                            </Text>

                            {tempSelectedImage && (
                                <View style={styles.previewImageRound}>
                                    <View
                                        ref={photoPreviewRef}
                                        collapsable={false}
                                        style={styles.photoCropViewport}
                                        onStartShouldSetResponder={() => editingPhotoCrop && photoCrop.scale > 1 && !savingPhoto}
                                        onResponderGrant={({ nativeEvent }) => {
                                            cropDrag.current = { pageX: nativeEvent.pageX, pageY: nativeEvent.pageY, x: photoCrop.x, y: photoCrop.y };
                                        }}
                                        onResponderMove={({ nativeEvent }) => {
                                            const drag = cropDrag.current;
                                            setPhotoCrop(limitPhotoCrop(photoCrop.scale, drag.x + nativeEvent.pageX - drag.pageX, drag.y + nativeEvent.pageY - drag.pageY));
                                        }}
                                    >
                                        <Image
                                            source={{ uri: tempSelectedImage }}
                                            style={[styles.photoCropViewport, {
                                                transform: [{ translateX: photoCrop.x }, { translateY: photoCrop.y }, { scale: photoCrop.scale }],
                                            }]}
                                        />
                                    </View>
                                    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: PHOTO_PREVIEW_SIZE / 2, borderWidth: 3, borderColor: colors.primary }]} />
                                </View>
                            )}
                            <TouchableOpacity disabled={savingPhoto} accessibilityRole="button" accessibilityState={{ expanded: editingPhotoCrop }}
                                onPress={() => setEditingPhotoCrop(value => !value)}
                                style={{ alignSelf: 'center', padding: 8 }}>
                                <Text style={{ color: colors.primary, fontFamily: fonts.semiBold }}>
                                    {editingPhotoCrop ? (isUrdu ? 'ہو گیا' : 'Done editing') : (isUrdu ? 'تصویر تراشیں' : 'Edit crop')}
                                </Text>
                            </TouchableOpacity>
                            {editingPhotoCrop && (
                                <View style={styles.photoCropControls}>
                                    {([-0.25, 0.25] as const).map(delta => (
                                        <TouchableOpacity key={delta} disabled={savingPhoto} accessibilityRole="button"
                                            accessibilityLabel={delta < 0 ? (isUrdu ? 'چھوٹا کریں' : 'Zoom out') : (isUrdu ? 'بڑا کریں' : 'Zoom in')}
                                            style={{ padding: 10 }}
                                            onPress={() => setPhotoCrop(current => limitPhotoCrop(Math.max(1, Math.min(3, current.scale + delta)), current.x, current.y))}>
                                            <Ionicons name={delta < 0 ? 'remove' : 'add'} size={22} color={colors.primary} />
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            )}

                            <View style={styles.photoModalActionRow}>
                                <TouchableOpacity
                                    disabled={savingPhoto}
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

                                <TouchableOpacity disabled={savingPhoto} style={[styles.applyPhotoBtn, { backgroundColor: colors.primary }]} onPress={handleApplyPhoto}>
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
                        </SafeAreaView>
                    </View>
                </Modal>

                {/* Monthly History Modal */}
                <Modal
                    visible={historyModalVisible}
                    animationType="slide"
                    transparent
                    onRequestClose={() => setHistoryModalVisible(false)}
                >
                    <View style={styles.actionSheetOverlay}>
                        <SafeAreaView edges={['bottom']} style={[styles.actionSheetContainer, styles.historySheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={[styles.sheetGrabHandle, { backgroundColor: colors.border }]} />
                            <View style={styles.sheetHeaderRow}>
                                <Text style={[styles.actionSheetTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {t('monthlyMatrixTitle')}
                                </Text>
                                <TouchableOpacity onPress={() => setHistoryModalVisible(false)}>
                                    <Ionicons name="close" size={22} color={colors.secondaryText} />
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
                    </View>
                </Modal>

                <Modal visible={deletionVisible} animationType="slide" transparent onRequestClose={closeDeletion}>
                    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.actionSheetOverlay}>
                        <View style={[styles.actionSheetContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={styles.sheetHeaderRow}>
                                <Text style={[styles.actionSheetTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'اکاؤنٹ مستقل حذف کریں' : 'Delete Account Permanently'}
                                </Text>
                                <TouchableOpacity onPress={closeDeletion} disabled={deletingAccount || serverDeletionConfirmed} style={styles.sheetCloseBtn}>
                                    <Ionicons name="close" size={22} color={colors.secondaryText} />
                                </TouchableOpacity>
                            </View>
                            <Text style={{ color: colors.secondaryText, fontFamily: fonts.regular, marginBottom: 12 }}>
                                {serverDeletionConfirmed
                                    ? (isUrdu ? 'اس فون سے باقی ڈیٹا حذف کرنے کے لیے دوبارہ کوشش کریں۔' : 'Retry to finish clearing your data from this phone.')
                                    : (isUrdu ? 'اکاؤنٹ اور اس کا ڈیٹا مستقل حذف کرنے کے لیے اپنا موجودہ پاس ورڈ درج کریں۔' : 'Enter your current password to permanently delete your account and its data.')}
                            </Text>
                            {!serverDeletionConfirmed && (
                                <TextInput
                                    style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text, fontFamily: fonts.medium }]}
                                    value={deletionPassword}
                                    onChangeText={setDeletionPassword}
                                    editable={!deletingAccount}
                                    secureTextEntry
                                    autoCapitalize="none"
                                    placeholder={isUrdu ? 'موجودہ پاس ورڈ' : 'Current password'}
                                    placeholderTextColor={colors.textPlaceholder}
                                />
                            )}
                            <TouchableOpacity
                                accessibilityRole="button"
                                disabled={deletingAccount || (!serverDeletionConfirmed && !deletionPassword)}
                                onPress={handleDeleteAccount}
                                style={{ backgroundColor: colors.danger, alignItems: 'center', padding: 14, borderRadius: 10, marginTop: 12, opacity: deletingAccount || (!serverDeletionConfirmed && !deletionPassword) ? 0.55 : 1 }}
                            >
                                {deletingAccount ? <ActivityIndicator color="#FFFFFF" /> : (
                                    <Text style={{ color: '#FFFFFF', fontFamily: fonts.bold }}>
                                        {serverDeletionConfirmed ? (isUrdu ? 'دوبارہ کوشش کریں' : 'Retry cleanup') : (isUrdu ? 'مستقل حذف کریں' : 'Delete permanently')}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </KeyboardAvoidingView>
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
                                maxLength={PASSWORD_MAX_LENGTH}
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
                                maxLength={PASSWORD_MAX_LENGTH}
                                placeholder={isUrdu ? 'نیا پاس ورڈ درج کریں (۶ تا ۱۲ حروف)' : 'Enter new password (6 to 12 characters)'}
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
                                maxLength={PASSWORD_MAX_LENGTH}
                                placeholder={isUrdu ? 'نئے پاس ورڈ کی دوبارہ تصدیق کریں' : 'Confirm new password'}
                                placeholderTextColor={colors.textPlaceholder}
                            />

                            <TouchableOpacity
                                style={[styles.updateBtn, { backgroundColor: colors.primary, marginTop: 4 }]}
                                onPress={handleChangePasswordSubmit}
                                disabled={passwordSaving}
                                activeOpacity={0.85}
                            >
                                {passwordSaving ? <ActivityIndicator color="#FFFFFF" /> : (
                                    <Text style={[styles.updateBtnText, { fontFamily: fonts.bold }]}>
                                        {isUrdu ? 'پاس ورڈ تبدیل کریں' : 'Update Password'}
                                    </Text>
                                )}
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
                                        : 'Arabic Quran text: Tanzil Project (tanzil.net). Recitation datasets also draw from the King Fahd Complex for the Printing of the Holy Quran (KFGQPC). Urdu translations follow verified classical manuscripts.'}
                                </Text>

                                <Text style={[styles.aboutDialogBody, { color: colors.secondaryText, fontFamily: fonts.regular, marginTop: 4 }]}>
                                    https://tanzil.net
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
                                <TouchableOpacity onPress={() => Linking.openURL('mailto:mydeendiary.app@gmail.com')} activeOpacity={0.7}>
                                    <Text style={[styles.aboutDialogBody, { color: colors.primary, fontFamily: fonts.semiBold, marginTop: 6, textDecorationLine: 'underline' }]}>
                                        mydeendiary.app@gmail.com
                                    </Text>
                                </TouchableOpacity>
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

                {/* Prayer Alerts Bottom Sheet */}
                <PrayerAlertsSheet
                    visible={prayerAlertsSheetVisible}
                    onClose={() => setPrayerAlertsSheetVisible(false)}
                    userEmail={email}
                    onSaved={(modes) => {
                        setPerPrayerAlertModes(modes);
                        const unique = Array.from(new Set(Object.values(modes)));
                        if (unique.length === 1) {
                            setPrayerAlertMode(unique[0] as any);
                        }
                    }}
                />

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
    scroll: { paddingBottom: 32 },

    sectionHeading: {
        fontSize: 12,
        letterSpacing: 0.8,
        textTransform: 'uppercase',
        marginTop: 20,
        marginBottom: 8,
        marginLeft: 4,
    },
    groupedCard: {
        borderRadius: 16,
        borderWidth: 1,
        overflow: 'hidden',
        marginBottom: 4,
    },
    settingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 13,
        paddingHorizontal: 14,
    },
    iconContainer: {
        width: 38,
        height: 38,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 13,
    },
    rowContent: {
        flex: 1,
        justifyContent: 'center',
    },
    rowTitle: {
        fontSize: 15.5,
    },
    rowSubtitle: {
        fontSize: 12.5,
        marginTop: 2,
    },
    hairlineDivider: {
        height: StyleSheet.hairlineWidth,
        marginLeft: 65,
    },
    inlineExpandedContainer: {
        paddingHorizontal: 14,
        paddingTop: 4,
        paddingBottom: 14,
    },
    standaloneSection: {
        marginTop: 16,
        gap: 6,
    },
    standaloneButton: {
        minHeight: 48,
        justifyContent: 'center',
        paddingVertical: 12,
        paddingHorizontal: 14,
    },
    standaloneButtonText: {
        fontSize: 15.5,
    },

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
    avatarWrapper: { position: 'relative', marginRight: 14 },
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
    flatInteractiveRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 10,
    },
    flatSelectableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 4,
    },
    flatSelectableText: {
        fontSize: 14,
    },
    standaloneAccountActions: {
        marginTop: 18,
        marginBottom: 36,
        paddingHorizontal: 4,
    },
    flatActionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 14,
        paddingHorizontal: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    flatActionLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    flatActionText: {
        fontSize: 15,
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
    reminderEditRow: { flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 8 },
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

    photoModalSub: { fontSize: 12, marginTop: 4, marginBottom: 16 },
    previewImageRound: {
        width: PHOTO_PREVIEW_SIZE,
        height: PHOTO_PREVIEW_SIZE,
        borderRadius: PHOTO_PREVIEW_SIZE / 2,
        alignSelf: 'center',
        overflow: 'hidden',
    },
    photoCropViewport: { width: PHOTO_PREVIEW_SIZE, height: PHOTO_PREVIEW_SIZE, overflow: 'hidden' },
    photoCropControls: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginBottom: 8 },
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

    historySheet: { height: '90%' },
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
