export type ReversiCell = 0 | 1 | null; // 0 = Black (Seat 0), 1 = White (Seat 1)

export interface ReversiMoveHint {
  row: number;
  col: number;
  flips: [number, number][];
}

export interface ReversiState {
  board: ReversiCell[][]; // 8x8
  turn: 0 | 1;
  counts: [number, number]; // [blackCount, whiteCount]
  lastMove: [number, number] | null;
  flippedCells: [number, number][];
  winner: 0 | 1 | 'draw' | null;
  notice: string;
  moveCount: number;
}

const DIRECTIONS: [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export function createInitialReversiState(): ReversiState {
  const board: ReversiCell[][] = Array.from({ length: 8 }, () =>
    Array<ReversiCell>(8).fill(null)
  );
  board[3][3] = 1;
  board[3][4] = 0;
  board[4][3] = 0;
  board[4][4] = 1;

  return {
    board,
    turn: 0,
    counts: [2, 2],
    lastMove: null,
    flippedCells: [],
    winner: null,
    notice: 'Siyah ilk hamleyi yapar.',
    moveCount: 0,
  };
}

function getFlipsForMove(
  board: ReversiCell[][],
  row: number,
  col: number,
  player: 0 | 1
): [number, number][] {
  if (row < 0 || row >= 8 || col < 0 || col >= 8 || board[row][col] !== null) {
    return [];
  }
  const opp: 0 | 1 = player === 0 ? 1 : 0;
  const allFlips: [number, number][] = [];

  for (const [dr, dc] of DIRECTIONS) {
    const line: [number, number][] = [];
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r][c] === opp) {
      line.push([r, c]);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && r >= 0 && r < 8 && c >= 0 && c < 8 && board[r][c] === player) {
      allFlips.push(...line);
    }
  }

  return allFlips;
}

export function getLegalReversiMoves(
  board: ReversiCell[][],
  player: 0 | 1
): ReversiMoveHint[] {
  const moves: ReversiMoveHint[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] !== null) continue;
      const flips = getFlipsForMove(board, r, c, player);
      if (flips.length > 0) {
        moves.push({ row: r, col: c, flips });
      }
    }
  }
  return moves;
}

function countDiscs(board: ReversiCell[][]): [number, number] {
  let black = 0;
  let white = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === 0) black++;
      else if (board[r][c] === 1) white++;
    }
  }
  return [black, white];
}

export function applyReversiMove(
  state: ReversiState,
  seatIndex: number,
  row: number,
  col: number,
  allowAnySeat = false
): { state: ReversiState; error?: string } {
  if (state.winner !== null) return { state, error: 'Oyun sona erdi.' };
  if (!allowAnySeat && seatIndex !== state.turn) {
    return { state, error: 'Hamle sırası sende değil.' };
  }

  const player = state.turn;
  const flips = getFlipsForMove(state.board, row, col, player);
  if (flips.length === 0) {
    return { state, error: 'Bu kareye geçerli hamle yapılamaz.' };
  }

  const nextBoard = state.board.map((r) => [...r]);
  nextBoard[row][col] = player;
  for (const [fr, fc] of flips) {
    nextBoard[fr][fc] = player;
  }

  const counts = countDiscs(nextBoard);
  const opp: 0 | 1 = player === 0 ? 1 : 0;
  const oppMoves = getLegalReversiMoves(nextBoard, opp);
  const ownMoves = getLegalReversiMoves(nextBoard, player);

  let nextTurn: 0 | 1 = opp;
  let winner: 0 | 1 | 'draw' | null = null;
  let notice = '';

  if (oppMoves.length > 0) {
    nextTurn = opp;
    notice = `${flips.length} taş çevrildi. Sıra ${opp === 0 ? 'Siyah' : 'Beyaz'}ta.`;
  } else if (ownMoves.length > 0) {
    nextTurn = player;
    notice = `${opp === 0 ? 'Siyah' : 'Beyaz'} için hamle yok, sıra tekrar ${
      player === 0 ? 'Siyah' : 'Beyaz'
    }ta!`;
  } else {
    if (counts[0] > counts[1]) {
      winner = 0;
      notice = `Oyun bitti! Siyah ${counts[0]}–${counts[1]} kazandı.`;
    } else if (counts[1] > counts[0]) {
      winner = 1;
      notice = `Oyun bitti! Beyaz ${counts[1]}–${counts[0]} kazandı.`;
    } else {
      winner = 'draw';
      notice = `Oyun bitti! ${counts[0]}–${counts[1]} Berabere.`;
    }
  }

  return {
    state: {
      board: nextBoard,
      turn: nextTurn,
      counts,
      lastMove: [row, col],
      flippedCells: flips,
      winner,
      notice,
      moveCount: state.moveCount + 1,
    },
  };
}
