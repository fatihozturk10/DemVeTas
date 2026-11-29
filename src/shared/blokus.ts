export type BlokusBoardMode = 'auto' | 'duo14' | 'classic20';

export interface BlokusOptions {
  boardMode: BlokusBoardMode;
}

export const DEFAULT_BLOKUS_OPTIONS: BlokusOptions = {
  boardMode: 'auto',
};

export type BlokusColorIndex = 0 | 1 | 2 | 3;

export const BLOKUS_COLOR_META: Record<
  BlokusColorIndex,
  {
    name: string;
    fill: string;
    light: string;
    dark: string;
    border: string;
    glow: string;
    textClass: string;
    bgSoft: string;
  }
> = {
  0: {
    name: 'Mavi',
    fill: '#2563eb',
    light: '#60a5fa',
    dark: '#1d4ed8',
    border: '#93c5fd',
    glow: 'rgba(59, 130, 246, 0.55)',
    textClass: 'text-sky-300',
    bgSoft: 'bg-blue-500/20 border-blue-400/45',
  },
  1: {
    name: 'Sarı',
    fill: '#d97706',
    light: '#fbbf24',
    dark: '#b45309',
    border: '#fde68a',
    glow: 'rgba(245, 158, 11, 0.55)',
    textClass: 'text-amber-300',
    bgSoft: 'bg-amber-500/20 border-amber-400/45',
  },
  2: {
    name: 'Kırmızı',
    fill: '#dc2626',
    light: '#f87171',
    dark: '#991b1b',
    border: '#fca5a5',
    glow: 'rgba(239, 68, 68, 0.55)',
    textClass: 'text-red-300',
    bgSoft: 'bg-red-500/20 border-red-400/45',
  },
  3: {
    name: 'Yeşil',
    fill: '#16a34a',
    light: '#4ade80',
    dark: '#15803d',
    border: '#86efac',
    glow: 'rgba(34, 197, 94, 0.55)',
    textClass: 'text-emerald-300',
    bgSoft: 'bg-emerald-500/20 border-emerald-400/45',
  },
};

export interface BlokusPieceDef {
  id: string;
  size: number;
  cells: ReadonlyArray<readonly [number, number]>; // [row, col]
}

