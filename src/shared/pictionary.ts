import {
  DEFAULT_PICTIONARY_OPTIONS,
  type PictionaryCategory,
  type PictionaryOptions,
} from './types.ts';
import {
  sanitizeDrawTool,
  type DrawToolKind,
} from './drawingTools.ts';

export interface DrawStroke {
  id: string;
  color: string;
  size: number; // normalized relative to 1000px canvas width
  eraser: boolean;
  tool?: DrawToolKind;
  filled?: boolean;
  points: [number, number][]; // normalized [0..1, 0..1]
}

export interface PictionaryGuessEntry {
  id: string;
  seat: number;
  text: string;
  kind: 'guess' | 'correct' | 'close' | 'system';
  points?: number;
}

export interface PictionaryFullState {
  activeSeats: number[];
  options: PictionaryOptions;
  phase: 'choosing' | 'drawing' | 'turn_summary' | 'match_finished';
  round: number; // 1..roundsPerPlayer
  drawerIndex: number; // index into activeSeats
  turnNumber: number;
  wordChoices: string[];
  currentWord: string | null;
  revealedIndices: number[];
  strokes: DrawStroke[];
  guesses: PictionaryGuessEntry[];
  guessedSeats: number[];
  scores: Record<number, number>;
  turnPoints: Record<number, number>;
  usedWords: string[];
  phaseEndsAt: number | null;
  lastOutcome: string;
  winnerSeats: number[];
}

export interface PictionaryClientState {
  activeSeats: number[];
  options: PictionaryOptions;
  phase: 'choosing' | 'drawing' | 'turn_summary' | 'match_finished';
  round: number;
  drawerSeat: number;
  mySeat: number | null;
  isDrawer: boolean;
  wordChoices: string[]; // only sent to drawer during 'choosing'
  secretWord: string | null; // sent to drawer, or everyone in turn_summary / match_finished
  maskedWord: string; // e.g. "_ A _ _ U Z"
  wordLength: number;
  strokes: DrawStroke[];
  guesses: PictionaryGuessEntry[];
  guessedSeats: number[];
  scores: Record<number, number>;
  turnPoints: Record<number, number>;
  phaseEndsAt: number | null;
  serverNow: number;
  lastOutcome: string;
  winnerSeats: number[];
}

export const WORD_BANK: Record<Exclude<PictionaryCategory, 'all'>, string[]> = {
  daily: [
    'Çay Bardağı',
    'Bisiklet',
    'Şemsiye',
    'Gözlük',
    'Gitar',
    'Saat',
    'Anahtar',
    'Kitap',
    'Mum',
    'Uçurtma',
    'Teleskop',
    'Piyano',
    'Sırt Çantası',
    'Kamp Çadırı',
    'Mikrofon',
    'Fener',
    'Kaykay',
    'Kulaklık',
    'Makas',
    'Bavul',
    'Roket',
    'Kupa',
    'Kalem',
    'Merdiven',
    'Süpürge',
    'Taç',
    'Yelkenli',
    'Pusula',
    'Fotoğraf Makinesi',
    'Lamba',
  ],
  animals: [
    'Kedi',
    'Penguen',
    'Ahtapot',
    'Baykuş',
    'Zürafa',
    'Kelebek',
    'Kaplumbağa',
    'Fil',
    'Köpek Balığı',
    'Tavşan',
    'Flamingo',
    'Kirpi',
    'Yengeç',
    'At',
    'Arı',
    'Yunus',
    'Papağan',
    'Panda',
    'Deve',
    'Salyangoz',
    'Aslan',
    'Balina',
    'Kurbağa',
    'Tilki',
    'Kanguru',
    'Tavus Kuşu',
    'Sivrisinek',
    'Sincap',
  ],
  food: [
    'Simit',
    'Karpuz',
    'Dondurma',
    'Pizza',
    'Kahve Cezvesi',
    'Hamburger',
    'Kruvasan',
    'Mısır',
    'Çilek',
    'Muz',
    'Pasta',
    'Lahmacun',
    'Börek',
    'Elma',
    'Üzüm',
    'Ananas',
    'Havuç',
    'Mantar',
    'Limonata',
    'Tost',
    'Patates Kızartması',
    'Baklava',
    'Avokado',
    'Peynir',
    'Yumurta',
    'Çorba',
    'Kiraz',
  ],
  places: [
    'Deniz Feneri',
    'Köprü',
    'Sıcak Hava Balonu',
    'Kaktüs',
    'Vapur',
    'Yanardağ',
    'Gökkuşağı',
    'Kale',
    'Piramit',
    'Kardan Adam',
    'Palmiye',
    'Ada',
    'Şelale',
    'Yel Değirmeni',
    'Iglo',
    'Ay',
    'Güneş',
    'Bulut',
    'Yıldız',
    'Ağaç Evi',
    'Tren',
    'Otobüs',
    'Helikopter',
    'Denizaltı',
    'Çadır',
    'Köy Evi',
    'Park',
  ],
};

