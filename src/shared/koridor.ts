export const KORIDOR_SIZE = 9;
export const KORIDOR_WALL_GRID = 8;

export type KoridorGoalSide = 'top' | 'bottom' | 'left' | 'right';
export type KoridorWallOrientation = 'h' | 'v';

export interface KoridorWall {
  orientation: KoridorWallOrientation;
  r: number; // 0..7
  c: number; // 0..7
  owner: number; // seat index
}

export interface KoridorPawn {
  seat: number;
  row: number; // 0..8
  col: number; // 0..8
  goalSide: KoridorGoalSide;
  wallsLeft: number;
}

export type KoridorLastAction =
  | { type: 'move'; seat: number; from: [number, number]; to: [number, number] }
  | { type: 'wall'; seat: number; wall: KoridorWall };

export interface KoridorState {
  activeSeats: number[];
  pawns: Record<number, KoridorPawn>;
  walls: KoridorWall[];
  turn: number; // seat index
  winner: number | null; // seat index
  moveCount: number;
  lastAction: KoridorLastAction | null;
  notice: string;
}

const SEAT_LABELS: Record<number, string> = {
  0: 'Güney (Sarı)',
  1: 'Doğu (Yeşil)',
  2: 'Kuzey (Kırmızı)',
  3: 'Batı (Mavi)',
};

export function getKoridorSeatLabel(seat: number): string {
  return SEAT_LABELS[seat] ?? `Oyuncu ${seat + 1}`;
}

export function createInitialKoridorState(activeSeatsInput: number[]): KoridorState {
  const unique = Array.from(new Set(activeSeatsInput)).sort((a, b) => a - b);
  const activeSeats = unique.length >= 2 ? unique.slice(0, 4) : [0, 1];
  const playerCount = activeSeats.length;
  const wallsPerPlayer = playerCount === 2 ? 10 : playerCount === 3 ? 6 : 5;

  const pawns: Record<number, KoridorPawn> = {};

  if (playerCount === 2) {
    // Classic 1v1 head-to-head: South vs North
    pawns[activeSeats[0]] = {
      seat: activeSeats[0],
      row: 8,
      col: 4,
      goalSide: 'top',
      wallsLeft: wallsPerPlayer,
    };
    pawns[activeSeats[1]] = {
      seat: activeSeats[1],
      row: 0,
      col: 4,
      goalSide: 'bottom',
      wallsLeft: wallsPerPlayer,
    };
  } else {
    // 3 or 4 players assigned to cardinal sides
    const setups: Array<{ row: number; col: number; goalSide: KoridorGoalSide }> = [
      { row: 8, col: 4, goalSide: 'top' }, // South -> Top
      { row: 4, col: 8, goalSide: 'left' }, // East -> Left
      { row: 0, col: 4, goalSide: 'bottom' }, // North -> Bottom
      { row: 4, col: 0, goalSide: 'right' }, // West -> Right
    ];
    activeSeats.forEach((seat, idx) => {
      const cfg = setups[idx % setups.length];
      pawns[seat] = {
        seat,
        row: cfg.row,
        col: cfg.col,
        goalSide: cfg.goalSide,
        wallsLeft: wallsPerPlayer,
      };
    });
  }

  const firstSeat = activeSeats[0];
  return {
    activeSeats,
    pawns,
    walls: [],
    turn: firstSeat,
    winner: null,
    moveCount: 0,
    lastAction: null,
    notice: `Oyun başladı · Sıra ${getKoridorSeatLabel(firstSeat)} oyuncusunda.`,
  };
}

/**
 * Checks whether a wall blocks direct orthogonal movement between adjacent cells (r1,c1) and (r2,c2).
 */
export function isBlockedByWall(
  walls: KoridorWall[],
  r1: number,
  c1: number,
  r2: number,
  c2: number
): boolean {
  const dr = r2 - r1;
  const dc = c2 - c1;
  if (Math.abs(dr) + Math.abs(dc) !== 1) return true;

  if (dr === 1) {
    // Moving south: crossed horizontal edge at row r1, col c1
    return walls.some((w) => w.orientation === 'h' && w.r === r1 && (w.c === c1 || w.c === c1 - 1));
  }
  if (dr === -1) {
    // Moving north: crossed horizontal edge at row r2, col c1
    return walls.some((w) => w.orientation === 'h' && w.r === r2 && (w.c === c1 || w.c === c1 - 1));
  }
  if (dc === 1) {
    // Moving east: crossed vertical edge at col c1, row r1
    return walls.some((w) => w.orientation === 'v' && w.c === c1 && (w.r === r1 || w.r === r1 - 1));
  }
  // Moving west: crossed vertical edge at col c2, row r1
  return walls.some((w) => w.orientation === 'v' && w.c === c2 && (w.r === r1 || w.r === r1 - 1));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < KORIDOR_SIZE && c >= 0 && c < KORIDOR_SIZE;
}

