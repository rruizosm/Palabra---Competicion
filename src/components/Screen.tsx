import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { PropsWithChildren, ReactNode, useEffect, useRef } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProfileMenu } from '@/components/ProfileMenu';
import { useGame } from '@/context/GameContext';
import { colors, type, useTheme } from '@/theme';

type Props = PropsWithChildren<{ title: string; eyebrow: string; subtitle: string; accent?: string; showHeader?: boolean; headerAction?: ReactNode }>;

export function Screen({ children, title, eyebrow, subtitle, accent, showHeader = true, headerAction }: Props) {
  const { colors: themeColors, isDark, toggleTheme } = useTheme();
  const { isValidatingWord, toastMessage } = useGame();
  const floatingMessage = toastMessage || (isValidatingWord ? 'Comprobando palabra...' : null);
  return (
    <View style={[styles.root, { backgroundColor: themeColors.background }]}>
      <View pointerEvents="none" style={[styles.auroraOne, { opacity: isDark ? 0.16 : 1 }]} />
      <View pointerEvents="none" style={[styles.auroraTwo, { opacity: isDark ? 0.24 : 1 }]} />
      <SafeAreaView edges={['top']} style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} contentInsetAdjustmentBehavior="automatic">
          <View style={styles.brandRow}>
            <View style={styles.brandIdentity}>
              <View style={styles.brandMark}><Text style={[styles.brandLetter, { color: themeColors.ink }]}>P</Text></View>
              <Text style={[styles.brand, { color: themeColors.ink }]}>palabra</Text>
            </View>
            <View style={styles.headerActions}>{headerAction}<PressableThemeButton isDark={isDark} onPress={toggleTheme} color={themeColors.ink} /><ProfileMenu /></View>
          </View>
          {showHeader && <>
            <Text style={[styles.eyebrow, { color: themeColors.green }]}>{eyebrow}</Text>
            <Text style={[styles.title, { color: themeColors.ink }]}>{title}<Text style={[styles.accent, { color: themeColors.green }]}>{accent ? `\n${accent}` : ''}</Text></Text>
            <Text style={[styles.subtitle, { color: themeColors.muted }]}>{subtitle}</Text>
          </>}
          <View style={[styles.body, !showHeader && styles.bodyWithoutHeader]}>{children}</View>
        </ScrollView>
      </SafeAreaView>
      {floatingMessage && <FloatingToast animate={Boolean(toastMessage)} message={floatingMessage} backgroundColor={themeColors.ink} textColor={themeColors.surface} />}
    </View>
  );
}

function FloatingToast({ animate, backgroundColor, message, textColor }: { animate: boolean; backgroundColor: string; message: string; textColor: string }) {
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animate) return;
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: -10, duration: 45, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 10, duration: 70, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -7, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 7, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -3, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]).start();

    return () => shake.stopAnimation();
  }, [animate, message, shake]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      pointerEvents="none"
      style={styles.toastLayer}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[styles.toast, { backgroundColor, transform: [{ translateX: shake }] }]}
      >
        <Text style={[styles.toastText, { color: textColor }]}>{message}</Text>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

function PressableThemeButton({ isDark, onPress, color }: { isDark: boolean; onPress: () => void; color: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={isDark ? 'Activar diseño claro' : 'Activar diseño oscuro'} onPress={onPress} style={styles.themeButton}><MaterialCommunityIcons name={isDark ? 'white-balance-sunny' : 'weather-night'} size={20} color={color} /></Pressable>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  safe: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: Platform.OS === 'ios' ? 8 : 18, paddingBottom: 126 },
  auroraOne: { position: 'absolute', top: -90, left: -100, width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(216,246,109,0.27)' },
  auroraTwo: { position: 'absolute', top: 320, right: -140, width: 330, height: 330, borderRadius: 165, backgroundColor: 'rgba(78,153,122,0.11)' },
  brandRow: { zIndex: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 },
  brandIdentity: { flexDirection: 'row', alignItems: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  themeButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.7)', overflow: 'hidden' },
  brandMark: { width: 30, height: 34, borderRadius: 9, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-4deg' }] },
  brandLetter: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  brand: { marginLeft: 9, color: colors.ink, fontFamily: type.display, fontSize: 25, fontWeight: '700' },
  eyebrow: { color: colors.green, fontSize: 10, fontWeight: '900', letterSpacing: 1.7, marginBottom: 8 },
  title: { color: colors.ink, fontFamily: type.display, fontSize: 43, fontWeight: '600', letterSpacing: -1.5, lineHeight: 44 },
  accent: { color: colors.green, fontStyle: 'italic' },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 12, maxWidth: 340 },
  body: { gap: 16, marginTop: 28 },
  bodyWithoutHeader: { marginTop: 8 },
  toastLayer: { ...StyleSheet.absoluteFillObject, zIndex: 100, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  toast: { width: '100%', maxWidth: 360, minHeight: 48, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center', shadowColor: '#000000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.24, shadowRadius: 10, elevation: 10 },
  toastText: { fontSize: 14, lineHeight: 20, fontWeight: '800', textAlign: 'center' },
});
