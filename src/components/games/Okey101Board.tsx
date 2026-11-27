import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  FlipHorizontal2,
  Layers,
  MoveHorizontal,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Undo2,
} from 'lucide-react';
import {
  validateOkeyLayoff,
  validateOkeyMeld,
  validateOkeyPair,
  type Okey101ClientState,
  type OkeyColor,
  type OkeyTile,
} from '../../shared/okey101';
import { sound } from '../../game/sound';

interface Okey101BoardProps {
  state: Okey101ClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

const ISTAKA_COLS = 14;
const ISTAKA_ROWS = 2;
const ISTAKA_SLOTS = ISTAKA_COLS * ISTAKA_ROWS; // 28 wooden rack slots

const COLOR_TEXT: Record<OkeyColor, string> = {
  red: 'text-[#c82323]',
  black: 'text-[#1c1917]',
  blue: 'text-[#1d4ed8]',
  yellow: 'text-[#b45309]',
};

const COLOR_DOT: Record<OkeyColor, string> = {
  red: 'bg-[#dc2626]',
  black: 'bg-[#1c1917]',
  blue: 'bg-[#2563eb]',
  yellow: 'bg-[#d97706]',
};

const COLOR_ORDER: Record<string, number> = {
  red: 0,
  black: 1,
  blue: 2,
  yellow: 3,
  fake: 4,
};

function buildArrangedSlots(hand: OkeyTile[], mode: 'run' | 'set'): (string | null)[] {
  const slots: (string | null)[] = Array(ISTAKA_SLOTS).fill(null);
  const sorted = [...hand];

  if (mode === 'run') {
    sorted.sort((a, b) => {
      if (a.color !== b.color) return COLOR_ORDER[a.color] - COLOR_ORDER[b.color];
      return a.number - b.number;
    });
  } else {
    sorted.sort((a, b) => {
      if (a.number !== b.number) return a.number - b.number;
      return COLOR_ORDER[a.color] - COLOR_ORDER[b.color];
    });
  }

  // Try inserting 1-slot visual spacers between groups when enough room exists
  const itemsWithSpacers: (string | null)[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    if (i > 0) {
      const prev = sorted[i - 1];
      const groupChanged =
        mode === 'run'
          ? cur.color !== prev.color || cur.number - prev.number > 1
          : cur.number !== prev.number;
      if (groupChanged) {
        itemsWithSpacers.push(null);
      }
    }
    itemsWithSpacers.push(cur.id);
  }

  // Only keep spacers if everything fits cleanly in 28 slots; otherwise pack sequentially
  const useSpacers = itemsWithSpacers.length <= ISTAKA_SLOTS;
  const source = useSpacers ? itemsWithSpacers : sorted.map((t) => t.id);

  let idx = 0;
  for (const id of source) {
    if (idx >= ISTAKA_SLOTS) break;
    // Avoid leading blank at start of row 2
    if (id === null && (idx === 0 || idx === ISTAKA_COLS)) continue;
    slots[idx] = id;
    idx++;
  }
  return slots;
}

function reconcileSlots(
  existing: (string | null)[] | undefined,
  hand: OkeyTile[]
): (string | null)[] {
  const handIds = new Set(hand.map((t) => t.id));
  if (!existing || existing.length !== ISTAKA_SLOTS) {
    return buildArrangedSlots(hand, 'run');
  }

  // If zero tiles overlap (fresh round), arrange freshly
  let overlap = 0;
  for (const id of existing) {
    if (id && handIds.has(id)) overlap++;
  }
  if (overlap === 0 && hand.length > 0) {
    return buildArrangedSlots(hand, 'run');
  }

  const next: (string | null)[] = existing.map((id) =>
    id && handIds.has(id) ? id : null
  );
  const placed = new Set(next.filter((x): x is string => x !== null));

  for (const tile of hand) {
    if (placed.has(tile.id)) continue;
    const emptyIdx = next.indexOf(null);
    if (emptyIdx !== -1) {
      next[emptyIdx] = tile.id;
      placed.add(tile.id);
    }
  }
  return next;
}

/**
 * Moves, slides (kaydırma), or swaps (yer değiştirme) a tile on the 2x14 wooden Istaka.
 */
function relocateTileOnIstaka(
  slots: (string | null)[],
  fromIdx: number,
  toIdx: number,
  dragMode: 'slide' | 'swap'
): (string | null)[] {
  if (fromIdx === toIdx) return slots;
  const movingId = slots[fromIdx];
  if (!movingId) return slots;

  const next = [...slots];

  // Empty destination slot -> simple direct move
  if (next[toIdx] === null) {
    next[toIdx] = movingId;
    next[fromIdx] = null;
    return next;
  }

  // Explicit swap mode -> direct yer değiştirme
  if (dragMode === 'swap') {
    next[fromIdx] = next[toIdx];
    next[toIdx] = movingId;
    return next;
  }

  // Slide mode (kaydırma) -> shift neighboring tiles along target row toward nearest empty slot
  const rowStart = Math.floor(toIdx / ISTAKA_COLS) * ISTAKA_COLS;
  const rowEnd = rowStart + ISTAKA_COLS - 1;

  // Lift moving tile out of its old slot first
  next[fromIdx] = null;

  let rightEmpty = -1;
  for (let i = toIdx + 1; i <= rowEnd; i++) {
    if (next[i] === null) {
      rightEmpty = i;
      break;
    }
  }
  let leftEmpty = -1;
  for (let i = toIdx - 1; i >= rowStart; i--) {
    if (next[i] === null) {
      leftEmpty = i;
      break;
    }
  }

  if (rightEmpty !== -1 || leftEmpty !== -1) {
    const rightDist = rightEmpty !== -1 ? rightEmpty - toIdx : Infinity;
    const leftDist = leftEmpty !== -1 ? toIdx - leftEmpty : Infinity;

    if (rightDist <= leftDist) {
      for (let i = rightEmpty; i > toIdx; i--) {
        next[i] = next[i - 1];
      }
      next[toIdx] = movingId;
    } else {
      for (let i = leftEmpty; i < toIdx; i++) {
        next[i] = next[i + 1];
      }
      next[toIdx] = movingId;
    }
    return next;
  }

  // Target row is completely full -> gracefully swap instead of failing
  const swapped = [...slots];
  swapped[fromIdx] = swapped[toIdx];
  swapped[toIdx] = movingId;
  return swapped;
}

function TileVisual({
  tile,
  selected,
  staged,
  small,
  rack,
  dragging,
  flipped,
  fromSide,
}: {
  tile: OkeyTile;
  okeyColor?: OkeyColor;
  okeyNumber?: number;
  selected?: boolean;
  staged?: boolean;
  small?: boolean;
  rack?: boolean;
  dragging?: boolean;
  flipped?: boolean;
  fromSide?: boolean;
}) {
  const colorClass = tile.isFake ? 'text-purple-700' : COLOR_TEXT[tile.color as OkeyColor];
  const dotClass = tile.isFake ? 'bg-purple-600' : COLOR_DOT[tile.color as OkeyColor];

  const sizeClass = small
    ? 'w-7 h-10 mland:w-6 mland:h-8 py-1 mland:py-0.5 px-0.5 text-xs mland:text-[10px]'
    : rack
    ? 'w-full h-12 sm:h-14 mland:h-9 py-1 mland:py-0.5 px-0.5 text-sm sm:text-base mland:text-xs'
    : 'w-10 h-14 sm:w-11 sm:h-[62px] mland:w-8 mland:h-11 py-1.5 mland:py-0.5 px-1 text-base sm:text-lg mland:text-xs';

  const stateClass = dragging
    ? 'scale-110 -rotate-2 shadow-2xl ring-2 ring-amber-300'
    : selected
    ? '-translate-y-2 ring-2 ring-amber-400 shadow-lg'
    : staged
    ? 'opacity-40 scale-95'
    : fromSide
    ? 'ring-2 ring-emerald-400/85 shadow-md'
    : 'shadow-sm';

  if (flipped) {
    return (
      <div
        className={`relative flex items-center justify-center rounded-md border select-none transition-transform duration-150 ${sizeClass} bg-gradient-to-b from-[#e8d7b9] to-[#cfb68c] border-[#a5865a] ${stateClass}`}
      >
        <div className="w-[68%] h-[74%] rounded-[3px] border border-[#b49669]/65 bg-[#dfd0b1]/45 flex items-center justify-center">
          <span className="w-2 h-2 rounded-full border border-[#a8895d]/70" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-between rounded-md border select-none transition-transform duration-150 ${sizeClass} bg-gradient-to-b from-[#fffcf5] to-[#ebd9ba] border-[#c4a77d] ${stateClass}`}
    >
      <span className={`font-mono-num font-bold leading-none ${colorClass}`}>
        {tile.isFake ? '♣' : tile.number}
      </span>
      <span className={`rounded-full ${small ? 'w-1.5 h-1.5' : 'w-2 h-2'} ${dotClass}`} />
    </div>
  );
}

interface DragState {
  tileId: string;
  fromSlot: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  isDragging: boolean;
  overSlot: number | null;
}

export function Okey101Board({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: Okey101BoardProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [stagedGroups, setStagedGroups] = useState<string[][]>([]);
  const [dragMode, setDragMode] = useState<'slide' | 'swap'>('slide');
  const [slotsBySeat, setSlotsBySeat] = useState<Record<number, (string | null)[]>>({});
  const [flippedBySeat, setFlippedBySeat] = useState<Record<number, Record<string, boolean>>>({});
  const [drag, setDrag] = useState<DragState | null>(null);

  const seatKey = state.mySeat ?? -1;
  const currentFlipped = flippedBySeat[seatKey] ?? {};

  // Reconcile the current seat's wooden rack slots whenever hand updates
  useEffect(() => {
    setSlotsBySeat((prev) => {
      const reconciled = reconcileSlots(prev[seatKey], state.myHand);
      const current = prev[seatKey];
      if (
        current &&
        current.length === reconciled.length &&
        current.every((v, i) => v === reconciled[i])
      ) {
        return prev;
      }
      return { ...prev, [seatKey]: reconciled };
    });
  }, [seatKey, state.myHand]);

  const currentSlots = useMemo(
    () => reconcileSlots(slotsBySeat[seatKey], state.myHand),
    [slotsBySeat, seatKey, state.myHand]
  );

  const tileMap = useMemo(() => {
    const map = new Map<string, OkeyTile>();
    for (const t of state.myHand) map.set(t.id, t);
    return map;
  }, [state.myHand]);

  const isMyTurn =
    state.phase !== 'finished' &&
    (practiceMode || (state.mySeat !== null && state.mySeat === state.turnSeat));

  const alreadyOpened =
    state.mySeat !== null && state.openedSeats.includes(state.mySeat);

  // Clean staged groups & selection whenever hand changes
  const handIdSet = useMemo(() => new Set(state.myHand.map((t) => t.id)), [state.myHand]);
  const activeStaged = useMemo(
    () => stagedGroups.filter((g) => g.every((id) => handIdSet.has(id))),
    [stagedGroups, handIdSet]
  );
  const stagedIdSet = useMemo(
    () => new Set(activeStaged.flat()),
    [activeStaged]
  );
  const activeSelected = useMemo(
    () => selectedIds.filter((id) => handIdSet.has(id) && !stagedIdSet.has(id)),
    [selectedIds, handIdSet, stagedIdSet]
  );

  // Map each tile to its physical ıstaka slot index so evaluation strictly follows left-to-right placement
  const slotIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    currentSlots.forEach((id, idx) => {
      if (id) map.set(id, idx);
    });
    return map;
  }, [currentSlots]);

  const orderedSelectedIds = useMemo(
    () =>
      [...activeSelected].sort(
        (a, b) => (slotIndexMap.get(a) ?? 999) - (slotIndexMap.get(b) ?? 999)
      ),
    [activeSelected, slotIndexMap]
  );

  // Selected tiles must sit side-by-side (yanyana) on the same ıstaka row to be calculated
  const areSelectedAdjacent = useMemo(() => {
    if (orderedSelectedIds.length <= 1) return true;
    const indices = orderedSelectedIds
      .map((id) => slotIndexMap.get(id))
      .filter((idx): idx is number => idx !== undefined);
    if (indices.length !== orderedSelectedIds.length) return false;
    const row = Math.floor(indices[0] / ISTAKA_COLS);
    for (let i = 1; i < indices.length; i++) {
      if (Math.floor(indices[i] / ISTAKA_COLS) !== row) return false;
      if (indices[i] !== indices[i - 1] + 1) return false;
    }
    return true;
  }, [orderedSelectedIds, slotIndexMap]);

  // Evaluate currently selected tiles in their exact left-to-right ıstaka order
  const selectedTiles = useMemo(
    () =>
      orderedSelectedIds
        .map((id) => tileMap.get(id))
        .filter((t): t is OkeyTile => Boolean(t)),
    [orderedSelectedIds, tileMap]
  );

  const selectedMeldEval = useMemo(() => {
    if (!areSelectedAdjacent) {
      return { valid: false, points: 0, ordered: selectedTiles };
    }
    return validateOkeyMeld(selectedTiles, state.okeyColor, state.okeyNumber);
  }, [areSelectedAdjacent, selectedTiles, state.okeyColor, state.okeyNumber]);

  const selectedIsPair = useMemo(() => {
    if (!areSelectedAdjacent) return false;
    return validateOkeyPair(selectedTiles, state.okeyColor, state.okeyNumber);
  }, [areSelectedAdjacent, selectedTiles, state.okeyColor, state.okeyNumber]);

  // Live scan of contiguous side-by-side valid melds currently arranged on the ıstaka
  const rackArrangedSummary = useMemo(() => {
    let totalPoints = 0;
    let groupCount = 0;
    for (let row = 0; row < ISTAKA_ROWS; row++) {
      let block: OkeyTile[] = [];
      const flush = () => {
        if (block.length >= 3) {
          const res = validateOkeyMeld(block, state.okeyColor, state.okeyNumber);
          if (res.valid) {
            totalPoints += res.points;
            groupCount += 1;
          }
        }
        block = [];
      };
      for (let col = 0; col < ISTAKA_COLS; col++) {
        const id = currentSlots[row * ISTAKA_COLS + col];
        if (!id || stagedIdSet.has(id)) {
          flush();
          continue;
        }
        const tile = tileMap.get(id);
        if (!tile) {
          flush();
          continue;
        }
        block.push(tile);
      }
      flush();
    }
    return { totalPoints, groupCount };
  }, [currentSlots, stagedIdSet, tileMap, state.okeyColor, state.okeyNumber]);

  // Evaluate all staged groups
  const stagedSummary = useMemo(() => {
    let totalPoints = 0;
    let allPairs = activeStaged.length > 0;
    let allMelds = activeStaged.length > 0;

    for (const grp of activeStaged) {
      const tiles = grp
        .map((id) => tileMap.get(id))
        .filter((t): t is OkeyTile => Boolean(t));
      const meld = validateOkeyMeld(tiles, state.okeyColor, state.okeyNumber);
      const pair = validateOkeyPair(tiles, state.okeyColor, state.okeyNumber);
      if (meld.valid) {
        totalPoints += meld.points;
      } else {
        allMelds = false;
      }
      if (!pair) {
        allPairs = false;
      }
    }
    return { totalPoints, allMelds, allPairs };
  }, [activeStaged, tileMap, state.okeyColor, state.okeyNumber]);

  const toggleTile = (id: string) => {
    if (stagedIdSet.has(id)) return;
    sound.playTileClink();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Refs to avoid stale closures inside window pointer listeners
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;
  const slotsRef = useRef(currentSlots);
  slotsRef.current = currentSlots;
  const dragModeRef = useRef(dragMode);
  dragModeRef.current = dragMode;
  const stagedIdSetRef = useRef(stagedIdSet);
  stagedIdSetRef.current = stagedIdSet;

  useEffect(() => {
    if (!drag) return;

    const findSlotAtPoint = (x: number, y: number): number | null => {
      const elements = document.elementsFromPoint(x, y);
      for (const el of elements) {
        const attr = (el as HTMLElement).dataset?.istakaSlot;
        if (attr !== undefined) {
          const parsed = Number(attr);
          if (!Number.isNaN(parsed)) return parsed;
        }
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const nextDragging = cur.isDragging || dist >= 8;
      const overSlot = nextDragging ? findSlotAtPoint(e.clientX, e.clientY) : cur.overSlot;
      setDrag({
        ...cur,
        curX: e.clientX,
        curY: e.clientY,
        isDragging: nextDragging,
        overSlot,
      });
    };

    const handlePointerUp = () => {
      const cur = dragRef.current;
      if (!cur) return;
      if (!cur.isDragging) {
        if (!stagedIdSetRef.current.has(cur.tileId)) {
          sound.playTileClink();
          setSelectedIds((prev) =>
            prev.includes(cur.tileId)
              ? prev.filter((x) => x !== cur.tileId)
              : [...prev, cur.tileId]
          );
        }
      } else if (cur.overSlot !== null && cur.overSlot !== cur.fromSlot) {
        const updated = relocateTileOnIstaka(
          slotsRef.current,
          cur.fromSlot,
          cur.overSlot,
          dragModeRef.current
        );
        sound.playTileClink();
        setSlotsBySeat((prev) => ({ ...prev, [seatKey]: updated }));
      }
      setDrag(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [Boolean(drag), seatKey]);

  const handleTilePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    slotIndex: number,
    tileId: string
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    setDrag({
      tileId,
      fromSlot: slotIndex,
      startX: e.clientX,
      startY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      isDragging: false,
      overSlot: slotIndex,
    });
  };

  // Tapping an empty rack slot while 1 tile is selected also moves that tile into the slot
  const handleEmptySlotClick = (targetSlot: number) => {
    if (activeSelected.length !== 1) return;
    const tileId = activeSelected[0];
    const fromIdx = currentSlots.indexOf(tileId);
    if (fromIdx === -1 || fromIdx === targetSlot) return;
    const updated = relocateTileOnIstaka(currentSlots, fromIdx, targetSlot, 'slide');
    sound.playTileClink();
    setSlotsBySeat((prev) => ({ ...prev, [seatKey]: updated }));
    setSelectedIds([]);
  };

  const arrangeRack = (mode: 'run' | 'set') => {
    sound.playWoodTap(410, 0.1);
    const arranged = buildArrangedSlots(state.myHand, mode);
    setSlotsBySeat((prev) => ({ ...prev, [seatKey]: arranged }));
  };

  const addSelectedToStage = () => {
    if (selectedMeldEval.valid || selectedIsPair) {
      sound.playWoodTap(420, 0.12);
      setStagedGroups((prev) => [...prev, orderedSelectedIds]);
      setSelectedIds([]);
    }
  };

  const removeStagedGroup = (idx: number) => {
    setStagedGroups((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleOpenMelds = () => {
    const groupsToSend =
      activeStaged.length > 0
        ? activeStaged
        : selectedMeldEval.valid
        ? [orderedSelectedIds]
        : [];
    if (groupsToSend.length === 0) return;
    sound.playVictory();
    onAction({ kind: 'open_melds', groups: groupsToSend });
    setStagedGroups([]);
    setSelectedIds([]);
  };

  const handleOpenPairs = () => {
    if (!stagedSummary.allPairs || activeStaged.length < state.requiredPairs) return;
    sound.playVictory();
    onAction({ kind: 'open_pairs', groups: activeStaged });
    setStagedGroups([]);
    setSelectedIds([]);
  };

  const handleDiscard = () => {
    if (
      !isMyTurn ||
      state.phase !== 'action' ||
      state.mustOpenOrReturnSideTile ||
      activeSelected.length !== 1
    ) {
      return;
    }
    sound.playTileClink();
    onAction({ kind: 'discard', tileId: activeSelected[0] });
    setSelectedIds([]);
    setStagedGroups([]);
  };

  const handleLayoffOnMeld = (meldId: string) => {
    if (!isMyTurn || state.phase !== 'action' || !alreadyOpened || activeSelected.length !== 1) return;
    sound.playTileClink();
    onAction({ kind: 'layoff', tileId: activeSelected[0], meldId });
    setSelectedIds([]);
  };

  const viewerSeat = state.mySeat ?? state.activeSeats[0] ?? 0;
  const viewerIdx = Math.max(0, state.activeSeats.indexOf(viewerSeat));
  const leftSeat =
    state.activeSeats[
      (viewerIdx - 1 + state.activeSeats.length) % state.activeSeats.length
    ];

  const leftDiscardPile = state.discards[leftSeat] ?? [];
  const leftDiscardTile =
    leftDiscardPile.length > 0 ? leftDiscardPile[leftDiscardPile.length - 1] : null;

  const myDiscardPile = state.discards[viewerSeat] ?? [];
  const myDiscardTile =
    myDiscardPile.length > 0 ? myDiscardPile[myDiscardPile.length - 1] : null;

  const mustOpenOrReturnSide = Boolean(isMyTurn && state.mustOpenOrReturnSideTile);
  const canDrawFromDeck =
    isMyTurn &&
    ((state.phase === 'draw' && state.deckCount > 0) || mustOpenOrReturnSide);
  const canDrawFromLeft =
    isMyTurn &&
    state.phase === 'draw' &&
    !state.sideDrawBlockedThisTurn &&
    state.lastDiscardSeat !== null &&
    (state.discards[state.lastDiscardSeat]?.length ?? 0) > 0 &&
    (state.lastDiscardSeat === leftSeat || leftDiscardTile !== null);
  const canReturnToLeft = mustOpenOrReturnSide;
  const canDiscardNow =
    isMyTurn &&
    state.phase === 'action' &&
    !mustOpenOrReturnSide &&
    activeSelected.length === 1;

  const handleReturnSideTile = (drawFromDeck: boolean) => {
    if (!mustOpenOrReturnSide) return;
    sound.playTileClink();
    setSelectedIds([]);
    setStagedGroups([]);
    onAction({ kind: 'return_side_tile', drawFromDeck });
  };

  const requiredPts = state.requiredMeldPoints ?? 101;
  const requiredPairs = state.requiredPairs ?? 5;

  const canOpenMeldNow =
    isMyTurn &&
    state.phase === 'action' &&
    ((activeStaged.length > 0 &&
      stagedSummary.allMelds &&
      (alreadyOpened || stagedSummary.totalPoints >= requiredPts)) ||
      (activeStaged.length === 0 &&
        selectedMeldEval.valid &&
        (alreadyOpened || selectedMeldEval.points >= requiredPts)));

  const canOpenPairsNow =
    isMyTurn &&
    state.phase === 'action' &&
    !alreadyOpened &&
    stagedSummary.allPairs &&
    activeStaged.length >= requiredPairs;

  const seatLabel = (s: number) =>
    practiceMode ? `${s + 1}. Oyuncu (Pratik)` : seatNames[s] ?? `Koltuk ${s + 1}`;

  // Build concise rule summary (zero-pill inline text separated by ·)
  const activeRuleSummary = useMemo(() => {
    const opts = state.options;
    if (!opts) return 'Klasik 101';
    const parts: string[] = [];
    if (opts.paired && state.activeSeats.length === 4) parts.push('Eşli');
    if (opts.katlamali) {
      parts.push(
        requiredPts > 101 ? `Katlamalı (Baraj ${requiredPts})` : 'Katlamalı'
      );
      if (opts.paired && opts.eseKatlamasiz && state.activeSeats.length === 4) {
        parts.push('Eşe Katlamasız');
      }
    }
    if (opts.yandanAlmaCezali) parts.push('Yandan 10x/20x');
    if (opts.islekAtmaCezali) parts.push('İşlek +101');
    if (opts.okeyAtmaCarpani) parts.push('Okey/Elden 2x');
    return parts.length > 0 ? parts.join(' · ') : 'Klasik 101';
  }, [state.options, state.activeSeats.length, requiredPts]);

  const draggingTile = drag?.isDragging ? tileMap.get(drag.tileId) ?? null : null;

  return (
    <div className="flex flex-col justify-between gap-2 mland:gap-1 w-full h-full max-w-5xl mland:max-w-full mx-auto px-2 py-1 mland:px-0 mland:py-0">
      {/* Top Seats, Penalties & Indicator Bar */}
      <div className="flex flex-col mland:flex-row mland:items-center mland:justify-between gap-1 px-3 py-2 mland:px-2.5 mland:py-1 rounded-xl bg-[#18110c]/90 border border-amber-200/12 text-xs mland:text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 mland:gap-x-2 gap-y-0.5">
            {state.activeSeats.map((s) => {
              const isTurn = state.turnSeat === s && state.phase !== 'finished';
              const opened = state.openedSeats.includes(s);
              const livePen = state.livePenalties?.[s] ?? 0;
              return (
                <div
                  key={s}
                  className={`flex items-center gap-1 ${
                    isTurn ? 'text-amber-300 font-semibold' : 'text-amber-100/75'
                  }`}
                >
                  <span>{seatLabel(s)}</span>
                  <span className="font-mono-num text-amber-200/55">
                    ({state.handCounts[s] ?? 0})
                  </span>
                  {opened && <span className="text-emerald-400">· Açtı</span>}
                  {livePen > 0 && (
                    <span className="font-mono-num text-red-300">· +{livePen}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Unboxed active rule summary line */}
        <div className="text-[11px] mland:text-[10px] text-amber-200/55 truncate mland:max-w-[200px]">
          {activeRuleSummary}
        </div>
      </div>

      {/* Center Emerald Felt Table Area */}
      <div className="relative flex-1 min-h-[165px] mland:min-h-0 rounded-2xl mland:rounded-xl border-2 border-[#6a4024] overflow-hidden shadow-2xl flex flex-col justify-between p-2.5 sm:p-3 mland:p-1.5 bg-[#10472f]">
        <img
          src="/src/assets/images/felt_table_texture_1795690137339.jpg"
          alt="Okey 101 çuha masa yüzeyi"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-125 opacity-60 pointer-events-none"
        />
        <div className="absolute inset-0 bg-[#0d3b27]/45 pointer-events-none" />

        {/* 3-Zone Physical Okey Felt Strip: Left Discard · Center Deck + Gösterge & Okey · Right My Discard */}
        <div className="relative z-10 grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-4 mland:gap-2 pb-2 mland:pb-1 border-b border-emerald-200/15">
          {/* LEFT: Soldan Atılan Taş (Previous Player's Discard) */}
          <div className="flex flex-col items-center gap-1 mland:gap-0.5">
            <span className="text-[10px] mland:hidden font-medium text-emerald-100/75 whitespace-nowrap max-w-[84px] truncate">
              Soldan ({seatLabel(leftSeat)})
            </span>
            <button
              type="button"
              disabled={!canDrawFromLeft && !canReturnToLeft}
              onClick={() => {
                if (canReturnToLeft) {
                  handleReturnSideTile(false);
                  return;
                }
                if (!canDrawFromLeft) return;
                sound.playTileClink();
                onAction({ kind: 'draw_discard' });
              }}
              className={`relative flex items-center justify-center w-12 h-16 sm:w-14 sm:h-[70px] mland:w-10 mland:h-12 rounded-lg border-2 transition-all ${
                canReturnToLeft
                  ? 'border-amber-300 bg-amber-900/45 ring-2 ring-amber-400/70 cursor-pointer hover:scale-105 shadow-lg'
                  : canDrawFromLeft
                  ? 'border-emerald-300 bg-emerald-900/50 ring-2 ring-emerald-400/60 cursor-pointer hover:scale-105 shadow-lg'
                  : 'border-emerald-200/20 bg-[#08291b]/55 cursor-default'
              }`}
              title={
                canReturnToLeft
                  ? 'Yandan aldığın taşı geri bırak'
                  : canDrawFromLeft
                  ? 'Soldan atılan taşı al'
                  : 'Soldan atılan taş'
              }
            >
              {leftDiscardTile ? (
                <TileVisual
                  tile={leftDiscardTile}
                  okeyColor={state.okeyColor}
                  okeyNumber={state.okeyNumber}
                />
              ) : (
                <span className="text-[10px] mland:text-[9px] text-emerald-100/35">Boş</span>
              )}
              {leftDiscardPile.length > 1 && (
                <span className="absolute -bottom-1.5 -right-1.5 px-1 rounded bg-[#160e09] border border-amber-200/25 text-[9px] font-mono-num text-amber-200">
                  {leftDiscardPile.length}
                </span>
              )}
            </button>
            <span
              className={`text-[10px] mland:text-[9px] font-semibold ${
                canReturnToLeft
                  ? 'text-amber-300'
                  : canDrawFromLeft
                  ? 'text-emerald-300'
                  : 'text-emerald-100/45'
              }`}
            >
              {canReturnToLeft ? 'Geri Bırak' : canDrawFromLeft ? 'Yandan Al' : 'Sol'}
            </span>
          </div>

          {/* CENTER: Ortadaki Taş Destesi + Gösterge & Okey Taşı */}
          <div className="flex flex-col items-center gap-1.5 mland:gap-0.5 min-w-0">
            <div className="flex items-center justify-center gap-2.5 sm:gap-5 mland:gap-3">
              {/* Draw Stack (Ortadaki Taş) */}
              <div className="flex flex-col items-center gap-1 mland:gap-0.5">
                <button
                  type="button"
                  disabled={!canDrawFromDeck}
                  onClick={() => {
                    if (mustOpenOrReturnSide) {
                      handleReturnSideTile(true);
                      return;
                    }
                    if (!canDrawFromDeck) return;
                    sound.playTileClink();
                    onAction({ kind: 'draw_deck' });
                  }}
                  className={`relative flex flex-col items-center justify-center w-11 h-14 sm:w-12 sm:h-[62px] mland:w-9 mland:h-11 rounded-md border-2 transition-all ${
                    canDrawFromDeck
                      ? 'bg-gradient-to-b from-[#fff7e2] to-[#e6cfa3] border-amber-400 text-[#2b170b] ring-2 ring-amber-400/70 cursor-pointer hover:-translate-y-1 shadow-xl'
                      : 'bg-gradient-to-b from-[#e6d7ba] to-[#c9b28b] border-[#8b7350] text-[#3a2416] opacity-80 cursor-not-allowed shadow-md'
                  }`}
                  title={
                    mustOpenOrReturnSide
                      ? 'Yandan aldığın taşı geri bırak ve ortadan taş çek'
                      : 'Ortadan taş çek'
                  }
                >
                  <Layers className="w-3.5 h-3.5 mland:w-3 mland:h-3 opacity-70" />
                  <span className="font-mono-num font-extrabold text-sm mland:text-xs leading-none mt-0.5">
                    {state.deckCount}
                  </span>
                </button>
                <span
                  className={`text-[10px] mland:text-[9px] font-semibold whitespace-nowrap ${
                    canDrawFromDeck ? 'text-amber-300' : 'text-emerald-100/55'
                  }`}
                >
                  {mustOpenOrReturnSide
                    ? 'Bırak & Çek'
                    : canDrawFromDeck
                    ? 'Ortadan Çek'
                    : 'Deste'}
                </span>
              </div>

              {/* Physical Gösterge Tile */}
              <div className="flex flex-col items-center gap-1 mland:gap-0.5">
                <div className="pointer-events-none">
                  <TileVisual
                    tile={state.indicator}
                    okeyColor={state.okeyColor}
                    okeyNumber={state.okeyNumber}
                  />
                </div>
                <span className="text-[10px] mland:text-[9px] font-medium text-emerald-100/70">Gösterge</span>
              </div>
            </div>
          </div>

          {/* RIGHT: Sağa Attığımız Taş (Local Player's Discard Pile) */}
          <div className="flex flex-col items-center gap-1 mland:gap-0.5">
            <span className="text-[10px] mland:hidden font-medium text-emerald-100/75 whitespace-nowrap">
              Sağa Attığın
            </span>
            <button
              type="button"
              disabled={!canDiscardNow}
              onClick={handleDiscard}
              className={`relative flex items-center justify-center w-12 h-16 sm:w-14 sm:h-[70px] mland:w-10 mland:h-12 rounded-lg border-2 transition-all ${
                canDiscardNow
                  ? 'border-red-400 bg-red-950/45 ring-2 ring-red-400/60 cursor-pointer hover:scale-105 shadow-lg'
                  : 'border-emerald-200/20 bg-[#08291b]/55 cursor-default'
              }`}
              title={canDiscardNow ? 'Seçili taşı sağa at' : 'Sağa attığın son taş'}
            >
              {myDiscardTile ? (
                <TileVisual
                  tile={myDiscardTile}
                  okeyColor={state.okeyColor}
                  okeyNumber={state.okeyNumber}
                />
              ) : (
                <span className="text-[10px] mland:text-[9px] text-emerald-100/35">Boş</span>
              )}
              {myDiscardPile.length > 1 && (
                <span className="absolute -bottom-1.5 -right-1.5 px-1 rounded bg-[#160e09] border border-amber-200/25 text-[9px] font-mono-num text-amber-200">
                  {myDiscardPile.length}
                </span>
              )}
            </button>
            <span
              className={`text-[10px] mland:text-[9px] font-semibold ${
                canDiscardNow ? 'text-red-300' : 'text-emerald-100/45'
              }`}
            >
              {canDiscardNow ? 'Buraya At' : 'Sağ'}
            </span>
          </div>
        </div>

        {/* Opened Table Melds */}
        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto cafe-scroll my-2 mland:my-1">
          {state.phase === 'finished' ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-center py-3">
              <div className="text-lg font-display font-bold text-amber-200">
                {state.winnerSeat !== null
                  ? `${seatLabel(state.winnerSeat)} Eli Kazandı!`
                  : 'El Tamamlandı'}
              </div>

              {state.teamPenalties && (
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono-num">
                  <div
                    className={`px-3.5 py-2 rounded-lg border ${
                      state.teamPenalties[0] <= state.teamPenalties[1]
                        ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-200'
                        : 'bg-[#18100b]/85 border-amber-200/15 text-amber-100/80'
                    }`}
                  >
                    <span className="font-semibold mr-2">
                      Takım 1 ({seatLabel(0)} &amp; {seatLabel(2)}):
                    </span>
                    <span className="font-bold">{state.teamPenalties[0]} puan</span>
                  </div>
                  <div
                    className={`px-3.5 py-2 rounded-lg border ${
                      state.teamPenalties[1] < state.teamPenalties[0]
                        ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-200'
                        : 'bg-[#18100b]/85 border-amber-200/15 text-amber-100/80'
                    }`}
                  >
                    <span className="font-semibold mr-2">
                      Takım 2 ({seatLabel(1)} &amp; {seatLabel(3)}):
                    </span>
                    <span className="font-bold">{state.teamPenalties[1]} puan</span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs font-mono-num">
                {state.activeSeats.map((s) => (
                  <div
                    key={s}
                    className="bg-[#18100b]/85 px-3 py-1.5 rounded-lg border border-amber-200/15"
                  >
                    <span className="text-amber-100/75 mr-2">{seatLabel(s)}:</span>
                    <span className="font-bold text-amber-300">
                      {state.penalties[s] ?? 0} puan
                    </span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={onRematch}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-semibold text-sm transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Yeni El Dağıt
              </button>
            </div>
          ) : state.tableMelds.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-emerald-100/60 text-center px-4">
              Masada henüz açılmış per veya seri yok. Istakandan taş seçip en az {requiredPts}{' '}
              puanla (veya {requiredPairs} çiftle) elini açabilirsin.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {state.tableMelds.map((meld) => {
                const canLayoffHere =
                  isMyTurn &&
                  state.phase === 'action' &&
                  alreadyOpened &&
                  activeSelected.length === 1 &&
                  meld.kind !== 'pair' &&
                  validateOkeyLayoff(
                    meld,
                    selectedTiles[0],
                    state.okeyColor,
                    state.okeyNumber
                  ).valid;

                return (
                  <div
                    key={meld.id}
                    onClick={() => canLayoffHere && handleLayoffOnMeld(meld.id)}
                    className={`flex items-center gap-0.5 p-1.5 rounded-lg border transition-all ${
                      canLayoffHere
                        ? 'bg-emerald-700/70 border-amber-300 cursor-pointer ring-2 ring-amber-400/70'
                        : 'bg-[#0a2b1c]/75 border-emerald-200/15'
                    }`}
                  >
                    {meld.tiles.map((t) => (
                      <TileVisual
                        key={t.id}
                        tile={t}
                        okeyColor={state.okeyColor}
                        okeyNumber={state.okeyNumber}
                        small
                      />
                    ))}
                    {canLayoffHere && (
                      <span className="ml-1 px-1.5 text-[10px] font-bold text-amber-200">
                        +İşle
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Staged Melds Preview Strip (before opening) */}
        {activeStaged.length > 0 && (
          <div className="relative z-10 flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200/15 text-xs">
            <span className="text-amber-200 font-semibold font-mono-num">
              Hazırlanan: {stagedSummary.totalPoints} Puan ({activeStaged.length} Grup)
            </span>
            {activeStaged.map((grp, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => removeStagedGroup(idx)}
                className="px-2 py-0.5 rounded bg-[#1b120c]/85 hover:bg-red-900/70 border border-amber-200/20 text-amber-100 text-[11px]"
              >
                Grup {idx + 1} ({grp.length}) ×
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Action Controls Bar */}
      <div className="flex flex-wrap mland:flex-nowrap mland:overflow-x-auto cafe-scroll items-center justify-between gap-2 mland:gap-1.5 px-3 py-2 mland:px-2 mland:py-1 rounded-xl bg-[#1f130c]/95 border border-amber-200/12">
        {/* Rack Arrangement & Opening Controls */}
        <div className="flex flex-wrap mland:flex-nowrap items-center gap-1.5 mland:gap-1 shrink-0">
          <button
            type="button"
            onClick={() => arrangeRack('run')}
            className="px-2.5 py-1.5 mland:px-2 mland:py-1 rounded-lg bg-[#332014] hover:bg-[#462c1c] text-amber-100 text-xs mland:text-[11px] font-medium border border-amber-200/15 whitespace-nowrap"
          >
            Seri Diz
          </button>
          <button
            type="button"
            onClick={() => arrangeRack('set')}
            className="px-2.5 py-1.5 mland:px-2 mland:py-1 rounded-lg bg-[#332014] hover:bg-[#462c1c] text-amber-100 text-xs mland:text-[11px] font-medium border border-amber-200/15 whitespace-nowrap"
          >
            Per Diz
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playWoodTap(460, 0.06);
              setDragMode((m) => (m === 'slide' ? 'swap' : 'slide'));
            }}
            title={
              dragMode === 'slide'
                ? 'Sürüklerken yandaki taşları kaydırır'
                : 'Sürüklerken bırakılan taşla doğrudan yer değiştirir'
            }
            className="flex items-center gap-1 px-2.5 py-1.5 mland:px-2 mland:py-1 rounded-lg bg-[#2b1a10] hover:bg-[#3d2517] text-amber-200 text-xs mland:text-[11px] font-medium border border-amber-400/25 whitespace-nowrap"
          >
            {dragMode === 'slide' ? (
              <>
                <MoveHorizontal className="w-3.5 h-3.5" />
                Sürükle: Kaydır
              </>
            ) : (
              <>
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Sürükle: Yer Değiştir
              </>
            )}
          </button>

          {activeSelected.length > 0 && (
            <button
              type="button"
              onClick={() => {
                sound.playTileClink();
                const allFlipped = activeSelected.every((id) => Boolean(currentFlipped[id]));
                setFlippedBySeat((prev) => {
                  const seatMap = { ...(prev[seatKey] ?? {}) };
                  for (const id of activeSelected) {
                    if (allFlipped) delete seatMap[id];
                    else seatMap[id] = true;
                  }
                  return { ...prev, [seatKey]: seatMap };
                });
                setSelectedIds([]);
              }}
              title="Seçili taşları ıstakada ters veya düz çevir"
              className="flex items-center gap-1 px-2.5 py-1.5 mland:px-2 mland:py-1 rounded-lg bg-[#3a2417] hover:bg-[#4e311f] text-amber-100 text-xs mland:text-[11px] font-medium border border-amber-300/25 whitespace-nowrap"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              {activeSelected.every((id) => Boolean(currentFlipped[id]))
                ? 'Düz Çevir'
                : 'Ters Çevir'}
            </button>
          )}

          {(selectedMeldEval.valid || selectedIsPair) && isMyTurn && state.phase === 'action' && (
            <button
              type="button"
              onClick={addSelectedToStage}
              className="flex items-center gap-1 px-3 py-1.5 mland:px-2.5 mland:py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs mland:text-[11px] font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Gruba Ekle ({selectedMeldEval.valid ? `${selectedMeldEval.points}p` : 'Çift'})
            </button>
          )}

          {canOpenMeldNow && (
            <button
              type="button"
              onClick={handleOpenMelds}
              className="flex items-center gap-1.5 px-3.5 py-1.5 mland:px-2.5 mland:py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#180f0a] text-xs mland:text-[11px] font-bold whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {alreadyOpened
                ? 'Per / Seri İndir'
                : `${requiredPts} Aç (${activeStaged.length > 0 ? stagedSummary.totalPoints : selectedMeldEval.points})`}
            </button>
          )}

          {canOpenPairsNow && (
            <button
              type="button"
              onClick={handleOpenPairs}
              className="flex items-center gap-1.5 px-3.5 py-1.5 mland:px-2.5 mland:py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#180f0a] text-xs mland:text-[11px] font-bold whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Çift Aç ({activeStaged.length}/{requiredPairs})
            </button>
          )}
        </div>

        {/* Live selection hint & Discard button */}
        <div className="flex items-center gap-2 mland:gap-1.5 shrink-0">
          {selectedTiles.length > 0 && (
            <span
              className={`text-xs mland:text-[11px] font-mono-num whitespace-nowrap ${
                selectedTiles.length >= 2 && !areSelectedAdjacent
                  ? 'text-amber-300'
                  : selectedMeldEval.valid || selectedIsPair
                  ? 'text-emerald-300'
                  : 'text-amber-200/75'
              }`}
            >
              {selectedTiles.length >= 2 && !areSelectedAdjacent
                ? 'Hesaplamak için taşları yan yana diz'
                : selectedMeldEval.valid
                ? `Geçerli · ${selectedMeldEval.points} puan`
                : selectedIsPair
                ? 'Geçerli Çift'
                : `${selectedTiles.length} taş seçili`}
            </span>
          )}
          {mustOpenOrReturnSide && (
            <button
              type="button"
              onClick={() => handleReturnSideTile(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 mland:px-2.5 mland:py-1 rounded-lg bg-amber-600/90 hover:bg-amber-500 text-[#180f0a] text-xs mland:text-[11px] font-bold transition-colors whitespace-nowrap shrink-0"
              title="El açamıyorsan yandan aldığın taşı geri bırakıp ortadan taş çek"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Yandakini Bırak &amp; Ortadan Çek
            </button>
          )}
          <button
            type="button"
            onClick={handleDiscard}
            disabled={!canDiscardNow}
            title={
              mustOpenOrReturnSide
                ? 'Yandan taş aldığın için önce el açmalısın veya taşı geri bırakıp ortadan çekmelisin'
                : 'Seçili taşı sağa at'
            }
            className={`flex items-center gap-1.5 px-4 py-2 mland:px-3 mland:py-1 rounded-lg text-xs mland:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              canDiscardNow
                ? 'bg-red-700 hover:bg-red-600 text-white'
                : 'bg-[#311f15] text-amber-200/35 cursor-not-allowed'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            {mustOpenOrReturnSide ? 'Önce El Aç' : 'Taş At'}
          </button>
        </div>
      </div>

      {/* Interactive 2-Row × 14-Slot Wooden Istaka (Cue Rack) */}
      <div className="rounded-xl bg-gradient-to-b from-[#774a28] via-[#5e371c] to-[#462713] border-2 border-[#946039] p-2 sm:p-2.5 mland:p-1 shadow-2xl select-none">
        <div className="flex flex-col gap-1.5 mland:gap-1">
          {Array.from({ length: ISTAKA_ROWS }).map((_, rowIdx) => (
            <div
              key={rowIdx}
              className="grid grid-cols-14 gap-1 sm:gap-1.5 mland:gap-1 px-1 py-1 mland:py-0.5 rounded-lg bg-[#3b2010]/70 border-b-2 border-[#2a1509] shadow-inner"
            >
              {Array.from({ length: ISTAKA_COLS }).map((__, colIdx) => {
                const slotIdx = rowIdx * ISTAKA_COLS + colIdx;
                const tileId = currentSlots[slotIdx];
                const tile = tileId ? tileMap.get(tileId) ?? null : null;
                const isSource = Boolean(drag?.isDragging && drag.fromSlot === slotIdx);
                const isDropTarget = Boolean(
                  drag?.isDragging && drag.overSlot === slotIdx && drag.fromSlot !== slotIdx
                );
                const canTapEmptyMove = !tile && activeSelected.length === 1;

                return (
                  <div
                    key={slotIdx}
                    data-istaka-slot={slotIdx}
                    onClick={() => !tile && handleEmptySlotClick(slotIdx)}
                    className={`relative h-12 sm:h-14 mland:h-9 rounded-md flex items-center justify-center transition-colors ${
                      isDropTarget
                        ? 'bg-amber-300/25 ring-2 ring-amber-300'
                        : !tile
                        ? canTapEmptyMove
                          ? 'bg-[#2a160a]/55 border border-dashed border-amber-300/35 cursor-pointer hover:bg-amber-300/15'
                          : 'bg-[#2a160a]/35 border border-[#52301a]/45'
                        : ''
                    }`}
                  >
                    {tile && (
                      <div
                        onPointerDown={(e) => handleTilePointerDown(e, slotIdx, tile.id)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          sound.playTileClink();
                          setFlippedBySeat((prev) => {
                            const seatMap = { ...(prev[seatKey] ?? {}) };
                            if (seatMap[tile.id]) delete seatMap[tile.id];
                            else seatMap[tile.id] = true;
                            return { ...prev, [seatKey]: seatMap };
                          });
                        }}
                        className={`w-full h-full touch-none cursor-grab active:cursor-grabbing ${
                          isSource ? 'opacity-25 scale-95' : ''
                        }`}
                      >
                        <TileVisual
                          tile={tile}
                          okeyColor={state.okeyColor}
                          okeyNumber={state.okeyNumber}
                          selected={activeSelected.includes(tile.id)}
                          staged={stagedIdSet.has(tile.id)}
                          flipped={Boolean(currentFlipped[tile.id])}
                          fromSide={state.turnSideTileId === tile.id}
                          rack
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-1.5 mland:mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[10px] mland:text-[9px] text-amber-100/55 px-1">
          <span className="mland:hidden">Taşları yan yana dizip seç · Sağ tık veya &quot;Ters Çevir&quot; ile taşı çevir</span>
          {rackArrangedSummary.groupCount > 0 ? (
            <span className="font-mono-num font-semibold text-amber-200/90">
              Istakada dizili: {rackArrangedSummary.totalPoints} puan ({rackArrangedSummary.groupCount} per)
            </span>
          ) : (
            <span className="mland:hidden">Seçmek için taşa dokun</span>
          )}
        </div>
      </div>

      {/* Floating Drag Ghost (compositor-only translate3d) */}
      {drag?.isDragging && draggingTile && (
        <div
          className="fixed top-0 left-0 z-50 pointer-events-none"
          style={{
            transform: `translate3d(${drag.curX - 22}px, ${drag.curY - 30}px, 0)`,
          }}
        >
          <TileVisual
            tile={draggingTile}
            okeyColor={state.okeyColor}
            okeyNumber={state.okeyNumber}
            flipped={Boolean(currentFlipped[draggingTile.id])}
            dragging
          />
        </div>
      )}
    </div>
  );
}
