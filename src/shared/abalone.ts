export type AbaloneLayout = 'classic' | 'belgian' | 'german';

export interface AbaloneOptions {
  layout: AbaloneLayout;
}

export const DEFAULT_ABALONE_OPTIONS: AbaloneOptions = {
  layout: 'classic',
};

export const ABALONE_LAYOUT_LABELS: Record<AbaloneLayout, string> = {
  classic: 'Klasik Düzen',
  belgian: 'Belçika Papatyası',
  german: 'Alman Papatyası',
};

// 0 = Black (Obsidian, Seat 0), 1 = White (Ivory, Seat 1)
export type AbaloneColor = 0 | 1;

export type AbaloneCellKey = string; // `${q},${r}`

export interface HexCoord {
  q: number;
  r: number;
}

export interface HexDir {
  id: number;
  label: string;
  dq: number;
  dr: number;
  angleDeg: number;
}

// 6 axial directions for flat-row hex grid: x = q + r/2, y = r * sqrt(3)/2
export const ABALONE_DIRS: ReadonlyArray<HexDir> = [
  { id: 0, label: 'Doğu', dq: 1, dr: 0, angleDeg: 0 },
  { id: 1, label: 'Güneydoğu', dq: 0, dr: 1, angleDeg: 60 },
  { id: 2, label: 'Güneybatı', dq: -1, dr: 1, angleDeg: 120 },
  { id: 3, label: 'Batı', dq: -1, dr: 0, angleDeg: 180 },
  { id: 4, label: 'Kuzeybatı', dq: 0, dr: -1, angleDeg: 240 },
  { id: 5, label: 'Kuzeydoğu', dq: 1, dr: -1, angleDeg: 300 },
];

export const ABALONE_RADIUS = 4;
export const ABALONE_WIN_CAPTURES = 6;

export function hexKey(q: number, r: number): AbaloneCellKey {
  return `${q},${r}`;
}

export function parseHexKey(key: AbaloneCellKey): HexCoord {
  const [qs, rs] = key.split(',');
  return { q: Number(qs), r: Number(rs) };
}

export function isValidHex(q: number, r: number): boolean {
  return (
    Math.abs(q) <= ABALONE_RADIUS &&
    Math.abs(r) <= ABALONE_RADIUS &&
    Math.abs(q + r) <= ABALONE_RADIUS
  );
}

export function hexDistanceFromCenter(q: number, r: number): number {
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}

// All 61 board coordinates ordered top-to-bottom (r: -4..4), left-to-right (q)
export const ABALONE_CELLS: ReadonlyArray<HexCoord> = (() => {
  const cells: HexCoord[] = [];
  for (let r = -ABALONE_RADIUS; r <= ABALONE_RADIUS; r++) {
    const qMin = Math.max(-ABALONE_RADIUS, -ABALONE_RADIUS - r);
    const qMax = Math.min(ABALONE_RADIUS, ABALONE_RADIUS - r);
    for (let q = qMin; q <= qMax; q++) {
      cells.push({ q, r });
    }
  }
  return cells;
})();

export interface AbaloneMove {
  marbles: AbaloneCellKey[]; // 1..3 selected friendly marbles
  dir: number; // 0..5 index into ABALONE_DIRS
}

export interface AbaloneLastMove {
  color: AbaloneColor;
  from: AbaloneCellKey[];
  to: AbaloneCellKey[];
  pushedFrom: AbaloneCellKey[];
  pushedTo: AbaloneCellKey[];
  ejected: AbaloneCellKey | null;
  isSumito: boolean;
}

export interface AbaloneState {
  layout: AbaloneLayout;
  board: Record<AbaloneCellKey, AbaloneColor>; // sparse map of occupied cells
  turn: AbaloneColor;
  capturedBy: [number, number]; // [capturedByBlack (white ejected), capturedByWhite (black ejected)]
  moveCount: number;
  lastMove: AbaloneLastMove | null;
  phase: 'playing' | 'finished';
  winner: AbaloneColor | null;
  winReason: string | null;
  log: string[];
  practiceMode: boolean;
  botColor: AbaloneColor | null; // 1 in practiceMode (human plays Black, bot plays White)
}

