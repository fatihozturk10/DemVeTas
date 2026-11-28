import type { BattleshipOptions } from './types.ts';
import { DEFAULT_BATTLESHIP_OPTIONS } from './types.ts';

export type ShipId = 'carrier' | 'battleship' | 'cruiser' | 'submarine' | 'destroyer';
export type ShipOrientation = 'h' | 'v';

export interface ShipSpec {
  id: ShipId;
  name: string;
  length: number;
}

export const BATTLESHIP_GRID_SIZE = 10;

export const BATTLESHIP_SHIPS: ShipSpec[] = [
  { id: 'carrier', name: 'Uçak Gemisi', length: 5 },
  { id: 'battleship', name: 'Zırhlı', length: 4 },
  { id: 'cruiser', name: 'Kruvazör', length: 3 },
  { id: 'submarine', name: 'Denizaltı', length: 3 },
  { id: 'destroyer', name: 'Muhrip', length: 2 },
];

export interface PlacedShip {
  id: ShipId;
  row: number;
  col: number;
  orientation: ShipOrientation;
  length: number;
}

export type CellShotResult = 'hit' | 'miss';

export interface BattleshipShot {
  row: number;
  col: number;
  result: CellShotResult;
  sunkShipId?: ShipId;
  shooter: number;
  target: number;
  seq: number;
}

export interface ShipStatusItem {
  id: ShipId;
  name: string;
  length: number;
  sunk: boolean;
}

export interface BattleshipFullState {
  phase: 'setup' | 'battle' | 'finished';
  options: BattleshipOptions;
  /** Fleets indexed by seat 0 and seat 1 */
  fleets: [PlacedShip[], PlacedShip[]];
  /** Ready seats during setup */
  readySeats: number[];
  /** Shots fired AT seat 0 (shots[0]) and AT seat 1 (shots[1]) as "r,c" -> result */
  shotsOnSeat: [Record<string, CellShotResult>, Record<string, CellShotResult>];
  /** Sunk ship IDs belonging to seat 0 and seat 1 */
  sunkOnSeat: [ShipId[], ShipId[]];
  turn: 0 | 1;
  lastShot: BattleshipShot | null;
  shotSeq: number;
  winner: 0 | 1 | null;
  endReason: string | null;
  notice: string;
}

export interface BattleshipClientState {
  phase: 'setup' | 'battle' | 'finished';
  options: BattleshipOptions;
  mySeat: number | null;
  readySeats: number[];
  turn: 0 | 1;
  /** Own placed ships (only populated for seated viewer; empty for spectators until finished) */
  myFleet: PlacedShip[];
  /** Shots opponent fired at viewer's board */
  shotsOnMe: Record<string, CellShotResult>;
  /** Shots viewer fired at opponent's board */
  shotsOnEnemy: Record<string, CellShotResult>;
  /** Enemy ships already sunk (or all enemy ships once finished) */
  revealedEnemyShips: PlacedShip[];
  /** Remaining/sunk status of own ships and enemy ships */
  myShipStatus: ShipStatusItem[];
  enemyShipStatus: ShipStatusItem[];
  /** Spectator / finished full boards indexed by seat 0 and seat 1 */
  spectatorBoards: [
    {
      shotsReceived: Record<string, CellShotResult>;
      revealedShips: PlacedShip[];
      shipStatus: ShipStatusItem[];
    },
    {
      shotsReceived: Record<string, CellShotResult>;
      revealedShips: PlacedShip[];
      shipStatus: ShipStatusItem[];
    }
  ];
  lastShot: BattleshipShot | null;
  winner: 0 | 1 | null;
  endReason: string | null;
  notice: string;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

export function coordLabel(row: number, col: number): string {
  return `${COL_LABELS[col] ?? '?'}${row + 1}`;
}

export function getShipCells(
  row: number,
  col: number,
  length: number,
  orientation: ShipOrientation
): [number, number][] {
  const cells: [number, number][] = [];
  for (let i = 0; i < length; i++) {
    cells.push(orientation === 'h' ? [row, col + i] : [row + i, col]);
  }
  return cells;
}

export function canPlaceShip(
  fleet: PlacedShip[],
  shipId: ShipId,
  row: number,
  col: number,
  orientation: ShipOrientation,
  noTouch: boolean
): boolean {
  const spec = BATTLESHIP_SHIPS.find((s) => s.id === shipId);
  if (!spec) return false;
  if (!Number.isInteger(row) || !Number.isInteger(col)) return false;

  const cells = getShipCells(row, col, spec.length, orientation);
  for (const [r, c] of cells) {
    if (r < 0 || r >= BATTLESHIP_GRID_SIZE || c < 0 || c >= BATTLESHIP_GRID_SIZE) {
      return false;
    }
  }

  const occupied = new Set<string>();
  for (const existing of fleet) {
    if (existing.id === shipId) continue;
    for (const [er, ec] of getShipCells(
      existing.row,
      existing.col,
      existing.length,
      existing.orientation
    )) {
      occupied.add(`${er},${ec}`);
      if (noTouch) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            occupied.add(`${er + dr},${ec + dc}`);
          }
        }
      }
    }
  }

  for (const [r, c] of cells) {
    if (occupied.has(`${r},${c}`)) return false;
  }
  return true;
}

