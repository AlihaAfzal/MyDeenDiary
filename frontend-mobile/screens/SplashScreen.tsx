import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Image, TouchableWithoutFeedback } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { hasAccountSession } from '../services/api';
import { clearSessionOnSignOut, getLocalDateStr, getLetterDraftKey } from '../services/trackingService';
import { FONTS } from '../constants/theme';

export default function SplashScreen({ navigation }: any) {
    const proceeding = useRef(false);
    const handleProceed = async () => {
        if (proceeding.current) return;
        proceeding.current = true;
        try {
            const firstUse = await AsyncStorage.getItem('prayerReviewFirstLocalUseDate');
            if (!firstUse) await AsyncStorage.setItem('prayerReviewFirstLocalUseDate', getLocalDateStr());
            const savedEmail = await AsyncStorage.getItem('userEmail');
            const hasCompleted = await AsyncStorage.getItem('hasCompletedOnboarding');

            if (savedEmail && savedEmail.trim() !== '') {
                if (await hasAccountSession(savedEmail)) {
                    const draft = await AsyncStorage.getItem(getLetterDraftKey(savedEmail)).catch(() => null);
                    if (draft) {
                        navigation.reset({ index: 1, routes: [{ name: 'MainHub' }, { name: 'LettersToAllah' }] });
                    } else {
                        navigation.replace('MainHub');
                    }
                } else {
                    await clearSessionOnSignOut();
                    navigation.replace('Login');
                }
                return;
            }

            if (hasCompleted === 'true') {
                navigation.replace('Login');
                return;
            }
        } catch {
            // Non-blocking fallback
        }
        navigation.replace('Onboarding');
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            handleProceed();
        }, 2200);
        return () => clearTimeout(timer);
    }, []);

    return (
        <TouchableWithoutFeedback onPress={handleProceed}>
            <View style={styles.fullBackground}>
                <StatusBar style="light" />

                <View style={styles.logoContainer}>
                    <Image
                        source={require('../assets/splash-icon.png')}
                        style={styles.logoImage}
                    />
                    <Text style={styles.appName}>My Deen Diary</Text>
                    <Text style={styles.tagline}>Your Spiritual & Routine Anchor</Text>
                </View>

                <Text style={styles.tapPrompt}>Tap anywhere to continue</Text>
            </View>
        </TouchableWithoutFeedback>
    );
}

const styles = StyleSheet.create({
    fullBackground: {
        flex: 1,
        backgroundColor: '#0D523F',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20,
    },
    logoContainer: {
        alignItems: 'center',
        flex: 1,
        justifyContent: 'center',
    },
    logoImage: {
        width: 140,
        height: 140,
        resizeMode: 'contain',
        marginBottom: 18,
    },
    appName: {
        fontFamily: FONTS.bold,
        fontSize: 30,
        color: '#F7F5EE',
        letterSpacing: 0.5,
    },
    tagline: {
        fontFamily: FONTS.semiBold,
        fontSize: 13,
        color: '#E8BE60',
        marginTop: 6,
        letterSpacing: 0.5,
    },
    tapPrompt: {
        fontFamily: FONTS.medium,
        fontSize: 12,
        color: '#D3E3DA',
        marginBottom: 35,
        letterSpacing: 0.3,
    },
});