function getPoolForCategory(category: PictionaryCategory): string[] {
  if (category === 'all') {
    return [
      ...WORD_BANK.daily,
      ...WORD_BANK.animals,
      ...WORD_BANK.food,
      ...WORD_BANK.places,
    ];
  }
  return WORD_BANK[category] ?? WORD_BANK.daily;
}

function pickWordChoices(
  category: PictionaryCategory,
  usedWords: string[],
  count = 3
): string[] {
  const pool = getPoolForCategory(category);
  const usedSet = new Set(usedWords);
  let candidates = pool.filter((w) => !usedSet.has(w));
  if (candidates.length < count) {
    candidates = [...pool];
  }
  const copy = [...candidates];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

/**
 * Turkish-friendly normalization so "çay bardağı" and "cay bardagi" match seamlessly.
 */
export function normalizeTurkishGuess(raw: string): string {
  return raw
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function buildMaskedWord(word: string | null, revealedIndices: number[]): string {
  if (!word) return '';
  const revealed = new Set(revealedIndices);
  return Array.from(word)
    .map((ch, idx) => {
      if (ch === ' ') return '   ';
      return revealed.has(idx) ? ch.toLocaleUpperCase('tr-TR') : '_';
    })
    .join(' ');
}

function startChoosingPhase(
  seats: number[],
  options: PictionaryOptions,
  round: number,
  drawerIndex: number,
  turnNumber: number,
  scores: Record<number, number>,
  usedWords: string[],
  nowMs: number
): PictionaryFullState {
  const choices = pickWordChoices(options.category, usedWords, 3);
  return {
    activeSeats: seats,
    options,
    phase: 'choosing',
    round,
    drawerIndex,
    turnNumber,
    wordChoices: choices,
    currentWord: null,
    revealedIndices: [],
    strokes: [],
    guesses: [],
    guessedSeats: [],
    scores: { ...scores },
    turnPoints: Object.fromEntries(seats.map((s) => [s, 0])),
    usedWords: [...usedWords],
    phaseEndsAt: nowMs + 16_000,
    lastOutcome: '',
    winnerSeats: [],
  };
}

export function createInitialPictionaryState(
  activeSeats: number[],
  rawOptions?: Partial<PictionaryOptions>
): PictionaryFullState {
  const seats = activeSeats.length >= 2 ? [...activeSeats].sort((a, b) => a - b) : [0, 1];
  const options: PictionaryOptions = {
    roundsPerPlayer:
      rawOptions?.roundsPerPlayer === 1 ||
      rawOptions?.roundsPerPlayer === 2 ||
      rawOptions?.roundsPerPlayer === 3
        ? rawOptions.roundsPerPlayer
        : DEFAULT_PICTIONARY_OPTIONS.roundsPerPlayer,
    drawSeconds:
      rawOptions?.drawSeconds === 60 ||
      rawOptions?.drawSeconds === 75 ||
      rawOptions?.drawSeconds === 90
        ? rawOptions.drawSeconds
        : DEFAULT_PICTIONARY_OPTIONS.drawSeconds,
    category:
      rawOptions?.category === 'all' ||
      rawOptions?.category === 'daily' ||
      rawOptions?.category === 'animals' ||
      rawOptions?.category === 'food' ||
      rawOptions?.category === 'places'
        ? rawOptions.category
        : DEFAULT_PICTIONARY_OPTIONS.category,
    invisibleInk:
      typeof rawOptions?.invisibleInk === 'boolean'
        ? rawOptions.invisibleInk
        : DEFAULT_PICTIONARY_OPTIONS.invisibleInk,
  };

  const scores: Record<number, number> = {};
  for (const s of seats) scores[s] = 0;

  return startChoosingPhase(seats, options, 1, 0, 1, scores, [], Date.now());
}

export function projectPictionaryState(
  full: PictionaryFullState,
  viewerSeat: number | null,
  practiceMode: boolean
): PictionaryClientState {
  const drawerSeat = full.activeSeats[full.drawerIndex];
  const effectiveSeat = practiceMode ? drawerSeat : viewerSeat;
  const isDrawer = effectiveSeat !== null && effectiveSeat === drawerSeat;
  const showSecret =
    isDrawer || full.phase === 'turn_summary' || full.phase === 'match_finished';

  return {
    activeSeats: full.activeSeats,
    options: full.options,
    phase: full.phase,
    round: full.round,
    drawerSeat,
    mySeat: effectiveSeat,
    isDrawer,
    wordChoices: isDrawer && full.phase === 'choosing' ? full.wordChoices : [],
    secretWord: showSecret ? full.currentWord : null,
    maskedWord: buildMaskedWord(full.currentWord, full.revealedIndices),
    wordLength: full.currentWord ? full.currentWord.replace(/\s/g, '').length : 0,
    strokes: full.strokes,
    guesses: full.guesses,
    guessedSeats: full.guessedSeats,
    scores: full.scores,
    turnPoints: full.turnPoints,
    phaseEndsAt: full.phaseEndsAt,
    serverNow: Date.now(),
    lastOutcome: full.lastOutcome,
    winnerSeats: full.winnerSeats,
  };
}

function finishTurn(
  state: PictionaryFullState,
  outcome: string
): PictionaryFullState {
  const totalTurns = state.activeSeats.length * state.options.roundsPerPlayer;
  const isFinalTurn = state.turnNumber >= totalTurns;

  if (isFinalTurn) {
    const maxScore = Math.max(...state.activeSeats.map((s) => state.scores[s] ?? 0));
    const winnerSeats = state.activeSeats.filter((s) => (state.scores[s] ?? 0) === maxScore);
    return {
      ...state,
      phase: 'match_finished',
      phaseEndsAt: null,
      lastOutcome: outcome,
      winnerSeats,
    };
  }

  return {
    ...state,
    phase: 'turn_summary',
    phaseEndsAt: null,
    lastOutcome: outcome,
  };
}

function beginDrawing(
  state: PictionaryFullState,
  word: string,
  nowMs: number
): PictionaryFullState {
  return {
    ...state,
    phase: 'drawing',
    currentWord: word,
    wordChoices: [],
    revealedIndices: [],
    strokes: [],
    guesses: [
      {
        id: `sys-${nowMs}`,
        seat: state.activeSeats[state.drawerIndex],
        text: 'Çizim başladı! Tahminlerini yaz.',
        kind: 'system',
      },
    ],
    guessedSeats: [],
    usedWords: [...state.usedWords, word],
    phaseEndsAt: nowMs + state.options.drawSeconds * 1000,
    lastOutcome: '',
  };
}

export function tickPictionaryState(
  state: PictionaryFullState,
  nowMs: number
): { state: PictionaryFullState; changed: boolean } {
  if (state.phase === 'choosing' && state.phaseEndsAt && nowMs >= state.phaseEndsAt) {
    const autoWord = state.wordChoices[0] ?? 'Çay Bardağı';
    return { state: beginDrawing(state, autoWord, nowMs), changed: true };
  }

  if (state.phase === 'drawing' && state.phaseEndsAt && state.currentWord) {
    if (nowMs >= state.phaseEndsAt) {
      return {
        state: finishTurn(
          state,
          state.guessedSeats.length > 0
            ? `Süre doldu! Kelime "${state.currentWord}" idi.`
            : `Kimse bilemedi! Kelime "${state.currentWord}" idi.`
        ),
        changed: true,
      };
    }

    // Progressive letter hints at 50% and 25% remaining time
    const totalMs = state.options.drawSeconds * 1000;
    const remMs = state.phaseEndsAt - nowMs;
    const letterIndices = Array.from(state.currentWord)
      .map((ch, idx) => (ch === ' ' ? -1 : idx))
      .filter((idx) => idx >= 0);

    const maxHints = Math.min(2, Math.max(0, Math.floor(letterIndices.length / 3)));
    let desiredHints = 0;
    if (remMs <= totalMs * 0.5 && maxHints >= 1) desiredHints = 1;
    if (remMs <= totalMs * 0.25 && maxHints >= 2) desiredHints = 2;

    if (state.revealedIndices.length < desiredHints) {
      const hidden = letterIndices.filter((i) => !state.revealedIndices.includes(i));
      if (hidden.length > 1) {
        const pick = hidden[Math.floor(Math.random() * hidden.length)];
        return {
          state: {
            ...state,
            revealedIndices: [...state.revealedIndices, pick],
          },
          changed: true,
        };
      }
    }
  }

  return { state, changed: false };
}

function sanitizePoints(raw: unknown): [number, number][] {
  if (!Array.isArray(raw)) return [];
  const out: [number, number][] = [];
  for (const pt of raw.slice(0, 600)) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const x = Number(pt[0]);
      const y = Number(pt[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        out.push([
          Math.max(0, Math.min(1, Math.round(x * 10000) / 10000)),
          Math.max(0, Math.min(1, Math.round(y * 10000) / 10000)),
        ]);
      }
    }
  }
  return out;
}

export function applyPictionaryAction(
  state: PictionaryFullState,
  actorSeat: number,
  action: Record<string, unknown>,
  allowAnyTurn: boolean
): { state: PictionaryFullState; error?: string } {
  const kind = String(action.kind ?? '');
  const nowMs = Date.now();
  const drawerSeat = state.activeSeats[state.drawerIndex];

  if (kind === 'choose_word') {
    if (state.phase !== 'choosing') {
      return { state, error: 'Şu an kelime seçimi aşamasında değil.' };
    }
    if (!allowAnyTurn && actorSeat !== drawerSeat) {
      return { state, error: 'Sadece çizer kelime seçebilir.' };
    }
    const word = String(action.word ?? '');
    if (!state.wordChoices.includes(word)) {
      return { state, error: 'Geçersiz kelime seçimi.' };
    }
    return { state: beginDrawing(state, word, nowMs) };
  }

  if (kind === 'next_turn') {
    if (state.phase !== 'turn_summary') {
      return { state, error: 'Sıradaki tura geçilemiyor.' };
    }
    const nextDrawerIndex = (state.drawerIndex + 1) % state.activeSeats.length;
    const nextRound = nextDrawerIndex === 0 ? state.round + 1 : state.round;
    return {
      state: startChoosingPhase(
        state.activeSeats,
        state.options,
        nextRound,
        nextDrawerIndex,
        state.turnNumber + 1,
        state.scores,
        state.usedWords,
        nowMs
      ),
    };
  }

  // Drawing mutations (drawer-only)
  if (
    kind === 'stroke_start' ||
    kind === 'stroke_append' ||
    kind === 'stroke_update' ||
    kind === 'undo' ||
    kind === 'clear'
  ) {
    if (state.phase !== 'drawing') {
      return { state };
    }
    if (!allowAnyTurn && actorSeat !== drawerSeat) {
      return { state, error: 'Şu an sadece çizer tahtaya çizebilir.' };
    }

    if (kind === 'clear') {
      return { state: { ...state, strokes: [] } };
    }

    if (kind === 'undo') {
      return { state: { ...state, strokes: state.strokes.slice(0, -1) } };
    }

    const strokeId = String(action.strokeId ?? '').slice(0, 40);
    if (!strokeId) return { state };

    if (kind === 'stroke_start') {
      // Idempotent guard: never duplicate an existing stroke ID
      if (state.strokes.some((s) => s.id === strokeId)) {
        return { state };
      }
      const color =
        typeof action.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(action.color)
          ? action.color
          : '#1c1917';
      const size = Math.max(1, Math.min(64, Number(action.size) || 6));
      const eraser = Boolean(action.eraser);
      const tool = sanitizeDrawTool(action.tool, eraser);
      const filled = Boolean(action.filled);
      const points = sanitizePoints(action.points);
      if (points.length === 0) return { state };

      const nextStrokes = [
        ...state.strokes.slice(-240),
        { id: strokeId, color, size, eraser: eraser || tool === 'eraser', tool, filled, points },
      ];
      return { state: { ...state, strokes: nextStrokes } };
    }

    if (kind === 'stroke_append') {
      const extraPoints = sanitizePoints(action.points);
      if (extraPoints.length === 0) return { state };
      const idx = state.strokes.findIndex((s) => s.id === strokeId);
      if (idx === -1) return { state };
      const existing = state.strokes[idx];
      const merged = [...existing.points, ...extraPoints].slice(0, 900);
      const nextStrokes = [...state.strokes];
      nextStrokes[idx] = { ...existing, points: merged };
      return { state: { ...state, strokes: nextStrokes } };
    }

    if (kind === 'stroke_update') {
      const nextPoints = sanitizePoints(action.points);
      if (nextPoints.length === 0) return { state };
      const idx = state.strokes.findIndex((s) => s.id === strokeId);
      if (idx === -1) return { state };
      const existing = state.strokes[idx];
      const nextStrokes = [...state.strokes];
      nextStrokes[idx] = { ...existing, points: nextPoints.slice(0, 12) };
      return { state: { ...state, strokes: nextStrokes } };
    }
  }

  // Word Guess
  if (kind === 'guess') {
    if (state.phase !== 'drawing' || !state.currentWord) {
      return { state };
    }

    const guesserSeat =
      allowAnyTurn && actorSeat === drawerSeat
        ? state.activeSeats.find((s) => s !== drawerSeat) ?? actorSeat
        : actorSeat;

    if (!allowAnyTurn && guesserSeat === drawerSeat) {
      return { state, error: 'Çizer kendi kelimesini tahmin edemez.' };
    }
    if (state.guessedSeats.includes(guesserSeat)) {
      return { state };
    }

    const rawText = String(action.text ?? '').trim().replace(/\s+/g, ' ').slice(0, 48);
    if (!rawText) return { state };

    const normGuess = normalizeTurkishGuess(rawText);
    const normTarget = normalizeTurkishGuess(state.currentWord);

    if (normGuess === normTarget) {
      const totalMs = state.options.drawSeconds * 1000;
      const remMs = Math.max(0, (state.phaseEndsAt ?? nowMs) - nowMs);
      const ratio = Math.max(0, Math.min(1, remMs / totalMs));
      const guesserPoints = 100 + Math.round(ratio * 100);
      const drawerBonus = 40;

      const nextScores = { ...state.scores };
      const nextTurnPoints = { ...state.turnPoints };
      nextScores[guesserSeat] = (nextScores[guesserSeat] ?? 0) + guesserPoints;
      nextTurnPoints[guesserSeat] = (nextTurnPoints[guesserSeat] ?? 0) + guesserPoints;
      nextScores[drawerSeat] = (nextScores[drawerSeat] ?? 0) + drawerBonus;
      nextTurnPoints[drawerSeat] = (nextTurnPoints[drawerSeat] ?? 0) + drawerBonus;

      const nextGuessed = [...state.guessedSeats, guesserSeat];
      const nextGuesses: PictionaryGuessEntry[] = [
        ...state.guesses.slice(-40),
        {
          id: `g-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
          seat: guesserSeat,
          text: `Doğru bildi! (+${guesserPoints} puan)`,
          kind: 'correct',
          points: guesserPoints,
        },
      ];

      const updated: PictionaryFullState = {
        ...state,
        scores: nextScores,
        turnPoints: nextTurnPoints,
        guessedSeats: nextGuessed,
        guesses: nextGuesses,
      };

      const totalGuessers = state.activeSeats.filter((s) => s !== drawerSeat).length;
      if (nextGuessed.length >= totalGuessers) {
        return {
          state: finishTurn(
            updated,
            `Herkes bildi! Kelime "${state.currentWord}" idi.`
          ),
        };
      }

      return { state: updated };
    }

    const dist = levenshtein(normGuess, normTarget);
    const isClose = normTarget.length >= 4 && dist <= 2;

    const entry: PictionaryGuessEntry = {
      id: `g-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      seat: guesserSeat,
      text: isClose ? `${rawText} (Çok yaklaştın!)` : rawText,
      kind: isClose ? 'close' : 'guess',
    };

    return {
      state: {
        ...state,
        guesses: [...state.guesses.slice(-40), entry],
      },
    };
  }

  return { state, error: 'Geçersiz hamle.' };
}
