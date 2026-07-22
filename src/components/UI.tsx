import React, { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, kicker, type, useTheme } from '@/theme';

export function Kicker({ children, light = false }: PropsWithChildren<{ light?: boolean }>) {
  const { colors: themeColors } = useTheme();
  return <Text style={[kicker, { color: light ? '#AAB9AF' : themeColors.muted }]}>{children}</Text>;
}

export function CardTitle({ children, light = false }: PropsWithChildren<{ light?: boolean }>) {
  const { colors: themeColors } = useTheme();
  return <Text style={[styles.cardTitle, { color: light ? '#FFFFFF' : themeColors.ink }]}>{children}</Text>;
}

export function Avatar({ initials, color = colors.green, size = 42 }: { initials: string; color?: string; size?: number }) {
  return <View style={[styles.avatar, { backgroundColor: color, width: size, height: size, borderRadius: size / 2 }]}><Text style={styles.avatarText}>{initials}</Text></View>;
}

export function PrimaryButton({ children, onPress, dark = false, disabled = false }: PropsWithChildren<{ onPress: () => void; dark?: boolean; disabled?: boolean }>) {
  const { colors: themeColors } = useTheme();
  return (
    <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, dark ? styles.buttonDark : styles.buttonLime, disabled && { opacity: 0.55 }, pressed && styles.pressed]}>
      <Text style={[styles.buttonText, { color: dark ? '#FFFFFF' : themeColors.ink }]}>{children}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ values, selected, onChange }: { values: { label: string; value: T }[]; selected: T; onChange: (value: T) => void }) {
  const { colors: themeColors } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: themeColors.greenSoft }]}>
      {values.map((item) => (
        <Pressable key={item.value} onPress={() => onChange(item.value)} style={[styles.segment, selected === item.value && [styles.segmentActive, { backgroundColor: themeColors.surface }]]}>
          <Text style={[styles.segmentText, { color: selected === item.value ? themeColors.ink : themeColors.muted }]}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.ink, fontFamily: type.display, fontSize: 24, fontWeight: '600', marginTop: 5 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  button: { minHeight: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  buttonLime: { backgroundColor: colors.lime },
  buttonDark: { backgroundColor: colors.ink },
  buttonText: { color: colors.ink, fontSize: 12, fontWeight: '900' },
  pressed: { transform: [{ scale: 0.98 }] },
  segmented: { flexDirection: 'row', alignSelf: 'stretch', padding: 4, borderRadius: 13, backgroundColor: 'rgba(231,237,227,0.88)' },
  segment: { flex: 1, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingHorizontal: 8 },
  segmentActive: { backgroundColor: '#FFFFFF' },
  segmentText: { color: colors.muted, fontSize: 10, fontWeight: '800' },
  segmentTextActive: { color: colors.ink },
});
