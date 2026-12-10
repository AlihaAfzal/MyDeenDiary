import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeColors, LIGHT_COLORS, DARK_COLORS } from '../constants/theme';

export type ThemeType = 'light' | 'dark';

interface ThemeContextValue {
    theme: ThemeType;
    isDark: boolean;
    colors: ThemeColors;
    setTheme: (mode: ThemeType) => void;
    toggleTheme: () => void;
    reloadThemeForUser: (email?: string | null) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
    theme: 'light',
    isDark: false,
    colors: LIGHT_COLORS,
    setTheme: () => {},
    toggleTheme: () => {},
    reloadThemeForUser: async () => {},
});

export const THEME_STORAGE_KEY = 'userPref_theme';

export const getThemeStorageKey = (email?: string | null): string => {
    const clean = email?.trim().toLowerCase();
    return clean ? `${THEME_STORAGE_KEY}_${clean}` : `${THEME_STORAGE_KEY}_guest`;
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
    const [theme, setThemeState] = useState<ThemeType>('light');

    const reloadThemeForUser = async (emailOverride?: string | null) => {
        try {
            const email = emailOverride !== undefined
                ? emailOverride
                : await AsyncStorage.getItem('userEmail');
            const scopedKey = getThemeStorageKey(email);
            const saved = await AsyncStorage.getItem(scopedKey);
            if (saved === 'light' || saved === 'dark') {
                setThemeState(saved);
            } else {
                setThemeState('light');
            }
        } catch {
            setThemeState('light');
        }
    };

    useEffect(() => {
        reloadThemeForUser();
    }, []);

    const setTheme = async (mode: ThemeType) => {
        setThemeState(mode);
        try {
            const email = await AsyncStorage.getItem('userEmail');
            await AsyncStorage.setItem(getThemeStorageKey(email), mode);
        } catch {
            // Non-blocking
        }
    };

    const toggleTheme = () => {
        const next = theme === 'light' ? 'dark' : 'light';
        setTheme(next);
    };

    const isDark = theme === 'dark';
    const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

    return (
        <ThemeContext.Provider value={{ theme, isDark, colors, setTheme, toggleTheme, reloadThemeForUser }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => useContext(ThemeContext);

