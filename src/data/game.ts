export type TileState = 'correct' | 'present' | 'absent';

export const WORDS = [
  'SALTO', 'NUBES', 'FAROL', 'PLAZA', 'TRIGO', 'BRISA', 'MARCO', 'VERDE', 'CANTO', 'DULCE',
  'PLAYA', 'RUMBO', 'CLAVE', 'FUEGO', 'GRANO', 'LUNAR', 'PIANO', 'SUEÑO', 'CAMPO', 'RUIDO',
  'LIBRO', 'NOCHE', 'VIAJE', 'FRESA', 'PERLA', 'CALMA', 'RISAS', 'TIGRE', 'HOJAS', 'CABLE',
  'MUNDO', 'RAYO', 'PULSO', 'ARENA', 'PUNTO', 'MAGIA', 'COLOR', 'SILLA', 'PARED', 'NORTE',
  'BAILE', 'RELOJ', 'QUESO', 'GLOBO', 'SALSA', 'VUELO', 'MANGO', 'FIRME', 'CIELO', 'BOSQUE',
];

export const KEY_ROWS = ['QWERTYUIOP'.split(''), 'ASDFGHJKLÑ'.split(''), ['ENTER', ...'ZXCVBNM'.split(''), '⌫']];
export const POINTS: Record<number, number> = { 1: 10, 2: 8, 3: 6, 4: 4, 5: 2, 6: 1 };

export type Member = {
  id: string;
  name: string;
  initials: string;
  color: string;
  attempts: number | null;
  seconds: number | null;
  streak: number;
  avg: number;
};

export type Group = {
  id: string;
  name: string;
  code: string;
  createdBy: string;
  initials: string;
  since: string;
  weeklyWins: number;
};

export function getDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDailyWord(key: string) {
  return WORDS[Number(key.replaceAll('-', '')) % WORDS.length];
}

export function getChallengeNumber() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const launch = new Date(2026, 2, 14).getTime();
  return Math.max(1, Math.floor((today - launch) / 86400000) + 1);
}

export function evaluateGuess(guess: string, answer: string): TileState[] {
  const result: TileState[] = Array(5).fill('absent');
  const remaining: Record<string, number> = {};
  for (let index = 0; index < 5; index += 1) {
    if (guess[index] === answer[index]) result[index] = 'correct';
    else remaining[answer[index]] = (remaining[answer[index]] || 0) + 1;
  }
  for (let index = 0; index < 5; index += 1) {
    if (result[index] !== 'correct' && remaining[guess[index]] > 0) {
      result[index] = 'present';
      remaining[guess[index]] -= 1;
    }
  }
  return result;
}

export function formatTime(seconds = 0) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function sortToday(members: Member[]) {
  return [...members].sort((a, b) => {
    if (a.attempts === null && b.attempts === null) return 0;
    if (a.attempts === null) return 1;
    if (b.attempts === null) return -1;
    return a.attempts - b.attempts || (a.seconds ?? Infinity) - (b.seconds ?? Infinity);
  });
}
