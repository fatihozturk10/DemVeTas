import { DEFAULT_PISTI_OPTIONS, type PistiOptions } from './types.ts';

export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type CardRank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K';

export interface PlayingCard {
  id: string;
  suit: CardSuit;
  rank: CardRank;
}

export interface PistiEvent {
  seq: number;
  type: 'play' | 'capture' | 'pisti' | 'j_pisti' | 'deal';
  seat: number;
  card?: PlayingCard;
  capturedCount?: number;
  bonusPoints?: number;
  capturedWithJack?: boolean;
  prevVisibleCards?: PlayingCard[];
  prevHiddenCount?: number;
  prevCenterCount?: number;
}

export interface PistiSeatBreakdown {
  seat: number;
  capturedCards: number;
  hasClubs2: boolean;
  hasDiamonds10: boolean;
  aceCount: number;
  jackCount: number;
  cardPoints: number;
  pistiCount: number;
  pistiPoints: number;
  majorityBonus: number;
  roundTotal: number;
}

export interface PistiRoundSummary {
  roundNumber: number;
  seats: PistiSeatBreakdown[];
  teamRoundTotals: [number, number] | null; // [Team 0&2, Team 1&3]
  majorityWinnerLabel: string | null;
}

export interface PistiFullState {
  activeSeats: number[];
  options: PistiOptions;
  roundNumber: number;
  dealerIdx: number;
  turnIdx: number;
  phase: 'playing' | 'round_finished' | 'match_finished';
  deck: PlayingCard[];
  hands: Record<number, PlayingCard[]>;
  centerPile: PlayingCard[];
  hiddenCenterCount: number; // First 3 opening cards remain face-down until captured
  captured: Record<number, PlayingCard[]>;
  pistiCount: Record<number, number>;
  pistiPoints: Record<number, number>;
  lastCapturerSeat: number | null;
  matchScores: Record<number, number>;
  teamScores: [number, number] | null;
  winnerSeat: number | null;
  winnerTeam: 0 | 1 | null;
  lastEvent: PistiEvent | null;
  lastRoundSummary: PistiRoundSummary | null;
  notice: string;
  eventSeq: number;
}

