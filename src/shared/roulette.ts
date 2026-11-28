export type RouletteColor = 'green' | 'red' | 'black';

export type RouletteBetType =
  | 'straight'
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high'
  | 'dozen1'
  | 'dozen2'
  | 'dozen3'
  | 'col1'
  | 'col2'
  | 'col3';

export interface RouletteBet {
  id: string;
  playerId: string;
  playerName: string;
  betType: RouletteBetType;
  number?: number; // 0..36 when betType === 'straight'
  amount: number;
}

export interface RouletteSavedBet {
  betType: RouletteBetType;
  number?: number;
  amount: number;
}

export interface RoulettePlayerPayout {
  playerId: string;
  playerName: string;
  wagered: number;
  returned: number;
  net: number;
}

export interface RouletteSpinResult {
  spinId: number;
  winningNumber: number;
  color: RouletteColor;
  spunAt: number;
  spunByName: string;
  payouts: RoulettePlayerPayout[];
}

export interface RouletteState {
  spinId: number;
  bets: RouletteBet[];
  previousBetsByPlayer: Record<string, RouletteSavedBet[]>;
  history: number[];
  lastResult: RouletteSpinResult | null;
  spinningUntil: number;
}

// Authentic European Single-Zero Roulette Wheel Sequence (clockwise)
export const ROULETTE_WHEEL_ORDER: number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
  16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

export const ROULETTE_RED_SET = new Set<number>([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export const ROULETTE_CHIP_VALUES = [10, 25, 50, 100, 250] as const;

export const ROULETTE_SPIN_DURATION_MS = 3800;
export const ROULETTE_MAX_BET_PER_PLAYER = 5000;

export function getRouletteColor(n: number): RouletteColor {
  if (n === 0) return 'green';
  return ROULETTE_RED_SET.has(n) ? 'red' : 'black';
}

export function isValidRouletteBetType(v: unknown): v is RouletteBetType {
  return (
    v === 'straight' ||
    v === 'red' ||
    v === 'black' ||
    v === 'even' ||
    v === 'odd' ||
    v === 'low' ||
    v === 'high' ||
    v === 'dozen1' ||
    v === 'dozen2' ||
    v === 'dozen3' ||
    v === 'col1' ||
    v === 'col2' ||
    v === 'col3'
  );
}

/**
 * Total return multiplier including the original stake.
 * e.g. straight pays 35:1 -> returns 36x stake; red/black pays 1:1 -> returns 2x stake.
 */
export function getRouletteReturnMultiplier(betType: RouletteBetType): number {
  switch (betType) {
    case 'straight':
      return 36;
    case 'dozen1':
    case 'dozen2':
    case 'dozen3':
    case 'col1':
    case 'col2':
    case 'col3':
      return 3;
    case 'red':
    case 'black':
    case 'even':
    case 'odd':
    case 'low':
    case 'high':
      return 2;
  }
}

export function doesBetWin(bet: { betType: RouletteBetType; number?: number }, winningNumber: number): boolean {
  if (bet.betType === 'straight') {
    return bet.number === winningNumber;
  }
  if (winningNumber === 0) return false;
  switch (bet.betType) {
    case 'red':
      return ROULETTE_RED_SET.has(winningNumber);
    case 'black':
      return !ROULETTE_RED_SET.has(winningNumber);
    case 'even':
      return winningNumber % 2 === 0;
    case 'odd':
      return winningNumber % 2 === 1;
    case 'low':
      return winningNumber >= 1 && winningNumber <= 18;
    case 'high':
      return winningNumber >= 19 && winningNumber <= 36;
    case 'dozen1':
      return winningNumber >= 1 && winningNumber <= 12;
    case 'dozen2':
      return winningNumber >= 13 && winningNumber <= 24;
    case 'dozen3':
      return winningNumber >= 25 && winningNumber <= 36;
    case 'col1':
      return winningNumber % 3 === 1; // 1, 4, 7, ..., 34 (bottom row)
    case 'col2':
      return winningNumber % 3 === 2; // 2, 5, 8, ..., 35 (middle row)
    case 'col3':
      return winningNumber % 3 === 0; // 3, 6, 9, ..., 36 (top row)
  }
}

export function getRouletteBetKey(betType: RouletteBetType, number?: number): string {
  return betType === 'straight' ? `straight:${number ?? 0}` : betType;
}

export function createInitialRouletteState(): RouletteState {
  return {
    spinId: 0,
    bets: [],
    previousBetsByPlayer: {},
    history: [17, 32, 0, 23, 8, 14],
    lastResult: null,
    spinningUntil: 0,
  };
}

export function resolveRouletteSpin(
  state: RouletteState,
  spunByName: string,
  now = Date.now()
): {
  nextState: RouletteState;
  payoutsByPlayer: Map<string, number>;
  result: RouletteSpinResult;
} {
  const winningNumber = Math.floor(Math.random() * 37);
  const color = getRouletteColor(winningNumber);
  const spinId = state.spinId + 1;

  const perPlayer = new Map<
    string,
    { playerId: string; playerName: string; wagered: number; returned: number }
  >();
  const savedByPlayer: Record<string, RouletteSavedBet[]> = {
    ...state.previousBetsByPlayer,
  };

  // Group current bets per player for saving rebet history
  const groupedCurrent = new Map<string, RouletteSavedBet[]>();
  for (const bet of state.bets) {
    const list = groupedCurrent.get(bet.playerId) ?? [];
    list.push({
      betType: bet.betType,
      number: bet.number,
      amount: bet.amount,
    });
    groupedCurrent.set(bet.playerId, list);

    const entry = perPlayer.get(bet.playerId) ?? {
      playerId: bet.playerId,
      playerName: bet.playerName,
      wagered: 0,
      returned: 0,
    };
    entry.wagered += bet.amount;
    if (doesBetWin(bet, winningNumber)) {
      entry.returned += bet.amount * getRouletteReturnMultiplier(bet.betType);
    }
    perPlayer.set(bet.playerId, entry);
  }

  for (const [pid, list] of groupedCurrent.entries()) {
    savedByPlayer[pid] = list;
  }

  const payouts: RoulettePlayerPayout[] = [];
  const payoutsByPlayer = new Map<string, number>();
  for (const entry of perPlayer.values()) {
    payouts.push({
      playerId: entry.playerId,
      playerName: entry.playerName,
      wagered: entry.wagered,
      returned: entry.returned,
      net: entry.returned - entry.wagered,
    });
    if (entry.returned > 0) {
      payoutsByPlayer.set(entry.playerId, entry.returned);
    }
  }

  const result: RouletteSpinResult = {
    spinId,
    winningNumber,
    color,
    spunAt: now,
    spunByName,
    payouts,
  };

  const nextState: RouletteState = {
    spinId,
    bets: [],
    previousBetsByPlayer: savedByPlayer,
    history: [winningNumber, ...state.history].slice(0, 16),
    lastResult: result,
    spinningUntil: now + ROULETTE_SPIN_DURATION_MS,
  };

  return { nextState, payoutsByPlayer, result };
}
