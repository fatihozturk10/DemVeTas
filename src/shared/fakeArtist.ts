import {
  DEFAULT_FAKE_ARTIST_OPTIONS,
  PICTIONARY_CATEGORY_LABELS,
  type FakeArtistOptions,
  type PictionaryCategory,
} from './types.ts';
import { WORD_BANK, normalizeTurkishGuess } from './pictionary.ts';

export interface FakeArtistStroke {
  id: string;
  seat: number;
  color: string;
  size: number;
  points: [number, number][];
}

export interface FakeArtistChatEntry {
  id: string;
  seat: number;
  text: string;
  kind: 'chat' | 'system';
}

export type FakeArtistPhase =
  | 'drawing'
  | 'voting'
  | 'fake_guess'
  | 'round_summary'
  | 'match_finished';

export const FAKE_ARTIST_SEAT_COLORS: string[] = [
  '#dc2626', // Kırmızı
  '#0284c7', // Mavi
  '#16a34a', // Yeşil
  '#ea580c', // Turuncu
  '#7c3aed', // Mor
  '#db2777', // Pembe
];

export const FAKE_ARTIST_COLOR_NAMES: string[] = [
  'Kırmızı',
  'Mavi',
  'Yeşil',
  'Turuncu',
  'Mor',
  'Pembe',
];

export interface FakeArtistFullState {
  activeSeats: number[];
  seatColors: Record<number, string>;
  options: FakeArtistOptions;
  phase: FakeArtistPhase;
  round: number; // 1..totalRounds
  secretWord: string;
  categoryKey: Exclude<PictionaryCategory, 'all'>;
  categoryLabel: string;
  fakeArtistSeat: number;
  turnOrder: number[]; // activeSeats ordered for stroke turns
  currentTurnIdx: number; // 0 .. (turnOrder.length * strokesPerPlayer - 1)
  totalStrokeTurns: number;
  activeStrokeId: string | null;
  strokes: FakeArtistStroke[];
  votes: Record<number, number>; // voterSeat -> suspectSeat
  caughtFakeArtist: boolean;
  fakeGuessText: string | null;
  fakeGuessCorrect: boolean;
  scores: Record<number, number>;
  roundPoints: Record<number, number>;
  chat: FakeArtistChatEntry[];
  usedWords: string[];
  phaseEndsAt: number | null;
  lastOutcome: string;
  winnerSeats: number[];
}

export interface FakeArtistClientState {
  activeSeats: number[];
  seatColors: Record<number, string>;
  options: FakeArtistOptions;
  phase: FakeArtistPhase;
  round: number;
  categoryLabel: string;
  mySeat: number | null;
  isFakeArtist: boolean;
  secretWord: string | null; // NEVER sent to fakeArtist during drawing/voting/fake_guess
  revealedFakeArtistSeat: number | null; // Revealed during fake_guess, round_summary, match_finished
  currentDrawerSeat: number;
  strokeRound: number; // 1..strokesPerPlayer
  currentTurnIdx: number;
  totalStrokeTurns: number;
  strokes: FakeArtistStroke[];
  votedSeats: number[];
  myVote: number | null;
  revealedVotes: Record<number, number> | null; // Revealed after voting ends
  caughtFakeArtist: boolean;
  fakeGuessText: string | null;
  fakeGuessCorrect: boolean;
  scores: Record<number, number>;
  roundPoints: Record<number, number>;
  chat: FakeArtistChatEntry[];
  phaseEndsAt: number | null;
  serverNow: number;
  lastOutcome: string;
  winnerSeats: number[];
}