function addFlower(
  board: Record<AbaloneCellKey, AbaloneColor>,
  cq: number,
  cr: number,
  color: AbaloneColor
) {
  if (isValidHex(cq, cr)) {
    board[hexKey(cq, cr)] = color;
  }
  for (const d of ABALONE_DIRS) {
    const nq = cq + d.dq;
    const nr = cr + d.dr;
    if (isValidHex(nq, nr)) {
      board[hexKey(nq, nr)] = color;
    }
  }
}

export function createInitialAbaloneState(
  options?: Partial<AbaloneOptions>,
  practiceMode = false
): AbaloneState {
  const layout: AbaloneLayout =
    options?.layout === 'belgian' || options?.layout === 'german'
      ? options.layout
      : 'classic';

  const board: Record<AbaloneCellKey, AbaloneColor> = {};

  if (layout === 'belgian') {
    // Official Belgian Daisy: 2 White flowers (NW, SE) & 2 Black flowers (NE, SW)
    addFlower(board, 0, -3, 1);
    addFlower(board, 0, 3, 1);
    addFlower(board, 3, -3, 0);
    addFlower(board, -3, 3, 0);
  } else if (layout === 'german') {
    // Official German Daisy: 4 inward flowers (14 vs 14)
    addFlower(board, -1, -2, 1);
    addFlower(board, 1, 2, 1);
    addFlower(board, 2, -2, 0);
    addFlower(board, -2, 2, 0);
  } else {
    // Classic Standard Abalone setup (14 Black bottom, 14 White top)
    // White (top): r = -4 (all 5), r = -3 (all 6), r = -2 (q = 0, 1, 2)
    for (let q = 0; q <= 4; q++) board[hexKey(q, -4)] = 1;
    for (let q = -1; q <= 4; q++) board[hexKey(q, -3)] = 1;
    for (let q = 0; q <= 2; q++) board[hexKey(q, -2)] = 1;

    // Black (bottom): r = 4 (all 5), r = 3 (all 6), r = 2 (q = -2, -1, 0)
    for (let q = -4; q <= 0; q++) board[hexKey(q, 4)] = 0;
    for (let q = -4; q <= 1; q++) board[hexKey(q, 3)] = 0;
    for (let q = -2; q <= 0; q++) board[hexKey(q, 2)] = 0;
  }

  return {
    layout,
    board,
    turn: 0,
    capturedBy: [0, 0],
    moveCount: 0,
    lastMove: null,
    phase: 'playing',
    winner: null,
    winReason: null,
    log: [
      `Abalone (${ABALONE_LAYOUT_LABELS[layout]}) başladı! 6 rakip bilyeyi tahtadan dışarı iten kazanır.`,
    ],
    practiceMode,
    botColor: practiceMode ? 1 : null,
  };
}

/**
 * Checks whether 1..3 selected keys belong to `color` and form a contiguous straight line.
 * Returns normalized coordinates sorted along their axis (if >= 2) and axis direction index (0, 1, or 2).
 */
export function validateSelectionGroup(
  board: Record<AbaloneCellKey, AbaloneColor>,
  color: AbaloneColor,
  marbleKeys: AbaloneCellKey[]
): {
  valid: boolean;
  coords: HexCoord[];
  axisDir: number | null; // 0 (E/W), 1 (SE/NW), 2 (SW/NE), or null for single marble
} {
  const unique = Array.from(new Set(marbleKeys));
  if (unique.length < 1 || unique.length > 3) {
    return { valid: false, coords: [], axisDir: null };
  }

  const coords: HexCoord[] = [];
  for (const k of unique) {
    if (board[k] !== color) {
      return { valid: false, coords: [], axisDir: null };
    }
    const c = parseHexKey(k);
    if (!isValidHex(c.q, c.r)) {
      return { valid: false, coords: [], axisDir: null };
    }
    coords.push(c);
  }

  if (coords.length === 1) {
    return { valid: true, coords, axisDir: null };
  }

  // Test the 3 canonical axes: dir 0 (1,0), dir 1 (0,1), dir 2 (-1,1)
  for (let axis = 0; axis < 3; axis++) {
    const d = ABALONE_DIRS[axis];
    // Sort by projection onto axis vector
    const sorted = [...coords].sort((a, b) => {
      const pa = a.q * d.dq + a.r * d.dr;
      const pb = b.q * d.dq + b.r * d.dr;
      return pa - pb;
    });

    let contiguous = true;
    for (let i = 1; i < sorted.length; i++) {
      if (
        sorted[i].q - sorted[i - 1].q !== d.dq ||
        sorted[i].r - sorted[i - 1].r !== d.dr
      ) {
        contiguous = false;
        break;
      }
    }
    if (contiguous) {
      return { valid: true, coords: sorted, axisDir: axis };
    }
  }

  return { valid: false, coords: [], axisDir: null };
}