export interface PistiClientState {
  activeSeats: number[];
  options: PistiOptions;
  roundNumber: number;
  turnSeat: number;
  phase: 'playing' | 'round_finished' | 'match_finished';
  deckCount: number;
  mySeat: number | null;
  myHand: PlayingCard[];
  handCounts: Record<number, number>;
  centerCount: number;
  hiddenCenterCount: number;
  centerTopCard: PlayingCard | null;
  centerVisibleCards: PlayingCard[]; // Visible face-up cards on top (never leaks hidden bottom 3)
  capturedCounts: Record<number, number>;
  pistiCounts: Record<number, number>;
  matchScores: Record<number, number>;
  teamScores: [number, number] | null;
  winnerSeat: number | null;
  winnerTeam: 0 | 1 | null;
  lastEvent: PistiEvent | null;
  lastRoundSummary: PistiRoundSummary | null;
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

const SUIT_NAME_TR: Record<CardSuit, string> = {
  spades: 'Maça',
  hearts: 'Kupa',
  diamonds: 'Karo',
  clubs: 'Sinek',
};

const RANK_NAME_TR: Record<CardRank, string> = {
  A: 'As',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '10': '10',
  J: 'Vale',
  Q: 'Kız',
  K: 'Papaz',
};

function createShuffledDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function isPaired4P(activeSeats: number[], options: PistiOptions): boolean {
  return options.paired && activeSeats.length === 4;
}

function analyzeScoredCards(cards: PlayingCard[]): {
  hasClubs2: boolean;
  hasDiamonds10: boolean;
  aceCount: number;
  jackCount: number;
  cardPoints: number;
} {
  let hasClubs2 = false;
  let hasDiamonds10 = false;
  let aceCount = 0;
  let jackCount = 0;
  let cardPoints = 0;

  for (const c of cards) {
    if (c.rank === 'A') {
      aceCount += 1;
      cardPoints += 1;
    } else if (c.rank === 'J') {
      jackCount += 1;
      cardPoints += 1;
    } else if (c.suit === 'clubs' && c.rank === '2') {
      hasClubs2 = true;
      cardPoints += 2;
    } else if (c.suit === 'diamonds' && c.rank === '10') {
      hasDiamonds10 = true;
      cardPoints += 3;
    }
  }
  return { hasClubs2, hasDiamonds10, aceCount, jackCount, cardPoints };
}

function dealFourEach(
  deck: PlayingCard[],
  activeSeats: number[],
  hands: Record<number, PlayingCard[]>
) {
  for (const s of activeSeats) {
    hands[s] = [];
  }
  for (let r = 0; r < 4; r++) {
    for (const s of activeSeats) {
      const card = deck.pop();
      if (card) hands[s].push(card);
    }
  }
}

function startDeal(
  activeSeats: number[],
  options: PistiOptions,
  roundNumber: number,
  dealerIdx: number,
  matchScores: Record<number, number>,
  teamScores: [number, number] | null,
  prevSeq: number
): PistiFullState {
  const deck = createShuffledDeck();
  const centerPile: PlayingCard[] = [];
  for (let i = 0; i < 4; i++) {
    const c = deck.pop();
    if (c) centerPile.push(c);
  }

  const hands: Record<number, PlayingCard[]> = {};
  const captured: Record<number, PlayingCard[]> = {};
  const pistiCount: Record<number, number> = {};
  const pistiPoints: Record<number, number> = {};

  for (const s of activeSeats) {
    hands[s] = [];
    captured[s] = [];
    pistiCount[s] = 0;
    pistiPoints[s] = 0;
  }

  dealFourEach(deck, activeSeats, hands);

  const firstTurnIdx = (dealerIdx + 1) % activeSeats.length;
  const topCard = centerPile[centerPile.length - 1];
  const nextSeq = prevSeq + 1;

  return {
    activeSeats,
    options,
    roundNumber,
    dealerIdx,
    turnIdx: firstTurnIdx,
    phase: 'playing',
    deck,
    hands,
    centerPile,
    hiddenCenterCount: 3,
    captured,
    pistiCount,
    pistiPoints,
    lastCapturerSeat: null,
    matchScores: { ...matchScores },
    teamScores: teamScores ? [teamScores[0], teamScores[1]] : null,
    winnerSeat: null,
    winnerTeam: null,
    lastEvent: {
      seq: nextSeq,
      type: 'deal',
      seat: activeSeats[firstTurnIdx],
      card: topCard,
    },
    lastRoundSummary: null,
    notice: `El ${roundNumber} başladı! Ortada ${SUIT_NAME_TR[topCard.suit]} ${RANK_NAME_TR[topCard.rank]} açık.`,
    eventSeq: nextSeq,
  };
}

export function createInitialPistiState(
  activeSeats: number[],
  rawOptions?: Partial<PistiOptions>
): PistiFullState {
  const seats = activeSeats.length >= 2 ? [...activeSeats] : [0, 1];
  const options: PistiOptions = {
    targetScore:
      rawOptions?.targetScore === 51 ||
      rawOptions?.targetScore === 101 ||
      rawOptions?.targetScore === 151
        ? rawOptions.targetScore
        : DEFAULT_PISTI_OPTIONS.targetScore,
    paired:
      typeof rawOptions?.paired === 'boolean'
        ? rawOptions.paired
        : DEFAULT_PISTI_OPTIONS.paired,
  };

  const matchScores: Record<number, number> = {};
  for (const s of seats) matchScores[s] = 0;
  const teamScores: [number, number] | null = isPaired4P(seats, options) ? [0, 0] : null;

  return startDeal(seats, options, 1, seats.length - 1, matchScores, teamScores, 0);
}

function finalizeRound(state: PistiFullState): PistiFullState {
  const next = {
    ...state,
    captured: { ...state.captured },
    centerPile: [...state.centerPile],
    matchScores: { ...state.matchScores },
  };

  // Remaining cards in center go to the last player who made a capture
  if (next.centerPile.length > 0 && next.lastCapturerSeat !== null) {
    const capSeat = next.lastCapturerSeat;
    next.captured[capSeat] = [...(next.captured[capSeat] ?? []), ...next.centerPile];
    next.centerPile = [];
    next.hiddenCenterCount = 0;
  }

  const paired = isPaired4P(next.activeSeats, next.options);
  const breakdowns: PistiSeatBreakdown[] = next.activeSeats.map((s) => {
    const cap = next.captured[s] ?? [];
    const scored = analyzeScoredCards(cap);
    const pCount = next.pistiCount[s] ?? 0;
    const pPoints = next.pistiPoints[s] ?? 0;
    return {
      seat: s,
      capturedCards: cap.length,
      hasClubs2: scored.hasClubs2,
      hasDiamonds10: scored.hasDiamonds10,
      aceCount: scored.aceCount,
      jackCount: scored.jackCount,
      cardPoints: scored.cardPoints,
      pistiCount: pCount,
      pistiPoints: pPoints,
      majorityBonus: 0,
      roundTotal: scored.cardPoints + pPoints,
    };
  });

  let teamRoundTotals: [number, number] | null = null;
  let majorityWinnerLabel: string | null = null;

  if (paired) {
    // Team 0 = seats 0 & 2, Team 1 = seats 1 & 3
    const t0Cards =
      (next.captured[next.activeSeats[0]]?.length ?? 0) +
      (next.captured[next.activeSeats[2]]?.length ?? 0);
    const t1Cards =
      (next.captured[next.activeSeats[1]]?.length ?? 0) +
      (next.captured[next.activeSeats[3]]?.length ?? 0);

    let t0Bonus = 0;
    let t1Bonus = 0;
    if (t0Cards > t1Cards) {
      t0Bonus = 3;
      breakdowns[0].majorityBonus = 3;
      breakdowns[0].roundTotal += 3;
      majorityWinnerLabel = 'Takım 1 (+3 kart fazlası)';
    } else if (t1Cards > t0Cards) {
      t1Bonus = 3;
      breakdowns[1].majorityBonus = 3;
      breakdowns[1].roundTotal += 3;
      majorityWinnerLabel = 'Takım 2 (+3 kart fazlası)';
    }

    const t0Round = breakdowns[0].cardPoints + breakdowns[0].pistiPoints +
      breakdowns[2].cardPoints + breakdowns[2].pistiPoints + t0Bonus;
    const t1Round = breakdowns[1].cardPoints + breakdowns[1].pistiPoints +
      breakdowns[3].cardPoints + breakdowns[3].pistiPoints + t1Bonus;

    teamRoundTotals = [t0Round, t1Round];
    const prevTeams = next.teamScores ?? [0, 0];
    next.teamScores = [prevTeams[0] + t0Round, prevTeams[1] + t1Round];

    // Mirror team totals on seats for convenience
    next.matchScores[next.activeSeats[0]] = next.teamScores[0];
    next.matchScores[next.activeSeats[2]] = next.teamScores[0];
    next.matchScores[next.activeSeats[1]] = next.teamScores[1];
    next.matchScores[next.activeSeats[3]] = next.teamScores[1];

    const [s0, s1] = next.teamScores;
    if ((s0 >= next.options.targetScore || s1 >= next.options.targetScore) && s0 !== s1) {
      next.phase = 'match_finished';
      next.winnerTeam = s0 > s1 ? 0 : 1;
      next.winnerSeat = next.winnerTeam === 0 ? next.activeSeats[0] : next.activeSeats[1];
      next.notice = `Maç bitti! Takım ${next.winnerTeam + 1} (${Math.max(s0, s1)} puan) kazandı!`;
    } else {
      next.phase = 'round_finished';
      next.notice = `El ${next.roundNumber} tamamlandı! Skor: Takım 1 (${s0}) – Takım 2 (${s1}).`;
    }
  } else {
    // Individual scoring
    let maxCards = -1;
    let maxSeats: number[] = [];
    for (const b of breakdowns) {
      if (b.capturedCards > maxCards) {
        maxCards = b.capturedCards;
        maxSeats = [b.seat];
      } else if (b.capturedCards === maxCards) {
        maxSeats.push(b.seat);
      }
    }
    if (maxSeats.length === 1 && maxCards > 0) {
      const winnerBd = breakdowns.find((b) => b.seat === maxSeats[0]);
      if (winnerBd) {
        winnerBd.majorityBonus = 3;
        winnerBd.roundTotal += 3;
        majorityWinnerLabel = `Koltuk ${winnerBd.seat + 1} (+3 kart fazlası)`;
      }
    }

    for (const b of breakdowns) {
      next.matchScores[b.seat] = (next.matchScores[b.seat] ?? 0) + b.roundTotal;
    }

    // Check target score
    let bestScore = -1;
    let leaders: number[] = [];
    for (const s of next.activeSeats) {
      const sc = next.matchScores[s] ?? 0;
      if (sc > bestScore) {
        bestScore = sc;
        leaders = [s];
      } else if (sc === bestScore) {
        leaders.push(s);
      }
    }

    if (bestScore >= next.options.targetScore && leaders.length === 1) {
      next.phase = 'match_finished';
      next.winnerSeat = leaders[0];
      next.notice = `Maç bitti! ${bestScore} puanla kazanan belli oldu.`;
    } else {
      next.phase = 'round_finished';
      next.notice = `El ${next.roundNumber} tamamlandı! Yeni el dağıtmaya hazır.`;
    }
  }

  next.lastRoundSummary = {
    roundNumber: next.roundNumber,
    seats: breakdowns,
    teamRoundTotals,
    majorityWinnerLabel,
  };

  return next;
}

export function applyPistiAction(
  state: PistiFullState,
  seatIndex: number,
  action: Record<string, unknown>,
  allowAnySeat = false
): { state: PistiFullState; error?: string } {
  const kind = String(action.kind ?? '');

  if (kind === 'next_round') {
    if (state.phase !== 'round_finished') {
      return { state, error: 'Şu an yeni el dağıtılamaz.' };
    }
    const nextDealerIdx = (state.dealerIdx + 1) % state.activeSeats.length;
    return {
      state: startDeal(
        state.activeSeats,
        state.options,
        state.roundNumber + 1,
        nextDealerIdx,
        state.matchScores,
        state.teamScores,
        state.eventSeq
      ),
    };
  }

  if (state.phase !== 'playing') {
    return { state, error: 'Bu el tamamlandı.' };
  }

  const currentSeat = state.activeSeats[state.turnIdx];
  const actorSeat = allowAnySeat ? currentSeat : seatIndex;
  if (actorSeat !== currentSeat) {
    return { state, error: 'Hamle sırası sende değil.' };
  }

  if (kind !== 'play') {
    return { state, error: 'Geçersiz kart hamlesi.' };
  }

  const cardId = String(action.cardId ?? '');
  const hand = state.hands[actorSeat] ?? [];
  const cardIdx = hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) {
    return { state, error: 'Bu kart elinde yok.' };
  }