function pickSecretWordWithCategory(
  category: PictionaryCategory,
  usedWords: string[]
): { word: string; categoryKey: Exclude<PictionaryCategory, 'all'> } {
  const keys: Exclude<PictionaryCategory, 'all'>[] =
    category === 'all' ? ['daily', 'animals', 'food', 'places'] : [category];

  const usedSet = new Set(usedWords);
  const candidates: { word: string; categoryKey: Exclude<PictionaryCategory, 'all'> }[] = [];

  for (const k of keys) {
    for (const w of WORD_BANK[k]) {
      if (!usedSet.has(w)) {
        candidates.push({ word: w, categoryKey: k });
      }
    }
  }

  if (candidates.length === 0) {
    for (const k of keys) {
      for (const w of WORD_BANK[k]) {
        candidates.push({ word: w, categoryKey: k });
      }
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}

function buildSeatColors(seats: number[]): Record<number, string> {
  const map: Record<number, string> = {};
  seats.forEach((s, idx) => {
    map[s] = FAKE_ARTIST_SEAT_COLORS[idx % FAKE_ARTIST_SEAT_COLORS.length];
  });
  return map;
}

function startRound(
  seats: number[],
  seatColors: Record<number, string>,
  options: FakeArtistOptions,
  round: number,
  scores: Record<number, number>,
  usedWords: string[],
  prevFakeSeat: number | null,
  nowMs: number
): FakeArtistFullState {
  const picked = pickSecretWordWithCategory(options.category, usedWords);
  const categoryLabel = PICTIONARY_CATEGORY_LABELS[picked.categoryKey];

  // Avoid repeating same fake artist twice in a row when 3+ players
  let fakePool = seats;
  if (seats.length >= 3 && prevFakeSeat !== null) {
    const others = seats.filter((s) => s !== prevFakeSeat);
    if (others.length > 0) fakePool = others;
  }
  const fakeArtistSeat = fakePool[Math.floor(Math.random() * fakePool.length)];

  // Rotate starting drawer each round so turn order feels fresh
  const offset = (round - 1) % seats.length;
  const turnOrder = [...seats.slice(offset), ...seats.slice(0, offset)];
  const totalStrokeTurns = turnOrder.length * options.strokesPerPlayer;

  return {
    activeSeats: seats,
    seatColors,
    options,
    phase: 'drawing',
    round,
    secretWord: picked.word,
    categoryKey: picked.categoryKey,
    categoryLabel,
    fakeArtistSeat,
    turnOrder,
    currentTurnIdx: 0,
    totalStrokeTurns,
    activeStrokeId: null,
    strokes: [],
    votes: {},
    caughtFakeArtist: false,
    fakeGuessText: null,
    fakeGuessCorrect: false,
    scores: { ...scores },
    roundPoints: Object.fromEntries(seats.map((s) => [s, 0])),
    chat: [
      {
        id: `sys-${nowMs}`,
        seat: turnOrder[0],
        text: `${round}. Tur başladı! Kategori: ${categoryLabel}. Herkes sırayla tek çizgi çizecek.`,
        kind: 'system',
      },
    ],
    usedWords: [...usedWords, picked.word],
    phaseEndsAt: nowMs + options.strokeSeconds * 1000,
    lastOutcome: '',
    winnerSeats: [],
  };
}

export function createInitialFakeArtistState(
  activeSeats: number[],
  rawOptions?: Partial<FakeArtistOptions>
): FakeArtistFullState {
  const seats = activeSeats.length >= 2 ? [...activeSeats].sort((a, b) => a - b) : [0, 1, 2];
  const options: FakeArtistOptions = {
    totalRounds:
      rawOptions?.totalRounds === 1 ||
      rawOptions?.totalRounds === 3 ||
      rawOptions?.totalRounds === 5
        ? rawOptions.totalRounds
        : DEFAULT_FAKE_ARTIST_OPTIONS.totalRounds,
    strokesPerPlayer:
      rawOptions?.strokesPerPlayer === 2 || rawOptions?.strokesPerPlayer === 3
        ? rawOptions.strokesPerPlayer
        : DEFAULT_FAKE_ARTIST_OPTIONS.strokesPerPlayer,
    strokeSeconds:
      rawOptions?.strokeSeconds === 20 ||
      rawOptions?.strokeSeconds === 30 ||
      rawOptions?.strokeSeconds === 45
        ? rawOptions.strokeSeconds
        : DEFAULT_FAKE_ARTIST_OPTIONS.strokeSeconds,
    category:
      rawOptions?.category === 'all' ||
      rawOptions?.category === 'daily' ||
      rawOptions?.category === 'animals' ||
      rawOptions?.category === 'food' ||
      rawOptions?.category === 'places'
        ? rawOptions.category
        : DEFAULT_FAKE_ARTIST_OPTIONS.category,
  };

  const scores: Record<number, number> = {};
  for (const s of seats) scores[s] = 0;
  const seatColors = buildSeatColors(seats);

  return startRound(seats, seatColors, options, 1, scores, [], null, Date.now());
}

export function projectFakeArtistState(
  full: FakeArtistFullState,
  viewerSeat: number | null,
  practiceMode: boolean
): FakeArtistClientState {
  const currentDrawerSeat = full.turnOrder[full.currentTurnIdx % full.turnOrder.length];
  let effectiveSeat = viewerSeat;

  if (practiceMode) {
    if (full.phase === 'drawing') {
      effectiveSeat = currentDrawerSeat;
    } else if (full.phase === 'voting') {
      const nextVoter = full.activeSeats.find((s) => full.votes[s] === undefined);
      effectiveSeat = nextVoter ?? full.activeSeats[0];
    } else if (full.phase === 'fake_guess') {
      effectiveSeat = full.fakeArtistSeat;
    } else {
      effectiveSeat = full.activeSeats[0];
    }
  }

  const isFakeArtist = effectiveSeat !== null && effectiveSeat === full.fakeArtistSeat;
  const revealAll = full.phase === 'round_summary' || full.phase === 'match_finished';
  const revealFakeSeat = revealAll || full.phase === 'fake_guess';

  // SECURITY: Never leak secretWord to the Fake Artist before the round ends!
  const canSeeSecretWord =
    revealAll || (effectiveSeat !== null && full.activeSeats.includes(effectiveSeat) && !isFakeArtist);

  const strokeRound = Math.min(
    full.options.strokesPerPlayer,
    Math.floor(full.currentTurnIdx / full.turnOrder.length) + 1
  );

  return {
    activeSeats: full.activeSeats,
    seatColors: full.seatColors,
    options: full.options,
    phase: full.phase,
    round: full.round,
    categoryLabel: full.categoryLabel,
    mySeat: effectiveSeat,
    isFakeArtist,
    secretWord: canSeeSecretWord ? full.secretWord : null,
    revealedFakeArtistSeat: revealFakeSeat ? full.fakeArtistSeat : null,
    currentDrawerSeat,
    strokeRound,
    currentTurnIdx: full.currentTurnIdx,
    totalStrokeTurns: full.totalStrokeTurns,
    strokes: full.strokes,
    votedSeats: Object.keys(full.votes).map(Number),
    myVote: effectiveSeat !== null && full.votes[effectiveSeat] !== undefined ? full.votes[effectiveSeat] : null,
    revealedVotes: revealFakeSeat ? full.votes : null,
    caughtFakeArtist: full.caughtFakeArtist,
    fakeGuessText: full.fakeGuessText,
    fakeGuessCorrect: full.fakeGuessCorrect,
    scores: full.scores,
    roundPoints: full.roundPoints,
    chat: full.chat,
    phaseEndsAt: full.phaseEndsAt,
    serverNow: Date.now(),
    lastOutcome: full.lastOutcome,
    winnerSeats: full.winnerSeats,
  };
}

function finishRound(
  state: FakeArtistFullState,
  fakeArtistWon: boolean,
  outcome: string
): FakeArtistFullState {
  const nextScores = { ...state.scores };
  const roundPoints: Record<number, number> = {};

  for (const s of state.activeSeats) {
    if (fakeArtistWon) {
      const pts = s === state.fakeArtistSeat ? 2 : 0;
      roundPoints[s] = pts;
      nextScores[s] = (nextScores[s] ?? 0) + pts;
    } else {
      const pts = s === state.fakeArtistSeat ? 0 : 1;
      roundPoints[s] = pts;
      nextScores[s] = (nextScores[s] ?? 0) + pts;
    }
  }

  const isFinalRound = state.round >= state.options.totalRounds;
  if (isFinalRound) {
    const maxScore = Math.max(...state.activeSeats.map((s) => nextScores[s] ?? 0));
    const winnerSeats = state.activeSeats.filter((s) => (nextScores[s] ?? 0) === maxScore);
    return {
      ...state,
      phase: 'match_finished',
      scores: nextScores,
      roundPoints,
      phaseEndsAt: null,
      lastOutcome: outcome,
      winnerSeats,
    };
  }

  return {
    ...state,
    phase: 'round_summary',
    scores: nextScores,
    roundPoints,
    phaseEndsAt: null,
    lastOutcome: outcome,
  };
}

function advanceStrokeTurn(state: FakeArtistFullState, nowMs: number): FakeArtistFullState {
  const nextIdx = state.currentTurnIdx + 1;
  if (nextIdx >= state.totalStrokeTurns) {
    return {
      ...state,
      currentTurnIdx: nextIdx,
      activeStrokeId: null,
      phase: 'voting',
      phaseEndsAt: nowMs + 45_000,
      chat: [
        ...state.chat.slice(-45),
        {
          id: `sys-vote-${nowMs}`,
          seat: state.activeSeats[0],
          text: 'Tüm çizgiler tamamlandı! Şimdi Sahte Ressam olduğunu düşündüğün kişiye oy ver.',
          kind: 'system',
        },
      ],
    };
  }

  return {
    ...state,
    currentTurnIdx: nextIdx,
    activeStrokeId: null,
    phaseEndsAt: nowMs + state.options.strokeSeconds * 1000,
  };
}

function tallyVotes(state: FakeArtistFullState, nowMs: number): FakeArtistFullState {
  const counts: Record<number, number> = {};
  for (const s of state.activeSeats) counts[s] = 0;

  for (const target of Object.values(state.votes)) {
    if (counts[target] !== undefined) {
      counts[target]++;
    }
  }

  let maxVotes = 0;
  for (const s of state.activeSeats) {
    if (counts[s] > maxVotes) maxVotes = counts[s];
  }

  const topVoted =
    maxVotes > 0 ? state.activeSeats.filter((s) => counts[s] === maxVotes) : [];

  // Fake Artist is caught only if strictly top-voted (no tie)
  const caught = topVoted.length === 1 && topVoted[0] === state.fakeArtistSeat;

  if (!caught) {
    const reason =
      maxVotes === 0
        ? `Kimse oy kullanmadı! Sahte Ressam kaçtı ve +2 puan kazandı.`
        : topVoted.length > 1
        ? `Oylar berabere kaldı! Sahte Ressam yakalanmadı ve +2 puan kazandı.`
        : `Yanlış kişi suçlandı! Sahte Ressam kendini gizledi ve +2 puan kazandı.`;
    return finishRound(
      {
        ...state,
        caughtFakeArtist: false,
      },
      true,
      reason
    );
  }

  return {
    ...state,
    phase: 'fake_guess',
    caughtFakeArtist: true,
    phaseEndsAt: nowMs + 25_000,
    chat: [
      ...state.chat.slice(-45),
      {
        id: `sys-caught-${nowMs}`,
        seat: state.fakeArtistSeat,
        text: 'Sahte Ressam yakalandı! Son bir şansı var: Gizli kelimeyi tahmin ederse kazanır!',
        kind: 'system',
      },
    ],
  };
}

export function tickFakeArtistState(
  state: FakeArtistFullState,
  nowMs: number
): { state: FakeArtistFullState; changed: boolean } {
  if (!state.phaseEndsAt || nowMs < state.phaseEndsAt) {
    return { state, changed: false };
  }

  if (state.phase === 'drawing') {
    return { state: advanceStrokeTurn(state, nowMs), changed: true };
  }

  if (state.phase === 'voting') {
    return { state: tallyVotes(state, nowMs), changed: true };
  }

  if (state.phase === 'fake_guess') {
    return {
      state: finishRound(
        {
          ...state,
          fakeGuessText: null,
          fakeGuessCorrect: false,
        },
        false,
        `Süre doldu! Sahte Ressam kelimeyi tahmin edemedi. Gerçek ressamlar kazandı!`
      ),
      changed: true,
    };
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

export function applyFakeArtistAction(
  state: FakeArtistFullState,
  actorSeat: number,
  action: Record<string, unknown>,
  allowAnyTurn: boolean
): { state: FakeArtistFullState; error?: string } {
  const kind = String(action.kind ?? '');
  const nowMs = Date.now();
  const currentDrawerSeat = state.turnOrder[state.currentTurnIdx % state.turnOrder.length];

  // Live single-stroke drawing
  if (kind === 'stroke_start' || kind === 'stroke_append' || kind === 'stroke_end') {
    if (state.phase !== 'drawing') return { state };
    const effectiveActor = allowAnyTurn ? currentDrawerSeat : actorSeat;
    if (effectiveActor !== currentDrawerSeat) {
      return { state, error: 'Şu an çizim sırası sende değil.' };
    }

    const strokeId = String(action.strokeId ?? '').slice(0, 40);
    if (!strokeId) return { state };

    if (kind === 'stroke_start') {
      if (state.activeStrokeId !== null) {
        return { state };
      }
      if (state.strokes.some((s) => s.id === strokeId)) {
        return { state };
      }
      const points = sanitizePoints(action.points);
      if (points.length === 0) return { state };
      const size = Math.max(4, Math.min(20, Number(action.size) || 9));
      const color = state.seatColors[currentDrawerSeat] ?? '#1c1917';
      return {
        state: {
          ...state,
          activeStrokeId: strokeId,
          strokes: [
            ...state.strokes,
            {
              id: strokeId,
              seat: currentDrawerSeat,
              color,
              size,
              points,
            },
          ],
        },
      };
    }

    if (kind === 'stroke_append') {
      if (state.activeStrokeId !== strokeId) return { state };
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

    if (kind === 'stroke_end') {
      if (state.activeStrokeId !== strokeId) return { state };
      const extraPoints = sanitizePoints(action.points);
      let nextStrokes = state.strokes;
      if (extraPoints.length > 0) {
        const idx = state.strokes.findIndex((s) => s.id === strokeId);
        if (idx !== -1) {
          const existing = state.strokes[idx];
          nextStrokes = [...state.strokes];
          nextStrokes[idx] = {
            ...existing,
            points: [...existing.points, ...extraPoints].slice(0, 900),
          };
        }
      }
      return {
        state: advanceStrokeTurn({ ...state, strokes: nextStrokes }, nowMs),
      };
    }
  }

  // Voting for the Fake Artist
  if (kind === 'vote') {
    if (state.phase !== 'voting') {
      return { state, error: 'Şu an oylama aşamasında değil.' };
    }
    const voterSeat = allowAnyTurn
      ? state.activeSeats.find((s) => state.votes[s] === undefined) ?? actorSeat
      : actorSeat;

    if (!state.activeSeats.includes(voterSeat)) {
      return { state, error: 'Bu masada oyuncu değilsin.' };
    }
    if (state.votes[voterSeat] !== undefined) {
      return { state, error: 'Zaten oyunu kullandın.' };
    }

    const targetSeat = Number(action.targetSeat);
    if (!state.activeSeats.includes(targetSeat)) {
      return { state, error: 'Geçersiz oyuncu seçimi.' };
    }
    if (targetSeat === voterSeat) {
      return { state, error: 'Kendine oy veremezsin.' };
    }

    const nextVotes = { ...state.votes, [voterSeat]: targetSeat };
    const updated: FakeArtistFullState = {
      ...state,
      votes: nextVotes,
    };

    const allVoted = state.activeSeats.every((s) => nextVotes[s] !== undefined);
    if (allVoted) {
      return { state: tallyVotes(updated, nowMs) };
    }
    return { state: updated };
  }

  // Caught Fake Artist's Final Word Guess
  if (kind === 'fake_guess') {
    if (state.phase !== 'fake_guess') {
      return { state, error: 'Şu an kelime tahmin aşamasında değil.' };
    }
    if (!allowAnyTurn && actorSeat !== state.fakeArtistSeat) {
      return { state, error: 'Sadece yakalanan Sahte Ressam kelime tahmin edebilir.' };
    }

    const rawText = String(action.text ?? '').trim().replace(/\s+/g, ' ').slice(0, 48);
    if (!rawText) {
      return { state, error: 'Bir kelime tahmini yazmalısın.' };
    }

    const normGuess = normalizeTurkishGuess(rawText);
    const normSecret = normalizeTurkishGuess(state.secretWord);
    const correct = normGuess.length > 0 && normGuess === normSecret;

    return {
      state: finishRound(
        {
          ...state,
          fakeGuessText: rawText,
          fakeGuessCorrect: correct,
        },
        correct,
        correct
          ? `Sahte Ressam "${state.secretWord}" kelimesini bildi ve +2 puanla kurtuldu!`
          : `Sahte Ressam "${rawText}" dedi ama kelime "${state.secretWord}" idi! Gerçek ressamlar kazandı!`
      ),
    };
  }

  // Advance to next round from round_summary
  if (kind === 'next_round') {
    if (state.phase !== 'round_summary') {
      return { state, error: 'Sonraki tura geçilemiyor.' };
    }
    return {
      state: startRound(
        state.activeSeats,
        state.seatColors,
        state.options,
        state.round + 1,
        state.scores,
        state.usedWords,
        state.fakeArtistSeat,
        nowMs
      ),
    };
  }

  // Table discussion chat (with anti-spoiler filter for real artists)
  if (kind === 'chat') {
    if (state.phase === 'match_finished') return { state };
    const rawText = String(action.text ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!rawText) return { state };

    const activeChat = state.phase === 'drawing' || state.phase === 'voting' || state.phase === 'fake_guess';
    if (activeChat && !allowAnyTurn && actorSeat !== state.fakeArtistSeat) {
      const normMsg = normalizeTurkishGuess(rawText);
      const normSecret = normalizeTurkishGuess(state.secretWord);
      if (normSecret.length >= 2 && normMsg.includes(normSecret)) {
        return { state, error: 'Gizli kelimeyi sohbette yazamazsın!' };
      }
    }

    return {
      state: {
        ...state,
        chat: [
          ...state.chat.slice(-45),
          {
            id: `c-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
            seat: actorSeat,
            text: rawText,
            kind: 'chat',
          },
        ],
      },
    };
  }

  return { state, error: 'Geçersiz hamle.' };
}