// All 21 official Blokus polyominoes (total = 89 squares)
// Ordered largest (5) -> smallest (1) so players naturally spot big pieces first
export const BLOKUS_PIECES: ReadonlyArray<BlokusPieceDef> = [
  // 12 Pentominoes (5 squares)
  { id: 'F5', size: 5, cells: [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1]] },
  { id: 'I5', size: 5, cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
  { id: 'L5', size: 5, cells: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]] },
  { id: 'N5', size: 5, cells: [[0, 1], [1, 1], [2, 0], [2, 1], [3, 0]] },
  { id: 'P5', size: 5, cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]] },
  { id: 'T5', size: 5, cells: [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]] },
  { id: 'U5', size: 5, cells: [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]] },
  { id: 'V5', size: 5, cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { id: 'W5', size: 5, cells: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]] },
  { id: 'X5', size: 5, cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]] },
  { id: 'Y5', size: 5, cells: [[0, 1], [1, 0], [1, 1], [2, 1], [3, 1]] },
  { id: 'Z5', size: 5, cells: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]] },
  // 5 Tetrominoes (4 squares)
  { id: 'I4', size: 4, cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  { id: 'L4', size: 4, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  { id: 'O4', size: 4, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { id: 'T4', size: 4, cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
  { id: 'Z4', size: 4, cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
  // 2 Trominoes (3 squares)
  { id: 'I3', size: 3, cells: [[0, 0], [0, 1], [0, 2]] },
  { id: 'V3', size: 3, cells: [[0, 0], [1, 0], [1, 1]] },
  // 1 Domino (2 squares)
  { id: 'I2', size: 2, cells: [[0, 0], [0, 1]] },
  // 1 Monomino (1 square)
  { id: 'I1', size: 1, cells: [[0, 0]] },
];

export const BLOKUS_PIECE_MAP: Record<string, BlokusPieceDef> = Object.fromEntries(
  BLOKUS_PIECES.map((p) => [p.id, p])
);

export const ALL_BLOKUS_PIECE_IDS: ReadonlyArray<string> = BLOKUS_PIECES.map((p) => p.id);

export interface BlokusPlayerSlot {
  colorIdx: BlokusColorIndex;
  seatIndex: number; // -1 if AI bot
  isBot: boolean;
  remainingPieces: string[];
  placedSquares: number;
  lastPieceId: string | null;
  passed: boolean;
  bonus: number;
  score: number;
}

export interface BlokusStartMark {
  colorIdx: BlokusColorIndex;
  row: number;
  col: number;
}

export interface BlokusMoveRecord {
  colorIdx: BlokusColorIndex;
  pieceId: string;
  cells: Array<[number, number]>;
}

export interface BlokusState {
  boardSize: 14 | 20;
  board: Array<Array<BlokusColorIndex | null>>;
  startMarks: BlokusStartMark[];
  players: BlokusPlayerSlot[];
  currentTurnIdx: number; // index into state.players
  moveCount: number;
  lastMove: BlokusMoveRecord | null;
  phase: 'playing' | 'finished';
  winnerColorIndices: BlokusColorIndex[];
  log: string[];
  practiceMode: boolean;
}

export interface BlokusTransformedShape {
  cells: Array<[number, number]>; // normalized to minR=0, minC=0
  rows: number;
  cols: number;
  centerR: number; // integer center offset for intuitive cursor anchoring
  centerC: number;
}

export interface BlokusOrientationVariant {
  rotation: 0 | 1 | 2 | 3;
  flipped: boolean;
  shape: BlokusTransformedShape;
}

export function transformBlokusPiece(
  pieceId: string,
  rotation: number,
  flipped: boolean
): BlokusTransformedShape {
  const def = BLOKUS_PIECE_MAP[pieceId];
  if (!def) {
    return { cells: [[0, 0]], rows: 1, cols: 1, centerR: 0, centerC: 0 };
  }

  const rot = ((rotation % 4) + 4) % 4;
  let pts: Array<[number, number]> = def.cells.map(([r, c]) => [r, flipped ? -c : c]);

  for (let i = 0; i < rot; i++) {
    // 90 degrees clockwise: (r, c) -> (c, -r)
    pts = pts.map(([r, c]) => [c, -r]);
  }

  let minR = Infinity;
  let minC = Infinity;
  let maxR = -Infinity;
  let maxC = -Infinity;
  for (const [r, c] of pts) {
    if (r < minR) minR = r;
    if (c < minC) minC = c;
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }

  const normalized: Array<[number, number]> = pts
    .map(([r, c]): [number, number] => [r - minR, c - minC])
    .sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));

  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;

  return {
    cells: normalized,
    rows,
    cols,
    centerR: Math.floor((rows - 1) / 2),
    centerC: Math.floor((cols - 1) / 2),
  };
}

// Precompute unique orientations per piece for ultra-fast move generation & AI
const UNIQUE_ORIENTATIONS_CACHE: Record<string, BlokusOrientationVariant[]> = {};

export function getUniqueOrientations(pieceId: string): BlokusOrientationVariant[] {
  const cached = UNIQUE_ORIENTATIONS_CACHE[pieceId];
  if (cached) return cached;

  const seen = new Set<string>();
  const out: BlokusOrientationVariant[] = [];

  for (const flipped of [false, true]) {
    for (const rotation of [0, 1, 2, 3] as const) {
      const shape = transformBlokusPiece(pieceId, rotation, flipped);
      const key = shape.cells.map(([r, c]) => `${r},${c}`).join(';');
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ rotation, flipped, shape });
      }
    }
  }

  UNIQUE_ORIENTATIONS_CACHE[pieceId] = out;
  return out;
}

