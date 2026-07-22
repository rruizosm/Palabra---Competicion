import { GlassView, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import React, { PropsWithChildren } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, shadows, useTheme } from '@/theme';

type Props = PropsWithChildren<{ style?: StyleProp<ViewStyle>; dark?: boolean }>;

export function GlassCard({ children, style, dark = false }: Props) {
  const { colors: themeColors, isDark } = useTheme();
  const common = [styles.card, { borderColor: dark ? 'rgba(255,255,255,0.14)' : themeColors.line, backgroundColor: dark ? '#13261C' : themeColors.surface }, shadows, dark && styles.dark, style];
  if (Platform.OS === 'ios' && isGlassEffectAPIAvailable()) {
    return (
      <GlassView
        glassEffectStyle="regular"
        tintColor={dark ? 'rgba(16,45,30,0.78)' : isDark ? 'rgba(26,41,33,0.82)' : 'rgba(255,255,255,0.48)'}
        style={common}
      >
        {children}
      </GlassView>
    );
  }
  return <View style={common}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.72)' : colors.line,
    borderRadius: 24,
    backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.70)' : colors.surface,
  },
  dark: {
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: colors.ink,
  },
});