export interface AbaloneMoveValidation {
  valid: boolean;
  reason?: string;
  isInline: boolean;
  isSumito: boolean;
  ejectsEnemy: boolean;
  from: AbaloneCellKey[];
  to: AbaloneCellKey[];
  pushedFrom: AbaloneCellKey[];
  pushedTo: AbaloneCellKey[];
  ejected: AbaloneCellKey | null;
}

export function validateAbaloneMove(
  board: Record<AbaloneCellKey, AbaloneColor>,
  color: AbaloneColor,
  marbleKeys: AbaloneCellKey[],
  dirIdx: number
): AbaloneMoveValidation {
  const fail = (reason: string): AbaloneMoveValidation => ({
    valid: false,
    reason,
    isInline: false,
    isSumito: false,
    ejectsEnemy: false,
    from: [],
    to: [],
    pushedFrom: [],
    pushedTo: [],
    ejected: null,
  });

  if (!Number.isInteger(dirIdx) || dirIdx < 0 || dirIdx > 5) {
    return fail('Geçersiz yön.');
  }

  const group = validateSelectionGroup(board, color, marbleKeys);
  if (!group.valid) {
    return fail('Aynı çizgide bitişik 1, 2 veya 3 kendi bilyeni seçmelisin.');
  }

  const d = ABALONE_DIRS[dirIdx];
  const opp: AbaloneColor = color === 0 ? 1 : 0;
  const count = group.coords.length;
  const isInline = count === 1 || group.axisDir === dirIdx % 3;

  // Broadside move (2 or 3 marbles moving sideways)
  if (!isInline) {
    const from: AbaloneCellKey[] = [];
    const to: AbaloneCellKey[] = [];
    for (const c of group.coords) {
      const nq = c.q + d.dq;
      const nr = c.r + d.dr;
      if (!isValidHex(nq, nr)) {
        return fail('Bilyeler tahtanın dışına çıkamaz.');
      }
      const nk = hexKey(nq, nr);
      if (board[nk] !== undefined) {
        return fail('Yanal (yanlama) hamle sadece boş karelere yapılabilir.');
      }
      from.push(hexKey(c.q, c.r));
      to.push(nk);
    }
    return {
      valid: true,
      isInline: false,
      isSumito: false,
      ejectsEnemy: false,
      from,
      to,
      pushedFrom: [],
      pushedTo: [],
      ejected: null,
    };
  }

  // In-line move: find the leading marble in direction `d`
  // group.coords is sorted along axis `dirIdx % 3` (which is dir 0, 1, or 2).
  // If dirIdx < 3, leading marble is the last element; if dirIdx >= 3, leading marble is index 0.
  const ordered = dirIdx < 3 ? [...group.coords] : [...group.coords].reverse();
  const front = ordered[ordered.length - 1];
  const from = ordered.map((c) => hexKey(c.q, c.r));
  const to = ordered.map((c) => hexKey(c.q + d.dq, c.r + d.dr));

  const fq = front.q + d.dq;
  const fr = front.r + d.dr;
  if (!isValidHex(fq, fr)) {
    return fail('Kendi bilyeni tahtanın dışına itemezsin.');
  }

  const frontKey = hexKey(fq, fr);
  const frontOcc = board[frontKey];

  // Empty ahead -> simple inline slide
  if (frontOcc === undefined) {
    return {
      valid: true,
      isInline: true,
      isSumito: false,
      ejectsEnemy: false,
      from,
      to,
      pushedFrom: [],
      pushedTo: [],
      ejected: null,
    };
  }

  // Blocked by own marble
  if (frontOcc === color) {
    return fail('Önünde kendi bilyen var.');
  }

  // Opponent marble ahead -> Sumito check!
  if (count < 2) {
    return fail('Tek bilye ile rakip bilye itilemez (en az 2v1 gerekir).');
  }

  const enemyChain: HexCoord[] = [];
  let cq = fq;
  let cr = fr;
  while (isValidHex(cq, cr) && board[hexKey(cq, cr)] === opp) {
    enemyChain.push({ q: cq, r: cr });
    if (enemyChain.length >= count) {
      return fail('Sumito için sayıca üstün olmalısın (2v1, 3v1 veya 3v2).');
    }
    cq += d.dq;
    cr += d.dr;
  }

  // Now (cq, cr) is the cell right behind the opponent chain
  const offBoard = !isValidHex(cq, cr);
  if (!offBoard && board[hexKey(cq, cr)] !== undefined) {
    return fail('Rakip bilyelerin arkası dolu olduğu için itilemiyor.');
  }

  const pushedFrom = enemyChain.map((c) => hexKey(c.q, c.r));
  const pushedTo: AbaloneCellKey[] = [];
  let ejected: AbaloneCellKey | null = null;

  for (const ec of enemyChain) {
    const nq = ec.q + d.dq;
    const nr = ec.r + d.dr;
    if (isValidHex(nq, nr)) {
      pushedTo.push(hexKey(nq, nr));
    } else {
      ejected = hexKey(ec.q, ec.r);
    }
  }

  return {
    valid: true,
    isInline: true,
    isSumito: true,
    ejectsEnemy: ejected !== null,
    from,
    to,
    pushedFrom,
    pushedTo,
    ejected,
  };
}