export function generateRandomFleet(noTouch: boolean): PlacedShip[] {
  for (let attempt = 0; attempt < 100; attempt++) {
    const fleet: PlacedShip[] = [];
    let ok = true;
    for (const spec of BATTLESHIP_SHIPS) {
      let placed = false;
      for (let tries = 0; tries < 80; tries++) {
        const orientation: ShipOrientation = Math.random() < 0.5 ? 'h' : 'v';
        const maxR = orientation === 'v' ? BATTLESHIP_GRID_SIZE - spec.length : BATTLESHIP_GRID_SIZE - 1;
        const maxC = orientation === 'h' ? BATTLESHIP_GRID_SIZE - spec.length : BATTLESHIP_GRID_SIZE - 1;
        const row = Math.floor(Math.random() * (maxR + 1));
        const col = Math.floor(Math.random() * (maxC + 1));
        if (canPlaceShip(fleet, spec.id, row, col, orientation, noTouch)) {
          fleet.push({
            id: spec.id,
            row,
            col,
            orientation,
            length: spec.length,
          });
          placed = true;
          break;
        }
      }
      if (!placed) {
        ok = false;
        break;
      }
    }
    if (ok && fleet.length === BATTLESHIP_SHIPS.length) {
      return fleet;
    }
  }
  // Deterministic fallback (spaced out vertically in alternating columns — always valid even with noTouch)
  return BATTLESHIP_SHIPS.map((spec, idx) => ({
    id: spec.id,
    row: 0,
    col: idx * 2,
    orientation: 'v',
    length: spec.length,
  }));
}

export function createInitialBattleshipState(
  rawOptions?: Partial<BattleshipOptions>
): BattleshipFullState {
  const options: BattleshipOptions = {
    extraTurnOnHit:
      typeof rawOptions?.extraTurnOnHit === 'boolean'
        ? rawOptions.extraTurnOnHit
        : DEFAULT_BATTLESHIP_OPTIONS.extraTurnOnHit,
    noTouch:
      typeof rawOptions?.noTouch === 'boolean'
        ? rawOptions.noTouch
        : DEFAULT_BATTLESHIP_OPTIONS.noTouch,
  };

  return {
    phase: 'setup',
    options,
    fleets: [[], []],
    readySeats: [],
    shotsOnSeat: [{}, {}],
    sunkOnSeat: [[], []],
    turn: 0,
    lastShot: null,
    shotSeq: 0,
    winner: null,
    endReason: null,
    notice: 'Her iki komutan 5 gemisini haritaya gizlice yerleştiriyor.',
  };
}

function resolveSetupSeat(
  state: BattleshipFullState,
  seatIndex: number,
  allowAnySeat: boolean
): 0 | 1 | null {
  if (allowAnySeat) {
    // In solo practice, configure seat 0 first, then seat 1
    if (!state.readySeats.includes(0)) return 0;
    if (!state.readySeats.includes(1)) return 1;
    return 0;
  }
  if (seatIndex === 0 || seatIndex === 1) return seatIndex;
  return null;
}

