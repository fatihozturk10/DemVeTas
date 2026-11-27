import { DEFAULT_OKEY101_OPTIONS, type Okey101Options } from './types.ts';

export type OkeyColor = 'red' | 'black' | 'blue' | 'yellow';

export interface OkeyTile {
  id: string;
  color: OkeyColor | 'fake';
  number: number; // 1..13, 0 for fake okey
  isFake: boolean;
}

export interface TableMeld {
  id: string;
  ownerSeat: number;
  kind: 'run' | 'set' | 'pair';
  tiles: OkeyTile[];
  points: number;
}

export interface Okey101FullState {
  activeSeats: number[]; // e.g. [0, 1] or [0, 1, 2, 3]
  options: Okey101Options;
  turnIdx: number; // index into activeSeats
  phase: 'draw' | 'action' | 'finished';
  indicator: OkeyTile;
  okeyColor: OkeyColor;
  okeyNumber: number;
  deck: OkeyTile[];
  hands: Record<number, OkeyTile[]>;
  discards: Record<number, OkeyTile[]>; // discard pile per seat
  lastDiscardSeat: number | null;
  openedSeats: number[];
  openedByPairs: number[];
  openedScoreBySeat: Record<number, number>;
  openedPairsBySeat: Record<number, number>;
  livePenalties: Record<number, number>;
  turnSideTile: OkeyTile | null;
  turnSideFromSeat: number | null;
  turnSidePenaltyApplied: boolean;
  sideObligationMet: boolean;
  sideDrawBlockedThisTurn: boolean;
  openedThisTurn: boolean;
  tableMelds: TableMeld[];
  winnerSeat: number | null;
  penalties: Record<number, number>;
  teamPenalties: [number, number] | null; // [Team 0&2, Team 1&3] when paired
  notice: string;
}

export interface Okey101ClientState {
  activeSeats: number[];
  options: Okey101Options;
  turnSeat: number;
  phase: 'draw' | 'action' | 'finished';
  indicator: OkeyTile;
  okeyColor: OkeyColor;
  okeyNumber: number;
  deckCount: number;
  mySeat: number | null;
  myHand: OkeyTile[];
  handCounts: Record<number, number>;
  discards: Record<number, OkeyTile[]>;
  lastDiscardSeat: number | null;
  openedSeats: number[];
  openedByPairs: number[];
  requiredMeldPoints: number;
  requiredPairs: number;
  livePenalties: Record<number, number>;
  mustOpenOrReturnSideTile: boolean;
  turnSideTileId: string | null;
  sideDrawBlockedThisTurn: boolean;
  tableMelds: TableMeld[];
  winnerSeat: number | null;
  penalties: Record<number, number>;
  teamPenalties: [number, number] | null;
  notice: string;
}

const COLORS: OkeyColor[] = ['red', 'black', 'blue', 'yellow'];

export function isWildOkey(tile: OkeyTile, okeyColor: OkeyColor, okeyNumber: number): boolean {
  return !tile.isFake && tile.color === okeyColor && tile.number === okeyNumber;
}

export function effectiveTileValue(
  tile: OkeyTile,
  okeyColor: OkeyColor,
  okeyNumber: number
): { color: OkeyColor; number: number; isWild: boolean } {
  if (tile.isFake) {
    return { color: okeyColor, number: okeyNumber, isWild: false };
  }
  if (tile.color === okeyColor && tile.number === okeyNumber) {
    return { color: okeyColor, number: okeyNumber, isWild: true };
  }
  return { color: tile.color as OkeyColor, number: tile.number, isWild: false };
}

function arePartners(a: number, b: number, options: Okey101Options, activeSeats: number[]): boolean {
  if (!options.paired || activeSeats.length !== 4) return false;
  return a !== b && a % 2 === b % 2;
}

