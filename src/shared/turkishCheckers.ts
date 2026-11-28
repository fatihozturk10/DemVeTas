export type CheckersColor = 'w' | 'b';

export interface TurkishCheckersPiece {
  color: CheckersColor;
  king: boolean;
}

export interface TurkishCheckersMove {
  from: [number, number];
  to: [number, number];
  captured: [number, number] | null;
  promotes: boolean;
  /** Maximum total captures achievable starting from this step */
  captureDepth: number;
}

export interface TurkishCheckersLastMove {
  from: [number, number];
  to: [number, number];
  captured: [number, number] | null;
  color: CheckersColor;
  promoted: boolean;
  seq: number;
}

export interface TurkishCheckersState {
  board: (TurkishCheckersPiece | null)[][];
  turn: CheckersColor;
  /** Non-null while a piece is mid-capture chain */
  chainPos: [number, number] | null;
  /** Direction vector [dr, dc] of the previous jump in the active chain (for Dama 180° restriction) */
  chainLastDir: [number, number] | null;
  /** Total pieces captured by each side */
  capturedCount: { w: number; b: number };
  lastMove: TurkishCheckersLastMove | null;
  moveCount: number;
  quietPlies: number;
  winner: CheckersColor | 'draw' | null;
  endReason: string | null;
  notice: string;
}