/**
 * Generates every legal Abalone move for `color` (1, 2, and 3-marble inline + broadside).
 */
export function getAllLegalAbaloneMoves(
  board: Record<AbaloneCellKey, AbaloneColor>,
  color: AbaloneColor
): Array<{ move: AbaloneMove; info: AbaloneMoveValidation }> {
  const ownKeys = Object.keys(board).filter((k) => board[k] === color);
  const groups: AbaloneCellKey[][] = [];

  for (const k1 of ownKeys) {
    const c1 = parseHexKey(k1);
    groups.push([k1]);

    // Build 2-marble and 3-marble lines strictly along positive axes 0, 1, 2 to avoid duplicates
    for (let axis = 0; axis < 3; axis++) {
      const d = ABALONE_DIRS[axis];
      const q2 = c1.q + d.dq;
      const r2 = c1.r + d.dr;
      const k2 = hexKey(q2, r2);
      if (isValidHex(q2, r2) && board[k2] === color) {
        groups.push([k1, k2]);

        const q3 = q2 + d.dq;
        const r3 = r2 + d.dr;
        const k3 = hexKey(q3, r3);
        if (isValidHex(q3, r3) && board[k3] === color) {
          groups.push([k1, k2, k3]);
        }
      }
    }
  }

  const legal: Array<{ move: AbaloneMove; info: AbaloneMoveValidation }> = [];
  for (const marbles of groups) {
    for (let dir = 0; dir < 6; dir++) {
      const info = validateAbaloneMove(board, color, marbles, dir);
      if (info.valid) {
        legal.push({ move: { marbles, dir }, info });
      }
    }
  }
  return legal;
}

function applyValidatedMoveToBoard(
  board: Record<AbaloneCellKey, AbaloneColor>,
  color: AbaloneColor,
  info: AbaloneMoveValidation
): Record<AbaloneCellKey, AbaloneColor> {
  const opp: AbaloneColor = color === 0 ? 1 : 0;
  const next: Record<AbaloneCellKey, AbaloneColor> = { ...board };

  // Clear moved squares first
  for (const k of info.from) delete next[k];
  for (const k of info.pushedFrom) delete next[k];

  // Write destination squares
  for (const k of info.to) next[k] = color;
  for (const k of info.pushedTo) next[k] = opp;

  return next;
}

