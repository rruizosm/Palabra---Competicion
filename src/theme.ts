import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { PropsWithChildren, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, TextStyle, ViewStyle } from 'react-native';

export type ThemeColors = typeof lightColors;

const lightColors = {
  background: '#F2F6ED', surface: '#FFFFFF', ink: '#183326', inkSoft: '#345143', muted: '#728078', line: '#DCE5DA', lineSoft: '#EAF0E7',
  lime: '#D8F66D', limeStrong: '#C8EE4B', green: '#2F6149', greenSoft: '#E7F1EB', yellow: '#F1C95B', danger: '#D26655', blue: '#5973A7',
};

const darkColors: ThemeColors = {
  background: '#101A15', surface: '#1A2921', ink: '#F3F7F0', inkSoft: '#D2DDD4', muted: '#AAB9AF', line: '#35483D', lineSoft: '#293B31',
  lime: '#D8F66D', limeStrong: '#C8EE4B', green: '#8ECBA1', greenSoft: '#243E30', yellow: '#F1C95B', danger: '#F18A7C', blue: '#8AA5D9',
};

export const colors = lightColors;
export const type = { display: Platform.select({ ios: 'New York', android: 'serif', default: 'Georgia' }), sans: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui' }) };
export const shadows: ViewStyle = Platform.select({ ios: { shadowColor: '#000000', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.16, shadowRadius: 28 }, android: { elevation: 3 }, default: {} });
export const kicker: TextStyle = { color: colors.muted, fontFamily: type.sans, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 };

type ThemeValue = { colors: ThemeColors; isDark: boolean; toggleTheme: () => void };
const ThemeContext = createContext<ThemeValue>({ colors: lightColors, isDark: false, toggleTheme: () => undefined });
const THEME_KEY = 'palabra-theme';

export function AppThemeProvider({ children }: PropsWithChildren) {
  const [isDark, setIsDark] = useState(false);
  useEffect(() => { void AsyncStorage.getItem(THEME_KEY).then((saved) => setIsDark(saved === 'dark')); }, []);
  const value = useMemo(() => ({ colors: isDark ? darkColors : lightColors, isDark, toggleTheme: () => setIsDark((current) => { const next = !current; void AsyncStorage.setItem(THEME_KEY, next ? 'dark' : 'light'); return next; }) }), [isDark]);
  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme() { return useContext(ThemeContext); }
