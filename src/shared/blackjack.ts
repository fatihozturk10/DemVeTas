export type BlackjackSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type BlackjackRank =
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

export interface BlackjackCard {
  id: string;
  suit: BlackjackSuit;
  rank: BlackjackRank;
  hidden?: boolean;
}

export type BlackjackHandStatus = 'playing' | 'stood' | 'bust' | 'blackjack';
export type BlackjackHandOutcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust' | null;
export type BlackjackPhase = 'betting' | 'playing' | 'settled';

export interface BlackjackHand {
  id: string;
  cards: BlackjackCard[];
  bet: number;
  status: BlackjackHandStatus;
  isSplit: boolean;
  doubled: boolean;
  outcome: BlackjackHandOutcome;
  returned: number;
}

export interface BlackjackPlayerSeat {
  playerId: string;
  playerName: string;
  jacketColor: string;
  pendingBet: number;
  hands: BlackjackHand[];
}

export interface BlackjackFullState {
  phase: BlackjackPhase;
  roundNumber: number;
  shoe: BlackjackCard[];
  dealerCards: BlackjackCard[];
  dealerRevealed: boolean;
  playerOrder: string[];
  playerSeats: Record<string, BlackjackPlayerSeat>;
  previousBetsByPlayer: Record<string, number>;
  activePlayerId: string | null;
  activeHandIndex: number;
  lastSummary: string | null;
}

export interface BlackjackClientState {
  phase: BlackjackPhase;
  roundNumber: number;
  shoeCount: number;
  dealerCards: BlackjackCard[];
  dealerRevealed: boolean;
  playerOrder: string[];
  playerSeats: Record<string, BlackjackPlayerSeat>;
  previousBetsByPlayer: Record<string, number>;
  activePlayerId: string | null;
  activeHandIndex: number;
  lastSummary: string | null;
}

export const BLACKJACK_CHIP_VALUES = [10, 25, 50, 100, 250] as const;
export const BLACKJACK_MAX_BET = 2500;
const SHOE_DECKS = 6;
const RESHUFFLE_THRESHOLD = 60;

const SUITS: BlackjackSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: BlackjackRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function createShuffledShoe(decks = SHOE_DECKS): BlackjackCard[] {
  const shoe: BlackjackCard[] = [];
  let seq = 0;
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        seq += 1;
        shoe.push({
          id: `bj-${d}-${suit[0]}${rank}-${seq}`,
          suit,
          rank,
        });
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = shoe[i];
    shoe[i] = shoe[j];
    shoe[j] = tmp;
  }
  return shoe;
}

export function getCardPointValue(rank: BlackjackRank): number {
  if (rank === 'A') return 11;
  if (rank === 'K' || rank === 'Q' || rank === 'J') return 10;
  return Number(rank);
}

