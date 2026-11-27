export interface TavlaMoveOption {
  from: number; // 0..23, or -1 for bar
  to: number; // 0..23, or 24 for bear-off
  die: number;
  hitsBlot: boolean;
}

export interface TavlaSnapshot {
  points: number[];
  bar: [number, number];
  borneOff: [number, number];
  remainingDice: number[];
}

export interface TavlaState {
  // points[0..23]: positive = Seat 0 (White, moves 23 -> 0, home 0..5)
  //                negative = Seat 1 (Dark, moves 0 -> 23, home 18..23)
  points: number[];
  bar: [number, number]; // [seat0Count, seat1Count]
  borneOff: [number, number]; // [seat0Count, seat1Count]
  turn: 0 | 1;
  phase: 'roll' | 'move' | 'finished';
  dice: [number, number] | null;
  remainingDice: number[];
  turnStartSnapshot: TavlaSnapshot | null;
  moveSeq: number;
  rollSeq: number;
  lastMove: {
    seq: number;
    from: number;
    to: number;
    player: 0 | 1;
    hitBlot: boolean;
  } | null;
  notice: string | null;
  winner: 0 | 1 | null;
  winType: 'normal' | 'mars' | null;
}

export function createInitialTavlaState(): TavlaState {
  const points = new Array(24).fill(0);
  // White (Seat 0, positive, moves 23 -> 0)
  points[23] = 2;
  points[12] = 5;
  points[7] = 3;
  points[5] = 5;

  // Dark (Seat 1, negative, moves 0 -> 23)
  points[0] = -2;
  points[11] = -5;
  points[16] = -3;
  points[18] = -5;

  return {
    points,
    bar: [0, 0],
    borneOff: [0, 0],
    turn: 0,
    phase: 'roll',
    dice: null,
    remainingDice: [],
    turnStartSnapshot: null,
    moveSeq: 0,
    rollSeq: 0,
    lastMove: null,
    notice: 'Beyaz zar atarak oyuna başlar.',
    winner: null,
    winType: null,
  };
}

function allInHomeBoard(state: TavlaState, player: 0 | 1): boolean {
  if (state.bar[player] > 0) return false;
  if (player === 0) {
    for (let i = 6; i < 24; i++) {
      if (state.points[i] > 0) return false;
    }
    return true;
  } else {
    for (let i = 0; i < 18; i++) {
      if (state.points[i] < 0) return false;
    }
    return true;
  }
}

function hasCheckerFurtherFromBearOff(state: TavlaState, player: 0 | 1, pointIdx: number): boolean {
  if (player === 0) {
    for (let i = pointIdx + 1; i <= 5; i++) {
      if (state.points[i] > 0) return true;
    }
    return false;
  } else {
    for (let i = pointIdx - 1; i >= 18; i--) {
      if (state.points[i] < 0) return true;
    }
    return false;
  }
}

function isPointOpenFor(points: number[], pointIdx: number, player: 0 | 1): boolean {
  const val = points[pointIdx];
  if (player === 0) return val >= -1;
  return val <= 1;
}

export function getLegalTavlaMoves(state: TavlaState): TavlaMoveOption[] {
  if (state.phase !== 'move' || state.remainingDice.length === 0) return [];
  const player = state.turn;
  const uniqueDice = Array.from(new Set(state.remainingDice));
  const options: TavlaMoveOption[] = [];

  // Must re-enter from bar first
  if (state.bar[player] > 0) {
    for (const die of uniqueDice) {
      const target = player === 0 ? 24 - die : die - 1;
      if (isPointOpenFor(state.points, target, player)) {
        const hitsBlot = player === 0 ? state.points[target] === -1 : state.points[target] === 1;
        options.push({ from: -1, to: target, die, hitsBlot });
      }
    }
    return options;
  }

  const canBearOff = allInHomeBoard(state, player);

  for (let i = 0; i < 24; i++) {
    const hasOwn = player === 0 ? state.points[i] > 0 : state.points[i] < 0;
    if (!hasOwn) continue;

    for (const die of uniqueDice) {
      const target = player === 0 ? i - die : i + die;
      if (target >= 0 && target <= 23) {
        if (isPointOpenFor(state.points, target, player)) {
          const hitsBlot = player === 0 ? state.points[target] === -1 : state.points[target] === 1;
          options.push({ from: i, to: target, die, hitsBlot });
        }
      } else if (canBearOff) {
        const exactDist = player === 0 ? i + 1 : 24 - i;
        if (die === exactDist || (die > exactDist && !hasCheckerFurtherFromBearOff(state, player, i))) {
          options.push({ from: i, to: 24, die, hitsBlot: false });
        }
      }
    }
  }

  return options;
}