export function getRequiredThresholds(
  state: Pick<
    Okey101FullState,
    'options' | 'activeSeats' | 'openedScoreBySeat' | 'openedPairsBySeat'
  >,
  actorSeat: number
): { requiredMeldPoints: number; requiredPairs: number } {
  let requiredMeldPoints = 101;
  let requiredPairs = 5;

  if (state.options.katlamali) {
    for (const [seatStr, score] of Object.entries(state.openedScoreBySeat)) {
      const s = Number(seatStr);
      if (s === actorSeat) continue;
      if (
        state.options.paired &&
        state.options.eseKatlamasiz &&
        arePartners(actorSeat, s, state.options, state.activeSeats)
      ) {
        continue;
      }
      if (score >= requiredMeldPoints) {
        requiredMeldPoints = score + 1;
      }
    }

    for (const [seatStr, pairCount] of Object.entries(state.openedPairsBySeat)) {
      const s = Number(seatStr);
      if (s === actorSeat) continue;
      if (
        state.options.paired &&
        state.options.eseKatlamasiz &&
        arePartners(actorSeat, s, state.options, state.activeSeats)
      ) {
        continue;
      }
      if (pairCount >= requiredPairs) {
        requiredPairs = pairCount + 1;
      }
    }
  }

  return { requiredMeldPoints, requiredPairs };
}

export function validateOkeyMeld(
  tiles: OkeyTile[],
  okeyColor: OkeyColor,
  okeyNumber: number
): { valid: boolean; kind?: 'run' | 'set'; points: number; ordered: OkeyTile[] } {
  if (tiles.length < 3) return { valid: false, points: 0, ordered: tiles };

  const mapped = tiles.map((t) => ({ tile: t, ...effectiveTileValue(t, okeyColor, okeyNumber) }));
  const normals = mapped.filter((m) => !m.isWild);

  if (normals.length === 0) return { valid: false, points: 0, ordered: tiles };

  // 1. Check SET (Per): 3 or 4 tiles, same number, all distinct colors
  if (tiles.length <= 4) {
    const num = normals[0].number;
    const sameNumber = normals.every((n) => n.number === num);
    const uniqueColors = new Set(normals.map((n) => n.color));
    if (sameNumber && uniqueColors.size === normals.length) {
      return {
        valid: true,
        kind: 'set',
        points: num * tiles.length,
        ordered: tiles,
      };
    }
  }

  // 2. Check RUN (Seri): 3..13 tiles, same color, strictly respecting tile positions
  // so [Okey, 3, 4] = 2+3+4 (9p) and [3, 4, Okey] = 3+4+5 (12p).
  const runColor = normals[0].color;
  if (normals.every((n) => n.color === runColor) && tiles.length <= 13) {
    const firstNormalIdx = mapped.findIndex((m) => !m.isWild);

    for (const aceHigh of [false, true]) {
      const upperLimit = aceHigh ? 14 : 13;
      const firstRaw = mapped[firstNormalIdx].number;
      const firstVal = aceHigh && firstRaw === 1 ? 14 : firstRaw;

      for (const step of [1, -1] as const) {
        const startVal = firstVal - step * firstNormalIdx;
        let ok = true;
        let minVal = Infinity;
        let maxVal = -Infinity;
        let pts = 0;

        for (let i = 0; i < mapped.length; i++) {
          const expected = startVal + step * i;
          if (expected < 1 || expected > upperLimit) {
            ok = false;
            break;
          }
          const m = mapped[i];
          if (!m.isWild) {
            const actual = aceHigh && m.number === 1 ? 14 : m.number;
            if (actual !== expected) {
              ok = false;
              break;
            }
          }
          if (expected < minVal) minVal = expected;
          if (expected > maxVal) maxVal = expected;
          pts += expected === 14 ? 11 : expected;
        }

        // Prevent duplicate 1 & 14 in the same ace-high run (e.g. 1..14)
        if (ok && aceHigh && maxVal === 14 && minVal <= 1) {
          ok = false;
        }
        if (ok && aceHigh && maxVal < 14) {
          ok = false;
        }

        if (ok) {
          const ordered = step === 1 ? [...tiles] : [...tiles].reverse();
          return { valid: true, kind: 'run', points: pts, ordered };
        }
      }
    }
  }

  return { valid: false, points: 0, ordered: tiles };
}

export function validateOkeyLayoff(
  meld: Pick<TableMeld, 'kind' | 'tiles'>,
  tile: OkeyTile,
  okeyColor: OkeyColor,
  okeyNumber: number
): { valid: boolean; kind?: 'run' | 'set'; points: number; ordered: OkeyTile[] } {
  if (meld.kind === 'pair') {
    return { valid: false, points: 0, ordered: meld.tiles };
  }
  const rightCheck = validateOkeyMeld([...meld.tiles, tile], okeyColor, okeyNumber);
  if (rightCheck.valid && rightCheck.kind === meld.kind) {
    return rightCheck;
  }
  if (meld.kind === 'run') {
    const leftCheck = validateOkeyMeld([tile, ...meld.tiles], okeyColor, okeyNumber);
    if (leftCheck.valid && leftCheck.kind === 'run') {
      return leftCheck;
    }
  }
  return { valid: false, points: 0, ordered: meld.tiles };
}

