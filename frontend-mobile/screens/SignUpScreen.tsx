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
import { API_BASE_URL, fetchWithTimeout, NETWORK_ERROR_MESSAGE, storeAccountSession } from './config';
import { FONTS, COLORS } from '../constants/theme';
import { isValidPassword, PASSWORD_LENGTH_MESSAGE, PASSWORD_MAX_LENGTH } from '../constants/passwordRules';
import { clearSessionOnSignOut } from '../services/trackingService';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';

export default function SignUpScreen({ navigation }: any) {
    const { reloadThemeForUser } = useTheme();
    const { reloadLanguageForUser } = useLanguage();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    const handleSignup = async () => {
        const cleanName = name.trim();
        const cleanEmail = email.replace(/[\s,]/g, '').trim();
        const cleanPassword = password;

        if (!cleanName) {
            Alert.alert('Required', 'Please provide your full name.');
            setErrorMessage('Please provide your full name.');
            return;
        }

        if (!cleanEmail) {
            Alert.alert('Required', 'Please provide your email address.');
            setErrorMessage('Please provide your email address.');
            return;
        }

        // Strict, standard email format validation
        const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
        const domainParts = cleanEmail.split('@');
        const hasValidDomain = domainParts.length === 2 && domainParts[1].includes('.') && domainParts[1].split('.').pop()!.length >= 2;

        if (!emailRegex.test(cleanEmail) || !hasValidDomain) {
            Alert.alert('Invalid Email Format', 'Please enter a valid email address (e.g., yourname@example.com).');
            setErrorMessage('Please enter a valid email address (e.g., yourname@example.com).');
            return;
        }

        if (!isValidPassword(cleanPassword)) {
            Alert.alert('Required', PASSWORD_LENGTH_MESSAGE);
            setErrorMessage(PASSWORD_LENGTH_MESSAGE);
            return;
        }

        if (confirmPassword !== cleanPassword) {
            Alert.alert('Passwords Do Not Match', 'Enter the same password in both fields.');
            setErrorMessage('Passwords do not match.');
            return;
        }

        setLoading(true);
        setErrorMessage('');

        try {
            const response = await fetchWithTimeout(`${API_BASE_URL}/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: cleanName, email: cleanEmail, password: cleanPassword }),
            });

            let data: any = {};
            try {
                data = await response.json();
            } catch {
                // Non-JSON response (e.g., Render waking up with 502/503 HTML)
            }

            if (response.ok) {
                // Sign in to obtain Firebase credentials before requesting private account data.
                try {
                    const signIn = await fetchWithTimeout(API_BASE_URL + '/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
                    });
                    if (!signIn.ok) throw new Error('Sign-in failed');
                    await clearSessionOnSignOut();
                    await storeAccountSession(cleanEmail, await signIn.json());
                } catch {
                    Alert.alert('Account created', 'Please sign in to continue.');
                    navigation.replace('Login');
                    return;
                }

                await AsyncStorage.setItem('userEmail', cleanEmail);
                await Promise.all([
                    reloadThemeForUser(cleanEmail),
                    reloadLanguageForUser(cleanEmail),
                ]);
                await AsyncStorage.setItem('userName', cleanName);
                await AsyncStorage.setItem(`signupName_${cleanEmail.toLowerCase()}`, cleanName);
                const signupDateStr = new Date().toISOString().split('T')[0];
                await AsyncStorage.setItem('userCreatedAt', signupDateStr);
                await AsyncStorage.setItem(`userCreatedAt_${cleanEmail}`, signupDateStr);

                // Fresh accounts initialize with clean, empty custom habits
                await AsyncStorage.setItem(`userCustomHabits_${cleanEmail}`, JSON.stringify([]));
                await AsyncStorage.setItem('userCustomHabits', JSON.stringify([]));
                await AsyncStorage.setItem(`userNotifications_${cleanEmail}`, JSON.stringify([]));
                await AsyncStorage.setItem('user_notifications_list', JSON.stringify([]));

                // Initialize fresh zero streaks for new account
                await AsyncStorage.setItem(`userStreak_${cleanEmail}`, '0');
                await AsyncStorage.setItem(`userBestStreak_${cleanEmail}`, '0');

                // Freshly registered users completed pre-auth intro, ready for dashboard & walkthrough
                await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
                await AsyncStorage.setItem(`hasCompletedOnboarding_${cleanEmail}`, 'true');

                navigation.reset({ index: 0, routes: [{
                    name: 'MainHub',
                    params: { screen: 'Tracker', params: { signupWalkthroughEmail: cleanEmail } },
                }] });
            } else {
                const errorMsg = data.detail || 'This email is not authorized or already exists. Please verify your email or sign in directly.';
                setErrorMessage(errorMsg);
                Alert.alert('Registration Blocked', errorMsg);
            }
        } catch (error: any) {
            setErrorMessage(NETWORK_ERROR_MESSAGE);
            Alert.alert('Connection Error', NETWORK_ERROR_MESSAGE);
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
                        <Text style={styles.title}>Create Account</Text>
                        <Text style={styles.subtitle}>Begin your daily habit and reflection tracker</Text>
                    </View>

                    {errorMessage !== '' && (
                        <View style={styles.errorBanner}>
                            <Ionicons name="alert-circle-outline" size={18} color={COLORS.danger} style={{ marginRight: 6 }} />
                            <Text style={styles.errorText}>{errorMessage}</Text>
                        </View>
                    )}

                    <View style={styles.formContainer}>
                        <Text style={styles.label}>Full Name</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Your Name"
                            placeholderTextColor={COLORS.textPlaceholder}
                            value={name}
                            onChangeText={setName}
                        />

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
                                placeholder="Enter 6 to 12 characters"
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

                        <Text style={styles.label}>Confirm Password</Text>
                        <View style={styles.passwordContainer}>
                            <TextInput
                                style={styles.passwordInput}
                                placeholder="Re-enter your password"
                                placeholderTextColor={COLORS.textPlaceholder}
                                secureTextEntry={!showConfirmPassword}
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                                maxLength={PASSWORD_MAX_LENGTH}
                            />
                            <TouchableOpacity
                                style={styles.eyeBtn}
                                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                                activeOpacity={0.7}
                                accessibilityLabel={showConfirmPassword ? 'Hide confirmed password' : 'Show confirmed password'}
                            >
                                <Ionicons
                                    name={showConfirmPassword ? 'eye-outline' : 'eye-off-outline'}
                                    size={20}
                                    color={COLORS.textPlaceholder}
                                />
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                            style={styles.primaryBtn}
                            onPress={handleSignup}
                            disabled={loading}
                            activeOpacity={0.85}
                        >
                            {loading ? (
                                <ActivityIndicator color={COLORS.card} />
                            ) : (
                                <Text style={styles.primaryBtnText}>Sign Up</Text>
                            )}
                        </TouchableOpacity>

                        <View style={styles.footerRow}>
                            <Text style={styles.footerText}>Already have an account? </Text>
                            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                                <Text style={styles.linkText}>Log In</Text>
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
        marginBottom: 20,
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