export function applyBattleshipAction(
  state: BattleshipFullState,
  seatIndex: number,
  action: Record<string, unknown>,
  allowAnySeat = false
): { state: BattleshipFullState; error?: string } {
  const kind = String(action.kind ?? '');

  if (kind === 'resign') {
    if (state.phase === 'finished') return { state };
    const resigningSeat: 0 | 1 =
      allowAnySeat ? state.turn : seatIndex === 1 ? 1 : 0;
    const winner: 0 | 1 = resigningSeat === 0 ? 1 : 0;
    return {
      state: {
        ...state,
        phase: 'finished',
        winner,
        endReason: 'Rakip teslim oldu',
        notice: 'Rakip filoyu teslim etti.',
      },
    };
  }

  if (state.phase === 'setup') {
    const actor = resolveSetupSeat(state, seatIndex, allowAnySeat);
    if (actor === null) return { state, error: 'Geçersiz koltuk.' };

    if (kind === 'unconfirm_setup') {
      if (!state.readySeats.includes(actor)) return { state };
      return {
        state: {
          ...state,
          readySeats: state.readySeats.filter((s) => s !== actor),
          notice: 'Filo düzenlemeye tekrar açıldı.',
        },
      };
    }

    // Prevent editing while locked ready
    if (state.readySeats.includes(actor)) {
      return { state, error: 'Önce "Düzenle" diyerek kilidi aç.' };
    }

    if (kind === 'place_ship') {
      const shipId = String(action.shipId ?? '') as ShipId;
      const row = Number(action.row);
      const col = Number(action.col);
      const orientation: ShipOrientation = action.orientation === 'v' ? 'v' : 'h';
      const spec = BATTLESHIP_SHIPS.find((s) => s.id === shipId);
      if (!spec) return { state, error: 'Bilinmeyen gemi.' };

      const currentFleet = state.fleets[actor];
      if (!canPlaceShip(currentFleet, shipId, row, col, orientation, state.options.noTouch)) {
        return {
          state,
          error: state.options.noTouch
            ? 'Gemi bu alana sığmıyor veya başka bir gemiye temas ediyor.'
            : 'Gemi bu alana yerleştirilemiyor.',
        };
      }

      const nextFleet = [
        ...currentFleet.filter((s) => s.id !== shipId),
        { id: shipId, row, col, orientation, length: spec.length },
      ];
      const nextFleets: [PlacedShip[], PlacedShip[]] = [
        actor === 0 ? nextFleet : state.fleets[0],
        actor === 1 ? nextFleet : state.fleets[1],
      ];
      return {
        state: {
          ...state,
          fleets: nextFleets,
        },
      };
    }

    if (kind === 'remove_ship') {
      const shipId = String(action.shipId ?? '') as ShipId;
      const nextFleet = state.fleets[actor].filter((s) => s.id !== shipId);
      const nextFleets: [PlacedShip[], PlacedShip[]] = [
        actor === 0 ? nextFleet : state.fleets[0],
        actor === 1 ? nextFleet : state.fleets[1],
      ];
      return {
        state: {
          ...state,
          fleets: nextFleets,
        },
      };
    }

    if (kind === 'clear_fleet') {
      const nextFleets: [PlacedShip[], PlacedShip[]] = [
        actor === 0 ? [] : state.fleets[0],
        actor === 1 ? [] : state.fleets[1],
      ];
      return {
        state: {
          ...state,
          fleets: nextFleets,
        },
      };
    }

    if (kind === 'randomize') {
      const randomFleet = generateRandomFleet(state.options.noTouch);
      const nextFleets: [PlacedShip[], PlacedShip[]] = [
        actor === 0 ? randomFleet : state.fleets[0],
        actor === 1 ? randomFleet : state.fleets[1],
      ];
      return {
        state: {
          ...state,
          fleets: nextFleets,
        },
      };
    }

    if (kind === 'confirm_setup') {
      if (state.fleets[actor].length !== BATTLESHIP_SHIPS.length) {
        return { state, error: 'Önce 5 geminin tamamını haritaya yerleştir.' };
      }
      const nextReady = state.readySeats.includes(actor)
        ? state.readySeats
        : [...state.readySeats, actor];

      if (nextReady.includes(0) && nextReady.includes(1)) {
        return {
          state: {
            ...state,
            readySeats: nextReady,
            phase: 'battle',
            turn: 0,
            notice: 'Tüm filolar hazır! İlk atış 1. Komutanda.',
          },
        };
      }
      return {
        state: {
          ...state,
          readySeats: nextReady,
          notice: allowAnySeat
            ? '1. Filo kilitlendi! Şimdi 2. Filoyu yerleştir.'
            : 'Bir filo hazır! Diğer komutan bekleniyor...',
        },
      };
    }

    return { state };
  }

  if (state.phase === 'battle') {
    if (kind !== 'fire') return { state };

    const shooter: 0 | 1 = allowAnySeat
      ? state.turn
      : seatIndex === 0 || seatIndex === 1
      ? seatIndex
      : state.turn;

    if (!allowAnySeat && shooter !== state.turn) {
      return { state, error: 'Atış sırası rakibinde.' };
    }

    const row = Number(action.row);
    const col = Number(action.col);
    if (
      !Number.isInteger(row) ||
      !Number.isInteger(col) ||
      row < 0 ||
      row >= BATTLESHIP_GRID_SIZE ||
      col < 0 ||
      col >= BATTLESHIP_GRID_SIZE
    ) {
      return { state, error: 'Geçersiz koordinat.' };
    }

    const target: 0 | 1 = shooter === 0 ? 1 : 0;
    const key = `${row},${col}`;
    if (state.shotsOnSeat[target][key]) {
      return { state, error: 'Bu koordinata zaten ateş edildi.' };
    }

    // Check hit against target's fleet
    let hitShip: PlacedShip | null = null;
    for (const ship of state.fleets[target]) {
      const cells = getShipCells(ship.row, ship.col, ship.length, ship.orientation);
      if (cells.some(([sr, sc]) => sr === row && sc === col)) {
        hitShip = ship;
        break;
      }
    }

    const result: CellShotResult = hitShip ? 'hit' : 'miss';
    const nextTargetShots: Record<string, CellShotResult> = {
      ...state.shotsOnSeat[target],
      [key]: result,
    };
    const nextShotsOnSeat: [Record<string, CellShotResult>, Record<string, CellShotResult>] = [
      target === 0 ? nextTargetShots : state.shotsOnSeat[0],
      target === 1 ? nextTargetShots : state.shotsOnSeat[1],
    ];

    let sunkShipId: ShipId | undefined;
    let nextTargetSunk = state.sunkOnSeat[target];
    if (hitShip) {
      const cells = getShipCells(hitShip.row, hitShip.col, hitShip.length, hitShip.orientation);
      const isNowSunk = cells.every(([sr, sc]) => nextTargetShots[`${sr},${sc}`] === 'hit');
      if (isNowSunk && !nextTargetSunk.includes(hitShip.id)) {
        sunkShipId = hitShip.id;
        nextTargetSunk = [...nextTargetSunk, hitShip.id];
      }
    }

    const nextSunkOnSeat: [ShipId[], ShipId[]] = [
      target === 0 ? nextTargetSunk : state.sunkOnSeat[0],
      target === 1 ? nextTargetSunk : state.sunkOnSeat[1],
    ];

    const nextSeq = state.shotSeq + 1;
    const lastShot: BattleshipShot = {
      row,
      col,
      result,
      sunkShipId,
      shooter,
      target,
      seq: nextSeq,
    };

    const allSunk = nextTargetSunk.length === BATTLESHIP_SHIPS.length;
    const coord = coordLabel(row, col);

    if (allSunk) {
      const sunkName =
        BATTLESHIP_SHIPS.find((s) => s.id === sunkShipId)?.name ?? 'son gemi';
      return {
        state: {
          ...state,
          shotsOnSeat: nextShotsOnSeat,
          sunkOnSeat: nextSunkOnSeat,
          lastShot,
          shotSeq: nextSeq,
          phase: 'finished',
          winner: shooter,
          endReason: `Tüm düşman filosu batırıldı (${sunkName})`,
          notice: `${coord} isabet! ${sunkName} battı — Zafer!`,
        },
      };
    }

    const keepsTurn = result === 'hit' && state.options.extraTurnOnHit;
    const nextTurn: 0 | 1 = keepsTurn ? shooter : target;

    let notice: string;
    if (sunkShipId) {
      const sunkName = BATTLESHIP_SHIPS.find((s) => s.id === sunkShipId)?.name ?? 'Gemi';
      notice = keepsTurn
        ? `${coord} — ${sunkName} BATTİ! Tekrar ateş hakkı.`
        : `${coord} — ${sunkName} BATTİ!`;
    } else if (result === 'hit') {
      notice = keepsTurn
        ? `${coord} — İSABET! Tekrar ateş hakkı.`
        : `${coord} — İSABET!`;
    } else {
      notice = `${coord} — KARAVANA! Sıra değişti.`;
    }

    return {
      state: {
        ...state,
        shotsOnSeat: nextShotsOnSeat,
        sunkOnSeat: nextSunkOnSeat,
        turn: nextTurn,
        lastShot,
        shotSeq: nextSeq,
        notice,
      },
    };
  }

  return { state };
}