export function validateOkeyPair(
  tiles: OkeyTile[],
  okeyColor: OkeyColor,
  okeyNumber: number
): boolean {
  if (tiles.length !== 2) return false;
  const a = effectiveTileValue(tiles[0], okeyColor, okeyNumber);
  const b = effectiveTileValue(tiles[1], okeyColor, okeyNumber);
  if (a.isWild || b.isWild) return true;
  return a.color === b.color && a.number === b.number;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createInitialOkey101State(
  activeSeats: number[],
  rawOptions?: Partial<Okey101Options>
): Okey101FullState {
  const seats = activeSeats.length >= 2 ? [...activeSeats].sort((a, b) => a - b) : [0, 1];
  const options: Okey101Options = {
    ...DEFAULT_OKEY101_OPTIONS,
    ...(rawOptions ?? {}),
  };

  const allTiles: OkeyTile[] = [];
  let seq = 1;

  for (let copy = 0; copy < 2; copy++) {
    for (const color of COLORS) {
      for (let num = 1; num <= 13; num++) {
        allTiles.push({
          id: `t-${seq++}`,
          color,
          number: num,
          isFake: false,
        });
      }
    }
  }
  allTiles.push({ id: `t-${seq++}`, color: 'fake', number: 0, isFake: true });
  allTiles.push({ id: `t-${seq++}`, color: 'fake', number: 0, isFake: true });

  const shuffled = shuffle(allTiles);

  const indIdx = shuffled.findIndex((t) => !t.isFake);
  const indicator = shuffled.splice(indIdx, 1)[0];
  const okeyColor = indicator.color as OkeyColor;
  const okeyNumber = (indicator.number % 13) + 1;

  const hands: Record<number, OkeyTile[]> = {};
  const discards: Record<number, OkeyTile[]> = {};
  const livePenalties: Record<number, number> = {};

  seats.forEach((seat, idx) => {
    const count = idx === 0 ? 22 : 21;
    hands[seat] = shuffled.splice(0, count);
    discards[seat] = [];
    livePenalties[seat] = 0;
  });

  const activeTags: string[] = [];
  if (options.paired && seats.length === 4) activeTags.push('Eşli');
  if (options.katlamali) {
    activeTags.push(options.paired && options.eseKatlamasiz ? 'Eşe Katlamasız' : 'Katlamalı');
  }
  if (options.yandanAlmaCezali) activeTags.push('Yandan 10x/20x');
  if (options.islekAtmaCezali) activeTags.push('İşlek Cezalı');

  return {
    activeSeats: seats,
    options,
    turnIdx: 0,
    phase: 'action',
    indicator,
    okeyColor,
    okeyNumber,
    deck: shuffled,
    hands,
    discards,
    lastDiscardSeat: null,
    openedSeats: [],
    openedByPairs: [],
    openedScoreBySeat: {},
    openedPairsBySeat: {},
    livePenalties,
    turnSideTile: null,
    turnSideFromSeat: null,
    turnSidePenaltyApplied: false,
    sideObligationMet: false,
    sideDrawBlockedThisTurn: false,
    openedThisTurn: false,
    tableMelds: [],
    winnerSeat: null,
    penalties: {},
    teamPenalties: null,
    notice:
      activeTags.length > 0
        ? `Oyun başladı (${activeTags.join(' · ')}). İlk oyuncu 22 taşla başlar.`
        : 'İlk oyuncu 22 taşla başlar. 101 puanla el açabilir veya 1 taş atabilir.',
  };
}

export function projectOkey101State(
  full: Okey101FullState,
  viewerSeat: number | null,
  practiceMode: boolean
): Okey101ClientState {
  const turnSeat = full.activeSeats[full.turnIdx];
  const effectiveSeat = practiceMode ? turnSeat : viewerSeat;
  const handCounts: Record<number, number> = {};
  for (const s of full.activeSeats) {
    handCounts[s] = full.hands[s]?.length ?? 0;
  }

  const thresholds =
    effectiveSeat !== null
      ? getRequiredThresholds(full, effectiveSeat)
      : { requiredMeldPoints: 101, requiredPairs: 5 };

  return {
    activeSeats: full.activeSeats,
    options: full.options,
    turnSeat,
    phase: full.phase,
    indicator: full.indicator,
    okeyColor: full.okeyColor,
    okeyNumber: full.okeyNumber,
    deckCount: full.deck.length,
    mySeat: effectiveSeat,
    myHand: effectiveSeat !== null && full.hands[effectiveSeat] ? full.hands[effectiveSeat] : [],
    handCounts,
    discards: full.discards,
    lastDiscardSeat: full.lastDiscardSeat,
    openedSeats: full.openedSeats,
    openedByPairs: full.openedByPairs,
    requiredMeldPoints: thresholds.requiredMeldPoints,
    requiredPairs: thresholds.requiredPairs,
    livePenalties: full.livePenalties,
    mustOpenOrReturnSideTile:
      full.phase === 'action' && full.turnSideTile !== null && !full.sideObligationMet,
    turnSideTileId:
      effectiveSeat === turnSeat &&
      full.phase === 'action' &&
      full.turnSideTile !== null &&
      !full.sideObligationMet
        ? full.turnSideTile.id
        : null,
    sideDrawBlockedThisTurn: full.sideDrawBlockedThisTurn,
    tableMelds: full.tableMelds,
    winnerSeat: full.winnerSeat,
    penalties: full.penalties,
    teamPenalties: full.teamPenalties,
    notice: full.notice,
  };
}

function sideTileNumericValue(tile: OkeyTile, okeyNumber: number): number {
  if (tile.isFake) return Math.max(1, okeyNumber);
  return Math.max(1, tile.number);
}

function calcHandPenalty(hand: OkeyTile[], okeyColor: OkeyColor, okeyNumber: number): number {
  let sum = 0;
  for (const t of hand) {
    if (isWildOkey(t, okeyColor, okeyNumber)) {
      sum += 101;
    } else if (t.isFake) {
      sum += okeyNumber;
    } else {
      sum += t.number;
    }
  }
  return sum;
}

function finishOkeyRound(
  state: Okey101FullState,
  winnerSeat: number | null,
  reason: string,
  doubleFinish = false
): Okey101FullState {
  const mult = doubleFinish && state.options.okeyAtmaCarpani ? 2 : 1;
  const penalties: Record<number, number> = {};

  for (const s of state.activeSeats) {
    const extra = state.livePenalties[s] ?? 0;
    if (s === winnerSeat) {
      penalties[s] = -101 * mult + extra;
    } else if (!state.openedSeats.includes(s)) {
      penalties[s] = 202 * mult + extra;
    } else {
      const handPts = calcHandPenalty(state.hands[s], state.okeyColor, state.okeyNumber);
      const pairMult = state.openedByPairs.includes(s) ? 2 : 1;
      penalties[s] = handPts * pairMult * mult + extra;
    }
  }

  let teamPenalties: [number, number] | null = null;
  if (state.options.paired && state.activeSeats.length === 4) {
    const team0 = (penalties[0] ?? 0) + (penalties[2] ?? 0);
    const team1 = (penalties[1] ?? 0) + (penalties[3] ?? 0);
    teamPenalties = [team0, team1];
  }

  return {
    ...state,
    phase: 'finished',
    winnerSeat,
    penalties,
    teamPenalties,
    notice: mult === 2 ? `${reason} (2x Çarpan!)` : reason,
  };
}

export function applyOkey101Action(
  state: Okey101FullState,
  seatIndex: number,
  action: Record<string, unknown>,
  allowAnySeat = false
): { state: Okey101FullState; error?: string } {
  if (state.phase === 'finished') return { state, error: 'El tamamlandı.' };
  const turnSeat = state.activeSeats[state.turnIdx];
  const actorSeat = allowAnySeat ? turnSeat : seatIndex;
  if (actorSeat !== turnSeat) return { state, error: 'Sıra sende değil.' };

  const kind = String(action.kind ?? '');

  if (kind === 'draw_deck') {
    if (state.phase !== 'draw') return { state, error: 'Önce taş atmalı veya el açmalısın.' };
    if (state.deck.length === 0) {
      return { state: finishOkeyRound(state, null, 'Ortada taş bitti! El puanları hesaplandı.') };
    }
    const deck = [...state.deck];
    const drawn = deck.pop()!;
    const hands = {
      ...state.hands,
      [actorSeat]: [...state.hands[actorSeat], drawn],
    };
    return {
      state: {
        ...state,
        deck,
        hands,
        turnSideTile: null,
        turnSideFromSeat: null,
        turnSidePenaltyApplied: false,
        sideObligationMet: false,
        sideDrawBlockedThisTurn: false,
        openedThisTurn: false,
        phase: 'action',
        notice: 'Ortadan taş çekildi. El açabilir, işleyebilir veya taş atabilirsin.',
      },
    };
  }

  if (kind === 'draw_discard') {
    if (state.phase !== 'draw') return { state, error: 'Şu an yandan taş çekilemez.' };
    if (state.sideDrawBlockedThisTurn) {
      return {
        state,
        error: 'Yandaki taşı geri bıraktığın için bu tur ortadan taş çekmelisin.',
      };
    }
    if (state.lastDiscardSeat === null || state.discards[state.lastDiscardSeat].length === 0) {
      return { state, error: 'Yanda alınacak taş yok.' };
    }
    const fromSeat = state.lastDiscardSeat;
    const fromPile = [...state.discards[fromSeat]];
    const drawn = fromPile.pop()!;
    const discards = { ...state.discards, [fromSeat]: fromPile };
    const hands = {
      ...state.hands,
      [actorSeat]: [...state.hands[actorSeat], drawn],
    };
    const warn = state.options.yandanAlmaCezali
      ? ' (Yandan alma cezalı: Seri 10x, Çift 20x)'
      : '';
    return {
      state: {
        ...state,
        discards,
        hands,
        turnSideTile: drawn,
        turnSideFromSeat: fromSeat,
        turnSidePenaltyApplied: false,
        sideObligationMet: false,
        sideDrawBlockedThisTurn: false,
        openedThisTurn: false,
        phase: 'action',
        notice: `Yandan taş alındı! Bu tur el açmak zorunlu; açamıyorsan taşı geri bırakıp ortadan çek.${warn}`,
      },
    };
  }

  if (kind === 'return_side_tile') {
    if (
      state.phase !== 'action' ||
      !state.turnSideTile ||
      state.turnSideFromSeat === null ||
      state.sideObligationMet
    ) {
      return { state, error: 'Geri bırakılacak yan taş yok.' };
    }

    const sideTile = state.turnSideTile;
    const fromSeat = state.turnSideFromSeat;
    const hand = state.hands[actorSeat];
    if (!hand.some((t) => t.id === sideTile.id)) {
      return { state, error: 'Yandan alınan taş elinde bulunamadı.' };
    }

    const handWithoutSide = hand.filter((t) => t.id !== sideTile.id);
    const restoredDiscards = {
      ...state.discards,
      [fromSeat]: [...(state.discards[fromSeat] ?? []), sideTile],
    };

    const drawFromDeck = Boolean(action.drawFromDeck);
    if (drawFromDeck) {
      if (state.deck.length === 0) {
        return {
          state: finishOkeyRound(
            {
              ...state,
              hands: { ...state.hands, [actorSeat]: handWithoutSide },
              discards: restoredDiscards,
              lastDiscardSeat: fromSeat,
              turnSideTile: null,
              turnSideFromSeat: null,
              turnSidePenaltyApplied: false,
              sideObligationMet: false,
              sideDrawBlockedThisTurn: false,
            },
            null,
            'Yandaki taş geri bırakıldı ancak ortada taş kalmadı! Puanlar hesaplandı.'
          ),
        };
      }

      const deck = [...state.deck];
      const drawn = deck.pop()!;
      return {
        state: {
          ...state,
          deck,
          hands: { ...state.hands, [actorSeat]: [...handWithoutSide, drawn] },
          discards: restoredDiscards,
          lastDiscardSeat: fromSeat,
          turnSideTile: null,
          turnSideFromSeat: null,
          turnSidePenaltyApplied: false,
          sideObligationMet: false,
          sideDrawBlockedThisTurn: false,
          openedThisTurn: false,
          phase: 'action',
          notice: 'Yandaki taş geri bırakıldı ve ortadan taş çekildi.',
        },
      };
    }

    return {
      state: {
        ...state,
        hands: { ...state.hands, [actorSeat]: handWithoutSide },
        discards: restoredDiscards,
        lastDiscardSeat: fromSeat,
        turnSideTile: null,
        turnSideFromSeat: null,
        turnSidePenaltyApplied: false,
        sideObligationMet: false,
        sideDrawBlockedThisTurn: true,
        openedThisTurn: false,
        phase: 'draw',
        notice: 'Yandaki taş geri bırakıldı. Şimdi ortadan taş çekmelisin.',
      },
    };
  }

  if (kind === 'open_melds') {
    if (state.phase !== 'action') return { state, error: 'Önce taş çekmelisin.' };
    const groups = action.groups as string[][];
    if (!Array.isArray(groups) || groups.length === 0) {
      return { state, error: 'Açılacak per veya seri seçmelisin.' };
    }

    const hand = [...state.hands[actorSeat]];
    const usedIds = new Set<string>();
    const newMelds: TableMeld[] = [];
    let totalPoints = 0;

    for (let i = 0; i < groups.length; i++) {
      const ids = groups[i];
      const tiles: OkeyTile[] = [];
      for (const id of ids) {
        if (usedIds.has(id)) return { state, error: 'Aynı taş iki grupta kullanılamaz.' };
        const found = hand.find((t) => t.id === id);
        if (!found) return { state, error: 'Seçilen taş elinde bulunamadı.' };
        usedIds.add(id);
        tiles.push(found);
      }
      const check = validateOkeyMeld(tiles, state.okeyColor, state.okeyNumber);
      if (!check.valid || !check.kind) {
        return { state, error: `${i + 1}. grup geçerli bir per veya seri değil.` };
      }
      totalPoints += check.points;
      newMelds.push({
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ownerSeat: actorSeat,
        kind: check.kind,
        tiles: check.ordered,
        points: check.points,
      });
    }

    const alreadyOpened = state.openedSeats.includes(actorSeat);
    const { requiredMeldPoints } = getRequiredThresholds(state, actorSeat);

    if (!alreadyOpened && totalPoints < requiredMeldPoints) {
      return {
        state,
        error: `El açmak için en az ${requiredMeldPoints} puan gerekir (Seçilen: ${totalPoints}).`,
      };
    }

    const livePenalties = { ...state.livePenalties };
    let penaltyMsg = '';
    let turnSidePenaltyApplied = state.turnSidePenaltyApplied;

    // Yandan alma cezalı: Seri/Per açarsa 10x
    if (
      state.options.yandanAlmaCezali &&
      state.turnSideTile &&
      !turnSidePenaltyApplied
    ) {
      const val = sideTileNumericValue(state.turnSideTile, state.okeyNumber);
      const pen = val * 10;
      livePenalties[actorSeat] = (livePenalties[actorSeat] ?? 0) + pen;
      turnSidePenaltyApplied = true;
      penaltyMsg = ` · Yandan alma (Seri 10x): +${pen} ceza!`;
    }

    const remainingHand = hand.filter((t) => !usedIds.has(t.id));
    const openedSeats = alreadyOpened ? state.openedSeats : [...state.openedSeats, actorSeat];
    const openedScoreBySeat = { ...state.openedScoreBySeat };
    if (!alreadyOpened) {
      openedScoreBySeat[actorSeat] = totalPoints;
    }

    const nextState: Okey101FullState = {
      ...state,
      hands: { ...state.hands, [actorSeat]: remainingHand },
      openedSeats,
      openedScoreBySeat,
      livePenalties,
      turnSidePenaltyApplied,
      sideObligationMet: state.turnSideTile ? true : state.sideObligationMet,
      openedThisTurn: state.openedThisTurn || !alreadyOpened,
      tableMelds: [...state.tableMelds, ...newMelds],
      notice: alreadyOpened
        ? `Masaya yeni per/seri indirildi (+${totalPoints} puan).${penaltyMsg}`
        : `${totalPoints} puan ile el açıldı!${penaltyMsg}`,
    };

    if (remainingHand.length === 0) {
      return {
        state: finishOkeyRound(
          nextState,
          actorSeat,
          'Oyuncu elindeki tüm taşları bitirdi!',
          !alreadyOpened
        ),
      };
    }
    return { state: nextState };
  }

  if (kind === 'open_pairs') {
    if (state.phase !== 'action') return { state, error: 'Önce taş çekmelisin.' };
    const groups = action.groups as string[][];
    const { requiredPairs } = getRequiredThresholds(state, actorSeat);
    if (!Array.isArray(groups) || groups.length < requiredPairs) {
      return { state, error: `Çift açmak için en az ${requiredPairs} çift seçmelisin.` };
    }
    const hand = [...state.hands[actorSeat]];
    const usedIds = new Set<string>();
    const newMelds: TableMeld[] = [];

    for (const ids of groups) {
      if (ids.length !== 2) return { state, error: 'Her çift 2 taştan oluşmalıdır.' };
      const tiles: OkeyTile[] = [];
      for (const id of ids) {
        if (usedIds.has(id)) return { state, error: 'Aynı taş iki kez kullanılamaz.' };
        const found = hand.find((t) => t.id === id);
        if (!found) return { state, error: 'Seçilen taş elinde bulunamadı.' };
        usedIds.add(id);
        tiles.push(found);
      }
      if (!validateOkeyPair(tiles, state.okeyColor, state.okeyNumber)) {
        return { state, error: 'Seçilen gruplardan biri geçerli çift değil.' };
      }
      newMelds.push({
        id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ownerSeat: actorSeat,
        kind: 'pair',
        tiles,
        points: 0,
      });
    }

    const alreadyOpened = state.openedSeats.includes(actorSeat);
    const livePenalties = { ...state.livePenalties };
    let penaltyMsg = '';
    let turnSidePenaltyApplied = state.turnSidePenaltyApplied;

    // Yandan alma cezalı: Çift açarsa 20x
    if (
      state.options.yandanAlmaCezali &&
      state.turnSideTile &&
      !turnSidePenaltyApplied
    ) {
      const val = sideTileNumericValue(state.turnSideTile, state.okeyNumber);
      const pen = val * 20;
      livePenalties[actorSeat] = (livePenalties[actorSeat] ?? 0) + pen;
      turnSidePenaltyApplied = true;
      penaltyMsg = ` · Yandan alma (Çift 20x): +${pen} ceza!`;
    }

    const remainingHand = hand.filter((t) => !usedIds.has(t.id));
    const openedSeats = alreadyOpened ? state.openedSeats : [...state.openedSeats, actorSeat];
    const openedByPairs = state.openedByPairs.includes(actorSeat)
      ? state.openedByPairs
      : [...state.openedByPairs, actorSeat];
    const openedPairsBySeat = {
      ...state.openedPairsBySeat,
      [actorSeat]: Math.max(state.openedPairsBySeat[actorSeat] ?? 0, groups.length),
    };

    const nextState: Okey101FullState = {
      ...state,
      hands: { ...state.hands, [actorSeat]: remainingHand },
      openedSeats,
      openedByPairs,
      openedPairsBySeat,
      livePenalties,
      turnSidePenaltyApplied,
      sideObligationMet: state.turnSideTile ? true : state.sideObligationMet,
      openedThisTurn: state.openedThisTurn || !alreadyOpened,
      tableMelds: [...state.tableMelds, ...newMelds],
      notice: `${groups.length} çift ile el açıldı!${penaltyMsg}`,
    };
    if (remainingHand.length === 0) {
      return {
        state: finishOkeyRound(nextState, actorSeat, 'Çift açarak el bitti!', !alreadyOpened),
      };
    }
    return { state: nextState };
  }

  if (kind === 'layoff') {
    if (state.phase !== 'action') return { state, error: 'Önce taş çekmelisin.' };
    if (!state.openedSeats.includes(actorSeat)) {
      return { state, error: 'İşlemek için önce elini açmalısın.' };
    }
    const tileId = String(action.tileId ?? '');
    const meldId = String(action.meldId ?? '');
    const hand = state.hands[actorSeat];
    const tile = hand.find((t) => t.id === tileId);
    if (!tile) return { state, error: 'Taş elinde bulunamadı.' };

    const meldIdx = state.tableMelds.findIndex((m) => m.id === meldId);
    if (meldIdx === -1) return { state, error: 'Hedef per/seri bulunamadı.' };
    const targetMeld = state.tableMelds[meldIdx];
    if (targetMeld.kind === 'pair') return { state, error: 'Çiftlere taş işlenemez.' };

    const check = validateOkeyLayoff(targetMeld, tile, state.okeyColor, state.okeyNumber);
    if (!check.valid || !check.kind) {
      return { state, error: 'Bu taş seçilen per/seriye uymuyor.' };
    }

    const livePenalties = { ...state.livePenalties };
    let penaltyMsg = '';
    let turnSidePenaltyApplied = state.turnSidePenaltyApplied;
    if (
      state.options.yandanAlmaCezali &&
      state.turnSideTile &&
      !turnSidePenaltyApplied
    ) {
      const val = sideTileNumericValue(state.turnSideTile, state.okeyNumber);
      const mult = state.openedByPairs.includes(actorSeat) ? 20 : 10;
      const pen = val * mult;
      livePenalties[actorSeat] = (livePenalties[actorSeat] ?? 0) + pen;
      turnSidePenaltyApplied = true;
      penaltyMsg = ` · Yandan alma (${mult}x): +${pen} ceza!`;
    }

    const updatedMelds = [...state.tableMelds];
    updatedMelds[meldIdx] = {
      ...targetMeld,
      tiles: check.ordered,
      points: check.points,
    };
    const remainingHand = hand.filter((t) => t.id !== tileId);
    const nextState: Okey101FullState = {
      ...state,
      hands: { ...state.hands, [actorSeat]: remainingHand },
      livePenalties,
      turnSidePenaltyApplied,
      sideObligationMet: state.turnSideTile ? true : state.sideObligationMet,
      tableMelds: updatedMelds,
      notice: `Taş masaya işlendi!${penaltyMsg}`,
    };
    if (remainingHand.length === 0) {
      return {
        state: finishOkeyRound(
          nextState,
          actorSeat,
          'Son taş işlendi ve el bitti!',
          state.openedThisTurn
        ),
      };
    }
    return { state: nextState };
  }

  if (kind === 'discard') {
    if (state.phase !== 'action') return { state, error: 'Önce taş çekmelisin.' };
    if (state.turnSideTile !== null && !state.sideObligationMet) {
      const alreadyOpened = state.openedSeats.includes(actorSeat);
      return {
        state,
        error: alreadyOpened
          ? 'Yandan taş aldığın için bu tur masaya taş açmalı veya işlemelisin. Yapamıyorsan taşı geri bırakıp ortadan çek.'
          : 'Yandan taş aldığın için bu tur el açmak zorunlu. Açamıyorsan taşı geri bırakıp ortadan çek.',
      };
    }
    const tileId = String(action.tileId ?? '');
    const hand = state.hands[actorSeat];
    const tile = hand.find((t) => t.id === tileId);
    if (!tile) return { state, error: 'Atılacak taş elinde bulunamadı.' };

    const remainingHand = hand.filter((t) => t.id !== tileId);
    const discards = {
      ...state.discards,
      [actorSeat]: [...state.discards[actorSeat], tile],
    };

    const livePenalties = { ...state.livePenalties };
    const penaltyNotes: string[] = [];

    // İşlek atma cezalı: discarding a tile that fits any opened table meld (+101)
    if (state.options.islekAtmaCezali && remainingHand.length > 0 && state.tableMelds.length > 0) {
      const isPlayableOnTable = state.tableMelds.some(
        (m) =>
          m.kind !== 'pair' &&
          validateOkeyLayoff(m, tile, state.okeyColor, state.okeyNumber).valid
      );
      if (isPlayableOnTable) {
        livePenalties[actorSeat] = (livePenalties[actorSeat] ?? 0) + 101;
        penaltyNotes.push('İşlek taş atıldı: +101 ceza');
      }
    }

    const nextBase: Okey101FullState = {
      ...state,
      hands: { ...state.hands, [actorSeat]: remainingHand },
      discards,
      livePenalties,
      turnSideTile: null,
      turnSideFromSeat: null,
      turnSidePenaltyApplied: false,
      sideObligationMet: false,
      sideDrawBlockedThisTurn: false,
      openedThisTurn: false,
      lastDiscardSeat: actorSeat,
    };

    if (remainingHand.length === 0) {
      const discardedWild = isWildOkey(tile, state.okeyColor, state.okeyNumber);
      return {
        state: finishOkeyRound(
          nextBase,
          actorSeat,
          discardedWild ? 'Okey atarak el bitti!' : 'Son taş atıldı! El bitti.',
          discardedWild || state.openedThisTurn
        ),
      };
    }

    if (state.deck.length === 0) {
      return { state: finishOkeyRound(nextBase, null, 'Destede taş kalmadı! Puanlar hesaplandı.') };
    }

    const nextTurnIdx = (state.turnIdx + 1) % state.activeSeats.length;
    return {
      state: {
        ...nextBase,
        turnIdx: nextTurnIdx,
        phase: 'draw',
        notice:
          penaltyNotes.length > 0
            ? `${penaltyNotes.join(' · ')}! Sıra geçti.`
            : 'Taş atıldı. Sıradaki oyuncu ortadan veya yandan taş çekebilir.',
      },
    };
  }

  return { state, error: 'Bilinmeyen Okey 101 hamlesi.' };
}