export function createInitialBlokusState(
  activeSeats: number[],
  options?: Partial<BlokusOptions>,
  practiceMode = false
): BlokusState {
  const mode: BlokusBoardMode =
    options?.boardMode === 'duo14' || options?.boardMode === 'classic20'
      ? options.boardMode
      : 'auto';

  const uniqueSeats = Array.from(new Set(activeSeats.filter((s) => s >= 0))).sort((a, b) => a - b);

  // Determine board size & player slots:
  // - Practice + duo14/auto -> 14x14 1v1 Blokus Duo (Human Blue vs Bot Red)
  // - Practice + classic20 -> 20x20 4-Color Classic (Human Blue vs 3 Bots)
  // - 2 Humans + auto/duo14 -> 14x14 1v1 Blokus Duo (Blue vs Red)
  // - 2 Humans + classic20 -> 20x20 4-Color (2 Humans + 2 Bots on diagonal corners)
  // - 3 Humans -> 20x20 (3 Human colors — or 4th slot open if auto, or Bot if classic20)
  // - 4 Humans -> 20x20 4-Color Classic
  const useDuo14 =
    mode === 'duo14' && uniqueSeats.length <= 2
      ? true
      : mode === 'classic20'
      ? false
      : practiceMode || uniqueSeats.length <= 2;

  const boardSize: 14 | 20 = useDuo14 ? 14 : 20;
  const board: Array<Array<BlokusColorIndex | null>> = Array.from({ length: boardSize }, () =>
    Array.from({ length: boardSize }, () => null)
  );

  const makeSlot = (colorIdx: BlokusColorIndex, seatIndex: number, isBot: boolean): BlokusPlayerSlot => ({
    colorIdx,
    seatIndex,
    isBot,
    remainingPieces: [...ALL_BLOKUS_PIECE_IDS],
    placedSquares: 0,
    lastPieceId: null,
    passed: false,
    bonus: 0,
    score: 0,
  });

  let players: BlokusPlayerSlot[] = [];
  let startMarks: BlokusStartMark[] = [];

  if (useDuo14) {
    const s0 = uniqueSeats[0] ?? 0;
    const s1 = practiceMode ? -1 : uniqueSeats[1] ?? 1;
    players = [makeSlot(0, s0, false), makeSlot(2, s1, practiceMode)];
    startMarks = [
      { colorIdx: 0, row: 4, col: 4 },
      { colorIdx: 2, row: 9, col: 9 },
    ];
  } else {
    const cornerMarks: BlokusStartMark[] = [
      { colorIdx: 0, row: 0, col: 0 },
      { colorIdx: 1, row: 0, col: 19 },
      { colorIdx: 2, row: 19, col: 19 },
      { colorIdx: 3, row: 19, col: 0 },
    ];

    if (practiceMode) {
      const s0 = uniqueSeats[0] ?? 0;
      players = [
        makeSlot(0, s0, false),
        makeSlot(1, -1, true),
        makeSlot(2, -1, true),
        makeSlot(3, -1, true),
      ];
      startMarks = cornerMarks;
    } else if (uniqueSeats.length === 2) {
      // 2 humans on 20x20 -> place humans on opposite diagonal corners + 2 cafe bots
      players = [
        makeSlot(0, uniqueSeats[0], false),
        makeSlot(1, -1, true),
        makeSlot(2, uniqueSeats[1], false),
        makeSlot(3, -1, true),
      ];
      startMarks = cornerMarks;
    } else if (uniqueSeats.length === 3) {
      // 3 humans on 20x20 -> 3 colors (pure PvP) unless classic20 explicitly fills 4th with Bot
      if (mode === 'classic20') {
        players = [
          makeSlot(0, uniqueSeats[0], false),
          makeSlot(1, uniqueSeats[1], false),
          makeSlot(2, uniqueSeats[2], false),
          makeSlot(3, -1, true),
        ];
        startMarks = cornerMarks;
      } else {
        players = [
          makeSlot(0, uniqueSeats[0], false),
          makeSlot(1, uniqueSeats[1], false),
          makeSlot(2, uniqueSeats[2], false),
        ];
        startMarks = cornerMarks.slice(0, 3);
      }
    } else {
      players = [
        makeSlot(0, uniqueSeats[0] ?? 0, false),
        makeSlot(1, uniqueSeats[1] ?? 1, false),
        makeSlot(2, uniqueSeats[2] ?? 2, false),
        makeSlot(3, uniqueSeats[3] ?? 3, false),
      ];
      startMarks = cornerMarks;
    }
  }

  return {
    boardSize,
    board,
    startMarks,
    players,
    currentTurnIdx: 0,
    moveCount: 0,
    lastMove: null,
    phase: 'playing',
    winnerColorIndices: [],
    log: [
      useDuo14
        ? 'Blokus Düello (14×14) başladı! İlk parçanı renkli yıldız işareti üzerine yerleştir.'
        : 'Blokus Klasik (20×20) başladı! İlk parçanı kendi köşenden başlat.',
    ],
    practiceMode,
  };
}

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const DIAG_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