export function rollTavlaDice(
  state: TavlaState,
  seatIndex: number,
  allowAnySeat = false
): { state: TavlaState; error?: string } {
  if (state.phase !== 'roll') return { state, error: 'Şu an zar atılamaz.' };
  if (!allowAnySeat && seatIndex !== state.turn) return { state, error: 'Zar sırası sende değil.' };

  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const remainingDice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];

  const next: TavlaState = {
    ...state,
    dice: [d1, d2],
    remainingDice,
    phase: 'move',
    rollSeq: (state.rollSeq ?? 0) + 1,
    turnStartSnapshot: {
      points: [...state.points],
      bar: [state.bar[0], state.bar[1]],
      borneOff: [state.borneOff[0], state.borneOff[1]],
      remainingDice: [...remainingDice],
    },
    notice: d1 === d2 ? `Çift ${d1}-${d2}! 4 hamle hakkı.` : `Zar: ${d1} - ${d2}`,
  };

  // Check if any move is legal
  if (getLegalTavlaMoves(next).length === 0) {
    const nextTurn: 0 | 1 = state.turn === 0 ? 1 : 0;
    return {
      state: {
        ...next,
        turn: nextTurn,
        phase: 'roll',
        remainingDice: [],
        turnStartSnapshot: null,
        notice: `${d1}-${d2} geldi ama oynanacak hamle yok. Sıra geçti!`,
      },
    };
  }

  return { state: next };
}

export function applyTavlaMove(
  state: TavlaState,
  seatIndex: number,
  from: number,
  to: number,
  allowAnySeat = false
): { state: TavlaState; error?: string } {
  if (state.phase !== 'move') return { state, error: 'Önce zar atmalısın.' };
  if (!allowAnySeat && seatIndex !== state.turn) return { state, error: 'Hamle sırası sende değil.' };

  const legal = getLegalTavlaMoves(state);
  const chosen = legal.find((m) => m.from === from && m.to === to);
  if (!chosen) return { state, error: 'Geçersiz tavla hamlesi.' };

  const player = state.turn;
  const opp: 0 | 1 = player === 0 ? 1 : 0;
  const points = [...state.points];
  const bar: [number, number] = [state.bar[0], state.bar[1]];
  const borneOff: [number, number] = [state.borneOff[0], state.borneOff[1]];

  // Remove from origin
  if (from === -1) {
    bar[player] -= 1;
  } else {
    points[from] += player === 0 ? -1 : 1;
  }

  // Place on destination
  if (to === 24) {
    borneOff[player] += 1;
  } else {
    if (chosen.hitsBlot) {
      points[to] = 0;
      bar[opp] += 1;
    }
    points[to] += player === 0 ? 1 : -1;
  }

  // Consume one matching die
  const remainingDice = [...state.remainingDice];
  const dieIdx = remainingDice.indexOf(chosen.die);
  if (dieIdx !== -1) remainingDice.splice(dieIdx, 1);

  const nextSeq = (state.moveSeq ?? 0) + 1;
  const moveRecord = {
    seq: nextSeq,
    from,
    to,
    player,
    hitBlot: chosen.hitsBlot,
  };

  // Check victory
  if (borneOff[player] >= 15) {
    const isMars = borneOff[opp] === 0;
    return {
      state: {
        ...state,
        points,
        bar,
        borneOff,
        remainingDice: [],
        phase: 'finished',
        turnStartSnapshot: null,
        moveSeq: nextSeq,
        lastMove: moveRecord,
        winner: player,
        winType: isMars ? 'mars' : 'normal',
        notice: isMars
          ? `${player === 0 ? 'Beyaz' : 'Koyu'} MARS ile kazandı!`
          : `${player === 0 ? 'Beyaz' : 'Koyu'} oyunu kazandı!`,
      },
    };
  }

  const next: TavlaState = {
    ...state,
    points,
    bar,
    borneOff,
    remainingDice,
    moveSeq: nextSeq,
    lastMove: moveRecord,
    notice: chosen.hitsBlot ? 'Pul kırıldı!' : state.notice,
  };

  // Auto-advance turn if no remaining dice or no more legal moves
  if (remainingDice.length === 0 || getLegalTavlaMoves(next).length === 0) {
    const nextTurn: 0 | 1 = player === 0 ? 1 : 0;
    const noMoreNotice =
      remainingDice.length > 0 ? 'Kalan zar oynanamıyor, sıra geçti.' : null;
    return {
      state: {
        ...next,
        turn: nextTurn,
        phase: 'roll',
        remainingDice: [],
        turnStartSnapshot: null,
        notice:
          noMoreNotice ??
          `${nextTurn === 0 ? 'Beyaz' : 'Koyu'} zar atacak.`,
      },
    };
  }

  return { state: next };
}

export function undoTavlaTurn(
  state: TavlaState,
  seatIndex: number,
  allowAnySeat = false
): { state: TavlaState; error?: string } {
  if (state.phase !== 'move' || !state.turnStartSnapshot) {
    return { state, error: 'Geri alınacak hamle yok.' };
  }
  if (!allowAnySeat && seatIndex !== state.turn) {
    return { state, error: 'Sıra sende değil.' };
  }
  return {
    state: {
      ...state,
      points: [...state.turnStartSnapshot.points],
      bar: [state.turnStartSnapshot.bar[0], state.turnStartSnapshot.bar[1]],
      borneOff: [state.turnStartSnapshot.borneOff[0], state.turnStartSnapshot.borneOff[1]],
      remainingDice: [...state.turnStartSnapshot.remainingDice],
      lastMove: null,
      notice: 'Tur hamleleri geri alındı.',
    },
  };
}
