import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { GlassCard } from '@/components/GlassCard';
import { Screen } from '@/components/Screen';
import { Avatar, CardTitle, Kicker, PrimaryButton } from '@/components/UI';
import { evaluateGuess, formatTime, getChallengeNumber, sortToday, TileState } from '@/data/game';
import { useGame } from '@/context/GameContext';
import { colors, type } from '@/theme';

const tileColors: Record<TileState, string> = { correct: colors.green, present: colors.yellow, absent: '#A7B0AA' };
const keyboardRows = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'];

type AnimatedTileProps = {
  columnIndex: number;
  isSelected: boolean;
  letter: string;
  onPress: () => void;
  size: number;
  status?: TileState;
};

function AnimatedTile({ columnIndex, isSelected, letter, onPress, size, status }: AnimatedTileProps) {
  const rotation = useRef(new Animated.Value(0)).current;
  const previousStatus = useRef<TileState | undefined>(status);
  const [visibleStatus, setVisibleStatus] = useState<TileState | undefined>(status);

  useEffect(() => {
    if (!status || previousStatus.current === status) {
      previousStatus.current = status;
      return;
    }

    setVisibleStatus(undefined);
    rotation.setValue(0);
    const firstHalf = Animated.sequence([
      Animated.delay(columnIndex * 150),
      Animated.timing(rotation, { toValue: 90, duration: 180, useNativeDriver: true }),
    ]);

    firstHalf.start(({ finished }) => {
      if (!finished) return;
      setVisibleStatus(status);
      rotation.setValue(-90);
      Animated.timing(rotation, { toValue: 0, duration: 180, useNativeDriver: true }).start();
    });
    previousStatus.current = status;

    return () => rotation.stopAnimation();
  }, [columnIndex, rotation, status]);

  const rotateY = rotation.interpolate({
    inputRange: [-90, 0, 90],
    outputRange: ['-90deg', '0deg', '90deg'],
  });

  return (
    <Animated.View style={{ transform: [{ perspective: 700 }, { rotateY }] }}>
      <Pressable
        accessibilityLabel={`Celda ${columnIndex + 1}`}
        onPress={onPress}
        style={[
          styles.tile,
          { width: size, height: size },
          letter && styles.tileFilled,
          isSelected && styles.tileSelected,
          visibleStatus && { backgroundColor: tileColors[visibleStatus], borderColor: tileColors[visibleStatus] },
        ]}
      >
        <Text style={[styles.tileLetter, visibleStatus && { color: visibleStatus === 'present' ? colors.ink : '#FFFFFF' }]}>{letter}</Text>
      </Pressable>
    </Animated.View>
  );
}

