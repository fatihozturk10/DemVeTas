export interface MangalaSowStep {
  fromPit: number;
  toPit: number;
  remainingInHand: number;
  pitsAfter: number[];
}

export interface MangalaCaptureStep {
  fromPits: number[];
  toStore: number;
  count: number;
  pitsAfter: number[];
}

export interface MangalaMoveTrace {
  moveId: number;
  player: 0 | 1;
  fromPit: number;
  pickedCount: number;
  pickupPits: number[];
  sowSteps: MangalaSowStep[];
  captureStep: MangalaCaptureStep | null;
  sweepStep: MangalaCaptureStep | null;
}

export interface MangalaState {
  // Pits 0..5 = Seat 0 pits (left to right from Seat 0's view)
  // Pit 6 = Seat 0 Hazine (store)
  // Pits 7..12 = Seat 1 pits (right to left on top from Seat 0's view)
  // Pit 13 = Seat 1 Hazine (store)
  pits: number[];
  turn: 0 | 1;
  winner: 0 | 1 | 'draw' | null;
  lastPit: number | null;
  lastLandingPit: number | null;
  lastTrace: MangalaMoveTrace | null;
  notice: string;
  moveCount: number;
}

export function createInitialMangalaState(): MangalaState {
  return {
    pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0],
    turn: 0,
    winner: null,
    lastPit: null,
    lastLandingPit: null,
    lastTrace: null,
    notice: '1. Oyuncu kendi kuyularından birini seçerek başlar.',
    moveCount: 0,
  };
}

