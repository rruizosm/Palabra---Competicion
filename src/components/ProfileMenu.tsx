import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useGame } from '@/context/GameContext';
import { colors, useTheme } from '@/theme';

export function ProfileMenu() {
  const { colors: themeColors, isDark } = useTheme();
  const { isAuthenticated, profile, notifications, unreadNotifications, markNotificationsRead, setNotificationsEnabled, signOut, deleteAccount } = useGame();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!isAuthenticated) return null;

  const closeSession = async () => {
    setBusy(true);
    const error = await signOut();
    setBusy(false);
    if (error) Alert.alert('No se ha podido cerrar la sesión', error);
    else setOpen(false);
  };

  const removeAccount = () => {
    Alert.alert('¿Borrar tu cuenta?', 'Se eliminarán tu perfil, partidas y notificaciones. Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar cuenta', style: 'destructive', onPress: async () => {
          setBusy(true);
          const error = await deleteAccount();
          setBusy(false);
          if (error) Alert.alert('No se ha podido borrar la cuenta', error);
          else setOpen(false);
        },
      },
    ]);
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Abrir perfil y notificaciones" onPress={() => setOpen(true)} style={({ pressed }) => [styles.trigger, { backgroundColor: isDark ? '#26382E' : 'rgba(255,255,255,0.7)' }, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="account-circle-outline" size={26} color={themeColors.ink} />
        {unreadNotifications > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{unreadNotifications > 9 ? '9+' : unreadNotifications}</Text></View>}
      </Pressable>
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: themeColors.surface }]}>
            <View style={styles.handle} />
            <View style={styles.titleRow}><Text style={[styles.title, { color: themeColors.ink }]}>Tu perfil</Text><Pressable onPress={() => setOpen(false)} hitSlop={12}><MaterialCommunityIcons name="close" size={23} color={themeColors.ink} /></Pressable></View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.identity}>
                <Text style={styles.fieldLabel}>ID DE USUARIO</Text><Text selectable style={styles.value}>{profile.username || profile.name}</Text>
                <Text style={[styles.fieldLabel, styles.emailLabel]}>CORREO</Text><Text selectable style={styles.value}>{profile.email || 'No disponible'}</Text>
              </View>
              <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Notificaciones</Text><Switch value={profile.notificationsEnabled} onValueChange={(value) => void setNotificationsEnabled(value)} trackColor={{ false: colors.line, true: colors.green }} thumbColor="#FFFFFF" /></View>
              <Text style={styles.sectionCopy}>Cuando estén activas, recibirás actividad de los miembros de tus grupos.</Text>
              <View style={styles.notificationList}>
                {!notifications.length && <Text style={styles.empty}>Aún no tienes notificaciones.</Text>}
                {notifications.map((notification) => <Pressable key={notification.id} onPress={() => void markNotificationsRead([notification.id])} style={[styles.notification, !notification.readAt && styles.notificationUnread]}>
                  <View style={styles.notificationIcon}><MaterialCommunityIcons name="account-group-outline" size={17} color={colors.green} /></View>
                  <View style={{ flex: 1 }}><Text style={styles.notificationText}>{notification.message}</Text><Text style={styles.notificationDate}>{new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(notification.createdAt))}</Text></View>
                  {!notification.readAt && <View style={styles.unreadDot} />}
                </Pressable>)}
              </View>
              <Pressable disabled={busy} onPress={() => void closeSession()} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><MaterialCommunityIcons name="logout" size={18} color={colors.ink} /><Text style={styles.actionText}>Cerrar sesión</Text></Pressable>
              <Pressable disabled={busy} onPress={removeAccount} style={({ pressed }) => [styles.deleteAction, pressed && styles.pressed]}><Text style={styles.deleteText}>Borrar cuenta</Text></Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { position: 'relative', width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.7)' },
  badge: { position: 'absolute', top: 1, right: 0, minWidth: 15, height: 15, paddingHorizontal: 3, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D44732' }, badgeText: { color: '#FFFFFF', fontSize: 8, fontWeight: '900' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(12,34,22,0.48)' }, sheet: { maxHeight: '82%', paddingHorizontal: 22, paddingBottom: 28, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#FFFFFF' }, handle: { alignSelf: 'center', width: 34, height: 4, marginVertical: 10, borderRadius: 3, backgroundColor: colors.line },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }, title: { color: colors.ink, fontSize: 27, fontWeight: '900' }, identity: { padding: 16, borderRadius: 16, backgroundColor: '#F4F7F1' }, fieldLabel: { color: colors.green, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 }, value: { marginTop: 4, color: colors.ink, fontSize: 14, fontWeight: '800' }, emailLabel: { marginTop: 13 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24 }, sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: '900' }, sectionCopy: { marginTop: 5, color: colors.muted, fontSize: 11, lineHeight: 16 }, notificationList: { marginTop: 12, gap: 7 }, empty: { paddingVertical: 14, color: colors.muted, fontSize: 12, textAlign: 'center' },
  notification: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, backgroundColor: '#F8FAF6' }, notificationUnread: { backgroundColor: 'rgba(216,246,109,0.25)' }, notificationIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }, notificationText: { color: colors.ink, fontSize: 12, fontWeight: '800', lineHeight: 17 }, notificationDate: { marginTop: 2, color: colors.muted, fontSize: 9 }, unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.green },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, marginTop: 22, borderRadius: 14, backgroundColor: colors.lime }, actionText: { color: colors.ink, fontSize: 12, fontWeight: '900' }, deleteAction: { alignItems: 'center', paddingVertical: 18 }, deleteText: { color: '#B42318', fontSize: 12, fontWeight: '900' }, pressed: { opacity: 0.7 },
});
