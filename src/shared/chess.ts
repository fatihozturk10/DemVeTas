export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

export interface ChessMove {
  from: [number, number];
  to: [number, number];
  promotion?: ChessPieceType;
}

export interface ChessMoveRecord {
  from: [number, number];
  to: [number, number];
  piece: ChessPiece;
  captured?: ChessPiece;
  notation: string;
}

export interface ChessState {
  board: (ChessPiece | null)[][]; // [row][col], row 0 = Black back rank (rank 8), row 7 = White back rank (rank 1)
  turn: ChessColor;
  castling: {
    wK: boolean;
    wQ: boolean;
    bK: boolean;
    bQ: boolean;
  };
  enPassant: [number, number] | null;
  halfMoveClock: number;
  history: ChessMoveRecord[];
  capturedByWhite: ChessPieceType[];
  capturedByBlack: ChessPieceType[];
  inCheck: ChessColor | null;
  winner: ChessColor | 'draw' | null;
  endReason: string | null;
  lastMove: { from: [number, number]; to: [number, number] } | null;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PIECE_NAMES_TR: Record<ChessPieceType, string> = {
  p: '',
  n: 'A',
  b: 'F',
  r: 'K',
  q: 'V',
  k: 'Ş',
};

export function createInitialChessState(): ChessState {
  const backRank: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () => Array(8).fill(null));

  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }

  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    halfMoveClock: 0,
    history: [],
    capturedByWhite: [],
    capturedByBlack: [],
    inCheck: null,
    winner: null,
    endReason: null,
    lastMove: null,
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function cloneBoard(board: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function isSquareAttacked(
  board: (ChessPiece | null)[][],
  targetR: number,
  targetC: number,
  byColor: ChessColor
): boolean {
  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const r = targetR + pawnDir;
    const c = targetC + dc;
    if (inBounds(r, c)) {
      const p = board[r][c];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const r = targetR + dr;
    const c = targetC + dc;
    if (inBounds(r, c)) {
      const p = board[r][c];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = targetR + dr;
      const c = targetC + dc;
      if (inBounds(r, c)) {
        const p = board[r][c];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Sliding attacks: Rook / Queen
  const ortho = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of ortho) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Sliding attacks: Bishop / Queen
  const diag = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diag) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

function findKing(board: (ChessPiece | null)[][], color: ChessColor): [number, number] | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') return [r, c];
    }
  }
  return null;
}

function isKingInCheck(board: (ChessPiece | null)[][], color: ChessColor): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  const opp: ChessColor = color === 'w' ? 'b' : 'w';
  return isSquareAttacked(board, king[0], king[1], opp);
}

function getPseudoLegalMovesForSquare(state: ChessState, r: number, c: number): [number, number][] {
  const piece = state.board[r][c];
  if (!piece) return [];
  const moves: [number, number][] = [];
  const opp: ChessColor = piece.color === 'w' ? 'b' : 'w';

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    // Forward 1
    if (inBounds(r + dir, c) && !state.board[r + dir][c]) {
      moves.push([r + dir, c]);
      // Forward 2
      if (r === startRow && !state.board[r + dir * 2][c]) {
        moves.push([r + dir * 2, c]);
      }
    }
    // Captures & en passant
    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = state.board[nr][nc];
      if (target && target.color === opp) {
        moves.push([nr, nc]);
      } else if (state.enPassant && state.enPassant[0] === nr && state.enPassant[1] === nc) {
        moves.push([nr, nc]);
      }
    }
  } else if (piece.type === 'n') {
    const offsets = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    for (const [dr, dc] of offsets) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && state.board[nr][nc]?.color !== piece.color) {
        moves.push([nr, nc]);
      }
    }
  } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
    const dirs: [number, number][] = [];
    if (piece.type === 'b' || piece.type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    if (piece.type === 'r' || piece.type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    }
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = state.board[nr][nc];
        if (!target) {
          moves.push([nr, nc]);
        } else {
          if (target.color === opp) moves.push([nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && state.board[nr][nc]?.color !== piece.color) {
          moves.push([nr, nc]);
        }
      }
    }
    // Castling
    if (!isKingInCheck(state.board, piece.color)) {
      const homeRow = piece.color === 'w' ? 7 : 0;
      if (r === homeRow && c === 4) {
        const canK = piece.color === 'w' ? state.castling.wK : state.castling.bK;
        const canQ = piece.color === 'w' ? state.castling.wQ : state.castling.bQ;
        if (
          canK &&
          !state.board[homeRow][5] &&
          !state.board[homeRow][6] &&
          state.board[homeRow][7]?.type === 'r' &&
          state.board[homeRow][7]?.color === piece.color &&
          !isSquareAttacked(state.board, homeRow, 5, opp) &&
          !isSquareAttacked(state.board, homeRow, 6, opp)
        ) {
          moves.push([homeRow, 6]);
        }
        if (
          canQ &&
          !state.board[homeRow][3] &&
          !state.board[homeRow][2] &&
          !state.board[homeRow][1] &&
          state.board[homeRow][0]?.type === 'r' &&
          state.board[homeRow][0]?.color === piece.color &&
          !isSquareAttacked(state.board, homeRow, 3, opp) &&
          !isSquareAttacked(state.board, homeRow, 2, opp)
        ) {
          moves.push([homeRow, 2]);
        }
      }
    }
  }

  return moves;
}