export function applyMangalaMove(
  state: MangalaState,
  seatIndex: number,
  pitIndex: number,
  allowAnySeat = false
): { state: MangalaState; error?: string } {
  if (state.winner !== null) return { state, error: 'Oyun sona erdi.' };
  if (!allowAnySeat && seatIndex !== state.turn) {
    return { state, error: 'Hamle sırası sende değil.' };
  }

  const player = state.turn;
  const ownStart = player === 0 ? 0 : 7;
  const ownEnd = player === 0 ? 5 : 12;
  const ownStore = player === 0 ? 6 : 13;
  const oppStore = player === 0 ? 13 : 6;

  if (pitIndex < ownStart || pitIndex > ownEnd) {
    return { state, error: 'Sadece kendi kuyularından taş alabilirsin.' };
  }

  const stones = state.pits[pitIndex];
  if (stones <= 0) {
    return { state, error: 'Bu kuyu boş.' };
  }

  const pits = [...state.pits];
  pits[pitIndex] = 0;
  const pickupPits = [...pits];
  const sowSteps: MangalaSowStep[] = [];
  let idx = pitIndex;

  // Official Turkish Mangala sowing rule:
  // - If pit has 1 stone: move it to next pit counter-clockwise.
  // - If pit has >1 stones: leave 1 stone in the picked pit, distribute remaining counter-clockwise.
  if (stones === 1) {
    idx = (pitIndex + 1) % 14;
    if (idx === oppStore) idx = (idx + 1) % 14;
    pits[idx] += 1;
    sowSteps.push({
      fromPit: pitIndex,
      toPit: idx,
      remainingInHand: 0,
      pitsAfter: [...pits],
    });
  } else {
    // First stone drops back into the origin pit
    pits[pitIndex] = 1;
    let remaining = stones - 1;
    sowSteps.push({
      fromPit: pitIndex,
      toPit: pitIndex,
      remainingInHand: remaining,
      pitsAfter: [...pits],
    });

    let prevPit = pitIndex;
    while (remaining > 0) {
      idx = (idx + 1) % 14;
      if (idx === oppStore) continue;
      pits[idx] += 1;
      remaining -= 1;
      sowSteps.push({
        fromPit: prevPit,
        toPit: idx,
        remainingInHand: remaining,
        pitsAfter: [...pits],
      });
      prevPit = idx;
    }
  }

  const landing = idx;
  let nextTurn: 0 | 1 = player === 0 ? 1 : 0;
  let notice = '';
  let captureStep: MangalaCaptureStep | null = null;
  let sweepStep: MangalaCaptureStep | null = null;

  const isOwnPit = landing >= ownStart && landing <= ownEnd;
  const isOppPit =
    player === 0 ? landing >= 7 && landing <= 12 : landing >= 0 && landing <= 5;

  // Rule 1: Last stone lands in own Hazine -> Extra turn!
  if (landing === ownStore) {
    nextTurn = player;
    notice = 'Son taş hazineye düştü! Tekrar oynama hakkı kazandın.';
  }
  // Rule 2: Last stone lands in opponent pit and makes it EVEN -> Capture all stones there!
  else if (isOppPit && pits[landing] % 2 === 0) {
    const captured = pits[landing];
    pits[ownStore] += captured;
    pits[landing] = 0;
    captureStep = {
      fromPits: [landing],
      toStore: ownStore,
      count: captured,
      pitsAfter: [...pits],
    };
    notice = `Rakip kuyu çiftlendi! ${captured} taş hazineye gitti.`;
  }
  // Rule 3: Last stone lands in own previously empty pit (now 1) & opposite pit is non-empty -> Capture both!
  else if (isOwnPit && pits[landing] === 1) {
    const opposite = 12 - landing;
    if (pits[opposite] > 0) {
      const captured = pits[opposite] + 1;
      pits[ownStore] += captured;
      pits[opposite] = 0;
      pits[landing] = 0;
      captureStep = {
        fromPits: [landing, opposite],
        toStore: ownStore,
        count: captured,
        pitsAfter: [...pits],
      };
      notice = `Boş kuyu tuzağı! Karşı kuyudan ${captured} taş alındı.`;
    }
  }

  // Check end-of-game: if either player's 6 pits are all empty
  const p0Empty = pits.slice(0, 6).every((n) => n === 0);
  const p1Empty = pits.slice(7, 13).every((n) => n === 0);

  let winner: 0 | 1 | 'draw' | null = null;
  if (p0Empty || p1Empty) {
    // Official Turkish Mangala rule: the player who empties their side first sweeps the opponent's remaining stones!
    if (p0Empty) {
      const sweptFrom: number[] = [];
      let sweep = 0;
      for (let i = 7; i <= 12; i++) {
        if (pits[i] > 0) sweptFrom.push(i);
        sweep += pits[i];
        pits[i] = 0;
      }
      pits[6] += sweep;
      if (sweep > 0) {
        sweepStep = {
          fromPits: sweptFrom,
          toStore: 6,
          count: sweep,
          pitsAfter: [...pits],
        };
      }
    } else if (p1Empty) {
      const sweptFrom: number[] = [];
      let sweep = 0;
      for (let i = 0; i <= 5; i++) {
        if (pits[i] > 0) sweptFrom.push(i);
        sweep += pits[i];
        pits[i] = 0;
      }
      pits[13] += sweep;
      if (sweep > 0) {
        sweepStep = {
          fromPits: sweptFrom,
          toStore: 13,
          count: sweep,
          pitsAfter: [...pits],
        };
      }
    }

    if (pits[6] > pits[13]) {
      winner = 0;
      notice = `Oyun bitti! 1. Oyuncu ${pits[6]}–${pits[13]} kazandı.`;
    } else if (pits[13] > pits[6]) {
      winner = 1;
      notice = `Oyun bitti! 2. Oyuncu ${pits[13]}–${pits[6]} kazandı.`;
    } else {
      winner = 'draw';
      notice = 'Oyun bitti! 24–24 Berabere.';
    }
  } else if (!notice) {
    notice = `Sıra ${nextTurn === 0 ? '1. Oyuncu' : '2. Oyuncu'}da.`;
  }

  const nextMoveCount = state.moveCount + 1;

  return {
    state: {
      pits,
      turn: nextTurn,
      winner,
      lastPit: pitIndex,
      lastLandingPit: landing,
      lastTrace: {
        moveId: nextMoveCount,
        player,
        fromPit: pitIndex,
        pickedCount: stones,
        pickupPits,
        sowSteps,
        captureStep,
        sweepStep,
      },
      notice,
      moveCount: nextMoveCount,
    },
  };
}