/**
 * Returns every empty board square where `colorIdx` is legally allowed to touch diagonally
 * (or the designated start square on the color's very first move).
 */
export function getValidCornerAnchors(
  state: BlokusState,
  colorIdx: BlokusColorIndex
): Array<[number, number]> {
  const player = state.players.find((p) => p.colorIdx === colorIdx);
  if (!player || player.passed || player.remainingPieces.length === 0) return [];

  if (player.placedSquares === 0) {
    const mark = state.startMarks.find((m) => m.colorIdx === colorIdx);
    if (!mark) return [];
    if (state.board[mark.row][mark.col] === null) {
      return [[mark.row, mark.col]];
    }
    return [];
  }

  const N = state.boardSize;
  const anchors: Array<[number, number]> = [];

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (state.board[r][c] !== null) continue;

      let touchesDiag = false;
      for (const [dr, dc] of DIAG_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N && state.board[nr][nc] === colorIdx) {
          touchesDiag = true;
          break;
        }
      }
      if (!touchesDiag) continue;

      let touchesOrtho = false;
      for (const [dr, dc] of ORTHO_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N && state.board[nr][nc] === colorIdx) {
          touchesOrtho = true;
          break;
        }
      }
      if (!touchesOrtho) {
        anchors.push([r, c]);
      }
    }
  }

  return anchors;
}

/**
 * Validates placing a piece anchored so its visual center (shape.centerR, shape.centerC)
 * lands on (anchorRow, anchorCol).
 */
export function validateBlokusPlacement(
  state: BlokusState,
  colorIdx: BlokusColorIndex,
  pieceId: string,
  rotation: number,
  flipped: boolean,
  anchorRow: number,
  anchorCol: number
): { valid: boolean; reason?: string; cells: Array<[number, number]> } {
  const player = state.players.find((p) => p.colorIdx === colorIdx);
  const shape = transformBlokusPiece(pieceId, rotation, flipped);
  const topR = anchorRow - shape.centerR;
  const topC = anchorCol - shape.centerC;
  const cells: Array<[number, number]> = shape.cells.map(([dr, dc]) => [topR + dr, topC + dc]);

  if (!player) {
    return { valid: false, reason: 'Geçersiz oyuncu rengi.', cells };
  }
  if (!player.remainingPieces.includes(pieceId)) {
    return { valid: false, reason: 'Bu parça zaten kullanıldı.', cells };
  }

  const N = state.boardSize;
  for (const [r, c] of cells) {
    if (r < 0 || r >= N || c < 0 || c >= N) {
      return { valid: false, reason: 'Parça tahtanın dışına taşıyor.', cells };
    }
    if (state.board[r][c] !== null) {
      return { valid: false, reason: 'Dolu karelerin üzerine konulamaz.', cells };
    }
  }

  // First move rule: must cover the color's starting mark
  if (player.placedSquares === 0) {
    const mark = state.startMarks.find((m) => m.colorIdx === colorIdx);
    if (!mark) {
      return { valid: false, reason: 'Başlangıç noktası bulunamadı.', cells };
    }
    const coversMark = cells.some(([r, c]) => r === mark.row && c === mark.col);
    if (!coversMark) {
      return {
        valid: false,
        reason:
          state.boardSize === 14
            ? 'İlk parça renkli başlangıç yıldızını kaplamalı!'
            : 'İlk parça kendi köşe kareni kaplamalı!',
        cells,
      };
    }
    return { valid: true, cells };
  }

  // Subsequent moves: must touch own color diagonally, must NEVER touch own color orthogonally
  let hasCornerTouch = false;
  for (const [r, c] of cells) {
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < N && nc >= 0 && nc < N && state.board[nr][nc] === colorIdx) {
        return { valid: false, reason: 'Kendi rengine kenardan değemez!', cells };
      }
    }
    if (!hasCornerTouch) {
      for (const [dr, dc] of DIAG_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N && state.board[nr][nc] === colorIdx) {
          hasCornerTouch = true;
          break;
        }
      }
    }
  }

  if (!hasCornerTouch) {
    return { valid: false, reason: 'Kendi rengine en az bir köşeden bağlanmalı!', cells };
  }

  return { valid: true, cells };
}