export function getLegalChessMoves(state: ChessState, r: number, c: number): [number, number][] {
  if (state.winner) return [];
  const piece = state.board[r][c];
  if (!piece || piece.color !== state.turn) return [];

  const pseudo = getPseudoLegalMovesForSquare(state, r, c);
  const legal: [number, number][] = [];

  for (const [tr, tc] of pseudo) {
    const nextBoard = cloneBoard(state.board);
    // En passant capture simulation
    if (
      piece.type === 'p' &&
      state.enPassant &&
      tr === state.enPassant[0] &&
      tc === state.enPassant[1]
    ) {
      nextBoard[r][tc] = null;
    }
    nextBoard[tr][tc] = { ...piece };
    nextBoard[r][c] = null;
    // Castling rook move simulation
    if (piece.type === 'k' && Math.abs(tc - c) === 2) {
      if (tc === 6) {
        nextBoard[r][5] = nextBoard[r][7];
        nextBoard[r][7] = null;
      } else if (tc === 2) {
        nextBoard[r][3] = nextBoard[r][0];
        nextBoard[r][0] = null;
      }
    }
    if (!isKingInCheck(nextBoard, piece.color)) {
      legal.push([tr, tc]);
    }
  }

  return legal;
}

function hasAnyLegalMoves(state: ChessState, color: ChessColor): boolean {
  const probeState: ChessState = { ...state, turn: color };
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (probeState.board[r][c]?.color === color) {
        if (getLegalChessMoves(probeState, r, c).length > 0) return true;
      }
    }
  }
  return false;
}