function buildShipStatus(sunkIds: ShipId[]): ShipStatusItem[] {
  return BATTLESHIP_SHIPS.map((spec) => ({
    id: spec.id,
    name: spec.name,
    length: spec.length,
    sunk: sunkIds.includes(spec.id),
  }));
}

/**
 * Projects full server state safely for a specific viewer.
 * - Un-sunk enemy ships are NEVER exposed to the opponent.
 * - Spectators NEVER receive un-sunk ships of either side until phase === 'finished'.
 */
export function projectBattleshipState(
  state: BattleshipFullState,
  viewerSeat: number | null,
  practiceMode: boolean
): BattleshipClientState {
  let effectiveSeat: 0 | 1 | null = null;
  if (practiceMode) {
    if (state.phase === 'setup') {
      effectiveSeat = !state.readySeats.includes(0) ? 0 : 1;
    } else {
      effectiveSeat = state.turn;
    }
  } else if (viewerSeat === 0 || viewerSeat === 1) {
    effectiveSeat = viewerSeat;
  }

  const revealAll = state.phase === 'finished';

  const makeSpectatorBoard = (seat: 0 | 1) => ({
    shotsReceived: state.shotsOnSeat[seat],
    revealedShips: revealAll
      ? state.fleets[seat]
      : state.fleets[seat].filter((ship) => state.sunkOnSeat[seat].includes(ship.id)),
    shipStatus: buildShipStatus(state.sunkOnSeat[seat]),
  });

  if (effectiveSeat === null) {
    // Spectator projection: zero hidden ship leaks
    return {
      phase: state.phase,
      options: state.options,
      mySeat: null,
      readySeats: state.readySeats,
      turn: state.turn,
      myFleet: [],
      shotsOnMe: {},
      shotsOnEnemy: {},
      revealedEnemyShips: [],
      myShipStatus: buildShipStatus(state.sunkOnSeat[0]),
      enemyShipStatus: buildShipStatus(state.sunkOnSeat[1]),
      spectatorBoards: [makeSpectatorBoard(0), makeSpectatorBoard(1)],
      lastShot: state.lastShot,
      winner: state.winner,
      endReason: state.endReason,
      notice: state.notice,
    };
  }

  const enemySeat: 0 | 1 = effectiveSeat === 0 ? 1 : 0;
  const revealedEnemyShips = revealAll
    ? state.fleets[enemySeat]
    : state.fleets[enemySeat].filter((ship) => state.sunkOnSeat[enemySeat].includes(ship.id));

  return {
    phase: state.phase,
    options: state.options,
    mySeat: effectiveSeat,
    readySeats: state.readySeats,
    turn: state.turn,
    myFleet: state.fleets[effectiveSeat],
    shotsOnMe: state.shotsOnSeat[effectiveSeat],
    shotsOnEnemy: state.shotsOnSeat[enemySeat],
    revealedEnemyShips,
    myShipStatus: buildShipStatus(state.sunkOnSeat[effectiveSeat]),
    enemyShipStatus: buildShipStatus(state.sunkOnSeat[enemySeat]),
    spectatorBoards: [makeSpectatorBoard(0), makeSpectatorBoard(1)],
    lastShot: state.lastShot,
    winner: state.winner,
    endReason: state.endReason,
    notice: state.notice,
  };
}