function evaluateAbaloneBoard(
  board: Record<AbaloneCellKey, AbaloneColor>,
  color: AbaloneColor,
  ownCaptures: number,
  enemyCaptures: number
): number {
  if (ownCaptures >= ABALONE_WIN_CAPTURES) return 100_000;
  if (enemyCaptures >= ABALONE_WIN_CAPTURES) return -100_000;

  const opp: AbaloneColor = color === 0 ? 1 : 0;
  let score = (ownCaptures - enemyCaptures) * 1650;

  let ownCenter = 0;
  let oppCenter = 0;
  let ownCohesion = 0;
  let oppCohesion = 0;
  let ownRimPenalty = 0;
  let oppRimBonus = 0;

  for (const [k, cellColor] of Object.entries(board)) {
    const { q, r } = parseHexKey(k);
    const dist = hexDistanceFromCenter(q, r);

    if (cellColor === color) {
      ownCenter += 4 - dist;
      if (dist === 4) ownRimPenalty += 18;
      else if (dist === 3) ownRimPenalty += 4;
    } else {
      oppCenter += 4 - dist;
      if (dist === 4) oppRimBonus += 24;
      else if (dist === 3) oppRimBonus += 6;
    }

    // Count friendly neighbors (only positive directions 0,1,2 to count each pair once)
    for (let axis = 0; axis < 3; axis++) {
      const d = ABALONE_DIRS[axis];
      const nk = hexKey(q + d.dq, r + d.dr);
      if (board[nk] === cellColor) {
        if (cellColor === color) ownCohesion += 1;
        else oppCohesion += 1;
      }
    }
  }

  score += (ownCenter - oppCenter) * 16;
  score += (ownCohesion - oppCohesion) * 9.5;
  score += oppRimBonus - ownRimPenalty;

  // Mild attack pressure: reward having a 3-marble or 2-marble threat pointed at enemy on edge
  for (const [k, cellColor] of Object.entries(board)) {
    if (cellColor !== opp) continue;
    const { q, r } = parseHexKey(k);
    if (hexDistanceFromCenter(q, r) < 3) continue;
    for (const d of ABALONE_DIRS) {
      const b1 = hexKey(q - d.dq, r - d.dr);
      const b2 = hexKey(q - 2 * d.dq, r - 2 * d.dr);
      if (board[b1] === color && board[b2] === color) {
        score += 14;
      }
    }
  }

  return score;
}

/**
 * Strategic Abalone AI & Hint Engine:
 * Prioritizes immediate ejections, tactical Sumito pushes, center control, and tight marble cohesion,
 * while avoiding blundering own marbles onto immediate 1-move enemy ejections.
 */
export function findSmartAbaloneMove(
  state: AbaloneState,
  color: AbaloneColor
): { move: AbaloneMove; info: AbaloneMoveValidation } | null {
  const moves = getAllLegalAbaloneMoves(state.board, color);
  if (moves.length === 0) return null;

  const opp: AbaloneColor = color === 0 ? 1 : 0;
  const ownCaps = state.capturedBy[color];
  const oppCaps = state.capturedBy[opp];

  let best: { move: AbaloneMove; info: AbaloneMoveValidation } | null = null;
  let bestScore = -Infinity;

  // First pass: quick heuristic scoring for all legal moves
  const scored = moves.map((entry) => {
    const nextBoard = applyValidatedMoveToBoard(state.board, color, entry.info);
    const nextOwnCaps = ownCaps + (entry.info.ejectsEnemy ? 1 : 0);
    let sc = evaluateAbaloneBoard(nextBoard, color, nextOwnCaps, oppCaps);
    if (entry.info.isSumito) sc += 32;
    if (entry.info.ejectsEnemy) sc += 400;
    // Slight preference for advancing multi-marble formations
    if (entry.move.marbles.length === 3) sc += 6;
    return { entry, nextBoard, nextOwnCaps, quickScore: sc };
  });

  scored.sort((a, b) => b.quickScore - a.quickScore);

  // Check top 14 candidates with 1-ply opponent tactical reply check (especially enemy ejections!)
  const candidates = scored.slice(0, 14);
  for (const cand of candidates) {
    if (cand.nextOwnCaps >= ABALONE_WIN_CAPTURES) {
      return cand.entry;
    }

    const oppMoves = getAllLegalAbaloneMoves(cand.nextBoard, opp);
    let worstPenalty = 0;
    for (const om of oppMoves) {
      if (om.info.ejectsEnemy) {
        worstPenalty = Math.max(worstPenalty, oppCaps + 1 >= ABALONE_WIN_CAPTURES ? 90_000 : 1550);
      } else if (om.info.isSumito) {
        worstPenalty = Math.max(worstPenalty, 55);
      }
    }

    const total = cand.quickScore - worstPenalty + Math.random() * 4;
    if (total > bestScore) {
      bestScore = total;
      best = cand.entry;
    }
  }

  return best ?? scored[0].entry;
}