const ORTHO_DIRS: [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function cloneBoard(
  board: (TurkishCheckersPiece | null)[][]
): (TurkishCheckersPiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function manDirs(color: CheckersColor): [number, number][] {
  const forward = color === 'w' ? -1 : 1;
  return [
    [forward, 0],
    [0, -1],
    [0, 1],
  ];
}

function isPromotionRank(color: CheckersColor, r: number): boolean {
  return (color === 'w' && r === 0) || (color === 'b' && r === 7);
}

export function createInitialTurkishCheckersState(): TurkishCheckersState {
  const board: (TurkishCheckersPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array<TurkishCheckersPiece | null>(8).fill(null)
  );

  // Black (Seat 1) on rows 1 & 2 (ranks 7 & 6)
  for (let r = 1; r <= 2; r++) {
    for (let c = 0; c < 8; c++) {
      board[r][c] = { color: 'b', king: false };
    }
  }

  // White (Seat 0) on rows 5 & 6 (ranks 3 & 2)
  for (let r = 5; r <= 6; r++) {
    for (let c = 0; c < 8; c++) {
      board[r][c] = { color: 'w', king: false };
    }
  }

  return {
    board,
    turn: 'w',
    chainPos: null,
    chainLastDir: null,
    capturedCount: { w: 0, b: 0 },
    lastMove: null,
    moveCount: 0,
    quietPlies: 0,
    winner: null,
    endReason: null,
    notice: 'Beyaz taşlar oyuna başlar.',
  };
}

interface RawCaptureStep {
  toR: number;
  toC: number;
  capR: number;
  capC: number;
  dir: [number, number];
  promotes: boolean;
}

/**
 * Generates immediate single-jump capture steps for the piece at (r, c).
 * Follows official Turkish Draughts rules:
 * - Men jump orthogonally Forward/Left/Right over an adjacent enemy into the immediate empty square behind it.
 * - Dama (King) slides any empty squares orthogonally in 4 dirs, jumps over 1 enemy, and can land on any empty square behind it.
 * - During a chain, Dama cannot immediately reverse 180° from lastDir.
 */
function getImmediateCapturesForPiece(
  board: (TurkishCheckersPiece | null)[][],
  r: number,
  c: number,
  lastDir: [number, number] | null
): RawCaptureStep[] {
  const piece = board[r][c];
  if (!piece) return [];

  const steps: RawCaptureStep[] = [];
  const enemy: CheckersColor = piece.color === 'w' ? 'b' : 'w';

  if (!piece.king) {
    for (const [dr, dc] of manDirs(piece.color)) {
      const mr = r + dr;
      const mc = c + dc;
      const lr = r + dr * 2;
      const lc = c + dc * 2;
      if (!inBounds(lr, lc)) continue;
      const mid = board[mr][mc];
      if (mid && mid.color === enemy && board[lr][lc] === null) {
        steps.push({
          toR: lr,
          toC: lc,
          capR: mr,
          capC: mc,
          dir: [dr, dc],
          promotes: isPromotionRank(piece.color, lr),
        });
      }
    }
  } else {
    for (const [dr, dc] of ORTHO_DIRS) {
      // Official rule: Dama cannot reverse 180° during a capture chain
      if (lastDir && dr === -lastDir[0] && dc === -lastDir[1]) {
        continue;
      }
      let sr = r + dr;
      let sc = c + dc;
      // Slide across empty squares until hitting a piece
      while (inBounds(sr, sc) && board[sr][sc] === null) {
        sr += dr;
        sc += dc;
      }
      if (!inBounds(sr, sc)) continue;
      const hit = board[sr][sc];
      if (!hit || hit.color !== enemy) continue;

      // Land on any unobstructed empty square behind the captured enemy
      let lr = sr + dr;
      let lc = sc + dc;
      while (inBounds(lr, lc) && board[lr][lc] === null) {
        steps.push({
          toR: lr,
          toC: lc,
          capR: sr,
          capC: sc,
          dir: [dr, dc],
          promotes: false,
        });
        lr += dr;
        lc += dc;
      }
    }
  }

  return steps;
}

/**
 * Recursive DFS returning the maximum number of captures achievable from (r, c) on the given board.
 * Captured pieces are removed immediately upon jump (Turkish Draughts rule).
 */
function maxCaptureDepthFrom(
  board: (TurkishCheckersPiece | null)[][],
  r: number,
  c: number,
  lastDir: [number, number] | null
): number {
  const piece = board[r][c];
  if (!piece) return 0;

  const steps = getImmediateCapturesForPiece(board, r, c, lastDir);
  if (steps.length === 0) return 0;

  let best = 0;
  for (const step of steps) {
    const savedPiece = piece;
    const savedCaptured = board[step.capR][step.capC];
    const promotedPiece: TurkishCheckersPiece = step.promotes
      ? { color: piece.color, king: true }
      : piece;

    // Apply in-place for speed and restore after DFS
    board[r][c] = null;
    board[step.capR][step.capC] = null;
    board[step.toR][step.toC] = promotedPiece;

    const sub = maxCaptureDepthFrom(board, step.toR, step.toC, step.dir);
    const total = 1 + sub;
    if (total > best) best = total;

    // Restore
    board[step.toR][step.toC] = null;
    board[step.capR][step.capC] = savedCaptured;
    board[r][c] = savedPiece;
  }

  return best;
}

function getNonCaptureMovesForPiece(
  board: (TurkishCheckersPiece | null)[][],
  r: number,
  c: number
): TurkishCheckersMove[] {
  const piece = board[r][c];
  if (!piece) return [];

  const moves: TurkishCheckersMove[] = [];
  if (!piece.king) {
    for (const [dr, dc] of manDirs(piece.color)) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc] === null) {
        moves.push({
          from: [r, c],
          to: [nr, nc],
          captured: null,
          promotes: isPromotionRank(piece.color, nr),
          captureDepth: 0,
        });
      }
    }
  } else {
    for (const [dr, dc] of ORTHO_DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc) && board[nr][nc] === null) {
        moves.push({
          from: [r, c],
          to: [nr, nc],
          captured: null,
          promotes: false,
          captureDepth: 0,
        });
        nr += dr;
        nc += dc;
      }
    }
  }
  return moves;
}

/**
 * Returns all strictly legal single-step moves for the active player, enforcing
 * official Turkish Draughts mandatory maximum-capture rules.
 */
