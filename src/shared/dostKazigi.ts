import type { CardRank, CardSuit, PlayingCard } from './pisti.ts';
import {
  DEFAULT_DOST_KAZIGI_OPTIONS,
  type DostKazigiOptions,
} from './types.ts';

export interface DostKazigiEvent {
  seq: number;
  type: 'kazik' | 'drop' | 'deal';
  actorSeat: number;
  targetSeat?: number;
  card?: PlayingCard;
  cardsLoaded?: number;
  addedPoints?: number;
  viaOpponentTop?: boolean;
}

export interface DostKazigiRoundRow {
  seat: number;
  cardCount: number;
  threesCount: number;
  jacksCount: number;
  faceAceCount: number;
  numberPoints: number;
  roundPenalty: number;
  totalPenalty: number;
}

export interface DostKazigiRoundSummary {
  round: number;
  rows: DostKazigiRoundRow[];
}

export interface DostKazigiFullState {
  activeSeats: number[];
  options: DostKazigiOptions;
  round: number;
  starterIdx: number;
  turnIdx: number;
  phase: 'playing' | 'round_summary' | 'match_finished';
  deck: PlayingCard[];
  centerCards: PlayingCard[];
  hands: Record<number, PlayingCard[]>;
  penaltyPiles: Record<number, PlayingCard[]>;
  scores: Record<number, number>;
  eventSeq: number;
  lastEvent: DostKazigiEvent | null;
  roundSummary: DostKazigiRoundSummary | null;
  winnerSeats: number[];
  notice: string;
}

export interface DostKazigiClientState {
  activeSeats: number[];
  options: DostKazigiOptions;
  round: number;
  turnSeat: number;
  phase: 'playing' | 'round_summary' | 'match_finished';
  deckCount: number;
  centerCards: PlayingCard[];
  mySeat: number | null;
  myHand: PlayingCard[];
  handCounts: Record<number, number>;
  penaltyCounts: Record<number, number>;
  penaltyTopCards: Record<number, PlayingCard | null>;
  penaltyPointsLive: Record<number, number>;
  scores: Record<number, number>;
  lastEvent: DostKazigiEvent | null;
  roundSummary: DostKazigiRoundSummary | null;
  winnerSeats: number[];
  notice: string;
}

const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: CardRank[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
];

export function getDostKazigiCardPoints(card: PlayingCard): number {
  if (card.rank === '3') return 30;
  if (card.rank === 'J') return 20;
  if (card.rank === 'A' || card.rank === 'K' || card.rank === 'Q') return 10;
  return Number(card.rank) || 0;
}

