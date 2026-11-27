import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Dices, RotateCcw, Undo2 } from 'lucide-react';
import { getLegalTavlaMoves, type TavlaState } from '../../shared/tavla';
import { sound } from '../../game/sound';

interface DisplayBoard {
  points: number[];
  bar: [number, number];
  borneOff: [number, number];
}

interface FlyingChecker {
  id: string;
  player: 0 | 1;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  size: number;
  durationSec: number;
  arcLift: number;
  isBlotHit?: boolean;
}

interface TavlaBoardProps {
  state: TavlaState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

const DIE_PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function DieFace({
  value,
  spent,
  rollSeq,
  index,
}: {
  value: number;
  spent: boolean;
  rollSeq: number;
  index: number;
}) {
  const pips = DIE_PIPS[value] ?? [];
  return (
    <motion.div
      key={`${rollSeq}-${index}`}
      initial={{ scale: 0.72, rotate: index % 2 === 0 ? -24 : 24, y: -6, opacity: 0.6 }}
      animate={{ scale: spent ? 0.9 : 1, rotate: 0, y: 0, opacity: spent ? 0.45 : 1 }}
      transition={{
        type: 'spring',
        stiffness: 420,
        damping: 22,
        delay: index * 0.04,
      }}
      className={`w-10 h-10 mland:w-8 mland:h-8 rounded-lg border transition-colors duration-150 ${
        spent
          ? 'bg-[#d9c8ae]/35 border-amber-100/15'
          : 'bg-[#fbf4e7] border-[#b79468] shadow-md'
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={10} fill="#1f140e" />
        ))}
      </svg>
    </motion.div>
  );
}

export function TavlaBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: TavlaBoardProps) {
  const [selectedFrom, setSelectedFrom] = useState<number | null>(null);
  const [displayBoard, setDisplayBoard] = useState<DisplayBoard>(() => ({
    points: state.points,
    bar: state.bar,
    borneOff: state.borneOff,
  }));
  const [flyingCheckers, setFlyingCheckers] = useState<FlyingChecker[]>([]);
  const [landingPulse, setLandingPulse] = useState<{
    pointIdx: number;
    isHit: boolean;
    key: number;
  } | null>(null);

  const boardWrapperRef = useRef<HTMLDivElement | null>(null);
  const pointRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const barSlotRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const bearOffSlotRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const lastAnimatedSeqRef = useRef<number>(state.moveSeq ?? 0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const isMyTurn =
    state.phase !== 'finished' && (practiceMode || mySeat === state.turn);

  const legalMoves = useMemo(
    () => (isMyTurn && state.phase === 'move' ? getLegalTavlaMoves(state) : []),
    [state, isMyTurn]
  );

  // Auto-select bar (-1) if player has checkers on bar
  const effectiveSelectedFrom = useMemo(() => {
    if (!isMyTurn || state.phase !== 'move') return null;
    if (state.bar[state.turn] > 0) return -1;
    if (selectedFrom !== null && legalMoves.some((m) => m.from === selectedFrom)) {
      return selectedFrom;
    }
    return null;
  }, [isMyTurn, state.phase, state.bar, state.turn, selectedFrom, legalMoves]);

  const targetsForSelected = useMemo(() => {
    if (effectiveSelectedFrom === null) return [];
    return legalMoves.filter((m) => m.from === effectiveSelectedFrom);
  }, [legalMoves, effectiveSelectedFrom]);

  const playableSources = useMemo(
    () => new Set(legalMoves.map((m) => m.from)),
    [legalMoves]
  );

  const handleRoll = () => {
    if (!isMyTurn || state.phase !== 'roll') return;
    sound.playDiceRoll();
    setSelectedFrom(null);
    onAction({ kind: 'roll' });
  };

  const handlePointClick = (pointIdx: number) => {
    if (!isMyTurn || state.phase !== 'move') return;

    // If clicking a legal target for the currently selected source
    if (
      effectiveSelectedFrom !== null &&
      targetsForSelected.some((m) => m.to === pointIdx)
    ) {
      onAction({ kind: 'move', from: effectiveSelectedFrom, to: pointIdx });
      setSelectedFrom(null);
      return;
    }

    // Otherwise select this point if it has playable own checkers
    if (playableSources.has(pointIdx)) {
      sound.playWoodTap(440, 0.08);
      setSelectedFrom(selectedFrom === pointIdx ? null : pointIdx);
    } else {
      setSelectedFrom(null);
    }
  };

  const handleBearOffClick = () => {
    if (!isMyTurn || effectiveSelectedFrom === null) return;
    if (targetsForSelected.some((m) => m.to === 24)) {
      onAction({ kind: 'move', from: effectiveSelectedFrom, to: 24 });
      setSelectedFrom(null);
    }
  };

  const flipped = !practiceMode && mySeat === 1;

  // Layout indices (each player sees their own home board at bottom-right next to the bear-off tray
  // and moves counter-clockwise: top-right -> top-left -> bottom-left -> bottom-right -> bear-off):
  // Seat 0 (White, 23 -> 0): Top 12..17 | 18..23, Bottom 11..6 | 5..0
  // Seat 1 (Dark, 0 -> 23):  Top 11..6  | 5..0,   Bottom 12..17 | 18..23
  const topLeft = flipped ? [11, 10, 9, 8, 7, 6] : [12, 13, 14, 15, 16, 17];
  const topRight = flipped ? [5, 4, 3, 2, 1, 0] : [18, 19, 20, 21, 22, 23];
  const bottomLeft = flipped ? [12, 13, 14, 15, 16, 17] : [11, 10, 9, 8, 7, 6];
  const bottomRight = flipped ? [18, 19, 20, 21, 22, 23] : [5, 4, 3, 2, 1, 0];

  const topSeat: 0 | 1 = flipped ? 0 : 1;
  const bottomSeat: 0 | 1 = flipped ? 1 : 0;

  // Trigger smooth parabolic flight animation whenever a new move arrives
  useLayoutEffect(() => {
    const move = state.lastMove;
    const seq = state.moveSeq ?? 0;

    // Reset immediately on rematch, undo, or no new move
    if (!move || seq === 0 || move.seq <= lastAnimatedSeqRef.current) {
      if (seq < lastAnimatedSeqRef.current || !move) {
        clearTimers();
        setFlyingCheckers([]);
        setLandingPulse(null);
      }
      lastAnimatedSeqRef.current = seq;
      setDisplayBoard({
        points: state.points,
        bar: state.bar,
        borneOff: state.borneOff,
      });
      return;
    }

    lastAnimatedSeqRef.current = move.seq;
    clearTimers();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const wrapperEl = boardWrapperRef.current;
    if (prefersReduced || !wrapperEl) {
      setFlyingCheckers([]);
      setDisplayBoard({
        points: state.points,
        bar: state.bar,
        borneOff: state.borneOff,
      });
      sound.playWoodTap(move.hitBlot ? 210 : move.to === 24 ? 340 : 270, 0.14);
      return;
    }

    const wRect = wrapperEl.getBoundingClientRect();
    const isTopPoint = (idx: number) => (flipped ? idx < 12 : idx >= 12);

    const getPointCheckerPos = (idx: number, stackSlot: number) => {
      const el = pointRefs.current[idx];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const size = Math.min(r.width * 0.82, r.height * 0.182);
      const padY = r.height * 0.015;
      const gapY = r.height * 0.008;
      const clampedSlot = Math.max(0, Math.min(4, stackSlot));
      const x = r.left - wRect.left + r.width / 2;
      const y = isTopPoint(idx)
        ? r.top - wRect.top + padY + size / 2 + clampedSlot * (size + gapY)
        : r.bottom - wRect.top - padY - size / 2 - clampedSlot * (size + gapY);
      return { x, y, size };
    };

    const getElementCenter = (el: HTMLElement | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const samplePoint = pointRefs.current[0];
      const spRect = samplePoint?.getBoundingClientRect();
      const size = spRect
        ? Math.min(spRect.width * 0.82, spRect.height * 0.182)
        : 28;
      return {
        x: r.left - wRect.left + r.width / 2,
        y: r.top - wRect.top + r.height / 2,
        size,
      };
    };

    const { from, to, player, hitBlot } = move;
    const opp: 0 | 1 = player === 0 ? 1 : 0;

    // Origin stack height before pickup: after pickup it has |state.points[from]| checkers, so picked checker was at index |state.points[from]|
    const fromPos =
      from === -1
        ? getElementCenter(barSlotRefs.current[player])
        : getPointCheckerPos(from, Math.abs(state.points[from]));

    // Destination stack slot after landing: |state.points[to]| - 1
    const toPos =
      to === 24
        ? getElementCenter(bearOffSlotRefs.current[player])
        : getPointCheckerPos(to, Math.abs(state.points[to]) - 1);

    if (!fromPos || !toPos) {
      setFlyingCheckers([]);
      setDisplayBoard({
        points: state.points,
        bar: state.bar,
        borneOff: state.borneOff,
      });
      return;
    }

    // Build intermediate board state while checker is in flight:
    // already lifted from `from`, not yet placed on `to` (and if hitBlot, opponent blot still sits on `to` until impact)
    const inFlightPoints = [...state.points];
    const inFlightBar: [number, number] = [state.bar[0], state.bar[1]];
    const inFlightBorneOff: [number, number] = [state.borneOff[0], state.borneOff[1]];

    if (to === 24) {
      inFlightBorneOff[player] = Math.max(0, inFlightBorneOff[player] - 1);
    } else {
      inFlightPoints[to] -= player === 0 ? 1 : -1;
      if (hitBlot) {
        inFlightPoints[to] = opp === 0 ? 1 : -1;
        inFlightBar[opp] = Math.max(0, inFlightBar[opp] - 1);
      }
    }

    const dist = Math.hypot(toPos.x - fromPos.x, toPos.y - fromPos.y);
    const flightMs = Math.round(Math.max(220, Math.min(340, 175 + dist * 0.24)));
    const arcLift = Math.round(Math.max(18, Math.min(44, 14 + dist * 0.06)));

    setDisplayBoard({
      points: inFlightPoints,
      bar: inFlightBar,
      borneOff: inFlightBorneOff,
    });
    setLandingPulse(null);
    setFlyingCheckers([
      {
        id: `move-${move.seq}`,
        player,
        fromX: fromPos.x,
        fromY: fromPos.y,
        toX: toPos.x,
        toY: toPos.y,
        size: toPos.size,
        durationSec: flightMs / 1000,
        arcLift,
      },
    ]);

    const finalBoard: DisplayBoard = {
      points: state.points,
      bar: state.bar,
      borneOff: state.borneOff,
    };

    const landTimer = window.setTimeout(() => {
      if (hitBlot && to !== 24) {
        // Stage 2: Moving checker lands with a heavy tap; knocked blot flies to opponent's center bar
        sound.playWoodTap(205, 0.19);
        setLandingPulse({ pointIdx: to, isHit: true, key: move.seq });

        const oppBarPos = getElementCenter(barSlotRefs.current[opp]);
        if (oppBarPos) {
          const afterImpactBar: [number, number] = [state.bar[0], state.bar[1]];
          afterImpactBar[opp] = Math.max(0, afterImpactBar[opp] - 1);
          setDisplayBoard({
            points: state.points,
            bar: afterImpactBar,
            borneOff: state.borneOff,
          });

          const blotMs = 270;
          setFlyingCheckers([
            {
              id: `blot-${move.seq}`,
              player: opp,
              fromX: toPos.x,
              fromY: toPos.y,
              toX: oppBarPos.x,
              toY: oppBarPos.y,
              size: toPos.size,
              durationSec: blotMs / 1000,
              arcLift: 36,
              isBlotHit: true,
            },
          ]);

          const blotDoneTimer = window.setTimeout(() => {
            setDisplayBoard(finalBoard);
            setFlyingCheckers([]);
            sound.playWoodTap(320, 0.11);
          }, blotMs);
          timersRef.current.push(blotDoneTimer);
        } else {
          setDisplayBoard(finalBoard);
          setFlyingCheckers([]);
        }
      } else {
        setDisplayBoard(finalBoard);
        setFlyingCheckers([]);
        sound.playWoodTap(to === 24 ? 350 : 275, 0.15);
        if (to !== 24) {
          setLandingPulse({ pointIdx: to, isHit: false, key: move.seq });
        }
      }

      const pulseClearTimer = window.setTimeout(() => {
        setLandingPulse((prev) => (prev?.key === move.seq ? null : prev));
      }, 340);
      timersRef.current.push(pulseClearTimer);
    }, flightMs);

    timersRef.current.push(landTimer);
  }, [state, flipped]);

  const renderPoint = (idx: number, isTop: boolean) => {
    const val = displayBoard.points[idx];
    const count = Math.abs(val);
    const isWhite = val > 0;
    const isSelected = effectiveSelectedFrom === idx;
    const targetMove = targetsForSelected.find((m) => m.to === idx);
    const isPlayableSource = playableSources.has(idx);
    const isDarkTri = idx % 2 === 0;
    const visibleCount = Math.min(count, 5);
    const isPulsing = landingPulse?.pointIdx === idx;
    const isHitPulse = isPulsing && landingPulse?.isHit;

    return (
      <button
        key={idx}
        ref={(el) => {
          pointRefs.current[idx] = el;
        }}
        type="button"
        onClick={() => handlePointClick(idx)}
        className={`relative flex-1 h-full overflow-hidden [container-type:size] flex ${
          isTop ? 'flex-col items-center justify-start' : 'flex-col-reverse items-center justify-start'
        } focus:outline-none group transition-colors ${
          targetMove
            ? targetMove.hitsBlot
              ? 'bg-red-500/25'
              : 'bg-emerald-400/25'
            : isSelected
            ? 'bg-amber-400/25'
            : isHitPulse
            ? 'bg-red-500/25'
            : isPulsing
            ? 'bg-amber-300/18'
            : ''
        }`}
      >
        {/* Inlaid Triangle */}
        <svg
          viewBox="0 0 40 120"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <polygon
            points={isTop ? '2,0 38,0 20,108' : '2,120 38,120 20,12'}
            fill={isDarkTri ? '#6f2419' : '#2d1c12'}
            opacity={0.92}
          />
        </svg>

        {/* Legal Destination Marker */}
        {targetMove && (
          <span
            className={`absolute ${
              isTop ? 'bottom-1' : 'top-1'
            } z-20 w-3.5 h-3.5 rounded-full border-2 ${
              targetMove.hitsBlot
                ? 'bg-red-500 border-amber-100'
                : 'bg-emerald-400 border-[#122017]'
            } shadow`}
          />
        )}

        {/* Stacked Checkers: strictly sized within each half-point container so opposing 5-stacks never overlap */}
        <div
          className={`relative z-10 w-full h-full flex ${
            isTop ? 'flex-col' : 'flex-col-reverse'
          } items-center justify-start py-[1.5cqh] gap-[0.8cqh]`}
        >
          {Array.from({ length: visibleCount }).map((_, ci) => {
            const isTopChecker = ci === visibleCount - 1;
            const justLanded = isPulsing && isTopChecker;
            return (
              <motion.div
                key={justLanded ? `${ci}-land-${landingPulse?.key}` : ci}
                initial={justLanded ? { scale: 1.18 } : false}
                animate={{ scale: isSelected && isTopChecker ? 1.06 : 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                className={`w-[min(82cqw,18.2cqh)] h-[min(82cqw,18.2cqh)] shrink-0 rounded-full border-2 flex items-center justify-center text-[10px] leading-none font-mono-num font-bold shadow-md ${
                  isWhite
                    ? 'bg-gradient-to-br from-[#fffaf0] to-[#d9c3a0] border-[#8b6b43] text-[#2a190e]'
                    : 'bg-gradient-to-br from-[#3b2920] to-[#170f0b] border-[#8e6746] text-[#f5e7d0]'
                } ${
                  isSelected && isTopChecker
                    ? 'ring-2 ring-amber-400'
                    : isHitPulse && isTopChecker
                    ? 'ring-2 ring-red-400'
                    : isPulsing && isTopChecker
                    ? 'ring-2 ring-amber-300/80'
                    : isPlayableSource && isTopChecker && !effectiveSelectedFrom
                    ? 'ring-1 ring-amber-300/70'
                    : ''
                }`}
              >
                {isTopChecker && count > 5 ? count : ''}
              </motion.div>
            );
          })}
        </div>
      </button>
    );
  };

  // Determine dice display slots (for doubles show 4 dice, else 2 dice)
  const displayDice = useMemo(() => {
    if (!state.dice) return [];
    const [d1, d2] = state.dice;
    const all = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
    const pool = [...state.remainingDice];
    return all.map((val) => {
      const idx = pool.indexOf(val);
      if (idx !== -1) {
        pool.splice(idx, 1);
        return { val, spent: false };
      }
      return { val, spent: true };
    });
  }, [state.dice, state.remainingDice]);

  const canBearOffNow = targetsForSelected.some((m) => m.to === 24);
  const p0Name = practiceMode ? 'Beyaz (Pratik)' : seatNames[0] ?? 'Beyaz';
  const p1Name = practiceMode ? 'Koyu (Pratik)' : seatNames[1] ?? 'Koyu';

  return (
    <div className="flex flex-col mland:flex-row items-center mland:items-stretch justify-center gap-3 mland:gap-2 w-full h-full max-w-4xl mland:max-w-full mx-auto px-2 py-1 mland:px-0 mland:py-0">
      {/* Top Status & Players Row (portrait & desktop) */}
      <div className="w-full mland:hidden flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#21140d]/95 border border-amber-200/12 text-xs sm:text-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-[#f5e7d0] border border-amber-900" />
            <span className={`font-semibold ${state.turn === 0 ? 'text-amber-300' : 'text-[#e9dbc8]'}`}>
              {p0Name}
            </span>
            <span className="text-amber-200/55 font-mono-num">
              ({state.borneOff[0]}/15)
            </span>
          </div>
          <span className="text-amber-200/30">·</span>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-[#241812] border border-amber-300/50" />
            <span className={`font-semibold ${state.turn === 1 ? 'text-amber-300' : 'text-[#e9dbc8]'}`}>
              {p1Name}
            </span>
            <span className="text-amber-200/55 font-mono-num">
              ({state.borneOff[1]}/15)
            </span>
          </div>
        </div>
        <div className="text-amber-100/85 font-medium">
          {state.notice}
        </div>
      </div>

      {/* Main Wooden Tavla Board + Bear-Off Tray */}
      <div
        ref={boardWrapperRef}
        className="relative w-full mland:flex-1 mland:min-w-0 mland:h-full flex items-stretch gap-2 mland:gap-1.5"
      >
        <div className="flex-1 aspect-[16/10] max-h-[58vh] min-h-[270px] mland:aspect-auto mland:max-h-none mland:min-h-0 mland:h-full p-2.5 mland:p-1.5 rounded-xl bg-[#432615] border-2 border-[#83532f] shadow-2xl flex">
          {/* Left Half */}
          <div className="flex-1 h-full flex flex-col bg-[#e6d1ab] rounded-l-md overflow-hidden border border-[#3a2011]">
            <div className="flex flex-1 min-h-0">{topLeft.map((i) => renderPoint(i, true))}</div>
            <div className="h-[8%] shrink-0" />
            <div className="flex flex-1 min-h-0">{bottomLeft.map((i) => renderPoint(i, false))}</div>
          </div>

          {/* Center Bar (Kırık Pullar) */}
          <div className="w-10 sm:w-12 mland:w-8 bg-[#371e10] border-x border-[#6a3f22] flex flex-col items-center justify-center gap-3 mland:gap-1.5 py-2">
            {/* Opponent (Top) Bar Checkers */}
            <div
              ref={(el) => {
                barSlotRefs.current[topSeat] = el;
              }}
              className="min-w-7 min-h-7 mland:min-w-6 mland:min-h-6 flex flex-col items-center justify-center gap-1"
            >
              {displayBoard.bar[topSeat] > 0 && (
                <div
                  className={`w-7 h-7 mland:w-6 mland:h-6 rounded-full border-2 text-xs mland:text-[10px] font-mono-num font-bold flex items-center justify-center ${
                    topSeat === 0
                      ? 'bg-[#faf1e1] border-amber-800 text-[#1f130c]'
                      : 'bg-[#1b120d] border-amber-300/70 text-amber-100'
                  } ${
                    effectiveSelectedFrom === -1 && state.turn === topSeat ? 'ring-2 ring-amber-400' : ''
                  }`}
                >
                  {displayBoard.bar[topSeat]}
                </div>
              )}
            </div>
            <span className="text-[9px] text-amber-200/40 tracking-wider">BAR</span>
            {/* Own (Bottom) Bar Checkers */}
            <div
              ref={(el) => {
                barSlotRefs.current[bottomSeat] = el;
              }}
              className="min-w-7 min-h-7 mland:min-w-6 mland:min-h-6 flex flex-col items-center justify-center gap-1"
            >
              {displayBoard.bar[bottomSeat] > 0 && (
                <div
                  className={`w-7 h-7 mland:w-6 mland:h-6 rounded-full border-2 text-xs mland:text-[10px] font-mono-num font-bold flex items-center justify-center ${
                    bottomSeat === 0
                      ? 'bg-[#faf1e1] border-amber-800 text-[#1f130c]'
                      : 'bg-[#1b120d] border-amber-300/70 text-amber-100'
                  } ${
                    effectiveSelectedFrom === -1 && state.turn === bottomSeat ? 'ring-2 ring-amber-400' : ''
                  }`}
                >
                  {displayBoard.bar[bottomSeat]}
                </div>
              )}
            </div>
          </div>

          {/* Right Half */}
          <div className="flex-1 h-full flex flex-col bg-[#e6d1ab] rounded-r-md overflow-hidden border border-[#3a2011]">
            <div className="flex flex-1 min-h-0">{topRight.map((i) => renderPoint(i, true))}</div>
            <div className="h-[8%] shrink-0" />
            <div className="flex flex-1 min-h-0">{bottomRight.map((i) => renderPoint(i, false))}</div>
          </div>
        </div>

        {/* Right Side Bear-Off Tray (Pul Toplama) */}
        <button
          type="button"
          onClick={handleBearOffClick}
          disabled={!canBearOffNow}
          className={`w-14 sm:w-16 mland:w-11 rounded-xl border-2 flex flex-col items-center justify-between py-3 mland:py-2 px-1 transition-all shrink-0 ${
            canBearOffNow
              ? 'bg-emerald-900/70 border-emerald-400 cursor-pointer hover:bg-emerald-800/80'
              : 'bg-[#2a180e] border-[#6b4225] cursor-default'
          }`}
        >
          <div
            ref={(el) => {
              bearOffSlotRefs.current[topSeat] = el;
            }}
            className="text-center"
          >
            <div className="text-[10px] mland:text-[9px] text-amber-200/60">
              {topSeat === 0 ? 'Beyaz' : 'Koyu'}
            </div>
            <div className="text-sm mland:text-xs font-mono-num font-bold text-[#f5ece1]">
              {displayBoard.borneOff[topSeat]}
            </div>
          </div>
          <div className="text-[10px] mland:text-[9px] font-semibold text-center text-amber-300 leading-tight">
            {canBearOffNow ? 'TOPLA' : 'PUL'}
          </div>
          <div
            ref={(el) => {
              bearOffSlotRefs.current[bottomSeat] = el;
            }}
            className="text-center"
          >
            <div className="text-[10px] mland:text-[9px] text-amber-200/60">
              {bottomSeat === 0 ? 'Beyaz' : 'Koyu'}
            </div>
            <div className="text-sm mland:text-xs font-mono-num font-bold text-[#f5ece1]">
              {displayBoard.borneOff[bottomSeat]}
            </div>
          </div>
        </button>

        {/* Flying Checker Animation Overlay */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-visible">
          {flyingCheckers.map((fc) => {
            const midX = (fc.fromX + fc.toX) / 2;
            const midY = Math.min(fc.fromY, fc.toY) - fc.arcLift;
            const half = fc.size / 2;
            return (
              <motion.div
                key={fc.id}
                initial={{
                  x: fc.fromX - half,
                  y: fc.fromY - half,
                  scale: 1,
                }}
                animate={{
                  x: [fc.fromX - half, midX - half, fc.toX - half],
                  y: [fc.fromY - half, midY - half, fc.toY - half],
                  scale: fc.isBlotHit ? [1, 1.24, 0.96] : [1, 1.18, 1],
                }}
                transition={{
                  duration: fc.durationSec,
                  times: [0, 0.45, 1],
                  ease: [0.22, 0.78, 0.32, 1],
                }}
                style={{ width: fc.size, height: fc.size }}
                className={`absolute top-0 left-0 rounded-full border-2 shadow-[0_12px_20px_rgba(0,0,0,0.55)] ${
                  fc.player === 0
                    ? 'bg-gradient-to-br from-[#fffaf0] to-[#d9c3a0] border-[#8b6b43]'
                    : 'bg-gradient-to-br from-[#3b2920] to-[#170f0b] border-[#8e6746]'
                } ${fc.isBlotHit ? 'ring-2 ring-red-400/90' : 'ring-1 ring-amber-300/70'}`}
              />
            );
          })}
        </div>
      </div>

      {/* Bottom Dice & Action Bar (transforms into Right Cockpit Panel in mobile landscape!) */}
      <div className="w-full mland:w-[162px] mland:shrink-0 mland:h-full flex flex-wrap mland:flex-col mland:flex-nowrap items-center mland:items-stretch justify-between gap-3 mland:gap-2 px-4 py-2.5 mland:p-2.5 rounded-xl bg-[#21140d]/95 border border-amber-200/12">
        {/* Compact Players + Notice inside right cockpit in mobile landscape */}
        <div className="hidden mland:flex flex-col gap-1.5 border-b border-amber-200/10 pb-2 text-[11px]">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f5e7d0] border border-amber-900 shrink-0" />
              <span className={`truncate font-semibold ${state.turn === 0 ? 'text-amber-300' : 'text-[#e9dbc8]'}`}>
                {p0Name}
              </span>
            </div>
            <span className="font-mono-num text-amber-200/65 shrink-0">{state.borneOff[0]}/15</span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#241812] border border-amber-300/50 shrink-0" />
              <span className={`truncate font-semibold ${state.turn === 1 ? 'text-amber-300' : 'text-[#e9dbc8]'}`}>
                {p1Name}
              </span>
            </div>
            <span className="font-mono-num text-amber-200/65 shrink-0">{state.borneOff[1]}/15</span>
          </div>
          <div className="text-[10px] text-amber-100/80 leading-snug pt-0.5">
            {state.notice}
          </div>
        </div>

        <div className="flex flex-wrap items-center mland:justify-center gap-2 mland:gap-1.5">
          {displayDice.length > 0 ? (
            displayDice.map((d, i) => (
              <DieFace
                key={i}
                value={d.val}
                spent={d.spent}
                rollSeq={state.rollSeq ?? 0}
                index={i}
              />
            ))
          ) : (
            <span className="text-xs mland:text-[11px] mland:text-center text-amber-200/55">
              Zar bekleniyor
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 mland:w-full">
          {state.phase === 'finished' ? (
            <button
              type="button"
              onClick={onRematch}
              className="mland:w-full flex items-center justify-center gap-2 px-5 py-2.5 mland:px-2.5 mland:py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-semibold text-sm mland:text-xs transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 mland:w-3.5 mland:h-3.5" />
              Yeni El Başlat
            </button>
          ) : state.phase === 'roll' ? (
            <button
              type="button"
              onClick={handleRoll}
              disabled={!isMyTurn}
              className={`mland:w-full flex items-center justify-center gap-2 px-5 py-2.5 mland:px-2.5 mland:py-2.5 rounded-lg font-semibold text-sm mland:text-xs transition-colors whitespace-nowrap ${
                isMyTurn
                  ? 'bg-amber-600 hover:bg-amber-500 text-[#180f0a]'
                  : 'bg-[#362216] text-amber-200/40 cursor-not-allowed'
              }`}
            >
              <Dices className="w-4 h-4 mland:w-3.5 mland:h-3.5" />
              {isMyTurn ? 'Zar At' : 'Rakip Zar Atıyor'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sound.playWoodTap(260, 0.08);
                setSelectedFrom(null);
                onAction({ kind: 'undo' });
              }}
              disabled={!isMyTurn}
              className={`mland:w-full flex items-center justify-center gap-1.5 px-4 py-2 mland:px-2.5 mland:py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                isMyTurn
                  ? 'bg-[#342014] hover:bg-[#472c1c] text-amber-100 border-amber-200/15'
                  : 'bg-[#26170f] text-amber-200/35 border-amber-200/5 cursor-not-allowed'
              }`}
            >
              <Undo2 className="w-3.5 h-3.5" />
              Turu Geri Al
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
