import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import {
    useArabic,
    ARABIC_CURATED_FONTS,
    URDU_CURATED_FONTS,
    COLOR_PALETTE,
    ArabicFontOption,
    UrduFontOption,
} from '../context/ArabicContext';
import { soundHapticService } from '../services/soundHapticsService';

export default function FontsAndSizeScreen({ navigation }: any) {
    const { colors, isDark } = useTheme();
    const { fonts, isUrdu } = useLanguage();
    const {
        arabicFont,
        setArabicFont,
        urduFont,
        setUrduFont,
        arabicFontSize,
        setArabicFontSize,
        urduFontSize,
        setUrduFontSize,
        arabicColor,
        setArabicColor,
        urduColor,
        setUrduColor,
        getArabicStyle,
        getUrduStyle,
    } = useArabic();

    // Segmented tab: 'arabic' | 'urdu'
    const [selectedTab, setSelectedTab] = useState<'arabic' | 'urdu'>('arabic');
    const [savedNotice, setSavedNotice] = useState<string>('');

    const showSavedIndicator = (msg: string) => {
        setSavedNotice(msg);
        setTimeout(() => setSavedNotice(''), 2200);
    };

    const currentSize = selectedTab === 'arabic' ? arabicFontSize : urduFontSize;
    const currentColor = selectedTab === 'arabic' ? arabicColor : urduColor;

    const handleSelectArabicFont = async (fontId: string) => {
        soundHapticService.triggerFeedback();
        await setArabicFont(fontId as ArabicFontOption);
        showSavedIndicator(isUrdu ? 'عربی فونٹ تبدیل ہو گیا' : 'Arabic font updated');
    };

    const handleSelectUrduFont = async (fontId: string) => {
        soundHapticService.triggerFeedback();
        await setUrduFont(fontId as UrduFontOption);
        showSavedIndicator(isUrdu ? 'اردو فونٹ تبدیل ہو گیا' : 'Urdu font updated');
    };

    const handleAdjustSize = async (delta: number) => {
        soundHapticService.triggerFeedback();
        if (selectedTab === 'arabic') {
            const next = Math.min(40, Math.max(16, arabicFontSize + delta));
            await setArabicFontSize(next);
        } else {
            const next = Math.min(40, Math.max(16, urduFontSize + delta));
            await setUrduFontSize(next);
        }
    };

    const handleSelectColor = async (colorHex: string) => {
        soundHapticService.triggerFeedback();
        if (selectedTab === 'arabic') {
            await setArabicColor(colorHex);
        } else {
            await setUrduColor(colorHex);
        }
        showSavedIndicator(isUrdu ? 'رنگ منتخب کر لیا گیا' : 'Text color updated');
    };

    const handleResetDefaults = async () => {
        soundHapticService.triggerFeedback();
        if (selectedTab === 'arabic') {
            await setArabicFont('PDMS_Saleem_Quran');
            await setArabicFontSize(30);
            await setArabicColor('default');
        } else {
            await setUrduFont('Nafees');
            await setUrduFontSize(20);
            await setUrduColor('default');
        }
        showSavedIndicator(isUrdu ? 'پہلے سے طے شدہ حالت بحال کر دی گئی' : 'Reset to default');
    };

    return (
        <View style={[styles.fullBackground, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />

            {/* Standard Top Header */}
            <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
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
                            isUrdu && { fontSize: 20, lineHeight: 28 },
                        ]}
                        numberOfLines={1}
                    >
                        {isUrdu ? 'فونٹس اور سائز' : 'Fonts and Size'}
                    </Text>

                    <TouchableOpacity
                        style={styles.resetButton}
                        onPress={handleResetDefaults}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.resetButtonText, { fontFamily: fonts.semiBold, includeFontPadding: false }]}>
                            {isUrdu ? 'ری سیٹ' : 'Reset'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>

            <View style={[styles.bodyContainer, { backgroundColor: colors.background }]}>
                {savedNotice !== '' && (
                    <View style={[styles.noticeBadge, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                        <Ionicons name="checkmark-circle-outline" size={16} color={colors.primary} style={{ marginRight: 6 }} />
                        <Text style={[styles.noticeText, { color: colors.primary, fontFamily: fonts.medium }]}>
                            {savedNotice}
                        </Text>
                    </View>
                )}

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                    {/* =========================================================================
                        LIVE PREVIEW BOX (Real-Time Synchronized)
                       ========================================================================= */}
                    <View style={styles.sectionTitleRow}>
                        <Ionicons name="eye-outline" size={17} color={colors.primary} />
                        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16 }]}>
                            {isUrdu ? 'براہ راست پیش منظر' : 'Live Preview Box'}
                        </Text>
                    </View>

                    <View style={[styles.previewContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={[styles.previewHeader, { borderBottomColor: colors.borderLight }]}>
                            <View style={styles.previewTagPill}>
                                <Text style={[styles.previewTagText, { color: colors.goldDark, fontFamily: fonts.bold }]}>
                                    {selectedTab === 'arabic' ? 'Arabic Sample' : 'Urdu Sample'}
                                </Text>
                            </View>
                            <Text style={[styles.fontMetaText, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                {selectedTab === 'arabic'
                                    ? ARABIC_CURATED_FONTS.find((f) => f.id === arabicFont)?.nameEn || arabicFont
                                    : URDU_CURATED_FONTS.find((f) => f.id === urduFont)?.nameEn || urduFont}
                                {' • '}{currentSize}px
                            </Text>
                        </View>

                        <View style={styles.previewTextArea}>
                            {selectedTab === 'arabic' ? (
                                <Text
                                    style={[
                                        styles.sampleArabicText,
                                        getArabicStyle(),
                                        { textAlign: 'center', width: '100%' },
                                    ]}
                                >
                                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ{'\n'}
                                    رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ
                                </Text>
                            ) : (
                                <Text
                                    style={[
                                        styles.sampleUrduText,
                                        getUrduStyle({ isMultiLine: true, tightPadding: false }),
                                        { textAlign: 'center', width: '100%' },
                                    ]}
                                >
                                    شروع اللہ کے نام سے جو بڑا مہربان نہایت رحم والا ہے۔{'\n'}
                                    اے ہمارے پروردگار! ہمیں دنیا میں بھی بھلائی دے اور آخرت میں بھی بھلائی دے۔
                                </Text>
                            )}
                        </View>
                    </View>

                    {/* =========================================================================
                        SEGMENTED CONTROL: [ Arabic | Urdu ]
                       ========================================================================= */}
                    <View style={[styles.segmentContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <TouchableOpacity
                            style={[
                                styles.segmentBtn,
                                selectedTab === 'arabic' && [styles.segmentBtnActive, { backgroundColor: colors.primary }],
                            ]}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setSelectedTab('arabic');
                            }}
                            activeOpacity={0.8}
                        >
                            <Ionicons
                                name="book-outline"
                                size={16}
                                color={selectedTab === 'arabic' ? '#FFFFFF' : colors.secondaryText}
                                style={{ marginRight: 6 }}
                            />
                            <Text
                                style={[
                                    styles.segmentBtnText,
                                    { color: selectedTab === 'arabic' ? '#FFFFFF' : colors.secondaryText, fontFamily: fonts.bold },
                                    isUrdu && { fontSize: 14.5 },
                                ]}
                            >
                                {isUrdu ? 'عربی فونٹ' : 'Arabic Typography'}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[
                                styles.segmentBtn,
                                selectedTab === 'urdu' && [styles.segmentBtnActive, { backgroundColor: colors.primary }],
                            ]}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setSelectedTab('urdu');
                            }}
                            activeOpacity={0.8}
                        >
                            <Ionicons
                                name="language-outline"
                                size={16}
                                color={selectedTab === 'urdu' ? '#FFFFFF' : colors.secondaryText}
                                style={{ marginRight: 6 }}
                            />
                            <Text
                                style={[
                                    styles.segmentBtnText,
                                    { color: selectedTab === 'urdu' ? '#FFFFFF' : colors.secondaryText, fontFamily: fonts.bold },
                                    isUrdu && { fontSize: 14.5 },
                                ]}
                            >
                                {isUrdu ? 'اردو فونٹ' : 'Urdu Typography'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* =========================================================================
                        HORIZONTAL FONT SELECTOR CARDS (Curated Fonts)
                       ========================================================================= */}
                    <View style={styles.sectionTitleRow}>
                        <Ionicons name="text-outline" size={17} color={colors.primary} />
                        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16 }]}>
                            {selectedTab === 'arabic'
                                ? (isUrdu ? 'عربی کے منتخب فونٹس' : 'Arabic Fonts')
                                : (isUrdu ? 'اردو کے منتخب فونٹس' : 'Urdu Fonts')}
                        </Text>
                    </View>

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.horizontalCardsScroll}
                    >
                        {(selectedTab === 'arabic' ? ARABIC_CURATED_FONTS : URDU_CURATED_FONTS).map((item) => {
                            const isSelected = selectedTab === 'arabic' ? arabicFont === item.id : urduFont === item.id;
                            return (
                                <TouchableOpacity
                                    key={item.id}
                                    style={[
                                        styles.fontCard,
                                        {
                                            backgroundColor: colors.surface,
                                            borderColor: isSelected ? colors.primary : colors.border,
                                            borderWidth: isSelected ? 2 : 1,
                                        },
                                        isSelected && [styles.fontCardSelected, { shadowColor: colors.primary }],
                                    ]}
                                    onPress={() => (selectedTab === 'arabic' ? handleSelectArabicFont(item.id) : handleSelectUrduFont(item.id))}
                                    activeOpacity={0.8}
                                >
                                    <View style={styles.fontCardHeader}>
                                        <Text
                                            style={[
                                                styles.fontCardName,
                                                { color: isSelected ? colors.primary : colors.text, fontFamily: fonts.bold },
                                                isUrdu && { fontSize: 14 },
                                            ]}
                                        >
                                            {isUrdu ? item.nameUr : item.nameEn}
                                        </Text>
                                        <View
                                            style={[
                                                styles.radioCircle,
                                                { borderColor: isSelected ? colors.primary : colors.border },
                                                isSelected && { backgroundColor: colors.primary },
                                            ]}
                                        >
                                            {isSelected && <Ionicons name="checkmark" size={11} color="#FFFFFF" />}
                                        </View>
                                    </View>

                                    <View style={[styles.sampleCardBox, { backgroundColor: isDark ? '#1C2722' : '#F8FAF9' }]}>
                                        <Text
                                            style={[
                                                styles.cardSampleText,
                                                {
                                                    fontFamily: item.fontFamily,
                                                    fontSize: selectedTab === 'arabic' ? 19 : 17,
                                                    color: isSelected ? colors.primary : colors.text,
                                                    textAlign: 'center',
                                                    writingDirection: 'rtl',
                                                },
                                            ]}
                                            numberOfLines={2}
                                        >
                                            {item.sampleText}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>

                    {/* =========================================================================
                        FONT SIZE CONTROLS (Slider / Step Buttons 16 to 40)
                       ========================================================================= */}
                    <View style={styles.sectionTitleRow}>
                        <Ionicons name="resize-outline" size={17} color={colors.primary} />
                        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16 }]}>
                            {isUrdu ? 'فونٹ سائز ایڈجسٹر (۱۶ سے ۴۰)' : 'Font Size Adjuster (16 to 40)'}
                        </Text>
                    </View>

                    <View style={[styles.sizeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.sizeHeaderRow}>
                            <Text style={[styles.sizeLabel, { color: colors.secondaryText, fontFamily: fonts.medium }, isUrdu && { fontSize: 13.5 }]}>
                                {selectedTab === 'arabic' ? (isUrdu ? 'عربی فونٹ سائز:' : 'Arabic Size:') : (isUrdu ? 'اردو فونٹ سائز:' : 'Urdu Size:')}
                            </Text>
                            <View style={[styles.sizeBadge, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                <Text style={[styles.sizeBadgeText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {currentSize} px
                                </Text>
                            </View>
                        </View>

                        {/* Step Controls with Bar Visualizer */}
                        <View style={styles.stepperContainer}>
                            <TouchableOpacity
                                style={[
                                    styles.stepBtn,
                                    { backgroundColor: colors.background, borderColor: colors.border },
                                    currentSize <= 16 && { opacity: 0.4 },
                                ]}
                                onPress={() => handleAdjustSize(-2)}
                                disabled={currentSize <= 16}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="remove" size={20} color={colors.text} />
                            </TouchableOpacity>

                            {/* Visual Progress Track */}
                            <View style={[styles.sizeTrack, { backgroundColor: isDark ? '#2D3A34' : '#E5E7EB' }]}>
                                <View
                                    style={[
                                        styles.sizeFill,
                                        {
                                            backgroundColor: colors.primary,
                                            width: `${((currentSize - 16) / (40 - 16)) * 100}%`,
                                        },
                                    ]}
                                />
                            </View>

                            <TouchableOpacity
                                style={[
                                    styles.stepBtn,
                                    { backgroundColor: colors.background, borderColor: colors.border },
                                    currentSize >= 40 && { opacity: 0.4 },
                                ]}
                                onPress={() => handleAdjustSize(2)}
                                disabled={currentSize >= 40}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="add" size={20} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        {/* Quick Presets Row */}
                        <View style={styles.quickPresetsRow}>
                            {[
                                { label: 'Small', labelUr: 'چھوٹا', size: 18 },
                                { label: 'Medium', labelUr: 'درمیانہ', size: 26 },
                                { label: 'Large', labelUr: 'بڑا', size: 34 },
                                { label: 'Extra Large', labelUr: 'بہت بڑا', size: 40 },
                            ].map((preset) => (
                                <TouchableOpacity
                                    key={preset.size}
                                    style={[
                                        styles.presetPill,
                                        { backgroundColor: colors.background, borderColor: colors.borderLight },
                                        currentSize === preset.size && { backgroundColor: colors.primary, borderColor: colors.primary },
                                    ]}
                                    onPress={async () => {
                                        soundHapticService.triggerFeedback();
                                        if (selectedTab === 'arabic') {
                                            await setArabicFontSize(preset.size);
                                        } else {
                                            await setUrduFontSize(preset.size);
                                        }
                                    }}
                                    activeOpacity={0.75}
                                >
                                    <Text
                                        style={[
                                            styles.presetPillText,
                                            { color: currentSize === preset.size ? '#FFFFFF' : colors.secondaryText, fontFamily: fonts.medium },
                                            isUrdu && { fontSize: 12 },
                                        ]}
                                    >
                                        {isUrdu ? preset.labelUr : preset.label} ({preset.size})
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    {/* =========================================================================
                        TEXT COLOR PALETTE SELECTOR
                       ========================================================================= */}
                    <View style={styles.sectionTitleRow}>
                        <Ionicons name="color-palette-outline" size={17} color={colors.primary} />
                        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16 }]}>
                            {isUrdu ? 'متن کا رنگ' : 'Text Color Palette'}
                        </Text>
                    </View>

                    <View style={[styles.paletteCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.paletteDesc, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 13 }]}>
                            {isUrdu
                                ? 'قرآن پاک، سورتوں اور دعاؤں کے لیے اپنی پسند کا رنگ منتخب کریں:'
                                : 'Choose text accent color applied across Surahs, Mushaf, and Duas:'}
                        </Text>

                        <View style={styles.swatchesRow}>
                            {COLOR_PALETTE.map((swatch) => {
                                const isSelected = currentColor === swatch.colorHex;
                                const isDefault = swatch.id === 'default';
                                return (
                                    <TouchableOpacity
                                        key={swatch.id}
                                        style={[
                                            styles.swatchWrap,
                                            isSelected && [styles.swatchWrapSelected, { borderColor: colors.primary }],
                                        ]}
                                        onPress={() => handleSelectColor(swatch.colorHex)}
                                        activeOpacity={0.8}
                                    >
                                        <View
                                            style={[
                                                styles.swatchCircle,
                                                isDefault
                                                    ? { backgroundColor: colors.background, borderWidth: 1.5, borderColor: colors.primary }
                                                    : { backgroundColor: swatch.colorHex, borderWidth: 1, borderColor: colors.border },
                                            ]}
                                        >
                                            {isSelected && (
                                                <Ionicons
                                                    name="checkmark"
                                                    size={16}
                                                    color={isDefault ? colors.primary : (swatch.colorHex === '#FFFFFF' ? '#111827' : '#FFFFFF')}
                                                />
                                            )}
                                        </View>
                                        <Text
                                            style={[
                                                styles.swatchLabel,
                                                { color: isSelected ? colors.primary : colors.secondaryText, fontFamily: isSelected ? fonts.bold : fonts.regular },
                                                isUrdu && { fontSize: 11 },
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {swatch.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    {/* Global Application Info Notice */}
                    <View style={[styles.infoFooterCard, { backgroundColor: isDark ? '#1C2722' : '#F0FDF4', borderColor: colors.primary }]}>
                        <Ionicons name="information-circle-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                        <Text style={[styles.infoFooterText, { color: colors.text, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 13.5, lineHeight: 20 }]}>
                            {isUrdu
                                ? 'تمام ترتیبات خود بخود محفوظ ہو جاتی ہیں اور مصحف موڈ، ترجمہ، اذکار اور ڈیش بورڈ پر فوراً لاگو ہو جائیں گی۔'
                                : 'All typography preferences are automatically saved to device storage and globally applied to Mushaf Mode, Daily Surahs, Duas, and Azkar.'}
                        </Text>
                    </View>
                </ScrollView>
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
        width: 32,
        height: 32,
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
    resetButton: {
        paddingVertical: 5,
        paddingHorizontal: 10,
        borderRadius: 8,
        backgroundColor: 'rgba(255, 255, 255, 0.16)',
    },
    resetButtonText: {
        color: '#FFFFFF',
        fontSize: 12.5,
    },
    bodyContainer: {
        flex: 1,
        paddingHorizontal: 16,
    },
    noticeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 10,
        borderWidth: 1,
        marginTop: 10,
        marginBottom: 4,
    },
    noticeText: {
        fontSize: 13,
    },
    scrollContent: {
        paddingBottom: 36,
        paddingTop: 12,
    },
    sectionTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 8,
        marginTop: 14,
    },
    sectionTitle: {
        fontSize: 14.5,
        letterSpacing: 0.3,
    },

    previewContainer: {
        borderRadius: 16,
        borderWidth: 1,
        overflow: 'hidden',
        marginBottom: 10,
    },
    previewHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderBottomWidth: 1,
    },
    previewTagPill: {
        paddingVertical: 3,
        paddingHorizontal: 8,
        borderRadius: 6,
        backgroundColor: 'rgba(180, 83, 9, 0.1)',
    },
    previewTagText: {
        fontSize: 11,
    },
    fontMetaText: {
        fontSize: 12,
    },
    previewTextArea: {
        padding: 20,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 120,
    },
    sampleArabicText: {
        textAlign: 'center',
    },
    sampleUrduText: {
        textAlign: 'center',
    },

    segmentContainer: {
        flexDirection: 'row',
        borderRadius: 12,
        borderWidth: 1,
        padding: 4,
        gap: 6,
        marginVertical: 8,
    },
    segmentBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderRadius: 8,
    },
    segmentBtnActive: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    segmentBtnText: {
        fontSize: 13.5,
    },

    horizontalCardsScroll: {
        gap: 12,
        paddingVertical: 4,
        paddingRight: 10,
    },
    fontCard: {
        width: 175,
        borderRadius: 14,
        padding: 12,
        borderWidth: 1,
    },
    fontCardSelected: {
        elevation: 2,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
    },
    fontCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    fontCardName: {
        fontSize: 13,
        flex: 1,
        marginRight: 4,
    },
    radioCircle: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sampleCardBox: {
        borderRadius: 8,
        padding: 8,
        minHeight: 64,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardSampleText: {
        fontSize: 18,
    },

    sizeCard: {
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        marginBottom: 8,
    },
    sizeHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    sizeLabel: {
        fontSize: 13.5,
    },
    sizeBadge: {
        paddingVertical: 4,
        paddingHorizontal: 10,
        borderRadius: 8,
        borderWidth: 1,
    },
    sizeBadgeText: {
        fontSize: 13,
    },
    stepperContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 16,
    },
    stepBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sizeTrack: {
        flex: 1,
        height: 8,
        borderRadius: 4,
        overflow: 'hidden',
    },
    sizeFill: {
        height: '100%',
        borderRadius: 4,
    },
    quickPresetsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    presetPill: {
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 8,
        borderWidth: 1,
    },
    presetPillText: {
        fontSize: 11.5,
    },

    paletteCard: {
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        marginBottom: 12,
    },
    paletteDesc: {
        fontSize: 12.5,
        marginBottom: 14,
        lineHeight: 17,
    },
    swatchesRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        justifyContent: 'space-between',
    },
    swatchWrap: {
        alignItems: 'center',
        width: 44,
        paddingVertical: 4,
        borderRadius: 8,
    },
    swatchWrapSelected: {
        borderWidth: 1,
    },
    swatchCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
    },
    swatchLabel: {
        fontSize: 10,
        textAlign: 'center',
    },

    infoFooterCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 12,
        borderWidth: 1,
        marginTop: 6,
    },
    infoFooterText: {
        fontSize: 12.5,
        flex: 1,
        lineHeight: 18,
    },
});

