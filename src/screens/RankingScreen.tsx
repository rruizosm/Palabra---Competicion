import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassCard } from '@/components/GlassCard';
import { Screen } from '@/components/Screen';
import { Avatar, CardTitle, Kicker, Segmented } from '@/components/UI';
import { POINTS, sortToday } from '@/data/game';
import { useGame } from '@/context/GameContext';
import { colors, type } from '@/theme';

type Period = 'today' | 'week' | 'all';
type Scope = 'group' | 'global';

export default function RankingScreen() {
  const { allMembers, members } = useGame();
  const [period, setPeriod] = useState<Period>('today');
  const [scope, setScope] = useState<Scope>('group');
  const rankingMembers = scope === 'group' ? members : allMembers;

  const ranking = useMemo(() => {
    if (period === 'today') return sortToday(rankingMembers).map((member) => ({ ...member, score: member.attempts ? POINTS[member.attempts] : null, detail: member.attempts ? `${member.seconds}s` : 'Aún no ha jugado' }));

    return rankingMembers.map((member) => ({
      ...member,
      score: null,
      detail: 'Sin historico suficiente',
    }));
  }, [period, rankingMembers]);

  return (
    <Screen eyebrow="CLASIFICACIÓN" title="Que gane el" accent="mejor." subtitle="Menos intentos, más puntos. El tiempo desempata." showHeader={false}>
      <Segmented selected={scope} onChange={setScope} values={[{ label: 'Mi grupo', value: 'group' }, { label: 'Todos', value: 'global' }]} />
      <Segmented selected={period} onChange={setPeriod} values={[{ label: 'Hoy', value: 'today' }, { label: 'Semana', value: 'week' }, { label: 'Histórico', value: 'all' }]} />
      <GlassCard style={styles.rankingCard}>
        <View style={styles.updated}><View style={styles.live} /><Text style={styles.updatedText}>Actualizado ahora</Text></View>
        {ranking.map((member, index) => (
          <View key={member.id} style={[styles.row, index > 0 && styles.border, member.id === 'self' && styles.current]}>
            <View style={[styles.position, index < 3 && styles.medal]}><Text style={styles.positionText}>{index < 3 ? ['🥇', '🥈', '🥉'][index] : index + 1}</Text></View>
            <Avatar initials={member.initials} color={member.color} size={40} />
            <View style={{ flex: 1 }}><Text style={styles.name}>{member.name}{member.id === 'self' ? ' (tú)' : ''}</Text><Text style={styles.detail}>{member.detail}</Text></View>
            <View style={[styles.points, member.score === null && styles.pending]}><Text style={[styles.pointsText, member.score === null && { color: colors.muted }]}>{member.score === null ? '—' : `${member.score} pt`}</Text></View>
          </View>
        ))}
      </GlassCard>

      <GlassCard style={styles.pointsCard}>
        <Kicker>CÓMO SE PUNTÚA</Kicker>
        <CardTitle>Cada intento cuenta</CardTitle>
        <View style={styles.scale}>{Object.entries(POINTS).map(([attempt, points]) => <View key={attempt} style={styles.scaleItem}><View style={styles.scaleNumber}><Text style={styles.scaleNumberText}>{attempt}</Text></View><Text style={styles.scalePoints}>{points} pt</Text></View>)}</View>
        <Text style={styles.explanation}>En caso de empate en intentos, gana quien haya resuelto el reto en menos tiempo.</Text>
      </GlassCard>

      <GlassCard style={styles.weekly} dark>
        <View style={styles.arrow}><Text style={styles.arrowText}>↗</Text></View>
        <View style={{ flex: 1 }}><Kicker light>TU POSICIÓN SEMANAL</Kicker><Text style={styles.weeklyCopy}>Se calculara cuando haya mas partidas</Text></View>
        <Text style={styles.weeklyPosition}>--</Text>
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rankingCard: { padding: 14 },
  updated: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, padding: 7 },
  live: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#70BD65' },
  updatedText: { color: colors.muted, fontSize: 9 },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 5 },
  border: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  current: { marginHorizontal: -5, paddingHorizontal: 10, borderTopWidth: 0, borderRadius: 15, backgroundColor: 'rgba(216,246,109,0.20)' },
  position: { width: 31, alignItems: 'center', justifyContent: 'center' },
  medal: { height: 31, borderRadius: 16, backgroundColor: '#FFF0BD' },
  positionText: { color: colors.ink, fontFamily: type.display, fontSize: 16, fontWeight: '700' },
  name: { color: colors.ink, fontSize: 11, fontWeight: '900' },
  detail: { marginTop: 3, color: colors.muted, fontSize: 8 },
  points: { minWidth: 54, paddingHorizontal: 8, paddingVertical: 9, borderRadius: 10, backgroundColor: colors.ink },
  pending: { backgroundColor: colors.lineSoft },
  pointsText: { color: colors.lime, fontSize: 10, fontWeight: '900', textAlign: 'center' },
  pointsCard: { padding: 21 },
  scale: { flexDirection: 'row', gap: 6, marginTop: 18 },
  scaleItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11, backgroundColor: 'rgba(240,244,237,0.85)' },
  scaleNumber: { width: 22, height: 22, borderRadius: 6, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  scaleNumberText: { color: colors.green, fontSize: 9, fontWeight: '900' },
  scalePoints: { marginTop: 5, color: colors.ink, fontSize: 9, fontWeight: '900' },
  explanation: { marginTop: 15, color: colors.muted, fontSize: 10, lineHeight: 16 },
  weekly: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 18 },
  arrow: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: colors.ink, fontSize: 22, fontWeight: '900' },
  weeklyCopy: { marginTop: 3, color: '#9ED4A7', fontSize: 9, fontWeight: '800' },
  weeklyPosition: { color: '#FFFFFF', fontFamily: type.display, fontSize: 30, fontWeight: '700' },
});