function hasPawnAt(state: KoridorState, r: number, c: number, ignoreSeat?: number): boolean {
  for (const seat of state.activeSeats) {
    if (seat === ignoreSeat) continue;
    const p = state.pawns[seat];
    if (p && p.row === r && p.col === c) return true;
  }
  return false;
}

/**
 * Computes all legal pawn destination squares for `seat`, including official
 * Quoridor straight jumps and diagonal side-steps around blocked opponents.
 */
export function getLegalKoridorMoves(state: KoridorState, seat: number): Array<[number, number]> {
  const pawn = state.pawns[seat];
  if (!pawn) return [];

  const moves: Array<[number, number]> = [];
  const seen = new Set<string>();
  const addMove = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (!seen.has(key)) {
      seen.add(key);
      moves.push([r, c]);
    }
  };

  const dirs: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const [dr, dc] of dirs) {
    const nr = pawn.row + dr;
    const nc = pawn.col + dc;
    if (!inBounds(nr, nc)) continue;
    if (isBlockedByWall(state.walls, pawn.row, pawn.col, nr, nc)) continue;

    if (!hasPawnAt(state, nr, nc, seat)) {
      addMove(nr, nc);
      continue;
    }

    // Adjacent square holds another pawn: attempt straight jump first
    const jr = nr + dr;
    const jc = nc + dc;
    const canStraightJump =
      inBounds(jr, jc) &&
      !isBlockedByWall(state.walls, nr, nc, jr, jc) &&
      !hasPawnAt(state, jr, jc, seat);

    if (canStraightJump) {
      addMove(jr, jc);
    } else {
      // Blocked behind the adjacent pawn (wall, edge, or another pawn): allow diagonal side-steps
      const perpDirs: Array<[number, number]> =
        dr !== 0
          ? [
              [0, -1],
              [0, 1],
            ]
          : [
              [-1, 0],
              [1, 0],
            ];
      for (const [pr, pc] of perpDirs) {
        const sr = nr + pr;
        const sc = nc + pc;
        if (
          inBounds(sr, sc) &&
          !isBlockedByWall(state.walls, nr, nc, sr, sc) &&
          !hasPawnAt(state, sr, sc, seat)
        ) {
          addMove(sr, sc);
        }
      }
    }
  }

  return moves;
}

function reachedGoal(row: number, col: number, goalSide: KoridorGoalSide): boolean {
  if (goalSide === 'top') return row === 0;
  if (goalSide === 'bottom') return row === KORIDOR_SIZE - 1;
  if (goalSide === 'left') return col === 0;
  return col === KORIDOR_SIZE - 1;
}

/**
 * BFS check confirming a pawn still has at least one unblocked path to its goal edge.
 */
export function hasPathToGoal(walls: KoridorWall[], pawn: KoridorPawn): boolean {
  const visited = new Uint8Array(KORIDOR_SIZE * KORIDOR_SIZE);
  const queueR: number[] = [pawn.row];
  const queueC: number[] = [pawn.col];
  visited[pawn.row * KORIDOR_SIZE + pawn.col] = 1;

  let head = 0;
  const dirs: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (head < queueR.length) {
    const r = queueR[head];
    const c = queueC[head];
    head++;

    if (reachedGoal(r, c, pawn.goalSide)) return true;

    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const idx = nr * KORIDOR_SIZE + nc;
      if (visited[idx]) continue;
      if (isBlockedByWall(walls, r, c, nr, nc)) continue;
      visited[idx] = 1;
      queueR.push(nr);
      queueC.push(nc);
    }
  }

  return false;
}

