import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, fetchAccount, fetchWithTimeout, IncompleteAccountSessionError, storeAccountSession } from './config';
import { FONTS, COLORS } from '../constants/theme';
import { isValidPassword, PASSWORD_LENGTH_MESSAGE, PASSWORD_MAX_LENGTH } from '../constants/passwordRules';
import { clearSessionOnSignOut } from '../services/trackingService';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';

export default function LoginScreen({ navigation }: any) {
    const { reloadThemeForUser } = useTheme();
    const { reloadLanguageForUser } = useLanguage();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    const cacheProfile = async (cleanEmail: string) => {
        try {
            const profRes = await fetchAccount(`${API_BASE_URL}/profile/${encodeURIComponent(cleanEmail)}`, {}, 4000);
            const profData = await profRes.json();
            if (profRes.ok && profData.data?.name) {
                if (await AsyncStorage.getItem('userEmail') !== cleanEmail) return;
                await AsyncStorage.multiSet([
                    ['userName', profData.data.name],
                    [`signupName_${cleanEmail.toLowerCase()}`, profData.data.signup_name || profData.data.name],
                ]);
            }
            const existingSignup = await AsyncStorage.getItem(`userCreatedAt_${cleanEmail}`);
            if (!existingSignup) {
                const dateToSet = profData.data?.created_at
                    ? profData.data.created_at.split('T')[0]
                    : new Date().toISOString().split('T')[0];
                await AsyncStorage.setItem('userCreatedAt', dateToSet);
                await AsyncStorage.setItem(`userCreatedAt_${cleanEmail}`, dateToSet);
            }
        } catch {
            // The profile cache does not delay entry after successful authentication.
        }
    };

    const handleLogin = async () => {
        const cleanEmail = email.replace(/[\s,]/g, '').trim();
        const cleanPassword = password;

        if (!cleanEmail) {
            Alert.alert('Required', 'Please provide your registered email address.');
            setErrorMessage('Please provide your registered email address.');
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
        if (!emailRegex.test(cleanEmail)) {
            Alert.alert('Invalid Email', 'Please provide a valid email address.');
            setErrorMessage('Please provide a valid email address.');
            return;
        }

        if (!isValidPassword(cleanPassword)) {
            Alert.alert('Required', PASSWORD_LENGTH_MESSAGE);
            setErrorMessage(PASSWORD_LENGTH_MESSAGE);
            return;
        }

        setLoading(true);
        setErrorMessage('');

        let reachedServer = false;
        try {
            const response = await fetchWithTimeout(`${API_BASE_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
            });
            reachedServer = true;

            const data = await response.json().catch(() => null);

            if (response.ok) {
                const previousEmail = await AsyncStorage.getItem('userEmail');
                if (previousEmail && previousEmail.trim().toLowerCase() !== cleanEmail.toLowerCase()) {
                    await clearSessionOnSignOut();
                }

                await storeAccountSession(cleanEmail, data);
                await AsyncStorage.setItem('userEmail', cleanEmail);
                await Promise.all([
                    reloadThemeForUser(cleanEmail),
                    reloadLanguageForUser(cleanEmail),
                ]);

                await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
                await AsyncStorage.setItem(`hasCompletedOnboarding_${cleanEmail}`, 'true');
                navigation.reset({ index: 0, routes: [{ name: 'MainHub' }] });
                void cacheProfile(cleanEmail);
            } else {
                setErrorMessage(typeof data?.detail === 'string' ? data.detail : 'The sign-in server is unavailable. Please try again.');
            }
        } catch (error) {
            const message = error instanceof IncompleteAccountSessionError
                ? error.message
                : reachedServer
                    ? 'Could not save your sign-in session on this phone. Please try again.'
                    : 'Could not reach the sign-in server. Please try again.';
            setErrorMessage(message);
            Alert.alert('Sign-in error', message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView style={styles.fullBackground} behavior="padding">
            <StatusBar style="dark" />
            <View pointerEvents="none" style={styles.ambientTop} />
            <View pointerEvents="none" style={styles.ambientBottom} />
            <SafeAreaView style={styles.container}>
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <View style={styles.headerBlock}>
                        <Text style={styles.brandTitle}>My Deen Diary</Text>
                        <Text style={styles.title}>Welcome Back</Text>
                        <Text style={styles.subtitle}>Log in to continue your spiritual routine</Text>
                    </View>

                    {errorMessage !== '' && (
                        <View style={styles.errorBanner}>
                            <Ionicons name="alert-circle-outline" size={18} color={COLORS.danger} style={{ marginRight: 6 }} />
                            <Text style={styles.errorText}>{errorMessage}</Text>
                        </View>
                    )}

                    <View style={styles.formContainer}>
                        <Text style={styles.label}>Email Address</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="example@domain.com"
                            placeholderTextColor={COLORS.textPlaceholder}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            value={email}
                            onChangeText={(val) => setEmail(val.replace(/[\s,]/g, ''))}
                        />

                        <Text style={styles.label}>Password</Text>
                        <View style={styles.passwordContainer}>
                            <TextInput
                                style={styles.passwordInput}
                                placeholder="Enter password (6 to 12 characters)"
                                placeholderTextColor={COLORS.textPlaceholder}
                                secureTextEntry={!showPassword}
                                value={password}
                                onChangeText={setPassword}
                                maxLength={PASSWORD_MAX_LENGTH}
                            />
                            <TouchableOpacity
                                style={styles.eyeBtn}
                                onPress={() => setShowPassword(!showPassword)}
                                activeOpacity={0.7}
                            >
                                <Ionicons
                                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                                    size={20}
                                    color={COLORS.textPlaceholder}
                                />
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                            style={styles.forgotBtn}
                            onPress={() => navigation.navigate('ForgotPassword')}
                        >
                            <Text style={styles.forgotText}>Forgot Password?</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.primaryBtn}
                            onPress={handleLogin}
                            disabled={loading}
                            activeOpacity={0.85}
                        >
                            {loading ? (
                                <ActivityIndicator color={COLORS.card} />
                            ) : (
                                <Text style={styles.primaryBtnText}>Log In</Text>
                            )}
                        </TouchableOpacity>

                        <View style={styles.footerRow}>
                            <Text style={styles.footerText}>Don't have an account? </Text>
                            <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
                                <Text style={styles.linkText}>Sign Up</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    fullBackground: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    ambientTop: {
        position: 'absolute',
        width: 300,
        height: 300,
        borderRadius: 150,
        top: -145,
        right: -120,
        backgroundColor: 'rgba(13, 92, 58, 0.06)',
    },
    ambientBottom: {
        position: 'absolute',
        width: 250,
        height: 250,
        borderRadius: 125,
        bottom: -120,
        left: -105,
        backgroundColor: 'rgba(232, 190, 96, 0.10)',
    },
    container: {
        flex: 1,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingHorizontal: 24,
        paddingVertical: 48,
    },
    headerBlock: {
        marginBottom: 24,
        alignItems: 'center',
    },
    brandTitle: {
        fontFamily: FONTS.bold,
        fontSize: 22,
        color: COLORS.primary,
        letterSpacing: 0.5,
        marginBottom: 6,
        textAlign: 'center',
    },
    title: {
        fontFamily: FONTS.bold,
        fontSize: 26,
        color: COLORS.primary,
        textAlign: 'center',
        letterSpacing: 0.2,
    },
    subtitle: {
        fontFamily: FONTS.regular,
        fontSize: 14,
        color: COLORS.textMuted,
        marginTop: 4,
        textAlign: 'center',
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.dangerLight,
        borderColor: COLORS.danger,
        borderWidth: 1,
        borderRadius: 10,
        padding: 12,
        marginBottom: 16,
    },
    errorText: {
        flex: 1,
        fontFamily: FONTS.medium,
        color: COLORS.danger,
        fontSize: 13,
    },
    formContainer: {
        backgroundColor: COLORS.card,
        padding: 22,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COLORS.border,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
        elevation: 2,
    },
    label: {
        fontFamily: FONTS.semiBold,
        fontSize: 12,
        color: COLORS.text,
        marginBottom: 6,
    },
    input: {
        backgroundColor: COLORS.background,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontFamily: FONTS.medium,
        fontSize: 14,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: 16,
        color: COLORS.text,
    },
    passwordContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.background,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: 14,
    },
    passwordInput: {
        flex: 1,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontFamily: FONTS.medium,
        fontSize: 14,
        color: COLORS.text,
    },
    eyeBtn: {
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    forgotBtn: {
        alignSelf: 'flex-end',
        marginBottom: 18,
    },
    forgotText: {
        fontFamily: FONTS.semiBold,
        color: COLORS.goldDark,
        fontSize: 12,
    },
    primaryBtn: {
        backgroundColor: COLORS.primary,
        height: 52,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#0D5C3A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.22,
        shadowRadius: 8,
        elevation: 4,
    },
    primaryBtnText: {
        fontFamily: FONTS.bold,
        color: COLORS.card,
        fontSize: 16,
        includeFontPadding: false,
    },
    footerRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 18,
    },
    footerText: {
        fontFamily: FONTS.regular,
        fontSize: 13,
        color: COLORS.textMuted,
    },
    linkText: {
        fontFamily: FONTS.bold,
        fontSize: 13,
        color: COLORS.primary,
    },
});