export default function GameScreen() {
  const { width } = useWindowDimensions();
  const { activeGroup, game, solution, members, currentGuess, pressKey, setGuessAt, shareResult, currentStreak, isValidatingWord } = useGame();
  const [now, setNow] = useState(Date.now());
  const [selectedCell, setSelectedCell] = useState(0);
  const [isRevealing, setIsRevealing] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const previousGuessCount = useRef(game.guesses.length);
  const tileSize = Math.min(56, Math.floor((width - 78) / 5));

  useEffect(() => {
    if (!game.startedAt || game.completed) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [game.completed, game.startedAt]);

  useEffect(() => {
    if (game.guesses.length <= previousGuessCount.current) {
      previousGuessCount.current = game.guesses.length;
      return;
    }
    previousGuessCount.current = game.guesses.length;
    setIsRevealing(true);
    const revealTimer = setTimeout(() => setIsRevealing(false), 980);
    return () => clearTimeout(revealTimer);
  }, [game.guesses.length]);

  const seconds = game.completed ? game.elapsedSeconds || 0 : game.startedAt ? Math.floor((now - game.startedAt) / 1000) : 0;
  const leader = activeGroup ? sortToday(members)[0] : null;
  const played = members.filter((member) => member.attempts !== null);
  const usedLetters = new Set(game.guesses.join(''));

  const focusGuessInput = (cellIndex = selectedCell) => {
    if (!solution || game.completed || isRevealing || isValidatingWord) return;
    setSelectedCell(cellIndex);
    inputRef.current?.focus();
  };

  const handleKeyboardKey = (key: string) => {
    if (!solution || isRevealing || isValidatingWord) return;
    if (key === 'Backspace' || key === 'Delete') {
      const characters = Array.from(currentGuess.padEnd(5, ' ')).slice(0, 5);
      const deleteIndex = characters[selectedCell] === ' ' && selectedCell > 0 ? selectedCell - 1 : selectedCell;
      setGuessAt(deleteIndex, '');
      setSelectedCell(Math.max(0, deleteIndex - 1));
      return;
    }
    const letter = key.toUpperCase();
    if (/^[A-ZÑ]$/.test(letter)) {
      setGuessAt(selectedCell, letter);
      setSelectedCell((current) => Math.min(4, current + 1));
    }
  };

  const handleSubmitGuess = () => {
    if (!solution || game.completed || isRevealing || isValidatingWord) return;
    void pressKey('ENTER');
    if (currentGuess.length === 5) setSelectedCell(0);
  };

  return (
    <Screen showHeader={false} eyebrow="" title="" subtitle="">
      <View style={styles.challengeRow}>
        <Text style={styles.challengeLabel}>DESAFÍO #{getChallengeNumber()}</Text>
        <Text style={styles.challengeTime}>◷  {formatTime(seconds)}</Text>
      </View>

      <GlassCard style={styles.gameCard}>
        <View accessibilityLabel="Tablero de juego. Toca una celda para escribir" style={styles.board}>
          {Array.from({ length: 6 }, (_, rowIndex) => {
            const submitted = game.guesses[rowIndex];
            const rowText = submitted || (rowIndex === game.guesses.length && !game.completed ? currentGuess : '');
            const evaluation = submitted && solution ? evaluateGuess(submitted, solution) : [];
            return (
              <View key={rowIndex} style={styles.boardRow}>
                {Array.from({ length: 5 }, (_, columnIndex) => {
                  // A guess edited out of order keeps leading spaces internally so
                  // each letter remains in its selected column. They are placeholders,
                  // not filled tiles, and must not receive the filled border style.
                  const letter = rowText[columnIndex]?.trim() || '';
                  const status = evaluation[columnIndex];
                  const isSelected = rowIndex === game.guesses.length && selectedCell === columnIndex && !game.completed;
                  return <AnimatedTile key={columnIndex} columnIndex={columnIndex} isSelected={isSelected} letter={letter} onPress={() => focusGuessInput(columnIndex)} size={tileSize} status={status} />;
                })}
              </View>
            );
          })}
        </View>
        <TextInput
          ref={inputRef}
          accessibilityLabel="Introducir palabra"
          value={currentGuess}
          onKeyPress={({ nativeEvent }) => handleKeyboardKey(nativeEvent.key)}
          onSubmitEditing={handleSubmitGuess}
          autoCapitalize="characters"
          autoCorrect={false}
          blurOnSubmit={false}
          caretHidden
          maxLength={5}
          returnKeyType="done"
          style={styles.inputProxy}
        />
        <View accessibilityLabel="Teclado de juego" style={styles.keyboard}>
          {keyboardRows.map((row, rowIndex) => (
            <View key={row} style={styles.keyRow}>
              {rowIndex === keyboardRows.length - 1 && (
                <Pressable accessibilityLabel="Comprobar palabra" disabled={game.completed || isRevealing || isValidatingWord} onPress={handleSubmitGuess} style={({ pressed }) => [styles.key, styles.keyWide, pressed && styles.keyPressed]}>
                  <Text style={styles.keyText}>OK</Text>
                </Pressable>
              )}
              {Array.from(row).map((letter) => (
                <Pressable key={letter} accessibilityLabel={`Letra ${letter}`} disabled={game.completed || isRevealing || isValidatingWord} onPress={() => handleKeyboardKey(letter)} style={({ pressed }) => [styles.key, usedLetters.has(letter) && styles.keyUsed, pressed && styles.keyPressed]}>
                  <Text style={[styles.keyText, usedLetters.has(letter) && styles.keyTextUsed]}>{letter}</Text>
                </Pressable>
              ))}
              {rowIndex === keyboardRows.length - 1 && (
                <Pressable accessibilityLabel="Borrar letra" disabled={game.completed || isRevealing || isValidatingWord} onPress={() => handleKeyboardKey('Backspace')} style={({ pressed }) => [styles.key, styles.keyWide, pressed && styles.keyPressed]}>
                  <Text style={styles.keyText}>⌫</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>

        {game.completed && (
          <View style={styles.result}>
            <View style={styles.resultCopy}><Text style={styles.resultIcon}>{game.won ? '✓' : 'i'}</Text><View style={{ flex: 1 }}><Text style={styles.resultTitle}>{game.won ? '¡Palabra acertada!' : `Era ${solution}`}</Text><Text style={styles.resultSubtitle}>{game.won ? `En ${game.guesses.length} intentos · Ya estás en el ranking` : 'Mañana tendrás otra oportunidad'}</Text></View></View>
            <PrimaryButton onPress={shareResult} dark>Compartir resultado</PrimaryButton>
          </View>
        )}
      </GlassCard>

      <View style={styles.twoColumns}>
        <GlassCard style={[styles.streakCard, !activeGroup && styles.streakCardFull]}>
          <Kicker>TU RACHA</Kicker>
          <View style={styles.streakRow}><Text style={styles.streak}>{currentStreak}</Text><Text style={styles.fire}>♨</Text></View>
          <Text style={styles.days}>días seguidos</Text>
          <View style={styles.week}>{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((day, index) => <View key={day} style={styles.weekDay}><Text style={styles.weekLabel}>{day}</Text><View style={[styles.weekDot, index < 6 && styles.weekDone]}><Text style={styles.weekCheck}>{index < 6 ? '✓' : '7'}</Text></View></View>)}</View>
        </GlassCard>
        {activeGroup && <GlassCard style={styles.groupCard}>
          <Kicker>EN TU GRUPO</Kicker>
          <CardTitle>{played.length} de {members.length}</CardTitle>
          <Text style={styles.cardMuted}>ya han jugado</Text>
          <View style={styles.avatarStack}>{members.slice(0, 4).map((member, index) => <View key={member.id} style={{ marginLeft: index ? -8 : 0 }}><Avatar initials={member.initials} color={member.color} size={34} /></View>)}</View>
        </GlassCard>}
      </View>

      {activeGroup && leader && <GlassCard style={styles.leaderCard} dark>
        <Avatar initials={leader.initials} color={leader.color} />
        <View style={{ flex: 1 }}><Kicker light>LIDERA HOY</Kicker><Text style={styles.leaderName}>{leader.name}</Text></View>
        <Text style={styles.leaderScore}>{leader.attempts ?? '—'}<Text style={styles.leaderOutOf}>/6</Text></Text>
      </GlassCard>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  challengeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: -6 },
  challengeLabel: { color: colors.green, fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  challengeTime: { color: colors.ink, fontSize: 12, fontWeight: '800' },
  gameCard: { padding: 16 },
  board: { alignItems: 'center', gap: 6 },
  boardRow: { flexDirection: 'row', gap: 6 },
  tile: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.line, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.48)' },
  tileSelected: { borderColor: colors.lime, borderWidth: 2.5 },
  tileFilled: { borderColor: colors.green },
  tileLetter: { color: colors.ink, fontSize: 21, fontWeight: '900' },
  inputProxy: { position: 'absolute', left: -10, bottom: 4, width: 2, height: 2, color: 'transparent', opacity: 0.01 },
  keyboard: { gap: 5, marginTop: 19 },
  keyRow: { flexDirection: 'row', justifyContent: 'center', gap: 3 },
  key: { flex: 1, maxWidth: 35, height: 43, borderRadius: 8, backgroundColor: '#E5EAE2', alignItems: 'center', justifyContent: 'center' },
  keyWide: { flexGrow: 1.55, maxWidth: 54 },
  keyUsed: { backgroundColor: '#A7B0AA' },
  keyPressed: { transform: [{ scale: 0.94 }], backgroundColor: colors.lime },
  keyText: { color: colors.ink, fontSize: 11, fontWeight: '900' },
  keyTextUsed: { color: '#FFFFFF' },
  result: { marginTop: 17, paddingTop: 17, gap: 14, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  resultCopy: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  resultIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.lime, color: colors.ink, textAlign: 'center', textAlignVertical: 'center', fontSize: 16, fontWeight: '900', lineHeight: 32 },
  resultTitle: { color: colors.ink, fontSize: 13, fontWeight: '900' },
  resultSubtitle: { marginTop: 3, color: colors.muted, fontSize: 9 },
  twoColumns: { flexDirection: 'row', gap: 12 },
  streakCard: { flex: 1.2, padding: 18 },
  streakCardFull: { flex: 1 },
  groupCard: { flex: 0.8, padding: 18 },
  streakRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  streak: { marginTop: 5, color: colors.ink, fontFamily: type.display, fontSize: 35, fontWeight: '600' },
  fire: { color: colors.yellow, fontSize: 27 },
  days: { marginTop: -6, color: colors.muted, fontSize: 10 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  weekDay: { alignItems: 'center', gap: 4 },
  weekLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' },
  weekDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.lineSoft, alignItems: 'center', justifyContent: 'center' },
  weekDone: { backgroundColor: colors.green },
  weekCheck: { color: '#FFFFFF', fontSize: 8, fontWeight: '900' },
  cardMuted: { color: colors.muted, fontSize: 10 },
  avatarStack: { flexDirection: 'row', marginTop: 18 },
  leaderCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18 },
  leaderName: { marginTop: 3, color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  leaderScore: { color: colors.lime, fontFamily: type.display, fontSize: 26, fontWeight: '700' },
  leaderOutOf: { color: '#AAB9AF', fontSize: 12 },
});
