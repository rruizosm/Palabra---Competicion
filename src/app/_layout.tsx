import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Icon, Label, NativeTabs, VectorIcon } from 'expo-router/unstable-native-tabs';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { DynamicColorIOS, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { GameProvider, useGame } from '@/context/GameContext';
import { AppThemeProvider, colors, useTheme, type } from '@/theme';

function AuthGate() {
  const { colors } = useTheme();
  const { ready, authReady, isAuthenticated, register, login } = useGame();
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!ready || !authReady || isAuthenticated) return null;

  const isRegistering = mode === 'register';
  const canSubmit = Boolean(username.trim() && password && (!isRegistering || email.trim())) && !busy;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    const message = isRegistering
      ? await register(username, email, password)
      : await login(username, password);
    if (message) setError(message);
    setBusy(false);
  };

  const changeMode = () => {
    setMode((current) => current === 'register' ? 'login' : 'register');
    setError(null);
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.tiles}>
            <View style={styles.tile}><Text style={styles.tileText}>P</Text></View>
            <View style={[styles.tile, styles.tileTwo]}><Text style={styles.tileText}>A</Text></View>
            <View style={[styles.tile, styles.tileThree]}><Text style={styles.tileText}>L</Text></View>
          </View>
          <Text style={styles.modalEyebrow}>{isRegistering ? 'ÚNETE A PALABRA' : 'BIENVENIDO DE NUEVO'}</Text>
          <Text style={styles.modalTitle}>{isRegistering ? 'Crea tu cuenta.' : 'Inicia sesión.'}</Text>
          <Text style={styles.modalBody}>
            {isRegistering
              ? 'Elige un ID único para competir con tus amigos. Tu correo solo sirve para crear la cuenta.'
              : 'Escribe tu ID de usuario y tu contraseña para continuar.'}
          </Text>

          <Text style={styles.fieldLabel}>ID de usuario</Text>
          <TextInput
            value={username}
            onChangeText={(value) => setUsername(value.toLowerCase())}
            placeholder="Ej.: ruben_24"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            maxLength={20}
            style={styles.input}
          />

          {isRegistering && <>
            <Text style={styles.fieldLabel}>Correo electrónico</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="tu@correo.com"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              style={styles.input}
            />
          </>}

          <Text style={styles.fieldLabel}>Contraseña</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Mínimo 8 caracteres"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={isRegistering ? 'new-password' : 'current-password'}
            secureTextEntry
            returnKeyType="go"
            onSubmitEditing={submit}
            style={styles.input}
          />

          {error && <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>}

          <Pressable disabled={!canSubmit} onPress={submit} style={({ pressed }) => [styles.enter, !canSubmit && styles.disabled, pressed && canSubmit && { transform: [{ scale: 0.98 }] }]}>
            <Text style={styles.enterText}>{busy ? 'Un momento…' : isRegistering ? 'Crear cuenta  →' : 'Entrar en la partida  →'}</Text>
          </Pressable>

          <View style={styles.switchRow}>
            <Text style={styles.switchText}>{isRegistering ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'}</Text>
            <Pressable onPress={changeMode} hitSlop={8}><Text style={styles.switchAction}>{isRegistering ? 'Inicia sesión' : 'Crear cuenta'}</Text></Pressable>
          </View>
          <Text style={styles.storageNote}>Tu progreso se guardará en tu cuenta.</Text>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Tabs() {
  const { colors, isDark } = useTheme();
  const adaptiveInk = Platform.OS === 'ios' ? DynamicColorIOS({ light: colors.ink, dark: colors.ink }) : colors.ink;
  return (
    <ThemeProvider value={DefaultTheme}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <NativeTabs tintColor={adaptiveInk} labelStyle={{ color: adaptiveInk, fontSize: 10 }}>
        <NativeTabs.Trigger name="index">
          <Label>Hoy</Label>
          <Icon sf={{ default: 'square.grid.3x3', selected: 'square.grid.3x3.fill' }} androidSrc={<VectorIcon family={MaterialCommunityIcons} name="view-grid-outline" />} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="group">
          <Label>Grupo</Label>
          <Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} androidSrc={<VectorIcon family={MaterialCommunityIcons} name="account-group-outline" />} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="ranking">
          <Label>Ranking</Label>
          <Icon sf={{ default: 'trophy', selected: 'trophy.fill' }} androidSrc={<VectorIcon family={MaterialCommunityIcons} name="trophy-outline" />} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="stats">
          <Label>Estadísticas</Label>
          <Icon sf={{ default: 'chart.bar.xaxis', selected: 'chart.bar.xaxis' }} androidSrc={<VectorIcon family={MaterialCommunityIcons} name="chart-bar" />} />
        </NativeTabs.Trigger>
      </NativeTabs>
      <AuthGate />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return <AppThemeProvider><GameProvider><Tabs /></GameProvider></AppThemeProvider>;
}

const styles = StyleSheet.create({
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(12,34,22,0.52)' },
  modalCard: { position: 'relative', padding: 28, paddingTop: 32, paddingBottom: Platform.OS === 'ios' ? 36 : 28, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: '#FFFFFF' },
  tiles: { height: 72, flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  tile: { width: 56, height: 60, borderRadius: 14, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  tileTwo: { marginLeft: -4, backgroundColor: colors.yellow, transform: [{ rotate: '5deg' }] },
  tileThree: { marginLeft: -4, backgroundColor: colors.ink, transform: [{ rotate: '-2deg' }] },
  tileText: { color: colors.ink, fontSize: 27, fontWeight: '900' },
  modalEyebrow: { color: colors.green, fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  modalTitle: { marginTop: 8, color: colors.ink, fontFamily: type.display, fontSize: 34, lineHeight: 38, fontWeight: '600' },
  modalBody: { marginTop: 9, marginBottom: 16, color: colors.muted, fontSize: 13, lineHeight: 19 },
  fieldLabel: { marginBottom: 6, color: colors.ink, fontSize: 12, fontWeight: '800' },
  input: { height: 50, marginBottom: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 15, backgroundColor: '#F9FBF7', color: colors.ink, fontSize: 15 },
  errorText: { marginTop: -2, marginBottom: 2, color: '#B42318', fontSize: 12, lineHeight: 17 },
  enter: { height: 52, marginTop: 10, borderRadius: 14, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
  enterText: { color: colors.ink, fontSize: 13, fontWeight: '900' },
  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 16 },
  switchText: { color: colors.muted, fontSize: 12 },
  switchAction: { color: colors.green, fontSize: 12, fontWeight: '900' },
  storageNote: { marginTop: 12, color: colors.muted, fontSize: 10, textAlign: 'center' },
});
