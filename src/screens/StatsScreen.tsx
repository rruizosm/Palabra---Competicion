import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassCard } from '@/components/GlassCard';
import { Screen } from '@/components/Screen';
import { CardTitle, Kicker, PrimaryButton } from '@/components/UI';
import { useGame } from '@/context/GameContext';
import { colors, type } from '@/theme';

export default function StatsScreen() {
  const { state, game, currentStreak, shareStats } = useGame();
  const stats = useMemo(() => {
    const today = game.completed ? [{ won: game.won, attempts: game.guesses.length, seconds: game.elapsedSeconds || 0 }] : [];
    const history = [...state.history, ...today];
    const wins = history.filter((entry) => entry.won);
    const attempts = wins.map((entry) => entry.attempts);
    const average = attempts.reduce((total, value) => total + value, 0) / Math.max(1, attempts.length);
    return {
      history,
      attempts,
      games: history.length,
      winrate: Math.round((wins.length / Math.max(1, history.length)) * 100),
      average,
      distribution: [1, 2, 3, 4, 5, 6].map((value) => attempts.filter((attempt) => attempt === value).length),
    };
  }, [game, state.history]);
  const max = Math.max(...stats.distribution, 1);

  return (
    <Screen eyebrow="TU EVOLUCION" title="Los numeros" accent="hablan." subtitle="Historial calculado con tus partidas guardadas." showHeader={false}>
      <View style={styles.kpiGrid}>
        <GlassCard style={styles.kpi}><Kicker>PARTIDAS</Kicker><Text style={styles.kpiValue}>{stats.games}</Text><Text style={styles.kpiDetail}>guardadas</Text></GlassCard>
        <GlassCard style={[styles.kpi, styles.kpiAccent]}><Kicker>% DE ACIERTOS</Kicker><Text style={styles.kpiValue}>{stats.winrate}%</Text><Text style={styles.kpiPositive}>Partidas reales</Text></GlassCard>
        <GlassCard style={styles.kpi}><Kicker>MEDIA INTENTOS</Kicker><Text style={styles.kpiValue}>{stats.average.toFixed(1).replace('.', ',')}</Text><Text style={styles.kpiDetail}>Con tu historial real</Text></GlassCard>
        <GlassCard style={styles.kpi}><Kicker>RACHA ACTUAL</Kicker><Text style={styles.kpiValue}>{currentStreak}</Text><Text style={styles.kpiDetail}>dias seguidos</Text></GlassCard>
      </View>

      <GlassCard style={styles.distribution}>
        <View style={styles.cardHeading}><View><Kicker>DISTRIBUCION</Kicker><CardTitle>En cuantos intentos</CardTitle></View><View style={styles.average}><Text style={styles.averageText}>MEDIA {stats.average.toFixed(1).replace('.', ',')}</Text></View></View>
        <View style={styles.chart}>
          {stats.distribution.map((count, index) => (
            <View key={index} style={styles.barRow}>
              <Text style={styles.barLabel}>{index + 1}</Text>
              <View style={styles.barTrack}><View style={[styles.barFill, count === max && styles.barHighlight, { width: `${Math.max(4, (count / max) * 100)}%` }]} /></View>
              <Text style={styles.barCount}>{count}</Text>
            </View>
          ))}
        </View>
      </GlassCard>

      <GlassCard style={styles.consistency} dark>
        <View style={styles.scoreRing}><Text style={styles.score}>{stats.winrate}</Text><Text style={styles.outOf}>%</Text></View>
        <View style={{ flex: 1 }}><Kicker light>TU HISTORIAL</Kicker><Text style={styles.consistencyTitle}>Datos reales</Text><Text style={styles.consistencyCopy}>Esta vista se actualiza con las partidas guardadas en Supabase.</Text></View>
      </GlassCard>

      <GlassCard style={styles.activity}>
        <Kicker>ULTIMAS 4 SEMANAS</Kicker>
        <CardTitle>Actividad diaria</CardTitle>
        <View style={styles.heatmap}>
          {stats.history.slice(-28).map((entry, index) => {
            const level = entry.won ? (entry.attempts <= 3 ? 3 : entry.attempts <= 5 ? 2 : 1) : 0;
            return <View key={index} accessibilityLabel={`Dia ${index + 1}: ${entry.won ? `${entry.attempts} intentos` : 'sin acierto'}`} style={[styles.heatCell, level === 1 && styles.levelOne, level === 2 && styles.levelTwo, level === 3 && styles.levelThree]} />;
          })}
        </View>
        <View style={styles.legend}><Text style={styles.legendText}>Menos</Text><View style={styles.heatCellSmall} /><View style={[styles.heatCellSmall, styles.levelTwo]} /><View style={[styles.heatCellSmall, styles.levelThree]} /><Text style={styles.legendText}>Mas</Text></View>
      </GlassCard>

      <PrimaryButton onPress={shareStats} dark>Compartir resumen</PrimaryButton>
    </Screen>
  );
}

const styles = StyleSheet.create({
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { width: '48.5%', minHeight: 125, padding: 17 },
  kpiAccent: { backgroundColor: 'rgba(216,246,109,0.35)' },
  kpiValue: { marginTop: 8, color: colors.ink, fontFamily: type.display, fontSize: 34, fontWeight: '600' },
  kpiDetail: { marginTop: 4, color: colors.muted, fontSize: 9 },
  kpiPositive: { marginTop: 4, color: '#46985B', fontSize: 9, fontWeight: '800' },
  distribution: { padding: 20 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  average: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 15, backgroundColor: colors.greenSoft },
  averageText: { color: colors.green, fontSize: 8, fontWeight: '900' },
  chart: { gap: 11, marginTop: 23 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barLabel: { width: 15, color: colors.ink, fontFamily: type.display, fontSize: 14 },
  barTrack: { flex: 1, height: 23, overflow: 'hidden', borderRadius: 6, backgroundColor: colors.lineSoft },
  barFill: { height: '100%', borderRadius: 6, backgroundColor: colors.green },
  barHighlight: { backgroundColor: colors.limeStrong },
  barCount: { width: 20, color: colors.muted, fontSize: 9, fontWeight: '800', textAlign: 'right' },
  consistency: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 21 },
  scoreRing: { width: 92, height: 92, borderRadius: 46, borderWidth: 9, borderColor: colors.lime, borderLeftColor: '#597062', alignItems: 'center', justifyContent: 'center' },
  score: { color: '#FFFFFF', fontFamily: type.display, fontSize: 27, lineHeight: 28, fontWeight: '700' },
  outOf: { color: '#AAB9AF', fontSize: 9 },
  consistencyTitle: { marginTop: 4, color: '#FFFFFF', fontFamily: type.display, fontSize: 23, fontWeight: '700' },
  consistencyCopy: { marginTop: 6, color: '#AAB9AF', fontSize: 9, lineHeight: 14 },
  activity: { padding: 20 },
  heatmap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 20 },
  heatCell: { width: '11.6%', aspectRatio: 1, borderRadius: 6, backgroundColor: '#EDF0E9' },
  levelOne: { backgroundColor: '#DCEBBF' },
  levelTwo: { backgroundColor: '#B1D981' },
  levelThree: { backgroundColor: colors.green },
  legend: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 5, marginTop: 14 },
  legendText: { color: colors.muted, fontSize: 8 },
  heatCellSmall: { width: 11, height: 11, borderRadius: 3, backgroundColor: '#EDF0E9' },
});