function createShuffledDeck(): PlayingCard[] {
  const cards: PlayingCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      cards.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function dealRound(
  seats: number[],
  options: DostKazigiOptions,
  round: number,
  starterIdx: number,
  scores: Record<number, number>,
  prevSeq: number
): DostKazigiFullState {
  const deck = createShuffledDeck();
  const centerCards = deck.splice(0, 4);

  const hands: Record<number, PlayingCard[]> = {};
  const penaltyPiles: Record<number, PlayingCard[]> = {};
  for (const s of seats) {
    hands[s] = deck.splice(0, 4);
    penaltyPiles[s] = [];
  }

  return {
    activeSeats: seats,
    options,
    round,
    starterIdx,
    turnIdx: starterIdx,
    phase: 'playing',
    deck,
    centerCards,
    hands,
    penaltyPiles,
    scores: { ...scores },
    eventSeq: prevSeq + 1,
    lastEvent: {
      seq: prevSeq + 1,
      type: 'deal',
      actorSeat: seats[starterIdx],
    },
    roundSummary: null,
    winnerSeats: [],
    notice: `El ${round}/${options.totalRounds} başladı! Eşleşen kartla rakibine kazık at.`,
  };
}

export function createInitialDostKazigiState(
  activeSeats: number[],
  rawOptions?: Partial<DostKazigiOptions>
): DostKazigiFullState {
  const seats = activeSeats.length >= 2 ? [...activeSeats].sort((a, b) => a - b) : [0, 1];
  const options: DostKazigiOptions = {
    totalRounds:
      rawOptions?.totalRounds === 3 ||
      rawOptions?.totalRounds === 5 ||
      rawOptions?.totalRounds === 7
        ? rawOptions.totalRounds
        : DEFAULT_DOST_KAZIGI_OPTIONS.totalRounds,
  };

  const scores: Record<number, number> = {};
  for (const s of seats) scores[s] = 0;

  return dealRound(seats, options, 1, 0, scores, 0);
}

export function projectDostKazigiState(
  full: DostKazigiFullState,
  viewerSeat: number | null,
  practiceMode: boolean
): DostKazigiClientState {
  const turnSeat = full.activeSeats[full.turnIdx];
  const effectiveSeat = practiceMode ? turnSeat : viewerSeat;

  const handCounts: Record<number, number> = {};
  const penaltyCounts: Record<number, number> = {};
  const penaltyTopCards: Record<number, PlayingCard | null> = {};
  const penaltyPointsLive: Record<number, number> = {};

  for (const s of full.activeSeats) {
    handCounts[s] = full.hands[s]?.length ?? 0;
    const pile = full.penaltyPiles[s] ?? [];
    penaltyCounts[s] = pile.length;
    penaltyTopCards[s] = pile.length > 0 ? pile[pile.length - 1] : null;
    penaltyPointsLive[s] = pile.reduce((acc, c) => acc + getDostKazigiCardPoints(c), 0);
  }

  return {
    activeSeats: full.activeSeats,
    options: full.options,
    round: full.round,
    turnSeat,
    phase: full.phase,
    deckCount: full.deck.length,
    centerCards: full.centerCards,
    mySeat: effectiveSeat,
    myHand:
      effectiveSeat !== null && full.hands[effectiveSeat] ? full.hands[effectiveSeat] : [],
    handCounts,
    penaltyCounts,
    penaltyTopCards,
    penaltyPointsLive,
    scores: full.scores,
    lastEvent: full.lastEvent,
    roundSummary: full.roundSummary,
    winnerSeats: full.winnerSeats,
    notice: full.notice,
  };
}

function scoreRound(state: DostKazigiFullState): DostKazigiFullState {
  const nextScores = { ...state.scores };
  const rows: DostKazigiRoundRow[] = [];

  for (const s of state.activeSeats) {
    const pile = state.penaltyPiles[s] ?? [];
    let threesCount = 0;
    let jacksCount = 0;
    let faceAceCount = 0;
    let numberPoints = 0;
    let roundPenalty = 0;

    for (const c of pile) {
      const pts = getDostKazigiCardPoints(c);
      roundPenalty += pts;
      if (c.rank === '3') threesCount++;
      else if (c.rank === 'J') jacksCount++;
      else if (c.rank === 'A' || c.rank === 'K' || c.rank === 'Q') faceAceCount++;
      else numberPoints += pts;
    }

    nextScores[s] = (nextScores[s] ?? 0) + roundPenalty;
    rows.push({
      seat: s,
      cardCount: pile.length,
      threesCount,
      jacksCount,
      faceAceCount,
      numberPoints,
      roundPenalty,
      totalPenalty: nextScores[s],
    });
  }

  const summary: DostKazigiRoundSummary = {
    round: state.round,
    rows,
  };

  if (state.round >= state.options.totalRounds) {
    const minScore = Math.min(...state.activeSeats.map((s) => nextScores[s] ?? 0));
    const winnerSeats = state.activeSeats.filter((s) => (nextScores[s] ?? 0) === minScore);
    return {
      ...state,
      centerCards: [],
      scores: nextScores,
      phase: 'match_finished',
      roundSummary: summary,
      winnerSeats,
      notice: `Maç bitti! En az ceza puanıyla (${minScore}p) kazanan belli oldu.`,
    };
  }

  return {
    ...state,
    centerCards: [],
    scores: nextScores,
    phase: 'round_summary',
    roundSummary: summary,
    notice: `El ${state.round} tamamlandı! Ceza puanları hesaplandı.`,
  };
}

export function applyDostKazigiAction(
  state: DostKazigiFullState,
  actorSeat: number,
  action: Record<string, unknown>,
  allowAnyTurn: boolean
): { state: DostKazigiFullState; error?: string } {
  const kind = String(action.kind ?? '');

  if (kind === 'next_round') {
    if (state.phase !== 'round_summary') {
      return { state, error: 'Yeni el şu an başlatılamaz.' };
    }
    const nextStarter = (state.starterIdx + 1) % state.activeSeats.length;
    return {
      state: dealRound(
        state.activeSeats,
        state.options,
        state.round + 1,
        nextStarter,
        state.scores,
        state.eventSeq
      ),
    };
  }

  if (kind !== 'play') {
    return { state, error: 'Geçersiz hamle.' };
  }

  if (state.phase !== 'playing') {
    return { state, error: 'El devam etmiyor.' };
  }

  const turnSeat = state.activeSeats[state.turnIdx];
  const seat = allowAnyTurn ? turnSeat : actorSeat;
  if (!allowAnyTurn && seat !== turnSeat) {
    return { state, error: 'Sıra henüz sende değil.' };
  }

  const cardId = String(action.cardId ?? '');
  const hand = [...(state.hands[seat] ?? [])];
  const cardIdx = hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) {
    return { state, error: 'Seçilen kart elinde değil.' };
  }

  const [played] = hand.splice(cardIdx, 1);
  const centerMatches = state.centerCards.filter((c) => c.rank === played.rank);
  const remainingCenter = state.centerCards.filter((c) => c.rank !== played.rank);

  const opponents = state.activeSeats.filter((s) => s !== seat);
  const oppTopMatchSeats = opponents.filter((opp) => {
    const pile = state.penaltyPiles[opp] ?? [];
    return pile.length > 0 && pile[pile.length - 1].rank === played.rank;
  });

  const validTargetSeats =
    centerMatches.length > 0 ? opponents : oppTopMatchSeats;

  const rawTarget =
    action.targetSeat !== undefined && action.targetSeat !== null
      ? Number(action.targetSeat)
      : null;

  let chosenTarget: number | null = null;
  if (rawTarget !== null && validTargetSeats.includes(rawTarget)) {
    chosenTarget = rawTarget;
  } else if (validTargetSeats.length === 1) {
    chosenTarget = validTargetSeats[0];
  } else if (validTargetSeats.length > 1) {
    return { state, error: 'Kazık atacağın rakibi seçmelisin.' };
  }

  const nextHands: Record<number, PlayingCard[]> = {
    ...state.hands,
    [seat]: hand,
  };
  const nextPiles: Record<number, PlayingCard[]> = { ...state.penaltyPiles };
  let nextCenter = [...state.centerCards];
  let nextSeq = state.eventSeq + 1;
  let lastEvent: DostKazigiEvent;
  let notice: string;

  if (chosenTarget !== null) {
    const loaded = [...centerMatches, played];
    nextCenter = remainingCenter;
    nextPiles[chosenTarget] = [...(state.penaltyPiles[chosenTarget] ?? []), ...loaded];
    const addedPoints = loaded.reduce((acc, c) => acc + getDostKazigiCardPoints(c), 0);
    const viaOpponentTop = centerMatches.length === 0 && oppTopMatchSeats.includes(chosenTarget);

    lastEvent = {
      seq: nextSeq,
      type: 'kazik',
      actorSeat: seat,
      targetSeat: chosenTarget,
      card: played,
      cardsLoaded: loaded.length,
      addedPoints,
      viaOpponentTop,
    };
    notice = viaOpponentTop
      ? `Üstüne yükledi! +${addedPoints} ceza puanı kazık atıldı.`
      : `Kazık atıldı! ${loaded.length} kart (+${addedPoints} ceza puanı) yüklendi.`;
  } else {
    nextCenter = [...state.centerCards, played];
    lastEvent = {
      seq: nextSeq,
      type: 'drop',
      actorSeat: seat,
      card: played,
    };
    notice = 'Kart masanın ortasına bırakıldı.';
  }

  const nextTurnIdx = (state.turnIdx + 1) % state.activeSeats.length;
  let nextDeck = [...state.deck];

  const allHandsEmpty = state.activeSeats.every((s) => (nextHands[s]?.length ?? 0) === 0);

  if (allHandsEmpty) {
    if (nextDeck.length > 0) {
      const perPlayer = Math.min(4, Math.floor(nextDeck.length / state.activeSeats.length));
      if (perPlayer > 0) {
        for (const s of state.activeSeats) {
          nextHands[s] = nextDeck.splice(0, perPlayer);
        }
        notice = `${notice} Yeni kartlar dağıtıldı.`;
      } else {
        const intermediate: DostKazigiFullState = {
          ...state,
          turnIdx: nextTurnIdx,
          deck: [],
          centerCards: nextCenter,
          hands: nextHands,
          penaltyPiles: nextPiles,
          eventSeq: nextSeq,
          lastEvent,
          notice,
        };
        return { state: scoreRound(intermediate) };
      }
    } else {
      const intermediate: DostKazigiFullState = {
        ...state,
        turnIdx: nextTurnIdx,
        deck: [],
        centerCards: nextCenter,
        hands: nextHands,
        penaltyPiles: nextPiles,
        eventSeq: nextSeq,
        lastEvent,
        notice,
      };
      return { state: scoreRound(intermediate) };
    }
  }

  return {
    state: {
      ...state,
      turnIdx: nextTurnIdx,
      deck: nextDeck,
      centerCards: nextCenter,
      hands: nextHands,
      penaltyPiles: nextPiles,
      eventSeq: nextSeq,
      lastEvent,
      notice,
    },
  };
}