  const playedCard = hand[cardIdx];
  const nextHands: Record<number, PlayingCard[]> = { ...state.hands };
  nextHands[actorSeat] = hand.filter((_, i) => i !== cardIdx);

  const nextCaptured: Record<number, PlayingCard[]> = { ...state.captured };
  const nextPistiCount: Record<number, number> = { ...state.pistiCount };
  const nextPistiPoints: Record<number, number> = { ...state.pistiPoints };
  let nextCenter = [...state.centerPile];
  let nextHiddenCenter = state.hiddenCenterCount;
  let nextLastCapturer = state.lastCapturerSeat;
  const nextSeq = state.eventSeq + 1;

  const topCard = nextCenter.length > 0 ? nextCenter[nextCenter.length - 1] : null;
  let event: PistiEvent;
  let notice = '';

  const rankLabel = `${SUIT_NAME_TR[playedCard.suit]} ${RANK_NAME_TR[playedCard.rank]}`;

  const prevVisibleStart = Math.min(state.hiddenCenterCount, state.centerPile.length);
  const prevVisibleCards = state.centerPile.slice(prevVisibleStart).slice(-3);
  const prevHiddenCount = Math.min(state.hiddenCenterCount, 3);
  const prevCenterCount = state.centerPile.length;

  if (topCard && topCard.rank === playedCard.rank) {
    // Match! Check if Pişti (exactly 1 card was on the center pile)
    const capturedBundle = [...nextCenter, playedCard];
    nextCaptured[actorSeat] = [...(nextCaptured[actorSeat] ?? []), ...capturedBundle];
    nextLastCapturer = actorSeat;
    nextCenter = [];
    nextHiddenCenter = 0;

    if (state.centerPile.length === 1) {
      const isJackPisti = playedCard.rank === 'J';
      const bonus = isJackPisti ? 20 : 10;
      nextPistiCount[actorSeat] = (nextPistiCount[actorSeat] ?? 0) + 1;
      nextPistiPoints[actorSeat] = (nextPistiPoints[actorSeat] ?? 0) + bonus;
      event = {
        seq: nextSeq,
        type: isJackPisti ? 'j_pisti' : 'pisti',
        seat: actorSeat,
        card: playedCard,
        capturedCount: capturedBundle.length,
        bonusPoints: bonus,
        capturedWithJack: isJackPisti,
        prevVisibleCards,
        prevHiddenCount,
        prevCenterCount,
      };
      notice = isJackPisti
        ? `VALE PİŞTİ! (+20 puan) ${rankLabel} ile ortayı süpürdü!`
        : `PİŞTİ! (+10 puan) ${rankLabel} ile pişti yaptı!`;
    } else {
      event = {
        seq: nextSeq,
        type: 'capture',
        seat: actorSeat,
        card: playedCard,
        capturedCount: capturedBundle.length,
        capturedWithJack: false,
        prevVisibleCards,
        prevHiddenCount,
        prevCenterCount,
      };
      notice = `${rankLabel} ile ortadaki ${capturedBundle.length} kartı topladı!`;
    }
  } else if (topCard && playedCard.rank === 'J') {
    // Vale (Jack) captures entire non-empty center pile
    const capturedBundle = [...nextCenter, playedCard];
    nextCaptured[actorSeat] = [...(nextCaptured[actorSeat] ?? []), ...capturedBundle];
    nextLastCapturer = actorSeat;
    nextCenter = [];
    nextHiddenCenter = 0;
    event = {
      seq: nextSeq,
      type: 'capture',
      seat: actorSeat,
      card: playedCard,
      capturedCount: capturedBundle.length,
      capturedWithJack: true,
      prevVisibleCards,
      prevHiddenCount,
      prevCenterCount,
    };
    notice = `${rankLabel} ile ortadaki ${capturedBundle.length} kartı aldı!`;
  } else {
    // Normal play onto center pile
    nextCenter.push(playedCard);
    event = {
      seq: nextSeq,
      type: 'play',
      seat: actorSeat,
      card: playedCard,
    };
    notice = `${rankLabel} ortaya atıldı.`;
  }

