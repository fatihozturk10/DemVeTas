import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Footprints,
  Minus,
  RotateCcw,
  SeparatorVertical,
  Trophy,
} from 'lucide-react';
import {
  KORIDOR_SIZE,
  KORIDOR_WALL_GRID,
  getKoridorSeatLabel,
  getLegalKoridorMoves,
  validateKoridorWall,
  type KoridorGoalSide,
  type KoridorState,
  type KoridorWallOrientation,
} from '../../shared/koridor';
import { sound } from '../../game/sound';

interface KoridorBoardProps {
  state: KoridorState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

type KoridorMode = 'move' | 'wall_h' | 'wall_v';

const PAWN_STYLES: Record<
  number,
  {
    bg: string;
    ring: string;
    text: string;
    dot: string;
    goalTrim: string;
    nameFallback: string;
  }
> = {
  0: {
    bg: 'from-[#fde047] via-[#f59e0b] to-[#b45309]',
    ring: 'border-[#fef3c7]',
    text: 'text-amber-300',
    dot: 'bg-amber-400',
    goalTrim: 'bg-amber-400/75',
    nameFallback: 'Güney',
  },
  1: {
    bg: 'from-[#6ee7b7] via-[#10b981] to-[#047857]',
    ring: 'border-[#d1fae5]',
    text: 'text-emerald-300',
    dot: 'bg-emerald-400',
    goalTrim: 'bg-emerald-400/75',
    nameFallback: 'Doğu',
  },
  2: {
    bg: 'from-[#fca5a5] via-[#ef4444] to-[#991b1b]',
    ring: 'border-[#fee2e2]',
    text: 'text-rose-300',
    dot: 'bg-rose-400',
    goalTrim: 'bg-rose-400/75',
    nameFallback: 'Kuzey',
  },
  3: {
    bg: 'from-[#93c5fd] via-[#3b82f6] to-[#1d4ed8]',
    ring: 'border-[#dbeafe]',
    text: 'text-sky-300',
    dot: 'bg-sky-400',
    goalTrim: 'bg-sky-400/75',
    nameFallback: 'Batı',
  },
};

function GoalArrow({ side, className }: { side: KoridorGoalSide; className?: string }) {
  if (side === 'top') return <ArrowUp className={className} />;
  if (side === 'bottom') return <ArrowDown className={className} />;
  if (side === 'left') return <ArrowLeft className={className} />;
  return <ArrowRight className={className} />;
}

export function KoridorBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: KoridorBoardProps) {
  const [mode, setMode] = useState<KoridorMode>('move');
  const [hoverWall, setHoverWall] = useState<{ r: number; c: number } | null>(null);
  const [selectedWall, setSelectedWall] = useState<{
    orientation: KoridorWallOrientation;
    r: number;
    c: number;
  } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const isMyTurn = state.winner === null && (practiceMode || mySeat === state.turn);
  const actingSeat = practiceMode ? state.turn : mySeat ?? state.turn;
  const actingPawn = state.pawns[actingSeat];
  const wallsLeft = actingPawn?.wallsLeft ?? 0;

  // Reset wall selection & fallback to move mode if player runs out of walls or turn changes
  useEffect(() => {
    setSelectedWall(null);
    setHoverWall(null);
    setLocalError(null);
  }, [state.moveCount, state.turn]);

  useEffect(() => {
    if (wallsLeft <= 0 && mode !== 'move') {
      setMode('move');
    }
  }, [wallsLeft, mode]);

  // Press 'R' to rotate wall orientation quickly on desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isMyTurn) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'r' || e.key === 'R') {
        if (mode === 'wall_h') setMode('wall_v');
        else if (mode === 'wall_v') setMode('wall_h');
        else if (wallsLeft > 0) setMode('wall_h');
        setSelectedWall(null);
        setLocalError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn, mode, wallsLeft]);

  const legalMoves = useMemo(
    () => (isMyTurn ? getLegalKoridorMoves(state, actingSeat) : []),
    [state, actingSeat, isMyTurn]
  );

  const legalMoveSet = useMemo(() => {
    const s = new Set<string>();
    for (const [r, c] of legalMoves) s.add(`${r}-${c}`);
    return s;
  }, [legalMoves]);

  // Preview wall (either active hover or tapped touch selection)
  const previewWall = useMemo(() => {
    if (!isMyTurn || mode === 'move' || wallsLeft <= 0) return null;
    const orientation: KoridorWallOrientation = mode === 'wall_h' ? 'h' : 'v';
    const target =
      selectedWall && selectedWall.orientation === orientation
        ? { r: selectedWall.r, c: selectedWall.c }
        : hoverWall;
    if (!target) return null;
    const check = validateKoridorWall(state, actingSeat, orientation, target.r, target.c);
    return {
      orientation,
      r: target.r,
      c: target.c,
      ok: check.ok,
      error: check.error,
    };
  }, [isMyTurn, mode, wallsLeft, selectedWall, hoverWall, state, actingSeat]);

  const handleCellClick = (r: number, c: number) => {
    if (!isMyTurn) return;
    if (!legalMoveSet.has(`${r}-${c}`)) return;
    sound.playWoodTap(410, 0.12);
    setSelectedWall(null);
    setLocalError(null);
    onAction({ kind: 'move', row: r, col: c });
  };

  const commitWall = (orientation: KoridorWallOrientation, r: number, c: number) => {
    const check = validateKoridorWall(state, actingSeat, orientation, r, c);
    if (!check.ok) {
      sound.playWoodTap(150, 0.08);
      setLocalError(check.error ?? 'Bu noktaya duvar konulamaz.');
      return;
    }
    sound.playWoodTap(260, 0.16);
    setSelectedWall(null);
    setHoverWall(null);
    setLocalError(null);
    onAction({ kind: 'wall', orientation, r, c });
  };

  const handleGroovePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    r: number,
    c: number
  ) => {
    if (!isMyTurn || mode === 'move' || wallsLeft <= 0) return;
    const orientation: KoridorWallOrientation = mode === 'wall_h' ? 'h' : 'v';

    // Desktop mouse already has live hover preview: click places immediately.
    // Touch screens: 1st tap previews the 2-cell wall, 2nd tap on same slot places it!
    if (e.pointerType === 'mouse') {
      commitWall(orientation, r, c);
      return;
    }

    if (
      selectedWall &&
      selectedWall.orientation === orientation &&
      selectedWall.r === r &&
      selectedWall.c === c
    ) {
      commitWall(orientation, r, c);
    } else {
      const check = validateKoridorWall(state, actingSeat, orientation, r, c);
      setSelectedWall({ orientation, r, c });
      setLocalError(check.ok ? null : check.error ?? 'Bu noktaya duvar konulamaz.');
      sound.playWoodTap(check.ok ? 360 : 165, 0.06);
    }
  };

  const getPlayerName = (seat: number) => {
    const style = PAWN_STYLES[seat] ?? PAWN_STYLES[0];
    if (practiceMode) return `${style.nameFallback} (Pratik)`;
    return seatNames[seat] ?? style.nameFallback;
  };

  // Board geometry in % units:
  // 9 cells + 8 grooves. Let groove ratio g = 0.24 of a cell width.
  // Total units = 9 + 8 * 0.24 = 10.92.
  const G = 0.24;
  const TOTAL = KORIDOR_SIZE + KORIDOR_WALL_GRID * G; // 10.92
  const cellPct = (1 / TOTAL) * 100;
  const groovePct = (G / TOTAL) * 100;
  const stepPct = ((1 + G) / TOTAL) * 100;
  const wallLenPct = ((2 + G) / TOTAL) * 100;

  const getCellOffset = (idx: number) => idx * stepPct;
  const getGrooveOffset = (idx: number) => idx * stepPct + cellPct;

  // Determine which players have which goal edges for subtle edge accents
  const goalOwners: Partial<Record<KoridorGoalSide, number>> = {};
  for (const seat of state.activeSeats) {
    const p = state.pawns[seat];
    if (p) goalOwners[p.goalSide] = seat;
  }

  const lastWall = state.lastAction?.type === 'wall' ? state.lastAction.wall : null;
  const lastMoveTo = state.lastAction?.type === 'move' ? state.lastAction.to : null;

  const renderModeBar = (compact = false) => (
    <div className={`flex items-center gap-1.5 ${compact ? 'flex-col w-full' : 'flex-wrap justify-center'}`}>
      <div className={`grid grid-cols-3 gap-1.5 ${compact ? 'w-full' : ''}`}>
        <button
          type="button"
          onClick={() => {
            setMode('move');
            setSelectedWall(null);
            setLocalError(null);
          }}
          disabled={!isMyTurn}
          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
            mode === 'move'
              ? 'bg-amber-500 text-[#180f0a] border-amber-300 shadow-md'
              : 'bg-[#251710] hover:bg-[#352116] text-amber-100/85 border-amber-200/15 disabled:opacity-45'
          }`}
        >
          <Footprints className="w-3.5 h-3.5 shrink-0" />
          <span>Yürü</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('wall_h');
            setSelectedWall(null);
            setLocalError(null);
          }}
          disabled={!isMyTurn || wallsLeft <= 0}
          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
            mode === 'wall_h'
              ? 'bg-amber-500 text-[#180f0a] border-amber-300 shadow-md'
              : 'bg-[#251710] hover:bg-[#352116] text-amber-100/85 border-amber-200/15 disabled:opacity-40'
          }`}
        >
          <Minus className="w-4 h-4 shrink-0" />
          <span>Yatay</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('wall_v');
            setSelectedWall(null);
            setLocalError(null);
          }}
          disabled={!isMyTurn || wallsLeft <= 0}
          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
            mode === 'wall_v'
              ? 'bg-amber-500 text-[#180f0a] border-amber-300 shadow-md'
              : 'bg-[#251710] hover:bg-[#352116] text-amber-100/85 border-amber-200/15 disabled:opacity-40'
          }`}
        >
          <SeparatorVertical className="w-3.5 h-3.5 shrink-0" />
          <span>Dikey</span>
        </button>
      </div>

      {selectedWall && previewWall && previewWall.ok && (
        <button
          type="button"
          onClick={() => commitWall(selectedWall.orientation, selectedWall.r, selectedWall.c)}
          className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
          Duvarı Koy
        </button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col mland:flex-row items-center justify-center gap-3 w-full h-full max-w-2xl mland:max-w-5xl mx-auto px-2 py-1 mland:py-0">
      {/* Top Player Strip (portrait & desktop) */}
      <div className="w-full mland:hidden flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#21140d]/95 border border-amber-200/12">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {state.activeSeats.map((seat) => {
              const p = state.pawns[seat];
              const st = PAWN_STYLES[seat] ?? PAWN_STYLES[0];
              const active = state.winner === null && state.turn === seat;
              const isWinner = state.winner === seat;
              if (!p) return null;
              return (
                <div
                  key={seat}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs transition-colors ${
                    isWinner
                      ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                      : active
                      ? 'bg-[#331f13] border-amber-400/60 text-amber-100'
                      : 'bg-[#170e09] border-amber-200/10 text-[#d8c7b3]'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full bg-gradient-to-br ${st.bg} border ${st.ring} shrink-0`} />
                  <span className={`max-w-[92px] truncate ${active ? 'font-bold text-amber-200' : ''}`}>
                    {getPlayerName(seat)}
                  </span>
                  <GoalArrow side={p.goalSide} className={`w-3 h-3 ${st.text} shrink-0`} />
                  <span
                    className="font-mono-num text-[11px] font-bold text-amber-200/85 pl-1 border-l border-amber-200/15"
                    title="Kalan duvar"
                  >
                    {p.wallsLeft}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] sm:text-xs text-amber-100/80 font-medium">
            {localError ? (
              <span className="text-rose-300 font-semibold">{localError}</span>
            ) : (
              state.notice
            )}
          </div>
        </div>
      </div>

      {/* 9x9 Carved Walnut Quoridor Board */}
      <div className="relative w-full max-w-[min(88vw,492px)] mland:w-[min(calc(100dvh-54px),54vw)] mland:max-w-none mland:shrink-0 aspect-square p-3 mland:p-2 rounded-2xl mland:rounded-xl bg-[#3c2213] border-2 border-[#7c4d2b] shadow-2xl select-none">
        {/* Colored Goal-Edge Rim Indicators */}
        {goalOwners.top !== undefined && (
          <div
            className={`absolute top-1 left-6 right-6 h-1 rounded-full ${
              (PAWN_STYLES[goalOwners.top] ?? PAWN_STYLES[0]).goalTrim
            }`}
            title="Hedef kenar"
          />
        )}
        {goalOwners.bottom !== undefined && (
          <div
            className={`absolute bottom-1 left-6 right-6 h-1 rounded-full ${
              (PAWN_STYLES[goalOwners.bottom] ?? PAWN_STYLES[2]).goalTrim
            }`}
            title="Hedef kenar"
          />
        )}
        {goalOwners.left !== undefined && (
          <div
            className={`absolute left-1 top-6 bottom-6 w-1 rounded-full ${
              (PAWN_STYLES[goalOwners.left] ?? PAWN_STYLES[1]).goalTrim
            }`}
            title="Hedef kenar"
          />
        )}
        {goalOwners.right !== undefined && (
          <div
            className={`absolute right-1 top-6 bottom-6 w-1 rounded-full ${
              (PAWN_STYLES[goalOwners.right] ?? PAWN_STYLES[3]).goalTrim
            }`}
            title="Hedef kenar"
          />
        )}

        {/* Inner Dark-Wood Recessed Groove Surface */}
        <div
          className="relative w-full h-full rounded-lg bg-[#190e08] shadow-inner overflow-hidden"
          onMouseLeave={() => setHoverWall(null)}
        >
          {/* 9x9 Carved Wood Squares */}
          {Array.from({ length: KORIDOR_SIZE }).map((_, r) =>
            Array.from({ length: KORIDOR_SIZE }).map((__, c) => {
              const isLegalDest = mode === 'move' && legalMoveSet.has(`${r}-${c}`);
              const isLastTo = lastMoveTo && lastMoveTo[0] === r && lastMoveTo[1] === c;
              const isAlt = (r + c) % 2 === 0;

              return (
                <button
                  key={`cell-${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  disabled={!isLegalDest}
                  aria-label={`Kare ${r + 1}-${c + 1}`}
                  style={{
                    left: `${getCellOffset(c)}%`,
                    top: `${getCellOffset(r)}%`,
                    width: `${cellPct}%`,
                    height: `${cellPct}%`,
                  }}
                  className={`absolute rounded-[4px] flex items-center justify-center transition-colors duration-150 border ${
                    isLegalDest
                      ? 'bg-[#6e4629] hover:bg-[#8a5832] border-amber-300/65 cursor-pointer shadow-inner'
                      : isLastTo
                      ? 'bg-[#5c3c24] border-amber-400/40 cursor-default'
                      : isAlt
                      ? 'bg-[#4b311f] border-[#63422b]/50 cursor-default'
                      : 'bg-[#432b1b] border-[#593a24]/50 cursor-default'
                  }`}
                >
                  {isLegalDest && (
                    <span className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-amber-300/80 ring-4 ring-amber-300/20 shadow-sm pointer-events-none" />
                  )}
                </button>
              );
            })
          )}

          {/* Placed Honey-Cedar Walls */}
          {state.walls.map((w, idx) => {
            const isLast =
              lastWall &&
              lastWall.orientation === w.orientation &&
              lastWall.r === w.r &&
              lastWall.c === w.c;
            const style =
              w.orientation === 'h'
                ? {
                    left: `${getCellOffset(w.c)}%`,
                    top: `${getGrooveOffset(w.r)}%`,
                    width: `${wallLenPct}%`,
                    height: `${groovePct}%`,
                  }
                : {
                    left: `${getGrooveOffset(w.c)}%`,
                    top: `${getCellOffset(w.r)}%`,
                    width: `${groovePct}%`,
                    height: `${wallLenPct}%`,
                  };

            return (
              <motion.div
                key={`wall-${w.orientation}-${w.r}-${w.c}-${idx}`}
                initial={{ scale: 0.7, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                style={style}
                className={`absolute z-10 rounded-full pointer-events-none bg-gradient-to-br from-[#f3c98b] via-[#d29346] to-[#8f581d] border border-[#fff2d6]/50 shadow-md ${
                  isLast ? 'ring-2 ring-amber-300 shadow-amber-400/40' : ''
                }`}
              />
            );
          })}

          {/* Live Ghost Wall Preview */}
          {previewWall && (
            <div
              style={
                previewWall.orientation === 'h'
                  ? {
                      left: `${getCellOffset(previewWall.c)}%`,
                      top: `${getGrooveOffset(previewWall.r)}%`,
                      width: `${wallLenPct}%`,
                      height: `${groovePct}%`,
                    }
                  : {
                      left: `${getGrooveOffset(previewWall.c)}%`,
                      top: `${getCellOffset(previewWall.r)}%`,
                      width: `${groovePct}%`,
                      height: `${wallLenPct}%`,
                    }
              }
              className={`absolute z-20 rounded-full pointer-events-none border transition-all ${
                previewWall.ok
                  ? 'bg-emerald-400/80 border-emerald-100 shadow-lg shadow-emerald-400/35'
                  : 'bg-rose-500/75 border-rose-200 shadow-lg shadow-rose-500/35'
              }`}
            />
          )}

          {/* Pawns (animated smoothly across cells!) */}
          {state.activeSeats.map((seat) => {
            const p = state.pawns[seat];
            if (!p) return null;
            const st = PAWN_STYLES[seat] ?? PAWN_STYLES[0];
            const isTurnPawn = state.winner === null && state.turn === seat;

            return (
              <motion.div
                key={`pawn-${seat}`}
                animate={{
                  left: `${getCellOffset(p.col)}%`,
                  top: `${getCellOffset(p.row)}%`,
                }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                style={{
                  width: `${cellPct}%`,
                  height: `${cellPct}%`,
                }}
                className="absolute z-15 flex items-center justify-center pointer-events-none"
              >
                <div
                  className={`relative w-[72%] h-[72%] rounded-full bg-gradient-to-br ${st.bg} border-2 ${st.ring} shadow-lg flex items-center justify-center ${
                    isTurnPawn ? 'ring-2 ring-amber-200/90 scale-105' : ''
                  }`}
                >
                  <GoalArrow
                    side={p.goalSide}
                    className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#1a1009]/85 stroke-[2.6]"
                  />
                </div>
              </motion.div>
            );
          })}

          {/* Interactive 8x8 Intersection Hit Targets (active in wall placement modes) */}
          {isMyTurn && mode !== 'move' && wallsLeft > 0 && (
            <div className="absolute inset-0 z-30">
              {Array.from({ length: KORIDOR_WALL_GRID }).map((_, r) =>
                Array.from({ length: KORIDOR_WALL_GRID }).map((__, c) => {
                  // Generously sized hit box centered on intersection (r, c)
                  const cx = getGrooveOffset(c) + groovePct / 2;
                  const cy = getGrooveOffset(r) + groovePct / 2;
                  const hitW = mode === 'wall_h' ? cellPct * 1.05 : groovePct * 2.9;
                  const hitH = mode === 'wall_v' ? cellPct * 1.05 : groovePct * 2.9;

                  return (
                    <button
                      key={`slot-${r}-${c}`}
                      type="button"
                      aria-label={`Duvar ${r + 1}-${c + 1}`}
                      onMouseEnter={() => setHoverWall({ r, c })}
                      onPointerDown={(e) => handleGroovePointerDown(e, r, c)}
                      style={{
                        left: `${cx - hitW / 2}%`,
                        top: `${cy - hitH / 2}%`,
                        width: `${hitW}%`,
                        height: `${hitH}%`,
                      }}
                      className="absolute rounded-full flex items-center justify-center cursor-pointer focus:outline-none group"
                    >
                      <span className="w-2 h-2 rounded-full bg-amber-300/35 group-hover:bg-amber-300/90 transition-colors" />
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Controls (portrait & desktop) */}
      <div className="w-full mland:hidden flex flex-col items-center gap-2">
        {state.winner !== null ? (
          <div className="w-full flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-amber-500/15 border border-amber-400/45">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-200">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>{getPlayerName(state.winner)} kazandı!</span>
            </div>
            <button
              type="button"
              onClick={onRematch}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#180f0a] text-xs font-bold shadow-md transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tekrar Oyna
            </button>
          </div>
        ) : (
          <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#21140d]/95 border border-amber-200/12">
            {renderModeBar(false)}
            <div className="text-[11px] text-amber-200/60 text-center sm:text-right">
              {!isMyTurn
                ? `${getKoridorSeatLabel(state.turn)} hamlesi bekleniyor...`
                : mode === 'move'
                ? 'Parlayan karelerden birine ilerle veya duvar seç.'
                : 'Birleşim noktalarına tıklayıp duvar koy (R ile döndür).'}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Landscape Side Panel */}
      <div className="hidden mland:flex flex-col justify-between gap-2 flex-1 max-w-[270px] h-full max-h-[calc(100dvh-54px)] p-2.5 rounded-xl bg-[#21140d]/95 border border-amber-200/12 overflow-y-auto">
        <div className="space-y-1.5">
          {state.activeSeats.map((seat) => {
            const p = state.pawns[seat];
            const st = PAWN_STYLES[seat] ?? PAWN_STYLES[0];
            const active = state.winner === null && state.turn === seat;
            if (!p) return null;
            return (
              <div
                key={seat}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs ${
                  active
                    ? 'bg-[#331f13] border-amber-400/60 text-amber-100'
                    : 'bg-[#160e09] border-amber-200/10 text-[#d8c7b3]'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`w-3 h-3 rounded-full bg-gradient-to-br ${st.bg} border ${st.ring} shrink-0`} />
                  <span className={`truncate ${active ? 'font-bold text-amber-200' : ''}`}>
                    {getPlayerName(seat)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <GoalArrow side={p.goalSide} className={`w-3 h-3 ${st.text}`} />
                  <span className="font-mono-num font-bold text-amber-200">{p.wallsLeft}</span>
                </div>
              </div>
            );
          })}
          <div className="text-[11px] text-amber-100/80 px-1 pt-0.5">
            {localError ? <span className="text-rose-300 font-semibold">{localError}</span> : state.notice}
          </div>
        </div>

        <div className="space-y-2">
          {state.winner !== null ? (
            <button
              type="button"
              onClick={onRematch}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#180f0a] text-xs font-bold shadow-md"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tekrar Oyna
            </button>
          ) : (
            renderModeBar(true)
          )}
        </div>
      </div>
    </div>
  );
}