export function getLegalTurkishCheckersMoves(
  state: TurkishCheckersState
): TurkishCheckersMove[] {
  if (state.winner) return [];

  const workBoard = cloneBoard(state.board);
  const candidateCoords: [number, number][] = [];

  if (state.chainPos) {
    candidateCoords.push(state.chainPos);
  } else {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (workBoard[r][c]?.color === state.turn) {
          candidateCoords.push([r, c]);
        }
      }
    }
  }

  let globalMaxCapture = 0;
  const captureMoves: TurkishCheckersMove[] = [];

  for (const [r, c] of candidateCoords) {
    const piece = workBoard[r][c];
    if (!piece) continue;
    const initialLastDir = state.chainPos ? state.chainLastDir : null;
    const steps = getImmediateCapturesForPiece(workBoard, r, c, initialLastDir);

    for (const step of steps) {
      const savedCaptured = workBoard[step.capR][step.capC];
      const nextPiece: TurkishCheckersPiece = step.promotes
        ? { color: piece.color, king: true }
        : piece;

      workBoard[r][c] = null;
      workBoard[step.capR][step.capC] = null;
      workBoard[step.toR][step.toC] = nextPiece;

      const depth = 1 + maxCaptureDepthFrom(workBoard, step.toR, step.toC, step.dir);

      workBoard[step.toR][step.toC] = null;
      workBoard[step.capR][step.capC] = savedCaptured;
      workBoard[r][c] = piece;

      if (depth > globalMaxCapture) {
        globalMaxCapture = depth;
      }
      captureMoves.push({
        from: [r, c],
        to: [step.toR, step.toC],
        captured: [step.capR, step.capC],
        promotes: step.promotes,
        captureDepth: depth,
      });
    }
  }

  if (globalMaxCapture > 0) {
    return captureMoves.filter((m) => m.captureDepth === globalMaxCapture);
  }

  // If mid-chain and no further captures exist, no legal moves from chain (should not happen)
  if (state.chainPos) {
    return [];
  }

  const quietMoves: TurkishCheckersMove[] = [];
  for (const [r, c] of candidateCoords) {
    quietMoves.push(...getNonCaptureMovesForPiece(workBoard, r, c));
  }
  return quietMoves;
}

function countPieces(board: (TurkishCheckersPiece | null)[][]): {
  wTotal: number;
  bTotal: number;
  wKings: number;
  bKings: number;
} {
  let wTotal = 0;
  let bTotal = 0;
  let wKings = 0;
  let bKings = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.color === 'w') {
        wTotal++;
        if (p.king) wKings++;
      } else {
        bTotal++;
        if (p.king) bKings++;
      }
    }
  }
  return { wTotal, bTotal, wKings, bKings };
}