export function applyAbaloneAction(
  prevState: AbaloneState,
  seatIndex: number,
  action: Record<string, unknown>,
  allowAny = false
): { state: AbaloneState; error?: string; finishedNow?: boolean } {
  if (prevState.phase === 'finished') {
    return { state: prevState, error: 'Oyun sona erdi.' };
  }

  const actorColor: AbaloneColor = allowAny
    ? prevState.turn
    : seatIndex === 1
    ? 1
    : 0;

  if (!allowAny && seatIndex !== prevState.turn) {
    return { state: prevState, error: 'Henüz sıra sende değil.' };
  }

  if (action.kind === 'resign') {
    const resignColor: AbaloneColor = seatIndex === 1 ? 1 : 0;
    const winner: AbaloneColor = resignColor === 0 ? 1 : 0;
    const resignLabel = resignColor === 0 ? 'Siyah' : 'Beyaz';
    return {
      state: {
        ...prevState,
        phase: 'finished',
        winner,
        winReason: `${resignLabel} teslim oldu`,
        log: [...prevState.log.slice(-24), `${resignLabel} teslim oldu.`],
      },
      finishedNow: true,
    };
  }

  if (action.kind !== 'move') {
    return { state: prevState, error: 'Geçersiz Abalone hamlesi.' };
  }

  const rawMarbles = Array.isArray(action.marbles)
    ? action.marbles.filter((m): m is string => typeof m === 'string')
    : [];
  const dir = typeof action.dir === 'number' ? Math.round(action.dir) : -1;

  const check = validateAbaloneMove(prevState.board, actorColor, rawMarbles, dir);
  if (!check.valid) {
    return { state: prevState, error: check.reason ?? 'Geçersiz hamle.' };
  }

  const nextBoard = applyValidatedMoveToBoard(prevState.board, actorColor, check);
  const nextCapturedBy: [number, number] = [
    prevState.capturedBy[0],
    prevState.capturedBy[1],
  ];
  if (check.ejectsEnemy) {
    nextCapturedBy[actorColor] += 1;
  }

  const colorLabel = actorColor === 0 ? 'Siyah' : 'Beyaz';
  const dirLabel = ABALONE_DIRS[dir].label;
  const moveDesc = check.ejectsEnemy
    ? `${colorLabel} rakip bilyeyi tahtadan dışarı itti! (${nextCapturedBy[actorColor]}/${ABALONE_WIN_CAPTURES})`
    : check.isSumito
    ? `${colorLabel} ${check.from.length}v${check.pushedFrom.length} Sumito ile ${dirLabel} yönüne itti.`
    : `${colorLabel} ${check.from.length} bilyeyi ${dirLabel} yönüne taşıdı.`;

  const wonNow = nextCapturedBy[actorColor] >= ABALONE_WIN_CAPTURES;
  const nextTurn: AbaloneColor = actorColor === 0 ? 1 : 0;

  const nextState: AbaloneState = {
    ...prevState,
    board: nextBoard,
    turn: wonNow ? actorColor : nextTurn,
    capturedBy: nextCapturedBy,
    moveCount: prevState.moveCount + 1,
    lastMove: {
      color: actorColor,
      from: check.from,
      to: check.to,
      pushedFrom: check.pushedFrom,
      pushedTo: check.pushedTo,
      ejected: check.ejected,
      isSumito: check.isSumito,
    },
    phase: wonNow ? 'finished' : 'playing',
    winner: wonNow ? actorColor : null,
    winReason: wonNow ? `${colorLabel} 6 bilyeyi tahtadan çıkardı!` : null,
    log: [
      ...prevState.log.slice(-24),
      wonNow ? `${moveDesc} Oyun bitti!` : moveDesc,
    ],
  };

  return { state: nextState, finishedNow: wonNow };
}