export function validateKoridorWall(
  state: KoridorState,
  seat: number,
  orientation: KoridorWallOrientation,
  r: number,
  c: number
): { ok: boolean; error?: string } {
  const pawn = state.pawns[seat];
  if (!pawn) return { ok: false, error: 'Geçersiz oyuncu.' };
  if (pawn.wallsLeft <= 0) {
    return { ok: false, error: 'Koyacak duvarın kalmadı.' };
  }
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= KORIDOR_WALL_GRID || c < 0 || c >= KORIDOR_WALL_GRID) {
    return { ok: false, error: 'Duvar tahta sınırları dışında.' };
  }

  // Check overlap & center-peg crossing
  for (const w of state.walls) {
    if (w.r === r && w.c === c) {
      return { ok: false, error: 'Bu kesişimde zaten bir duvar var.' };
    }
    if (orientation === 'h' && w.orientation === 'h' && w.r === r && Math.abs(w.c - c) === 1) {
      return { ok: false, error: 'Duvarlar üst üste binemez.' };
    }
    if (orientation === 'v' && w.orientation === 'v' && w.c === c && Math.abs(w.r - r) === 1) {
      return { ok: false, error: 'Duvarlar üst üste binemez.' };
    }
  }

  // Ensure every player still has at least one open path to their goal side
  const nextWalls: KoridorWall[] = [...state.walls, { orientation, r, c, owner: seat }];
  for (const activeSeat of state.activeSeats) {
    const p = state.pawns[activeSeat];
    if (p && !hasPathToGoal(nextWalls, p)) {
      return { ok: false, error: 'Bu duvar bir oyuncunun çıkış yolunu tamamen kapatıyor!' };
    }
  }

  return { ok: true };
}

export function applyKoridorAction(
  state: KoridorState,
  seat: number,
  action: Record<string, unknown>,
  allowAnySeat = false
): { state: KoridorState; error?: string } {
  if (state.winner !== null) {
    return { state, error: 'Oyun sona erdi.' };
  }

  const actingSeat = allowAnySeat ? state.turn : seat;
  if (actingSeat !== state.turn) {
    return { state, error: 'Sıra sende değil.' };
  }

  const pawn = state.pawns[actingSeat];
  if (!pawn) {
    return { state, error: 'Bu masada aktif oyuncu değilsin.' };
  }

  const kind = action.kind;
  const turnIdx = state.activeSeats.indexOf(actingSeat);
  const nextTurn = state.activeSeats[(turnIdx + 1) % state.activeSeats.length];

  if (kind === 'move') {
    const row = Number(action.row);
    const col = Number(action.col);
    const legal = getLegalKoridorMoves(state, actingSeat);
    const isLegal = legal.some(([lr, lc]) => lr === row && lc === col);
    if (!isLegal) {
      return { state, error: 'Piyonu bu kareye ilerletemezsin.' };
    }

    const updatedPawn: KoridorPawn = { ...pawn, row, col };
    const nextPawns: Record<number, KoridorPawn> = {
      ...state.pawns,
      [actingSeat]: updatedPawn,
    };

    const won = reachedGoal(row, col, pawn.goalSide);
    return {
      state: {
        ...state,
        pawns: nextPawns,
        turn: won ? actingSeat : nextTurn,
        winner: won ? actingSeat : null,
        moveCount: state.moveCount + 1,
        lastAction: {
          type: 'move',
          seat: actingSeat,
          from: [pawn.row, pawn.col],
          to: [row, col],
        },
        notice: won
          ? `${getKoridorSeatLabel(actingSeat)} karşı kenara ulaştı ve kazandı!`
          : `Sıra ${getKoridorSeatLabel(nextTurn)} oyuncusunda.`,
      },
    };
  }

  if (kind === 'wall') {
    const orientation = action.orientation === 'h' || action.orientation === 'v' ? action.orientation : null;
    const r = Number(action.r);
    const c = Number(action.c);
    if (!orientation) {
      return { state, error: 'Geçersiz duvar yönü.' };
    }

    const check = validateKoridorWall(state, actingSeat, orientation, r, c);
    if (!check.ok) {
      return { state, error: check.error };
    }

    const wall: KoridorWall = { orientation, r, c, owner: actingSeat };
    const nextPawns: Record<number, KoridorPawn> = {
      ...state.pawns,
      [actingSeat]: { ...pawn, wallsLeft: pawn.wallsLeft - 1 },
    };

    return {
      state: {
        ...state,
        pawns: nextPawns,
        walls: [...state.walls, wall],
        turn: nextTurn,
        moveCount: state.moveCount + 1,
        lastAction: { type: 'wall', seat: actingSeat, wall },
        notice: `${getKoridorSeatLabel(actingSeat)} duvar koydu · Sıra ${getKoridorSeatLabel(nextTurn)} oyuncusunda.`,
      },
    };
  }

  return { state, error: 'Geçersiz hamle.' };
}