export interface BlokusCandidateMove {
  pieceId: string;
  rotation: 0 | 1 | 2 | 3;
  flipped: boolean;
  anchorRow: number;
  anchorCol: number;
  cells: Array<[number, number]>;
}

/**
 * Checks quickly whether `colorIdx` has at least one legal move left.
 */
export function hasAnyValidBlokusMove(state: BlokusState, colorIdx: BlokusColorIndex): boolean {
  const player = state.players.find((p) => p.colorIdx === colorIdx);
  if (!player || player.remainingPieces.length === 0) return false;

  const anchors = getValidCornerAnchors(state, colorIdx);
  if (anchors.length === 0) return false;

  // Test smallest pieces first for instant early-exit when checking existence!
  const sortedSmallFirst = [...player.remainingPieces].sort(
    (a, b) => (BLOKUS_PIECE_MAP[a]?.size ?? 5) - (BLOKUS_PIECE_MAP[b]?.size ?? 5)
  );

  for (const pieceId of sortedSmallFirst) {
    const variants = getUniqueOrientations(pieceId);
    for (const [ar, ac] of anchors) {
      for (const v of variants) {
        for (const [cr, cc] of v.shape.cells) {
          // Align cell (cr, cc) of shape to anchor (ar, ac)
          const topR = ar - cr;
          const topC = ac - cc;
          const anchorRow = topR + v.shape.centerR;
          const anchorCol = topC + v.shape.centerC;
          const res = validateBlokusPlacement(
            state,
            colorIdx,
            pieceId,
            v.rotation,
            v.flipped,
            anchorRow,
            anchorCol
          );
          if (res.valid) return true;
        }
      }
    }
  }

  return false;
}

/**
 * Strategic Bot AI & Player Hint Engine:
 * Prioritizes placing larger pieces early, expanding toward the board center,
 * opening new own diagonal corners, and blocking enemy diagonal corners.
 */
