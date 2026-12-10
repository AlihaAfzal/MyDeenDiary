import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Switch,
    Modal,
    TextInput,
    Alert,
    KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import ClockTimePicker, { createClockTime, formatClockTime, parseClockTime } from '../components/ClockTimePicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { savePrayerPromptProgress } from '../services/trackingService';
import {
    NotificationItem,
    ReminderSetting,
    loadNotifications,
    saveNotifications,
    loadReminderSettings,
    getNextPrayerBasedReminderTime,
    saveReminderSettings,
    syncScheduledNotifications,
    markAllNotificationsAsRead,
    resolvePrayerPromptNotification,
    cancelReminderNotification,
    registerNotificationReceivedListener,
} from '../services/notificationService';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import { syncPrayerMissedStatusForDate, QazaPrayerKey } from '../services/qazaService';

export default function NotificationScreen({ navigation }: any) {
    const { colors, isDark } = useTheme();
    const { t, isUrdu, fonts } = useLanguage();

    const [activeTab, setActiveTab] = useState<'alerts' | 'reminders'>('alerts');
    const [userEmail, setUserEmail] = useState<string>('');
    const resolvingPrayerPrompt = useRef(false);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [reminders, setReminders] = useState<ReminderSetting[]>([]);
    const [nextPrayerTimes, setNextPrayerTimes] = useState<Record<string, Date>>({});

    useEffect(() => {
        let active = true;
        const prayerBased = reminders.filter(r => r.timeMode === 'fajr_offset' || r.timeMode === 'asr_offset');
        Promise.all(prayerBased.map(async r => ({ id: r.id, time: await getNextPrayerBasedReminderTime(r) })))
            .then(results => {
                if (!active) return;
                const next: Record<string, Date> = {};
                results.forEach(({ id, time }) => { if (time) next[id] = time; });
                setNextPrayerTimes(next);
            });
        return () => { active = false; };
    }, [reminders]);

    // Reminder modal (Add or Edit)
    const [modalVisible, setModalVisible] = useState(false);
    const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
    const [reminderTitle, setReminderTitle] = useState('');
    const [reminderTime, setReminderTime] = useState(() => createClockTime(21, 0));
    const selectedReminderTime = parseClockTime(reminderTime);

    useEffect(() => {
        initData();
        const sub = registerNotificationReceivedListener(() => {
            AsyncStorage.getItem('userEmail').then((email) => {
                loadNotifications(email || undefined).then(setNotifications);
            });
        });
        return () => {
            sub.remove();
        };
    }, []);

    useFocusEffect(useCallback(() => {
        let active = true;
        loadReminderSettings().then(saved => {
            if (active) setReminders(saved);
        });
        return () => { active = false; };
    }, []));

    const initData = async () => {
        const email = (await AsyncStorage.getItem('userEmail')) || '';
        setUserEmail(email);
        // Automatically mark all as read upon opening Notification Center to clear the badge
        const readNotifs = await markAllNotificationsAsRead(email);
        const rems = await loadReminderSettings();
        setNotifications(readNotifs);
        setReminders(rems);
    };

    const handleClearAll = () => {
        soundHapticService.triggerFeedback();
        Alert.alert(
            isUrdu ? 'الرٹس صاف کریں' : 'Clear Notifications',
            isUrdu
                ? 'کیا آپ واقعی تمام نوٹیفکیشن ہسٹری صاف کرنا چاہتے ہیں؟'
                : 'Are you sure you want to clear all notification history?',
            [
                { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                {
                    text: isUrdu ? 'صاف کریں' : 'Clear All',
                    style: 'destructive',
                    onPress: async () => {
                        setNotifications([]);
                        await saveNotifications([], userEmail);
                    },
                },
            ]
        );
    };

    const handleResolvePrayerPrompt = async (item: NotificationItem, status: 'prayed' | 'missed') => {
        if (!item.prayerKey || !item.dateStr || resolvingPrayerPrompt.current) return;

        resolvingPrayerPrompt.current = true;
        soundHapticService.triggerFeedback();
        try {
            const isPrayed = status === 'prayed';
            await savePrayerPromptProgress(item.dateStr, item.prayerKey, isPrayed, userEmail);
            await syncPrayerMissedStatusForDate(
                item.dateStr,
                item.prayerKey as QazaPrayerKey,
                isPrayed,
                userEmail
            );
            const updated = await resolvePrayerPromptNotification(item.id, status, userEmail || undefined);
            setNotifications(updated);
        } catch {
            Alert.alert(
                isUrdu ? 'نماز کا ریکارڈ اپ ڈیٹ نہیں ہو سکا' : 'Could not update prayer record',
                isUrdu ? 'دوبارہ کوشش کریں۔' : 'Please try again.'
            );
        } finally {
            resolvingPrayerPrompt.current = false;
        }
    };

    const handleMarkAllRead = async () => {
        soundHapticService.triggerFeedback();
        const updated = await markAllNotificationsAsRead(userEmail);
        setNotifications(updated);
    };

    const handleDeleteNotification = async (id: string) => {
        soundHapticService.triggerFeedback();
        const updated = notifications.filter((n) => n.id !== id);
        setNotifications(updated);
        await saveNotifications(updated, userEmail);
    };

    const handleToggleReminder = async (id: string) => {
        soundHapticService.triggerFeedback();
        const updated = reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
        setReminders(updated);
        const synced = await syncScheduledNotifications(updated, id);
        setReminders(synced);
    };

    const openAddModal = () => {
        soundHapticService.triggerFeedback();
        setEditingReminderId(null);
        setReminderTitle('');
        setReminderTime(createClockTime(21, 0));
        setModalVisible(true);
    };

    const openEditModal = (r: ReminderSetting) => {
        soundHapticService.triggerFeedback();
        setEditingReminderId(r.id);
        setReminderTitle(r.title);

        const displayTime = nextPrayerTimes[r.id];
        setReminderTime(createClockTime(displayTime?.getHours() ?? r.hour, displayTime?.getMinutes() ?? r.minute));
        setModalVisible(true);
    };

    const handleSaveReminder = async () => {
        soundHapticService.triggerFeedback();
        if (!reminderTitle.trim()) {
            Alert.alert(
                isUrdu ? 'ضروری' : 'Required',
                isUrdu ? 'برائے مہربانی یاد دہانی کا عنوان درج کریں۔' : 'Please enter a title for the reminder.'
            );
            return;
        }

        if (!selectedReminderTime) return;
        const { hour: h24, minute: m } = selectedReminderTime;
        const displayTime = formatClockTime(h24, m);

        let updated: ReminderSetting[];

        if (editingReminderId) {
            const existing = reminders.find((r) => r.id === editingReminderId);
            if (existing?.notificationId) {
                await cancelReminderNotification(existing.notificationId);
            }
            updated = reminders.map((r) =>
                r.id === editingReminderId
                    ? {
                          ...r,
                          title: reminderTitle.trim(),
                          subtitle: `Daily at ${displayTime}`,
                          hour: h24,
                          minute: m,
                          ...(r.id === 'evening_azkar' || r.id === 'morning_azkar' ? { timeMode: 'fixed' as const } : {}),
                          notificationId: undefined,
                      }
                    : r
            );
        } else {
            const newReminder: ReminderSetting = {
                id: `custom_${Date.now()}`,
                title: reminderTitle.trim(),
                subtitle: `Daily at ${displayTime}`,
                hour: h24,
                minute: m,
                enabled: true,
                type: 'custom',
            };
            updated = [...reminders, newReminder];
        }

        setReminders(updated);
        const synced = await syncScheduledNotifications(updated, editingReminderId || undefined);
        setReminders(synced);

        setModalVisible(false);
    };

    const handleDeleteReminder = (reminder: ReminderSetting) => {
        soundHapticService.triggerFeedback();
        Alert.alert(
            isUrdu ? 'یاد دہانی حذف کریں' : 'Delete Reminder',
            isUrdu
                ? `کیا آپ واقعی "${reminder.title}" کو حذف کرنا چاہتے ہیں؟`
                : `Are you sure you want to delete "${reminder.title}"?`,
            [
                { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                {
                    text: isUrdu ? 'حذف کریں' : 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        if (reminder.notificationId) {
                            await cancelReminderNotification(reminder.notificationId);
                        }
                        const updated = reminders.filter((r) => r.id !== reminder.id);
                        setReminders(updated);
                        const synced = await syncScheduledNotifications(updated);
                        setReminders(synced);
                    },
                },
            ]
        );
    };

    const getIconForType = (type: string) => {
        switch (type) {
            case 'prayer':
                return 'time-outline';
            case 'azkar':
                return 'book-outline';
            case 'reminder':
                return 'alarm-outline';
            default:
                return 'notifications-outline';
        }
    };

    const unreadCount = notifications.filter((n) => !n.read).length;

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
                        {isUrdu ? 'اطلاعات' : 'Notification Center'}
                    </Text>

                    <View style={styles.rightSpacer}>
                        {activeTab === 'alerts' && notifications.length > 0 && (
                            <TouchableOpacity onPress={handleClearAll} activeOpacity={0.7}>
                                <Text style={[styles.clearAllText, { fontFamily: fonts.semiBold }]}>
                                    {t('clearAllAlerts')}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
            </SafeAreaView>

            <View style={[styles.bodyContainer, { backgroundColor: colors.background }]}>
                {/* Segmented Control */}
                <View style={[styles.tabSegmentContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <TouchableOpacity
                        style={[
                            styles.segmentBtn,
                            activeTab === 'alerts' && [styles.segmentBtnActive, { backgroundColor: colors.primaryLight }],
                        ]}
                        onPress={() => {
                            soundHapticService.triggerFeedback();
                            setActiveTab('alerts');
                        }}
                        activeOpacity={0.8}
                    >
                        <Text
                            style={[
                                styles.segmentBtnText,
                                { color: activeTab === 'alerts' ? colors.primary : colors.secondaryText, fontFamily: fonts.semiBold, includeFontPadding: false },
                                isUrdu && { fontSize: 14 },
                            ]}
                        >
                            {t('alertsHistoryTab')} {unreadCount > 0 && `(${unreadCount})`}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            styles.segmentBtn,
                            activeTab === 'reminders' && [styles.segmentBtnActive, { backgroundColor: colors.primaryLight }],
                        ]}
                        onPress={() => {
                            soundHapticService.triggerFeedback();
                            setActiveTab('reminders');
                        }}
                        activeOpacity={0.8}
                    >
                        <Text
                            style={[
                                styles.segmentBtnText,
                                { color: activeTab === 'reminders' ? colors.primary : colors.secondaryText, fontFamily: fonts.semiBold, includeFontPadding: false },
                                isUrdu && { fontSize: 14 },
                            ]}
                        >
                            {t('reminderScheduleTab')}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Tab 1: Alerts & History */}
                {activeTab === 'alerts' ? (
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                        {unreadCount > 0 && (
                            <View style={styles.subActionRow}>
                                <Text style={[styles.unreadNoticeText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {unreadCount} {isUrdu ? 'نئے غیر پڑھے ہوئے الرٹس' : 'unread notifications'}
                                </Text>
                                <TouchableOpacity onPress={handleMarkAllRead}>
                                    <Text style={[styles.markAllReadText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                                        {isUrdu ? 'سب پڑھا ہوا نشان زد کریں' : 'Mark all as read'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {notifications.length === 0 ? (
                            <View style={styles.emptyContainer}>
                                <Ionicons name="notifications-off-outline" size={48} color={colors.textPlaceholder} />
                                <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {t('noAlertsYet')}
                                </Text>
                                <Text style={[styles.emptySub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {isUrdu ? 'آپ کے تمام سابقہ نوٹیفکیشن محفوظ اور صاف ہیں۔' : 'You have cleared all alerts and history.'}
                                </Text>
                            </View>
                        ) : (
                            notifications.map((item) => (
                                <TouchableOpacity
                                    key={item.id}
                                    style={[
                                        styles.notifCard,
                                        { backgroundColor: colors.surface, borderColor: colors.borderLight },
                                        !item.read && { borderLeftColor: colors.primary, backgroundColor: colors.primaryLight },
                                    ]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        const text = `${item.title} ${item.message}`.toLowerCase();
                                        const isEvening = text.includes('evening') || text.includes('شام');
                                        const isAzkar = item.type === 'azkar' || text.includes('azkar') || text.includes('اذکار');
                                        if (isAzkar) {
                                            navigation.navigate('Azkar', {
                                                screen: 'AzkarScreen',
                                                params: { category: isEvening ? 'evening' : 'morning' },
                                            });
                                        }
                                    }}
                                    activeOpacity={0.8}
                                >
                                    <View style={[styles.notifIconCircle, { backgroundColor: colors.primaryLight }]}>
                                        <Ionicons name={getIconForType(item.type) as any} size={20} color={colors.primary} />
                                    </View>

                                    <View style={{ flex: 1 }}>
                                        <View style={styles.notifCardHeader}>
                                            <Text style={[styles.notifTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { textAlign: 'right' }]}>
                                                {isUrdu && item.prayerKey
                                                    ? `کیا آپ نے ${item.prayerKey === 'fajr' ? 'فجر' : item.prayerKey === 'dhuhr' ? 'ظہر' : item.prayerKey === 'asr' ? 'عصر' : item.prayerKey === 'maghrib' ? 'مغرب' : item.prayerKey === 'isha' ? 'عشاء' : 'وتر'} کی نماز ادا کی؟`
                                                    : item.title}
                                            </Text>
                                            <TouchableOpacity onPress={() => handleDeleteNotification(item.id)} style={{ padding: 4 }}>
                                                <Ionicons name="close" size={16} color={colors.textPlaceholder} />
                                            </TouchableOpacity>
                                        </View>
                                        <Text style={[styles.notifMessage, { color: colors.text, fontFamily: fonts.regular }, isUrdu && { textAlign: 'right' }]}>
                                            {isUrdu && item.prayerKey && item.dateStr
                                                ? (() => {
                                                    const [y, m, d] = item.dateStr.split('-');
                                                    const sd = d && m && y ? `${d}/${m}/${y.slice(-2)}` : item.dateStr;
                                                    return `${sd} کی غیر نشان زدہ نماز۔ اپنا ریکارڈ درست رکھنے کے لیے ادا یا قضا منتخب کریں۔`;
                                                })()
                                                : item.message}
                                        </Text>
                                        <Text style={[styles.notifTimestamp, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                            {item.timestamp}
                                        </Text>
                                        {item.prayerKey && item.dateStr && item.resolutionStatus === 'pending' && (
                                            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                                                <TouchableOpacity
                                                    style={{
                                                        flex: 1,
                                                        paddingVertical: 7,
                                                        borderRadius: 10,
                                                        backgroundColor: colors.primary,
                                                        alignItems: 'center',
                                                    }}
                                                    onPress={() => handleResolvePrayerPrompt(item, 'prayed')}
                                                    activeOpacity={0.8}
                                                >
                                                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontFamily: fonts.bold }}>
                                                        {isUrdu ? 'ادا کی' : 'Prayed'}
                                                    </Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    style={{
                                                        flex: 1,
                                                        paddingVertical: 7,
                                                        borderRadius: 10,
                                                        backgroundColor: isDark ? '#2A1D1D' : '#FEF2F2',
                                                        borderWidth: 1,
                                                        borderColor: isDark ? '#5C2B2B' : '#FECACA',
                                                        alignItems: 'center',
                                                    }}
                                                    onPress={() => handleResolvePrayerPrompt(item, 'missed')}
                                                    activeOpacity={0.8}
                                                >
                                                    <Text style={{ color: isDark ? '#F87171' : '#DC2626', fontSize: 12.5, fontFamily: fonts.bold }}>
                                                        {isUrdu ? 'قضا ہوئی' : 'Missed'}
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>
                                        )}
                                    </View>
                                </TouchableOpacity>
                            ))
                        )}
                    </ScrollView>
                ) : (
                    /* Tab 2: Reminder Schedule */
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                        <View style={styles.reminderSectionHeader}>
                            <Text style={[styles.sectionHeaderTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                {isUrdu ? 'شیڈول شدہ یاد دہانیاں' : 'Daily Timed Reminders'}
                            </Text>
                            <TouchableOpacity
                                style={[styles.addCustomBtn, { backgroundColor: colors.primary }]}
                                onPress={openAddModal}
                                activeOpacity={0.8}
                            >
                                <Ionicons name="add" size={16} color="#FFFFFF" />
                                <Text style={[styles.addCustomBtnText, { fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                    {isUrdu ? 'نیا شامل کریں' : 'Add Custom'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {reminders.map((r) => (
                            <View
                                key={r.id}
                                style={[styles.reminderCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            >
                                <View style={styles.reminderLeft}>
                                    <View style={[styles.reminderIconCircle, { backgroundColor: colors.primaryLight }]}>
                                        <Ionicons
                                            name={r.id.includes('azkar') ? 'book-outline' : 'alarm-outline'}
                                            size={20}
                                            color={colors.primary}
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.reminderTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 17, lineHeight: 24 }]}>
                                            {isUrdu
                                                ? (r.id === 'morning_azkar' ? 'صبح کے اذکار'
                                                    : r.id === 'evening_azkar' ? 'شام کے اذکار'
                                                    : r.id === 'friday_kahf' ? 'سورۃ الکہف کی یاد دہانی'
                                                    : r.id === 'daily_check_in' ? 'روزانہ رپورٹ چیک اِن'
                                                    : r.title)
                                                : r.title}
                                        </Text>
                                        <Text style={[styles.reminderSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                            {r.timeMode === 'fajr_offset' || r.timeMode === 'asr_offset'
                                                ? `${r.timeMode === 'fajr_offset' ? (isUrdu ? 'فجر کے ۳۰ منٹ بعد' : '30 min after Fajr') : (isUrdu ? 'عصر کے ۱۵ منٹ بعد' : '15 min after Asr')}${nextPrayerTimes[r.id] ? ` · ${formatClockTime(nextPrayerTimes[r.id].getHours(), nextPrayerTimes[r.id].getMinutes())}` : ''}`
                                                : `${isUrdu ? 'روزانہ' : 'Daily at'} ${formatClockTime(r.hour, r.minute)}`}
                                        </Text>
                                    </View>
                                </View>

                                <View style={styles.reminderRight}>
                                    <Switch
                                        value={r.enabled}
                                        onValueChange={() => handleToggleReminder(r.id)}
                                        accessibilityLabel={isUrdu ? `یاد دہانی: ${r.title}` : `Reminder: ${r.title}`}
                                        trackColor={{ false: colors.border, true: colors.primaryLight }}
                                        thumbColor={r.enabled ? colors.primary : '#FFFFFF'}
                                    />
                                    <TouchableOpacity
                                        style={styles.reminderActionButton}
                                        onPress={() => openEditModal(r)}
                                        accessibilityRole="button"
                                        accessibilityLabel={isUrdu ? `وقت تبدیل کریں: ${r.title}` : `Edit time: ${r.title}`}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons name="create-outline" size={19} color={colors.text} />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.reminderActionButton}
                                        onPress={() => handleDeleteReminder(r)}
                                        accessibilityRole="button"
                                        accessibilityLabel={isUrdu ? `یاد دہانی حذف کریں: ${r.title}` : `Delete reminder: ${r.title}`}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons name="trash-outline" size={19} color={colors.secondaryText} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))}
                    </ScrollView>
                )}

                {/* Reminder Timing & Setup Modal */}
                <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
                    <KeyboardAvoidingView behavior="padding" style={styles.modalOverlay}>
                        <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={[styles.modalHeaderRow, { borderBottomColor: colors.borderLight }]}>
                                <Text style={[styles.modalTitle, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {editingReminderId
                                        ? isUrdu
                                            ? 'یاد دہانی کا وقت تبدیل کریں'
                                            : 'Edit Reminder Timing'
                                        : isUrdu
                                        ? 'نئی یاد دہانی بنائیں'
                                        : 'Add Timed Reminder'}
                                </Text>
                                <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                                    <Ionicons name="close" size={22} color={colors.secondaryText} />
                                </TouchableOpacity>
                            </View>

                            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                                <Text style={[styles.fieldLabel, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                    {isUrdu ? 'یاد دہانی کا عنوان' : 'Reminder Title'}
                                </Text>
                                <TextInput
                                    style={[
                                        styles.textInput,
                                        {
                                            backgroundColor: colors.background,
                                            borderColor: colors.border,
                                            color: colors.text,
                                            fontFamily: fonts.medium,
                                        },
                                    ]}
                                    placeholder={isUrdu ? 'مثلاً تہجد، سورہ کہف' : 'e.g. Morning Azkar, Tahajjud'}
                                    placeholderTextColor={colors.textPlaceholder}
                                    value={reminderTitle}
                                    onChangeText={setReminderTitle}
                                />

                                <Text style={[styles.fieldLabel, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                    {isUrdu ? 'وقت (گھنٹہ : منٹ) اور AM / PM' : 'Time (12-Hour Format)'}
                                </Text>

                                {modalVisible && <ClockTimePicker value={reminderTime} onChange={setReminderTime} />}

                                {/* Actions Row */}
                                <View style={styles.modalActionRow}>
                                    <TouchableOpacity
                                        style={[styles.cancelBtn, { backgroundColor: colors.background }]}
                                        onPress={() => setModalVisible(false)}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={[styles.cancelBtnText, { color: colors.secondaryText, fontFamily: fonts.semiBold, includeFontPadding: false }, isUrdu && { fontSize: 15 }]}>
                                            {t('cancel')}
                                        </Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[styles.saveReminderBtn, { backgroundColor: colors.primary, opacity: selectedReminderTime ? 1 : 0.5 }]}
                                        onPress={handleSaveReminder}
                                        disabled={!selectedReminderTime}
                                        activeOpacity={0.85}
                                    >
                                        <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                                        <Text style={[styles.saveReminderBtnText, { fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16 }]}>
                                            {isUrdu ? 'محفوظ کریں' : 'Save Reminder'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </ScrollView>
                        </View>
                    </KeyboardAvoidingView>
                </Modal>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    fullBackground: {
        flex: 1,
    },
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
        minWidth: 24,
        alignItems: 'flex-end',
    },
    bodyContainer: {
        flex: 1,
        paddingHorizontal: 20,
        paddingTop: 14,
    },
    clearAllText: {
        fontSize: 12,
        color: '#FF6B6B',
    },
    tabSegmentContainer: {
        flexDirection: 'row',
        borderRadius: 12,
        padding: 4,
        marginBottom: 16,
        borderWidth: 1,
    },
    segmentBtn: {
        flex: 1,
        paddingVertical: 9,
        alignItems: 'center',
        borderRadius: 8,
    },
    segmentBtnActive: {},
    segmentBtnText: {
        fontSize: 12.5,
    },
    scrollContent: {
        paddingBottom: 28,
    },
    subActionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
        paddingHorizontal: 4,
    },
    unreadNoticeText: {
        fontSize: 12,
    },
    markAllReadText: {
        fontSize: 12,
    },
    emptyContainer: {
        paddingTop: 60,
        alignItems: 'center',
    },
    emptyTitle: {
        fontSize: 16,
        marginTop: 12,
    },
    emptySub: {
        fontSize: 12,
        marginTop: 4,
        textAlign: 'center',
    },
    notifCard: {
        flexDirection: 'row',
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 15,
        borderLeftWidth: 3,
        borderBottomWidth: StyleSheet.hairlineWidth,
        marginBottom: 8,
        gap: 12,
    },
    notifIconCircle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
    },
    notifCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    notifTitle: {
        fontSize: 14,
    },
    notifMessage: {
        fontSize: 12.5,
        lineHeight: 18,
        marginTop: 2,
    },
    notifTimestamp: {
        fontSize: 10.5,
        marginTop: 6,
    },
    reminderSectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
        paddingHorizontal: 2,
    },
    sectionHeaderTitle: {
        fontSize: 14,
        letterSpacing: 0.2,
    },
    addCustomBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 7,
        paddingHorizontal: 12,
        borderRadius: 8,
        gap: 4,
    },
    addCustomBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
    },
    reminderCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 10,
    },
    reminderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        gap: 12,
        marginRight: 8,
    },
    reminderIconCircle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
    },
    reminderTitle: {
        fontSize: 14,
    },
    reminderSubtitle: {
        fontSize: 11.5,
        marginTop: 2,
    },
    reminderRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    reminderActionButton: {
        width: 42,
        height: 44,
        justifyContent: 'center',
        alignItems: 'center',
    },
    deleteCustomBtn: {
        padding: 6,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20,
    },
    modalCard: {
        maxHeight: '92%',
        width: '100%',
        borderRadius: 18,
        padding: 20,
        borderWidth: 1,
    },
    modalHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: 12,
        borderBottomWidth: 1,
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 16,
    },
    closeBtn: {
        padding: 4,
    },
    fieldLabel: {
        fontSize: 12,
        marginBottom: 6,
        marginTop: 6,
    },
    textInput: {
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 13,
        borderWidth: 1,
        marginBottom: 12,
    },
    modalActionRow: {
        marginTop: 12,
        flexDirection: 'row',
        gap: 12,
    },
    cancelBtn: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 10,
        alignItems: 'center',
    },
    cancelBtnText: {
        fontSize: 13,
    },
    saveReminderBtn: {
        flex: 2,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 12,
        borderRadius: 10,
    },
    saveReminderBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
    },
});
