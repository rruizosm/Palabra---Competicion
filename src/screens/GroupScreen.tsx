import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { GlassCard } from '@/components/GlassCard';
import { Screen } from '@/components/Screen';
import { Avatar, CardTitle, Kicker, PrimaryButton, Segmented } from '@/components/UI';
import { useGame } from '@/context/GameContext';
import { colors, type } from '@/theme';

type Filter = 'all' | 'played' | 'pending';

export default function GroupScreen() {
  const { activeGroup, createGroup, groups, isActiveGroupOwner, joinGroupByCode, members, removeMemberFromActiveGroup, renameActiveGroup, setActiveGroup, shareInvite } = useGame();
  const [filter, setFilter] = useState<Filter>('all');
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const filtered = useMemo(
    () => members.filter((member) => filter === 'all' || (filter === 'played' ? member.attempts !== null : member.attempts === null)),
    [filter, members],
  );
  const weeklyLeader = useMemo(() => [...members].filter((member) => member.id !== 'self').sort((a, b) => a.avg - b.avg)[0] || members[0], [members]);

  const selectGroup = (groupId: string) => {
    setActiveGroup(groupId);
    setMenuOpen(false);
    setFilter('all');
  };

  const openCreateGroup = () => {
    setMenuOpen(false);
    setCreateOpen(true);
  };

  const openJoinGroup = () => {
    setMenuOpen(false);
    setJoinCode('');
    setJoinOpen(true);
  };

  const openManageGroup = () => {
    if (!activeGroup) return;
    setEditedName(activeGroup.name);
    setManageOpen(true);
  };

  const submitGroup = async () => {
    if (!groupName.trim()) return;
    setCreating(true);
    const error = await createGroup(groupName);
    setCreating(false);
    if (error) {
      Alert.alert('No se ha podido crear el grupo', error);
      return;
    }
    setGroupName('');
    setCreateOpen(false);
    setFilter('all');
  };

  const submitJoin = async () => {
    setJoining(true);
    const error = await joinGroupByCode(joinCode);
    setJoining(false);
    if (error) {
      Alert.alert('No se ha podido unir al grupo', error);
      return;
    }
    setJoinOpen(false);
    setJoinCode('');
    setFilter('all');
  };

  const submitEditedName = async () => {
    setSavingName(true);
    const error = await renameActiveGroup(editedName);
    setSavingName(false);
    if (error) {
      Alert.alert('No se ha podido modificar el grupo', error);
      return;
    }
    setManageOpen(false);
  };

  const confirmRemoveMember = (member: typeof members[number]) => {
    Alert.alert(
      'Eliminar del grupo',
      `¿Quieres eliminar a ${member.name} de este grupo?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            void removeMemberFromActiveGroup(member.id).then((error) => {
              if (error) Alert.alert('No se ha podido eliminar al usuario', error);
            });
          },
        },
      ],
    );
  };

  const groupSelector = activeGroup ? (
    <View style={styles.menuAnchor}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Seleccionar grupo"
        accessibilityState={{ expanded: menuOpen }}
        onPress={() => setMenuOpen((open) => !open)}
        style={({ pressed }) => [styles.selectorButton, menuOpen && styles.selectorButtonOpen, pressed && styles.pressed]}
      >
        <View style={styles.selectorLogo}><Text style={styles.selectorLogoText}>{activeGroup.initials}</Text></View>
        <Text numberOfLines={1} style={styles.selectorText}>{activeGroup.name}</Text>
        <Text style={styles.chevron}>{menuOpen ? '\u2303' : '\u2304'}</Text>
      </Pressable>

      {menuOpen && (
        <View style={styles.groupMenu}>
          <Text style={styles.menuTitle}>TUS GRUPOS</Text>
          {groups.map((group, index) => {
            const selected = group.id === activeGroup.id;
            return (
              <Pressable
                key={group.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => selectGroup(group.id)}
                style={({ pressed }) => [styles.menuItem, index > 0 && styles.menuBorder, pressed && styles.menuItemPressed]}
              >
                <View style={[styles.menuLogo, selected && styles.menuLogoSelected]}><Text style={styles.menuLogoText}>{group.initials}</Text></View>
                <View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.menuName}>{group.name}</Text><Text style={styles.menuCode}>{group.code}</Text></View>
                {selected && <Text style={styles.menuCheck}>{'\u2713'}</Text>}
              </Pressable>
            );
          })}
          <Pressable onPress={openJoinGroup} style={({ pressed }) => [styles.joinMenuItem, pressed && styles.menuItemPressed]}>
            <View style={styles.joinIcon}><Text style={styles.joinIconText}>{'\u2192'}</Text></View>
            <Text style={styles.joinMenuText}>Unirte a un grupo</Text>
          </Pressable>
          <Pressable onPress={openCreateGroup} style={({ pressed }) => [styles.createMenuItem, pressed && styles.menuItemPressed]}>
            <View style={styles.plus}><Text style={styles.plusText}>+</Text></View>
            <Text style={styles.createMenuText}>Crear un grupo nuevo</Text>
          </Pressable>
        </View>
      )}
    </View>
  ) : null;

  return (
    <>
      <Screen
        eyebrow="TU GRUPO"
        title={activeGroup ? 'Compite con' : 'Empieza con'}
        accent={activeGroup ? 'los tuyos.' : 'tu grupo.'}
        subtitle={activeGroup ? 'Consulta la clasificacion y el progreso de hoy.' : 'Crea un grupo para empezar a competir.'}
        showHeader={false}
        headerAction={groupSelector}
      >
        {activeGroup ? (
          <>
        <GlassCard style={styles.hero} dark>
          <View pointerEvents="none" style={styles.pattern}><Text style={styles.patternLetter}>P</Text><Text style={styles.patternLetter}>A</Text><Text style={styles.patternLetter}>L</Text></View>
          {isActiveGroupOwner && (
            <Pressable accessibilityRole="button" accessibilityLabel="Editar grupo" onPress={openManageGroup} style={({ pressed }) => [styles.editGroupButton, pressed && styles.pressed]}>
              <Text style={styles.editGroupButtonText}>{'\u270e'}</Text>
            </Pressable>
          )}
          <View style={styles.identity}>
            <View style={styles.groupLogo}><Text style={styles.groupLogoText}>{activeGroup.initials}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.groupName}>{activeGroup.name}</Text>
            </View>
          </View>
        </GlassCard>

        <GlassCard style={styles.winner}>
          <View style={styles.crown}><Text style={styles.crownText}>{'\u265B'}</Text></View>
          <Avatar initials={weeklyLeader.initials} color={weeklyLeader.color} size={58} />
          <View style={{ flex: 1 }}><Kicker>LIDERA ESTA SEMANA</Kicker><CardTitle>{weeklyLeader.name}</CardTitle><Text style={styles.winnerCopy}>{activeGroup.weeklyWins} victorias {'\u00B7'} Media de {String(weeklyLeader.avg).replace('.', ',')} intentos</Text></View>
        </GlassCard>

        <GlassCard style={styles.membersCard}>
          <Kicker>MIEMBROS DE {activeGroup.name.toUpperCase()}</Kicker>
          <CardTitle>La clasificacion de hoy</CardTitle>
          <View style={styles.filters}><Segmented selected={filter} onChange={setFilter} values={[{ label: 'Todos', value: 'all' }, { label: 'Jugado', value: 'played' }, { label: 'Pendientes', value: 'pending' }]} /></View>
          <View style={styles.list}>
            {filtered.map((member, index) => (
              <View key={member.id} style={[styles.memberRow, index > 0 && styles.memberBorder]}>
                <Avatar initials={member.initials} color={member.color} size={42} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberName}>{member.name}{member.id === 'self' ? ' (tu)' : ''}</Text>
                  <Text style={styles.memberMeta}>Racha de {member.streak} dias {'\u00B7'} Media {String(member.avg).replace('.', ',')}</Text>
                </View>
                <View style={[styles.status, member.attempts === null && styles.statusPending]}><Text style={[styles.statusText, member.attempts === null && styles.statusPendingText]}>{member.attempts ? `${member.attempts}/6` : 'PENDIENTE'}</Text></View>
              </View>
            ))}
            {!filtered.length && <Text style={styles.empty}>No hay miembros en este filtro.</Text>}
          </View>
        </GlassCard>

        <GlassCard style={styles.inviteCard} dark>
          <View style={styles.codeRow}>
            <View><Kicker light>CODIGO DEL GRUPO</Kicker><Text selectable style={styles.code}>{activeGroup.code}</Text></View>
            <View style={styles.memberStack}>{members.slice(0, 4).map((member, index) => <View key={member.id} style={{ marginLeft: index ? -9 : 0 }}><Avatar initials={member.initials} color={member.color} size={36} /></View>)}</View>
          </View>
          <PrimaryButton onPress={shareInvite}>Invitar a este grupo</PrimaryButton>
        </GlassCard>
          </>
        ) : (
          <GlassCard style={styles.emptyGroupCard}>
            <View style={styles.emptyGroupIcon}><Text style={styles.emptyGroupIconText}>+</Text></View>
            <Kicker>SIN GRUPO</Kicker>
            <CardTitle>Crea tu grupo</CardTitle>
            <Text style={styles.emptyGroupCopy}>Todavia no perteneces a ningun grupo. Crea uno para competir con tus amigos y ver la clasificacion.</Text>
            <PrimaryButton onPress={openCreateGroup}>Crear grupo</PrimaryButton>
            <Pressable onPress={openJoinGroup} style={({ pressed }) => [styles.emptyJoinButton, pressed && styles.menuItemPressed]}>
              <Text style={styles.emptyJoinText}>Unirte a un grupo</Text>
            </Pressable>
          </GlassCard>
        )}
      </Screen>

      <Modal visible={createOpen} transparent animationType="fade" onRequestClose={() => setCreateOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => setCreateOpen(false)}>
            <Pressable style={styles.modalCard} onPress={() => undefined}>
              <View style={styles.modalHeader}>
                <View><Kicker>NUEVO GRUPO</Kicker><CardTitle>Crea tu grupo</CardTitle></View>
                <Pressable accessibilityLabel="Cerrar" onPress={() => setCreateOpen(false)} style={styles.closeButton}><Text style={styles.closeText}>x</Text></Pressable>
              </View>
              <Text style={styles.modalCopy}>Ponle un nombre. Al crearlo recibiras un codigo para invitar a quien quieras.</Text>
              <Text style={styles.inputLabel}>NOMBRE DEL GRUPO</Text>
              <TextInput
                autoFocus
                autoCapitalize="sentences"
                maxLength={32}
                onChangeText={setGroupName}
                onSubmitEditing={submitGroup}
                placeholder="Ej. Amigos del padel"
                placeholderTextColor={colors.muted}
                returnKeyType="done"
                style={styles.input}
                value={groupName}
              />
              <PrimaryButton disabled={creating} onPress={submitGroup}>{creating ? 'Creando…' : 'Crear grupo'}</PrimaryButton>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={joinOpen} transparent animationType="fade" onRequestClose={() => setJoinOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => setJoinOpen(false)}>
            <Pressable style={styles.modalCard} onPress={() => undefined}>
              <View style={styles.modalHeader}>
                <View><Kicker>UNIRTE A UN GRUPO</Kicker><CardTitle>Introduce el código</CardTitle></View>
                <Pressable accessibilityLabel="Cerrar" onPress={() => setJoinOpen(false)} style={styles.closeButton}><Text style={styles.closeText}>x</Text></Pressable>
              </View>
              <Text style={styles.modalCopy}>Pídeselo a la persona que creó el grupo. Pasarás a formar parte de su clasificación al instante.</Text>
              <Text style={styles.inputLabel}>CÓDIGO DE ACCESO</Text>
              <TextInput
                autoCapitalize="characters"
                autoCorrect={false}
                autoFocus
                maxLength={12}
                onChangeText={setJoinCode}
                onSubmitEditing={submitJoin}
                placeholder="EJ. AMIG-7F2"
                placeholderTextColor={colors.muted}
                returnKeyType="done"
                style={[styles.input, styles.joinInput]}
                value={joinCode}
              />
              <PrimaryButton disabled={joining || !joinCode.trim()} onPress={submitJoin}>{joining ? 'Uniéndote…' : 'Unirte al grupo'}</PrimaryButton>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={manageOpen} transparent animationType="fade" onRequestClose={() => setManageOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => setManageOpen(false)}>
            <Pressable style={[styles.modalCard, styles.manageModalCard]} onPress={() => undefined}>
              <View style={styles.modalHeader}>
                <View><Kicker>ADMINISTRAR GRUPO</Kicker><CardTitle>Tu grupo</CardTitle></View>
                <Pressable accessibilityLabel="Cerrar" onPress={() => setManageOpen(false)} style={styles.closeButton}><Text style={styles.closeText}>x</Text></Pressable>
              </View>
              <Text style={styles.inputLabel}>NOMBRE DEL GRUPO</Text>
              <TextInput
                autoCapitalize="sentences"
                maxLength={80}
                onChangeText={setEditedName}
                onSubmitEditing={submitEditedName}
                placeholderTextColor={colors.muted}
                returnKeyType="done"
                style={styles.input}
                value={editedName}
              />
              <PrimaryButton disabled={savingName || !editedName.trim()} onPress={submitEditedName}>{savingName ? 'Guardando…' : 'Guardar nombre'}</PrimaryButton>
              <View style={styles.manageMembersHeader}><Kicker>MIEMBROS</Kicker><Text style={styles.manageMembersCount}>{members.length}</Text></View>
              <ScrollView style={styles.manageMembersList} contentContainerStyle={styles.manageMembersContent} showsVerticalScrollIndicator={false}>
                {members.map((member) => (
                  <View key={member.id} style={styles.manageMemberRow}>
                    <Avatar initials={member.initials} color={member.color} size={36} />
                    <Text numberOfLines={1} style={styles.manageMemberName}>{member.name}{member.id === 'self' ? ' (tú)' : ''}</Text>
                    {member.id !== 'self' && (
                      <Pressable accessibilityRole="button" accessibilityLabel={`Eliminar a ${member.name}`} onPress={() => confirmRemoveMember(member)} style={({ pressed }) => [styles.removeMemberButton, pressed && styles.menuItemPressed]}>
                        <Text style={styles.removeMemberText}>×</Text>
                      </Pressable>
                    )}
                  </View>
                ))}
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  menuAnchor: { position: 'relative', zIndex: 30, alignItems: 'flex-end' },
  selectorButton: { maxWidth: 174, height: 42, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 7, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: 'rgba(255,255,255,0.76)' },
  selectorButtonOpen: { borderColor: colors.green, backgroundColor: '#FFFFFF' },
  selectorLogo: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lime },
  selectorLogoText: { color: colors.ink, fontSize: 8, fontWeight: '900' },
  selectorText: { maxWidth: 100, color: colors.ink, fontSize: 10, fontWeight: '900' },
  chevron: { color: colors.green, fontSize: 13, fontWeight: '900' },
  groupMenu: { position: 'absolute', top: 48, right: 0, width: 272, padding: 10, borderRadius: 18, borderWidth: 1, borderColor: colors.lineSoft, backgroundColor: '#FFFFFF', shadowColor: '#14291E', shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 14 },
  menuTitle: { paddingHorizontal: 8, paddingTop: 3, paddingBottom: 8, color: colors.muted, fontSize: 8, fontWeight: '900', letterSpacing: 1.4 },
  menuItem: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 7 },
  menuBorder: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  menuItemPressed: { opacity: 0.65 },
  menuLogo: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.greenSoft },
  menuLogoSelected: { backgroundColor: colors.lime },
  menuLogoText: { color: colors.ink, fontSize: 9, fontWeight: '900' },
  menuName: { color: colors.ink, fontSize: 10, fontWeight: '900' },
  menuCode: { marginTop: 2, color: colors.muted, fontSize: 7, fontWeight: '800', letterSpacing: 0.8 },
  menuCheck: { color: colors.green, fontSize: 16, fontWeight: '900' },
  joinMenuItem: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5, paddingHorizontal: 7, borderRadius: 12, backgroundColor: 'rgba(102, 184, 255, 0.18)' },
  joinIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#BDE4FF' },
  joinIconText: { color: '#1D5C91', fontSize: 18, fontWeight: '900' },
  joinMenuText: { color: '#1D5C91', fontSize: 10, fontWeight: '900' },
  createMenuItem: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5, paddingHorizontal: 7, borderRadius: 12, backgroundColor: 'rgba(216,246,109,0.27)' },
  plus: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lime },
  plusText: { color: colors.ink, fontSize: 20, fontWeight: '700', lineHeight: 22 },
  createMenuText: { color: colors.green, fontSize: 10, fontWeight: '900' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  hero: { position: 'relative', minHeight: 90, padding: 15, justifyContent: 'center' },
  emptyGroupCard: { alignItems: 'center', padding: 28, gap: 12 },
  emptyGroupIcon: { width: 62, height: 62, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lime },
  emptyGroupIconText: { color: colors.ink, fontSize: 30, fontWeight: '900' },
  emptyGroupCopy: { marginBottom: 8, color: colors.muted, fontSize: 11, lineHeight: 17, textAlign: 'center' },
  emptyJoinButton: { minHeight: 42, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: 'rgba(102, 184, 255, 0.16)' },
  emptyJoinText: { color: '#1D5C91', fontSize: 11, fontWeight: '900' },
  inviteCard: { padding: 22, gap: 18 },
  pattern: { position: 'absolute', top: -20, right: -30, flexDirection: 'row', gap: 5, opacity: 0.08, transform: [{ rotate: '-8deg' }] },
  patternLetter: { width: 68, height: 80, borderWidth: 2, borderColor: colors.lime, borderRadius: 14, color: colors.lime, fontSize: 37, fontWeight: '900', textAlign: 'center', lineHeight: 80 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  groupLogo: { width: 54, height: 54, borderRadius: 16, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-3deg' }] },
  groupLogoText: { color: colors.ink, fontFamily: type.display, fontSize: 19, fontWeight: '900' },
  groupName: { marginTop: 2, paddingRight: 34, color: '#FFFFFF', fontFamily: type.display, fontSize: 21, fontWeight: '700' },
  editGroupButton: { position: 'absolute', top: 13, right: 13, zIndex: 2, width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  editGroupButtonText: { color: colors.lime, fontSize: 19, fontWeight: '900' },
  groupSince: { marginTop: 3, color: '#AAB9AF', fontSize: 9 },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 18, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)' },
  code: { marginTop: 4, color: colors.lime, fontSize: 17, fontWeight: '900', letterSpacing: 2.2 },
  memberStack: { flexDirection: 'row' },
  winner: { position: 'relative', flexDirection: 'row', alignItems: 'center', gap: 13, padding: 20 },
  crown: { position: 'absolute', top: 10, left: 55, zIndex: 2 },
  crownText: { color: '#A36F16', fontSize: 18, transform: [{ rotate: '12deg' }] },
  winnerCopy: { marginTop: 3, color: colors.muted, fontSize: 9 },
  membersCard: { padding: 20 },
  filters: { marginTop: 18 },
  list: { marginTop: 15 },
  memberRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 11 },
  memberBorder: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  memberName: { color: colors.ink, fontSize: 12, fontWeight: '900' },
  memberMeta: { marginTop: 3, color: colors.muted, fontSize: 9 },
  status: { minWidth: 50, paddingHorizontal: 8, paddingVertical: 7, borderRadius: 16, backgroundColor: colors.greenSoft },
  statusPending: { backgroundColor: colors.lineSoft },
  statusText: { color: colors.green, fontSize: 8, fontWeight: '900', textAlign: 'center' },
  statusPendingText: { color: colors.muted, fontSize: 7 },
  empty: { paddingVertical: 25, color: colors.muted, fontSize: 11, textAlign: 'center' },
  modalRoot: { flex: 1 },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(20,41,30,0.48)' },
  modalCard: { width: '100%', maxWidth: 390, padding: 22, borderRadius: 24, backgroundColor: '#FFFFFF', shadowColor: '#14291E', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 16 },
  manageModalCard: { maxHeight: '84%' },
  modalHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  closeButton: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lineSoft },
  closeText: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  modalCopy: { marginTop: 14, color: colors.muted, fontSize: 11, lineHeight: 17 },
  inputLabel: { marginTop: 20, marginBottom: 7, color: colors.green, fontSize: 8, fontWeight: '900', letterSpacing: 1.3 },
  input: { height: 50, marginBottom: 15, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, backgroundColor: '#FAFCF9', color: colors.ink, fontSize: 13, fontWeight: '800' },
  joinInput: { letterSpacing: 1.6, textTransform: 'uppercase' },
  manageMembersHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 8 },
  manageMembersCount: { minWidth: 22, height: 22, paddingHorizontal: 7, borderRadius: 11, overflow: 'hidden', color: colors.green, backgroundColor: colors.greenSoft, fontSize: 10, fontWeight: '900', lineHeight: 22, textAlign: 'center' },
  manageMembersList: { maxHeight: 245 },
  manageMembersContent: { gap: 7, paddingBottom: 2 },
  manageMemberRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, borderRadius: 13, backgroundColor: '#F7FAF6' },
  manageMemberName: { flex: 1, color: colors.ink, fontSize: 11, fontWeight: '800' },
  removeMemberButton: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FBE8E7' },
  removeMemberText: { color: '#B8433D', fontSize: 21, fontWeight: '500', lineHeight: 23 },
});