export function findSmartBlokusMove(
  state: BlokusState,
  colorIdx: BlokusColorIndex
): BlokusCandidateMove | null {
  const player = state.players.find((p) => p.colorIdx === colorIdx);
  if (!player || player.remainingPieces.length === 0) return null;

  const anchors = getValidCornerAnchors(state, colorIdx);
  if (anchors.length === 0) return null;

  const N = state.boardSize;
  const mid = (N - 1) / 2;

  // Collect enemy anchor squares so the AI loves stepping onto opponent expansion points
  const enemyAnchors = new Set<string>();
  for (const other of state.players) {
    if (other.colorIdx === colorIdx || other.passed) continue;
    for (const [er, ec] of getValidCornerAnchors(state, other.colorIdx)) {
      enemyAnchors.add(`${er},${ec}`);
    }
  }

  // Evaluate largest remaining pieces first (keep search crisp & fast < 20ms)
  const piecesLargeFirst = [...player.remainingPieces].sort(
    (a, b) => (BLOKUS_PIECE_MAP[b]?.size ?? 0) - (BLOKUS_PIECE_MAP[a]?.size ?? 0)
  );

  let bestMove: BlokusCandidateMove | null = null;
  let bestScore = -Infinity;
  const tested = new Set<string>();

  for (const pieceId of piecesLargeFirst) {
    const pieceSize = BLOKUS_PIECE_MAP[pieceId]?.size ?? 1;
    // Once we already found a strong 5-piece move, skip scanning tiny 1-2 piece moves unless needed
    if (bestMove && bestMove.cells.length >= 5 && pieceSize <= 2) {
      break;
    }

    const variants = getUniqueOrientations(pieceId);
    for (const [ar, ac] of anchors) {
      for (const v of variants) {
        for (const [cr, cc] of v.shape.cells) {
          const topR = ar - cr;
          const topC = ac - cc;
          const anchorRow = topR + v.shape.centerR;
          const anchorCol = topC + v.shape.centerC;
          const dedupKey = `${pieceId}|${v.rotation}|${v.flipped ? 1 : 0}|${anchorRow}|${anchorCol}`;
          if (tested.has(dedupKey)) continue;
          tested.add(dedupKey);

          const res = validateBlokusPlacement(
            state,
            colorIdx,
            pieceId,
            v.rotation,
            v.flipped,
            anchorRow,
            anchorCol
          );
          if (!res.valid) continue;

          // Score candidate move
          let score = pieceSize * 20;

          // Small bonus for keeping I1 for the very last move (+5 official endgame bonus)
          if (pieceId === 'I1' && player.remainingPieces.length > 1) {
            score -= 14;
          }

          let centerBonus = 0;
          let blockBonus = 0;
          const cellSet = new Set<string>(res.cells.map(([r, c]) => `${r},${c}`));
          const newCorners = new Set<string>();

          for (const [r, c] of res.cells) {
            const distFromCenter = Math.abs(r - mid) + Math.abs(c - mid);
            centerBonus += Math.max(0, N - distFromCenter) * 0.45;
            if (enemyAnchors.has(`${r},${c}`)) {
              blockBonus += 7.5;
            }
            // Count freshly opened diagonal corners
            for (const [dr, dc] of DIAG_DIRS) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr < 0 || nr >= N || nc < 0 || nc >= N) continue;
              if (state.board[nr][nc] !== null) continue;
              const k = `${nr},${nc}`;
              if (cellSet.has(k) || newCorners.has(k)) continue;
              let orthoBlocked = false;
              for (const [odr, odc] of ORTHO_DIRS) {
                const or = nr + odr;
                const oc = nc + odc;
                if (or < 0 || or >= N || oc < 0 || oc >= N) continue;
                if (state.board[or][oc] === colorIdx || cellSet.has(`${or},${oc}`)) {
                  orthoBlocked = true;
                  break;
                }
              }
              if (!orthoBlocked) newCorners.add(k);
            }
          }

          score += centerBonus + blockBonus + newCorners.size * 3.2 + Math.random() * 1.4;

          if (score > bestScore) {
            bestScore = score;
            bestMove = {
              pieceId,
              rotation: v.rotation,
              flipped: v.flipped,
              anchorRow,
              anchorCol,
              cells: res.cells,
            };
          }
        }
      }
    }
  }

  return bestMove;
}

function finalizeBlokusScores(state: BlokusState): void {
  let maxScore = -Infinity;
  for (const p of state.players) {
    let bonus = 0;
    if (p.remainingPieces.length === 0) {
      bonus += 15;
      if (p.lastPieceId === 'I1') {
        bonus += 5;
      }
    }
    p.bonus = bonus;
    p.score = p.placedSquares + bonus;
    if (p.score > maxScore) maxScore = p.score;
  }

  state.phase = 'finished';
  state.winnerColorIndices = state.players
    .filter((p) => p.score === maxScore)
    .map((p) => p.colorIdx);

  const winNames = state.winnerColorIndices.map((c) => BLOKUS_COLOR_META[c].name).join(' & ');
  state.log = [
    ...state.log.slice(-24),
    `Oyun bitti! Kazanan: ${winNames} (${maxScore} puan).`,
  ];
}