export function applyChessMove(
  state: ChessState,
  seatIndex: number,
  move: ChessMove,
  allowAnySeat = false
): { state: ChessState; error?: string } {
  if (state.winner) return { state, error: 'Oyun sona erdi.' };
  const playerColor: ChessColor = seatIndex === 0 ? 'w' : 'b';
  if (!allowAnySeat && state.turn !== playerColor) {
    return { state, error: 'Hamle sırası sende değil.' };
  }

  const [fr, fc] = move.from;
  const [tr, tc] = move.to;
  if (!inBounds(fr, fc) || !inBounds(tr, tc)) {
    return { state, error: 'Geçersiz kare.' };
  }

  const legal = getLegalChessMoves(state, fr, fc);
  if (!legal.some(([lr, lc]) => lr === tr && lc === tc)) {
    return { state, error: 'Bu hamle kurallara uygun değil.' };
  }

  const nextBoard = cloneBoard(state.board);
  const piece = nextBoard[fr][fc]!;
  let captured = nextBoard[tr][tc] ?? undefined;
  let isCastling = false;
  let castlingNotation = '';

  // En passant capture
  if (
    piece.type === 'p' &&
    state.enPassant &&
    tr === state.enPassant[0] &&
    tc === state.enPassant[1]
  ) {
    captured = nextBoard[fr][tc] ?? undefined;
    nextBoard[fr][tc] = null;
  }

  // Move piece
  let finalPiece: ChessPiece = { ...piece };
  let promotedTo: ChessPieceType | null = null;
  if (piece.type === 'p' && (tr === 0 || tr === 7)) {
    promotedTo = move.promotion && ['q', 'r', 'b', 'n'].includes(move.promotion) ? move.promotion : 'q';
    finalPiece = { color: piece.color, type: promotedTo };
  }
  nextBoard[tr][tc] = finalPiece;
  nextBoard[fr][fc] = null;

  // Castling rook shift
  if (piece.type === 'k' && Math.abs(tc - fc) === 2) {
    isCastling = true;
    if (tc === 6) {
      nextBoard[fr][5] = nextBoard[fr][7];
      nextBoard[fr][7] = null;
      castlingNotation = '0-0';
    } else if (tc === 2) {
      nextBoard[fr][3] = nextBoard[fr][0];
      nextBoard[fr][0] = null;
      castlingNotation = '0-0-0';
    }
  }

  // Update castling rights
  const castling = { ...state.castling };
  if (piece.type === 'k') {
    if (piece.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (fr === 7 && fc === 0) castling.wQ = false;
  if (fr === 7 && fc === 7) castling.wK = false;
  if (fr === 0 && fc === 0) castling.bQ = false;
  if (fr === 0 && fc === 7) castling.bK = false;
  if (tr === 7 && tc === 0) castling.wQ = false;
  if (tr === 7 && tc === 7) castling.wK = false;
  if (tr === 0 && tc === 0) castling.bQ = false;
  if (tr === 0 && tc === 7) castling.bK = false;

  // En passant target
  const enPassant: [number, number] | null =
    piece.type === 'p' && Math.abs(tr - fr) === 2 ? [(fr + tr) / 2, fc] : null;

  const capturedByWhite = [...state.capturedByWhite];
  const capturedByBlack = [...state.capturedByBlack];
  if (captured) {
    if (piece.color === 'w') capturedByWhite.push(captured.type);
    else capturedByBlack.push(captured.type);
  }

  const nextTurn: ChessColor = state.turn === 'w' ? 'b' : 'w';
  const nextInCheck = isKingInCheck(nextBoard, nextTurn) ? nextTurn : null;

  let notation = isCastling
    ? castlingNotation
    : `${PIECE_NAMES_TR[piece.type]}${piece.type === 'p' && captured ? FILES[fc] : ''}${
        captured ? 'x' : ''
      }${FILES[tc]}${8 - tr}${promotedTo ? '=' + PIECE_NAMES_TR[promotedTo] : ''}`;

  const nextHalfMove = piece.type === 'p' || captured ? 0 : state.halfMoveClock + 1;

  const provisional: ChessState = {
    board: nextBoard,
    turn: nextTurn,
    castling,
    enPassant,
    halfMoveClock: nextHalfMove,
    history: state.history,
    capturedByWhite,
    capturedByBlack,
    inCheck: nextInCheck,
    winner: null,
    endReason: null,
    lastMove: { from: [fr, fc], to: [tr, tc] },
  };

  const oppHasMoves = hasAnyLegalMoves(provisional, nextTurn);
  if (!oppHasMoves) {
    if (nextInCheck) {
      provisional.winner = state.turn;
      provisional.endReason = 'Şah Mat!';
      notation += '#';
    } else {
      provisional.winner = 'draw';
      provisional.endReason = 'Pat (Berabere)';
    }
  } else if (nextInCheck) {
    notation += '+';
  } else if (nextHalfMove >= 100) {
    provisional.winner = 'draw';
    provisional.endReason = '50 Hamle Kuralı (Berabere)';
  }

  provisional.history = [
    ...state.history,
    {
      from: [fr, fc],
      to: [tr, tc],
      piece,
      captured,
      notation,
    },
  ];

  return { state: provisional };
}

export function resignChess(state: ChessState, seatIndex: number): ChessState {
  if (state.winner) return state;
  const winner: ChessColor = seatIndex === 0 ? 'b' : 'w';
  return {
    ...state,
    winner,
    endReason: seatIndex === 0 ? 'Beyaz terk etti' : 'Siyah terk etti',
  };
}