export function evaluateBlackjackHand(cards: BlackjackCard[]): {
  total: number;
  isSoft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
} {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    if (card.hidden) continue;
    if (card.rank === 'A') {
      total += 11;
      aces += 1;
    } else if (card.rank === 'K' || card.rank === 'Q' || card.rank === 'J') {
      total += 10;
    } else {
      total += Number(card.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  const visibleCount = cards.filter((c) => !c.hidden).length;
  return {
    total,
    isSoft: aces > 0 && total <= 21,
    isBlackjack: visibleCount === 2 && total === 21,
    isBust: total > 21,
  };
}

export function canSplitBlackjackHand(
  hand: BlackjackHand,
  totalHandsForPlayer: number,
  playerChips: number
): boolean {
  if (totalHandsForPlayer >= 2) return false;
  if (hand.status !== 'playing' || hand.cards.length !== 2) return false;
  if (playerChips < hand.bet) return false;
  return getCardPointValue(hand.cards[0].rank) === getCardPointValue(hand.cards[1].rank);
}

export function canDoubleBlackjackHand(hand: BlackjackHand, playerChips: number): boolean {
  if (hand.status !== 'playing' || hand.cards.length !== 2) return false;
  return playerChips >= hand.bet;
}

export function createInitialBlackjackState(): BlackjackFullState {
  return {
    phase: 'betting',
    roundNumber: 0,
    shoe: createShuffledShoe(),
    dealerCards: [],
    dealerRevealed: false,
    playerOrder: [],
    playerSeats: {},
    previousBetsByPlayer: {},
    activePlayerId: null,
    activeHandIndex: 0,
    lastSummary: null,
  };
}

export function projectBlackjackState(state: BlackjackFullState): BlackjackClientState {
  const projectedDealerCards: BlackjackCard[] = state.dealerCards.map((c, idx) => {
    if (!state.dealerRevealed && idx === 1) {
      return {
        id: 'dealer-hole-hidden',
        suit: 'spades',
        rank: 'A',
        hidden: true,
      };
    }
    return { ...c, hidden: false };
  });

  return {
    phase: state.phase,
    roundNumber: state.roundNumber,
    shoeCount: state.shoe.length,
    dealerCards: projectedDealerCards,
    dealerRevealed: state.dealerRevealed,
    playerOrder: [...state.playerOrder],
    playerSeats: state.playerSeats,
    previousBetsByPlayer: state.previousBetsByPlayer,
    activePlayerId: state.activePlayerId,
    activeHandIndex: state.activeHandIndex,
    lastSummary: state.lastSummary,
  };
}

function drawCard(state: BlackjackFullState): BlackjackCard {
  if (state.shoe.length === 0) {
    state.shoe = createShuffledShoe();
  }
  return state.shoe.pop()!;
}

function findNextPlayableTurn(
  state: BlackjackFullState,
  startPlayerIndex = 0,
  startHandIndex = 0
): { playerId: string; handIndex: number } | null {
  for (let pi = startPlayerIndex; pi < state.playerOrder.length; pi++) {
    const pid = state.playerOrder[pi];
    const seat = state.playerSeats[pid];
    if (!seat) continue;
    const hStart = pi === startPlayerIndex ? startHandIndex : 0;
    for (let hi = hStart; hi < seat.hands.length; hi++) {
      if (seat.hands[hi].status === 'playing') {
        return { playerId: pid, handIndex: hi };
      }
    }
  }
  return null;
}

function settleDealerAndPayouts(state: BlackjackFullState): Map<string, number> {
  state.dealerRevealed = true;
  state.activePlayerId = null;
  state.activeHandIndex = 0;
  state.phase = 'settled';

  const payoutsByPlayer = new Map<string, number>();

  // Check if at least one non-busted, non-natural-blackjack hand needs the dealer to draw
  let anyLiveNonNaturalHand = false;
  for (const pid of state.playerOrder) {
    const seat = state.playerSeats[pid];
    if (!seat) continue;
    for (const hand of seat.hands) {
      if (hand.status === 'stood' || hand.status === 'playing') {
        anyLiveNonNaturalHand = true;
      }
    }
  }

  let dealerEval = evaluateBlackjackHand(state.dealerCards);
  const dealerNaturalBlackjack = state.dealerCards.length === 2 && dealerEval.total === 21;

  // Classic S17: Dealer draws until reaching 17 or higher
  if (anyLiveNonNaturalHand && !dealerNaturalBlackjack) {
    while (dealerEval.total < 17) {
      state.dealerCards.push(drawCard(state));
      dealerEval = evaluateBlackjackHand(state.dealerCards);
    }
  }

  let winHands = 0;
  let bjHands = 0;
  let pushHands = 0;

  for (const pid of state.playerOrder) {
    const seat = state.playerSeats[pid];
    if (!seat) continue;
    let playerTotalReturned = 0;

    for (const hand of seat.hands) {
      const hEval = evaluateBlackjackHand(hand.cards);
      const isNaturalBj = hand.status === 'blackjack' && !hand.isSplit && hand.cards.length === 2;

      if (hand.status === 'bust' || hEval.isBust) {
        hand.status = 'bust';
        hand.outcome = 'bust';
        hand.returned = 0;
      } else if (isNaturalBj) {
        if (dealerNaturalBlackjack) {
          hand.outcome = 'push';
          hand.returned = hand.bet;
          pushHands += 1;
        } else {
          // 3:2 payout (stake + 1.5x profit)
          hand.outcome = 'blackjack';
          hand.returned = hand.bet + Math.floor(hand.bet * 1.5);
          bjHands += 1;
        }
      } else if (dealerNaturalBlackjack) {
        hand.outcome = 'lose';
        hand.returned = 0;
      } else if (dealerEval.isBust || hEval.total > dealerEval.total) {
        hand.outcome = 'win';
        hand.returned = hand.bet * 2;
        winHands += 1;
      } else if (hEval.total === dealerEval.total) {
        hand.outcome = 'push';
        hand.returned = hand.bet;
        pushHands += 1;
      } else {
        hand.outcome = 'lose';
        hand.returned = 0;
      }

      playerTotalReturned += hand.returned;
    }

    if (playerTotalReturned > 0) {
      payoutsByPlayer.set(pid, playerTotalReturned);
    }
  }

  if (dealerNaturalBlackjack) {
    state.lastSummary = 'Krupiye Blackjack yaptı!';
  } else if (dealerEval.isBust) {
    state.lastSummary = `Krupiye ${dealerEval.total} ile yandı! Kalan tüm eller kazandı.`;
  } else if (bjHands > 0) {
    state.lastSummary = `Krupiye ${dealerEval.total} · Masada Blackjack (3:2)!`;
  } else if (winHands > 0) {
    state.lastSummary = `Krupiye ${dealerEval.total} · Kazanan ellere ödeme yapıldı.`;
  } else if (pushHands > 0) {
    state.lastSummary = `Krupiye ${dealerEval.total} · Berabere kalan bahisler iade edildi.`;
  } else {
    state.lastSummary = `Krupiye ${dealerEval.total} ile eli aldı.`;
  }

  return payoutsByPlayer;
}

function advanceTurnOrSettle(
  state: BlackjackFullState,
  fromPlayerIndex: number,
  fromHandIndex: number
): Map<string, number> {
  const next = findNextPlayableTurn(state, fromPlayerIndex, fromHandIndex);
  if (next) {
    state.activePlayerId = next.playerId;
    state.activeHandIndex = next.handIndex;
    return new Map();
  }
  return settleDealerAndPayouts(state);
}

export function resetBlackjackToBetting(state: BlackjackFullState): BlackjackFullState {
  if (state.shoe.length < RESHUFFLE_THRESHOLD) {
    state.shoe = createShuffledShoe();
  }
  state.phase = 'betting';
  state.dealerCards = [];
  state.dealerRevealed = false;
  state.playerOrder = [];
  state.playerSeats = {};
  state.activePlayerId = null;
  state.activeHandIndex = 0;
  state.lastSummary = null;
  return state;
}

export function dealBlackjackRound(
  state: BlackjackFullState,
  seatedPlayerIds: (string | null)[]
): {
  ok: boolean;
  error?: string;
  payoutsByPlayer: Map<string, number>;
} {
  if (state.phase !== 'betting') {
    return { ok: false, error: 'El zaten devam ediyor.', payoutsByPlayer: new Map() };
  }

  const orderedBettors: string[] = [];
  for (const pid of seatedPlayerIds) {
    if (!pid) continue;
    const seat = state.playerSeats[pid];
    if (seat && seat.pendingBet > 0) {
      orderedBettors.push(pid);
    }
  }

  if (orderedBettors.length === 0) {
    return {
      ok: false,
      error: 'Kartları dağıtmak için önce en az bir bahis koy!',
      payoutsByPlayer: new Map(),
    };
  }

  if (state.shoe.length < RESHUFFLE_THRESHOLD) {
    state.shoe = createShuffledShoe();
  }

  state.roundNumber += 1;
  state.phase = 'playing';
  state.dealerCards = [];
  state.dealerRevealed = false;
  state.playerOrder = orderedBettors;
  state.lastSummary = null;

  // Convert pending bets into initial hands & remember previous bets for 1-click rebet
  for (const pid of orderedBettors) {
    const seat = state.playerSeats[pid];
    const bet = seat.pendingBet;
    state.previousBetsByPlayer[pid] = bet;
    seat.pendingBet = 0;
    seat.hands = [
      {
        id: `h-${state.roundNumber}-${pid}-0`,
        cards: [],
        bet,
        status: 'playing',
        isSplit: false,
        doubled: false,
        outcome: null,
        returned: 0,
      },
    ];
  }

  // Authentic casino dealing order: round-robin 1st card to players + dealer, then 2nd card
  for (let pass = 0; pass < 2; pass++) {
    for (const pid of orderedBettors) {
      state.playerSeats[pid].hands[0].cards.push(drawCard(state));
    }
    state.dealerCards.push(drawCard(state));
  }

  // Mark any player natural blackjacks
  for (const pid of orderedBettors) {
    const hand = state.playerSeats[pid].hands[0];
    const ev = evaluateBlackjackHand(hand.cards);
    if (ev.isBlackjack) {
      hand.status = 'blackjack';
    }
  }

  // If dealer has natural Blackjack, settle immediately
  const dealerEval = evaluateBlackjackHand(state.dealerCards);
  if (dealerEval.isBlackjack) {
    const payoutsByPlayer = settleDealerAndPayouts(state);
    return { ok: true, payoutsByPlayer };
  }

  const payoutsByPlayer = advanceTurnOrSettle(state, 0, 0);
  return { ok: true, payoutsByPlayer };
}

export function applyBlackjackHit(
  state: BlackjackFullState,
  playerId: string
): { ok: boolean; payoutsByPlayer: Map<string, number> } {
  if (state.phase !== 'playing' || state.activePlayerId !== playerId) {
    return { ok: false, payoutsByPlayer: new Map() };
  }
  const seat = state.playerSeats[playerId];
  const hand = seat?.hands[state.activeHandIndex];
  if (!seat || !hand || hand.status !== 'playing') {
    return { ok: false, payoutsByPlayer: new Map() };
  }

  hand.cards.push(drawCard(state));
  const ev = evaluateBlackjackHand(hand.cards);
  const pIdx = state.playerOrder.indexOf(playerId);

  if (ev.isBust) {
    hand.status = 'bust';
    const payoutsByPlayer = advanceTurnOrSettle(state, pIdx, state.activeHandIndex + 1);
    return { ok: true, payoutsByPlayer };
  }

  if (ev.total === 21) {
    hand.status = 'stood';
    const payoutsByPlayer = advanceTurnOrSettle(state, pIdx, state.activeHandIndex + 1);
    return { ok: true, payoutsByPlayer };
  }

  return { ok: true, payoutsByPlayer: new Map() };
}

export function applyBlackjackStand(
  state: BlackjackFullState,
  playerId: string
): { ok: boolean; payoutsByPlayer: Map<string, number> } {
  if (state.phase !== 'playing' || state.activePlayerId !== playerId) {
    return { ok: false, payoutsByPlayer: new Map() };
  }
  const seat = state.playerSeats[playerId];
  const hand = seat?.hands[state.activeHandIndex];
  if (!seat || !hand || hand.status !== 'playing') {
    return { ok: false, payoutsByPlayer: new Map() };
  }

  hand.status = 'stood';
  const pIdx = state.playerOrder.indexOf(playerId);
  const payoutsByPlayer = advanceTurnOrSettle(state, pIdx, state.activeHandIndex + 1);
  return { ok: true, payoutsByPlayer };
}

export function applyBlackjackDouble(
  state: BlackjackFullState,
  playerId: string
): { ok: boolean; extraCost: number; payoutsByPlayer: Map<string, number> } {
  if (state.phase !== 'playing' || state.activePlayerId !== playerId) {
    return { ok: false, extraCost: 0, payoutsByPlayer: new Map() };
  }
  const seat = state.playerSeats[playerId];
  const hand = seat?.hands[state.activeHandIndex];
  if (!seat || !hand || hand.status !== 'playing' || hand.cards.length !== 2) {
    return { ok: false, extraCost: 0, payoutsByPlayer: new Map() };
  }

  const extraCost = hand.bet;
  hand.bet *= 2;
  hand.doubled = true;
  hand.cards.push(drawCard(state));

  const ev = evaluateBlackjackHand(hand.cards);
  hand.status = ev.isBust ? 'bust' : 'stood';

  const pIdx = state.playerOrder.indexOf(playerId);
  const payoutsByPlayer = advanceTurnOrSettle(state, pIdx, state.activeHandIndex + 1);
  return { ok: true, extraCost, payoutsByPlayer };
}

export function applyBlackjackSplit(
  state: BlackjackFullState,
  playerId: string
): { ok: boolean; extraCost: number; payoutsByPlayer: Map<string, number> } {
  if (state.phase !== 'playing' || state.activePlayerId !== playerId) {
    return { ok: false, extraCost: 0, payoutsByPlayer: new Map() };
  }
  const seat = state.playerSeats[playerId];
  if (!seat || seat.hands.length >= 2) {
    return { ok: false, extraCost: 0, payoutsByPlayer: new Map() };
  }
  const hand = seat.hands[state.activeHandIndex];
  if (!hand || hand.status !== 'playing' || hand.cards.length !== 2) {
    return { ok: false, extraCost: 0, payoutsByPlayer: new Map() };
  }
  if (getCardPointValue(hand.cards[0].rank) !== getCardPointValue(hand.cards[1].rank)) {
    return { ok: false, extraCost: 0, payoutsByPlayer: new Map() };
  }

  const extraCost = hand.bet;
  const [c1, c2] = hand.cards;

  const handA: BlackjackHand = {
    id: `h-${state.roundNumber}-${playerId}-0`,
    cards: [c1, drawCard(state)],
    bet: hand.bet,
    status: 'playing',
    isSplit: true,
    doubled: false,
    outcome: null,
    returned: 0,
  };
  const handB: BlackjackHand = {
    id: `h-${state.roundNumber}-${playerId}-1`,
    cards: [c2, drawCard(state)],
    bet: hand.bet,
    status: 'playing',
    isSplit: true,
    doubled: false,
    outcome: null,
    returned: 0,
  };

  if (evaluateBlackjackHand(handA.cards).total === 21) {
    handA.status = 'stood';
  }
  if (evaluateBlackjackHand(handB.cards).total === 21) {
    handB.status = 'stood';
  }

  seat.hands = [handA, handB];

  const pIdx = state.playerOrder.indexOf(playerId);
  const payoutsByPlayer = advanceTurnOrSettle(state, pIdx, 0);
  return { ok: true, extraCost, payoutsByPlayer };
}

export function handleBlackjackPlayerLeave(
  state: BlackjackFullState,
  playerId: string
): { refund: number; payoutsByPlayer: Map<string, number> } {
  const seat = state.playerSeats[playerId];
  if (!seat) {
    return { refund: 0, payoutsByPlayer: new Map() };
  }

  // Refund any un-dealt bet during betting phase
  if (state.phase === 'betting') {
    const refund = seat.pendingBet;
    delete state.playerSeats[playerId];
    return { refund, payoutsByPlayer: new Map() };
  }

  // Auto-stand remaining hands if leaving mid-round so other players never deadlock
  if (state.phase === 'playing') {
    for (const h of seat.hands) {
      if (h.status === 'playing') {
        h.status = 'stood';
      }
    }
    if (state.activePlayerId === playerId) {
      const pIdx = Math.max(0, state.playerOrder.indexOf(playerId));
      const payoutsByPlayer = advanceTurnOrSettle(state, pIdx, 0);
      return { refund: 0, payoutsByPlayer };
    }
  }

  return { refund: 0, payoutsByPlayer: new Map() };
}