export function applyTurkishCheckersMove(
  state: TurkishCheckersState,
  seatIndex: number,
  from: [number, number],
  to: [number, number],
  allowAnySeat = false
): { state: TurkishCheckersState; error?: string } {
  if (state.winner) {
    return { state, error: 'Oyun zaten sona erdi.' };
  }

  const moverColor: CheckersColor = seatIndex === 0 ? 'w' : 'b';
  if (!allowAnySeat && moverColor !== state.turn) {
    return { state, error: 'Hamle sırası rakibinde.' };
  }

  const legalMoves = getLegalTurkishCheckersMoves(state);
  const chosen = legalMoves.find(
    (m) =>
      m.from[0] === from[0] &&
      m.from[1] === from[1] &&
      m.to[0] === to[0] &&
      m.to[1] === to[1]
  );

  if (!chosen) {
    const mustCapture = legalMoves.some((m) => m.captured !== null);
    return {
      state,
      error: mustCapture
        ? 'Türk Damasında en fazla taşı alan zorunlu yeme hamlesi yapılmalıdır.'
        : 'Geçersiz hamle.',
    };
  }

  const nextBoard = cloneBoard(state.board);
  const movingPiece = nextBoard[chosen.from[0]][chosen.from[1]]!;
  const promoted = chosen.promotes && !movingPiece.king;
  const landedPiece: TurkishCheckersPiece = promoted
    ? { color: movingPiece.color, king: true }
    : { ...movingPiece };

  nextBoard[chosen.from[0]][chosen.from[1]] = null;
  if (chosen.captured) {
    nextBoard[chosen.captured[0]][chosen.captured[1]] = null;
  }
  nextBoard[chosen.to[0]][chosen.to[1]] = landedPiece;

  const dr = Math.sign(chosen.to[0] - chosen.from[0]);
  const dc = Math.sign(chosen.to[1] - chosen.from[1]);
  const nextCapturedCount = {
    w: state.capturedCount.w + (chosen.captured && state.turn === 'w' ? 1 : 0),
    b: state.capturedCount.b + (chosen.captured && state.turn === 'b' ? 1 : 0),
  };
  const nextSeq = (state.lastMove?.seq ?? 0) + 1;
  const lastMove: TurkishCheckersLastMove = {
    from: chosen.from,
    to: chosen.to,
    captured: chosen.captured,
    color: state.turn,
    promoted,
    seq: nextSeq,
  };

  // Check if capture chain must continue from the landing square
  if (chosen.captured && chosen.captureDepth > 1) {
    const colorLabel = state.turn === 'w' ? 'Beyaz' : 'Siyah';
    const nextState: TurkishCheckersState = {
      board: nextBoard,
      turn: state.turn,
      chainPos: chosen.to,
      chainLastDir: [dr, dc],
      capturedCount: nextCapturedCount,
      lastMove,
      moveCount: state.moveCount + 1,
      quietPlies: 0,
      winner: null,
      endReason: null,
      notice: promoted
        ? `${colorLabel} Dama oldu ve zincir yeme devam ediyor!`
        : `${colorLabel} taş yemeye devam ediyor (${chosen.captureDepth - 1} hamle kaldı).`,
    };
    return { state: nextState };
  }

  // Turn switches to opponent
  const nextTurn: CheckersColor = state.turn === 'w' ? 'b' : 'w';
  const quietPlies = chosen.captured || promoted ? 0 : state.quietPlies + 1;

  const counts = countPieces(nextBoard);
  let winner: CheckersColor | 'draw' | null = null;
  let endReason: string | null = null;

  if (counts.wTotal === 0) {
    winner = 'b';
    endReason = 'Tüm beyaz taşlar alındı';
  } else if (counts.bTotal === 0) {
    winner = 'w';
    endReason = 'Tüm siyah taşlar alındı';
  } else if (
    counts.wTotal === 1 &&
    counts.bTotal === 1 &&
    counts.wKings === 0 &&
    counts.bKings === 0
  ) {
    // Official Turkish Draughts rule: 1 man vs 1 man is an automatic draw
    winner = 'draw';
    endReason = '1 Taşa 1 Taş · Berabere';
  } else if (quietPlies >= 80) {
    winner = 'draw';
    endReason = '80 hamle taş alınmadı · Berabere';
  }

  const nextState: TurkishCheckersState = {
    board: nextBoard,
    turn: nextTurn,
    chainPos: null,
    chainLastDir: null,
    capturedCount: nextCapturedCount,
    lastMove,
    moveCount: state.moveCount + 1,
    quietPlies,
    winner,
    endReason,
    notice: '',
  };

  if (!winner) {
    const oppMoves = getLegalTurkishCheckersMoves(nextState);
    if (oppMoves.length === 0) {
      nextState.winner = state.turn;
      nextState.endReason = 'Rakibin geçerli hamlesi kalmadı';
    } else {
      const nextColorLabel = nextTurn === 'w' ? 'Beyaz' : 'Siyah';
      const oppMustCapture = oppMoves.some((m) => m.captured !== null);
      if (promoted) {
        nextState.notice = `${state.turn === 'w' ? 'Beyaz' : 'Siyah'} Dama oldu! Sıra ${nextColorLabel}'da.`;
      } else if (oppMustCapture) {
        nextState.notice = `${nextColorLabel} için zorunlu taş yeme var!`;
      } else {
        nextState.notice = `Hamle sırası ${nextColorLabel}'da.`;
      }
    }
  } else {
    nextState.notice = endReason ?? 'Oyun sona erdi.';
  }

  return { state: nextState };
}

export function resignTurkishCheckers(
  state: TurkishCheckersState,
  seatIndex: number
): TurkishCheckersState {
  if (state.winner) return state;
  const winner: CheckersColor = seatIndex === 0 ? 'b' : 'w';
  return {
    ...state,
    chainPos: null,
    chainLastDir: null,
    winner,
    endReason: 'Rakip terk etti',
    notice: 'Rakip oyunu terk etti.',
  };
}