  let nextDeck = [...state.deck];
  let nextTurnIdx = (state.turnIdx + 1) % state.activeSeats.length;

  const allHandsEmpty = state.activeSeats.every((s) => (nextHands[s]?.length ?? 0) === 0);

  let nextState: PistiFullState = {
    ...state,
    deck: nextDeck,
    hands: nextHands,
    centerPile: nextCenter,
    hiddenCenterCount: nextHiddenCenter,
    captured: nextCaptured,
    pistiCount: nextPistiCount,
    pistiPoints: nextPistiPoints,
    lastCapturerSeat: nextLastCapturer,
    turnIdx: nextTurnIdx,
    lastEvent: event,
    notice,
    eventSeq: nextSeq,
  };

  if (allHandsEmpty) {
    if (nextDeck.length >= state.activeSeats.length * 4) {
      dealFourEach(nextDeck, state.activeSeats, nextHands);
      nextState.notice = `${notice} Yeni 4'er kart dağıtıldı.`;
    } else {
      nextState = finalizeRound(nextState);
    }
  }

  return { state: nextState };
}

export function projectPistiState(
  state: PistiFullState,
  viewerSeat: number | null,
  practiceMode: boolean
): PistiClientState {
  const turnSeat = state.activeSeats[state.turnIdx];
  const effectiveSeat = practiceMode ? turnSeat : viewerSeat;

  const handCounts: Record<number, number> = {};
  const capturedCounts: Record<number, number> = {};
  for (const s of state.activeSeats) {
    handCounts[s] = state.hands[s]?.length ?? 0;
    capturedCounts[s] = state.captured[s]?.length ?? 0;
  }

  // Only reveal face-up cards on the center pile (never leak the 3 face-down opening cards)
  const visibleStart = Math.min(state.hiddenCenterCount, state.centerPile.length);
  const centerVisibleCards = state.centerPile.slice(visibleStart);
  const centerTopCard =
    state.centerPile.length > 0 ? state.centerPile[state.centerPile.length - 1] : null;

  return {
    activeSeats: state.activeSeats,
    options: state.options,
    roundNumber: state.roundNumber,
    turnSeat,
    phase: state.phase,
    deckCount: state.deck.length,
    mySeat: effectiveSeat,
    myHand: effectiveSeat !== null ? state.hands[effectiveSeat] ?? [] : [],
    handCounts,
    centerCount: state.centerPile.length,
    hiddenCenterCount: state.hiddenCenterCount,
    centerTopCard,
    centerVisibleCards,
    capturedCounts,
    pistiCounts: { ...state.pistiCount },
    matchScores: { ...state.matchScores },
    teamScores: state.teamScores ? [state.teamScores[0], state.teamScores[1]] : null,
    winnerSeat: state.winnerSeat,
    winnerTeam: state.winnerTeam,
    lastEvent: state.lastEvent,
    lastRoundSummary: state.lastRoundSummary,
    notice: state.notice,
  };
}