function advanceBlokusTurn(state: BlokusState): void {
  const count = state.players.length;
  for (let step = 1; step <= count; step++) {
    const nextIdx = (state.currentTurnIdx + step) % count;
    const candidate = state.players[nextIdx];
    if (candidate.passed) continue;

    if (candidate.remainingPieces.length === 0) {
      candidate.passed = true;
      continue;
    }

    if (!hasAnyValidBlokusMove(state, candidate.colorIdx)) {
      candidate.passed = true;
      state.log = [
        ...state.log.slice(-24),
        `${BLOKUS_COLOR_META[candidate.colorIdx].name} için geçerli hamle kalmadı (Otomatik Pas).`,
      ];
      continue;
    }

    state.currentTurnIdx = nextIdx;
    return;
  }

  // Everyone is done or passed -> finish game!
  finalizeBlokusScores(state);
}

export function applyBlokusAction(
  prevState: BlokusState,
  seatIndex: number,
  action: Record<string, unknown>,
  allowAny = false
): { state: BlokusState; error?: string; finishedNow?: boolean } {
  if (prevState.phase === 'finished') {
    return { state: prevState, error: 'Oyun sona erdi.' };
  }

  const currentSlot = prevState.players[prevState.currentTurnIdx];
  if (!currentSlot) {
    return { state: prevState, error: 'Geçersiz sıra.' };
  }

  if (!allowAny && !currentSlot.isBot && currentSlot.seatIndex !== seatIndex) {
    return { state: prevState, error: 'Henüz sıra sende değil.' };
  }

  // Deep clone cleanly
  const next: BlokusState = {
    ...prevState,
    board: prevState.board.map((row) => [...row]),
    players: prevState.players.map((p) => ({
      ...p,
      remainingPieces: [...p.remainingPieces],
    })),
    log: [...prevState.log],
  };
  const slot = next.players[next.currentTurnIdx];

  if (action.kind === 'pass') {
    slot.passed = true;
    next.log = [
      ...next.log.slice(-24),
      `${BLOKUS_COLOR_META[slot.colorIdx].name} pas geçti.`,
    ];
    advanceBlokusTurn(next);
    return { state: next, finishedNow: next.phase === 'finished' };
  }

  if (action.kind !== 'place') {
    return { state: prevState, error: 'Geçersiz Blokus hamlesi.' };
  }

  const pieceId = typeof action.pieceId === 'string' ? action.pieceId : '';
  const rotation = typeof action.rotation === 'number' ? Math.round(action.rotation) : 0;
  const flipped = Boolean(action.flipped);
  const anchorRow = typeof action.anchorRow === 'number' ? Math.round(action.anchorRow) : -1;
  const anchorCol = typeof action.anchorCol === 'number' ? Math.round(action.anchorCol) : -1;

  const check = validateBlokusPlacement(
    next,
    slot.colorIdx,
    pieceId,
    rotation,
    flipped,
    anchorRow,
    anchorCol
  );
  if (!check.valid) {
    return { state: prevState, error: check.reason ?? 'Bu parça buraya yerleştirilemez.' };
  }

  // Commit piece onto board
  for (const [r, c] of check.cells) {
    next.board[r][c] = slot.colorIdx;
  }

  slot.remainingPieces = slot.remainingPieces.filter((id) => id !== pieceId);
  slot.placedSquares += check.cells.length;
  slot.lastPieceId = pieceId;

  // Live score preview (placed squares + immediate finish bonus if tray cleared!)
  let bonus = 0;
  if (slot.remainingPieces.length === 0) {
    bonus += 15;
    if (pieceId === 'I1') bonus += 5;
    slot.passed = true;
  }
  slot.bonus = bonus;
  slot.score = slot.placedSquares + bonus;

  next.moveCount += 1;
  next.lastMove = {
    colorIdx: slot.colorIdx,
    pieceId,
    cells: check.cells,
  };

  const colorName = BLOKUS_COLOR_META[slot.colorIdx].name;
  next.log = [
    ...next.log.slice(-24),
    slot.remainingPieces.length === 0
      ? `${colorName} son parçasını da yerleştirdi! (+${bonus} bonus)`
      : `${colorName} ${check.cells.length}'li parça yerleştirdi (${slot.score} puan).`,
  ];

  advanceBlokusTurn(next);
  return { state: next, finishedNow: next.phase === 'finished' };
}
