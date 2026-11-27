import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import type { MangalaState } from '../../shared/mangala';
import { sound } from '../../game/sound';

interface MangalaBoardProps {
  state: MangalaState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

interface FlyingStone {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  durationSec: number;
  badgeCount?: number;
  isCapture?: boolean;
  isDrop?: boolean;
}

interface HandClusterState {
  moveId: number;
  originX: number;
  originY: number;
  x: number;
  y: number;
  count: number;
  durationSec: number;
}

const HAND_PEBBLE_OFFSETS: [number, number][] = [
  [0, 0],
  [-8, -5],
  [8, -4],
  [-6, 6],
  [7, 5],
  [0, -9],
  [-11, 1],
];

const PEBBLE_OFFSETS: [number, number][] = [
  [-10, -8],
  [9, -7],
  [-8, 9],
  [10, 8],
  [0, 0],
  [-14, 1],
  [14, -1],
  [0, -13],
  [0, 13],
  [-6, -2],
  [6, 3],
  [-3, 6],
];

function PebbleCluster({ count }: { count: number }) {
  const shown = Math.min(count, 12);
  return (
    <div className="relative w-12 h-12 mland:scale-75 pointer-events-none">
      {Array.from({ length: shown }).map((_, i) => {
        const [ox, oy] = PEBBLE_OFFSETS[i % PEBBLE_OFFSETS.length];
        return (
          <span
            key={i}
            style={{
              transform: `translate(${ox}px, ${oy}px)`,
            }}
            className={`absolute left-1/2 top-1/2 -ml-1.5 -mt-1.5 w-3 h-3 rounded-full shadow-sm ${
              i % 3 === 0
                ? 'bg-gradient-to-br from-[#f8ebd4] to-[#c7a97e]'
                : i % 3 === 1
                ? 'bg-gradient-to-br from-[#e2b675] to-[#9b6c33]'
                : 'bg-gradient-to-br from-[#d9cfc1] to-[#8c7b6a]'
            }`}
          />
        );
      })}
    </div>
  );
}

export function MangalaBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: MangalaBoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const pitRefs = useRef<Record<number, HTMLElement | null>>({});
  const lastAnimatedMoveRef = useRef<number>(state.moveCount);
  const timersRef = useRef<number[]>([]);

  const [displayPits, setDisplayPits] = useState<number[]>(state.pits);
  const [isAnimating, setIsAnimating] = useState(false);
  const [activePit, setActivePit] = useState<number | null>(null);
  const [capturePits, setCapturePits] = useState<number[]>([]);
  const [flyingStones, setFlyingStones] = useState<FlyingStone[]>([]);
  const [handCluster, setHandCluster] = useState<HandClusterState | null>(null);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  const getPitCenter = (pitIdx: number): { x: number; y: number } | null => {
    const boardEl = boardRef.current;
    const pitEl = pitRefs.current[pitIdx];
    if (!boardEl || !pitEl) return null;
    const bRect = boardEl.getBoundingClientRect();
    const pRect = pitEl.getBoundingClientRect();
    return {
      x: pRect.left - bRect.left - boardEl.clientLeft + pRect.width / 2,
      y: pRect.top - bRect.top - boardEl.clientTop + pRect.height / 2,
    };
  };

  // Run lift-then-sow stone-by-stone animation whenever a new move trace arrives
  useEffect(() => {
    clearTimers();

    // Reset immediately on rematch or if there is no new trace
    if (!state.lastTrace || state.moveCount === 0) {
      lastAnimatedMoveRef.current = state.moveCount;
      setDisplayPits(state.pits);
      setIsAnimating(false);
      setActivePit(null);
      setCapturePits([]);
      setFlyingStones([]);
      setHandCluster(null);
      return;
    }

    const trace = state.lastTrace;
    if (trace.moveId <= lastAnimatedMoveRef.current) {
      setDisplayPits(state.pits);
      return;
    }

    lastAnimatedMoveRef.current = trace.moveId;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || trace.sowSteps.length === 0) {
      setDisplayPits(state.pits);
      setIsAnimating(false);
      return;
    }

    const LIFT_Y = 46;
    const liftMs = 260;
    const isLong = trace.sowSteps.length > 8;
    const glideMs = isLong ? 115 : 150;
    const dropMs = isLong ? 150 : 185;
    const pauseBetweenMs = isLong ? 35 : 50;

    setIsAnimating(true);
    setCapturePits([]);
    setFlyingStones([]);
    setDisplayPits(trace.pickupPits);
    setActivePit(trace.fromPit);

    // Phase 1: Lift all picked stones straight UP out of the clicked pit
    const originCenter = getPitCenter(trace.fromPit);
    if (originCenter) {
      setHandCluster({
        moveId: trace.moveId,
        originX: originCenter.x,
        originY: originCenter.y,
        x: originCenter.x,
        y: originCenter.y - LIFT_Y,
        count: trace.pickedCount,
        durationSec: liftMs / 1000,
      });
    }
    sound.playWoodTap(260, 0.12);

    let elapsed = liftMs + 60;
    let currentHoverPit = trace.fromPit;

    // Phase 2: Move hovering stones above each target pit and drop stones one by one
    trace.sowSteps.forEach((step, idx) => {
      const needsGlide = step.toPit !== currentHoverPit;
      const currentGlideMs = needsGlide ? glideMs : 0;

      if (needsGlide) {
        const glideTimer = window.setTimeout(() => {
          const toC = getPitCenter(step.toPit);
          if (toC) {
            setHandCluster((prev) =>
              prev
                ? {
                    ...prev,
                    x: toC.x,
                    y: toC.y - LIFT_Y,
                    durationSec: glideMs / 1000,
                  }
                : null
            );
          }
        }, elapsed);
        timersRef.current.push(glideTimer);
      }

      const dropStart = elapsed + currentGlideMs;

      // Detach one stone from the hovering cluster and drop it straight down into toPit
      const dropLaunchTimer = window.setTimeout(() => {
        const toC = getPitCenter(step.toPit);
        if (toC) {
          setFlyingStones([
            {
              id: `${trace.moveId}-sow-${idx}`,
              fromX: toC.x,
              fromY: toC.y - LIFT_Y,
              toX: toC.x,
              toY: toC.y,
              durationSec: dropMs / 1000,
              isDrop: true,
            },
          ]);
          if (step.remainingInHand > 0) {
            setHandCluster((prev) =>
              prev
                ? {
                    ...prev,
                    x: toC.x,
                    y: toC.y - LIFT_Y,
                    count: step.remainingInHand,
                    durationSec: 0.08,
                  }
                : null
            );
          } else {
            setHandCluster(null);
          }
        }
      }, dropStart);
      timersRef.current.push(dropLaunchTimer);

      // Stone lands inside destination pit: increment pit count + pitched wooden tap
      const landTimer = window.setTimeout(() => {
        setDisplayPits(step.pitsAfter);
        setActivePit(step.toPit);
        setFlyingStones([]);
        const pitch = Math.min(680, 330 + idx * 24);
        const isStore = step.toPit === 6 || step.toPit === 13;
        sound.playWoodTap(isStore ? 560 : pitch, isStore ? 0.16 : 0.11);
      }, dropStart + dropMs);
      timersRef.current.push(landTimer);

      currentHoverPit = step.toPit;
      elapsed = dropStart + dropMs + pauseBetweenMs;
    });

    // Optional capture beat (even opponent pit or opposite empty-pit trap)
    if (trace.captureStep) {
      const cap = trace.captureStep;
      const capStart = elapsed + 160;

      const capLaunchTimer = window.setTimeout(() => {
        setHandCluster(null);
        setCapturePits(cap.fromPits);
        setActivePit(cap.toStore);
        const toC = getPitCenter(cap.toStore);
        if (toC) {
          const bursts: FlyingStone[] = [];
          cap.fromPits.forEach((fp, i) => {
            const fromC = getPitCenter(fp);
            if (fromC) {
              bursts.push({
                id: `${trace.moveId}-cap-${i}`,
                fromX: fromC.x,
                fromY: fromC.y,
                toX: toC.x,
                toY: toC.y,
                durationSec: 0.38,
                badgeCount: i === 0 ? cap.count : undefined,
                isCapture: true,
              });
            }
          });
          setFlyingStones(bursts);
        }
        sound.playTurnChime();
      }, capStart);
      timersRef.current.push(capLaunchTimer);

      const capLandTimer = window.setTimeout(() => {
        setDisplayPits(cap.pitsAfter);
        setCapturePits([]);
        setFlyingStones([]);
        sound.playWoodTap(520, 0.16);
      }, capStart + 390);
      timersRef.current.push(capLandTimer);

      elapsed = capStart + 450;
    }

    // Optional end-of-game sweep into winner's store
    if (trace.sweepStep) {
      const sw = trace.sweepStep;
      const sweepStart = elapsed + 160;

      const swLaunchTimer = window.setTimeout(() => {
        setHandCluster(null);
        setCapturePits(sw.fromPits);
        setActivePit(sw.toStore);
        const toC = getPitCenter(sw.toStore);
        if (toC) {
          const bursts: FlyingStone[] = [];
          sw.fromPits.forEach((fp, i) => {
            const fromC = getPitCenter(fp);
            if (fromC) {
              bursts.push({
                id: `${trace.moveId}-sweep-${i}`,
                fromX: fromC.x,
                fromY: fromC.y,
                toX: toC.x,
                toY: toC.y,
                durationSec: 0.42,
                badgeCount: i === 0 ? sw.count : undefined,
                isCapture: true,
              });
            }
          });
          setFlyingStones(bursts);
        }
        sound.playVictory();
      }, sweepStart);
      timersRef.current.push(swLaunchTimer);

      const swLandTimer = window.setTimeout(() => {
        setDisplayPits(sw.pitsAfter);
        setCapturePits([]);
        setFlyingStones([]);
      }, sweepStart + 430);
      timersRef.current.push(swLandTimer);

      elapsed = sweepStart + 490;
    }

    // Final settle onto authoritative server state
    const finishTimer = window.setTimeout(() => {
      setDisplayPits(state.pits);
      setIsAnimating(false);
      setActivePit(null);
      setCapturePits([]);
      setFlyingStones([]);
      setHandCluster(null);
    }, elapsed + 100);
    timersRef.current.push(finishTimer);

    return () => {
      clearTimers();
    };
  }, [state.moveCount, state.lastTrace, state.pits]);

  // Orient board so bottom row belongs to the local player (unless practice mode)
  const flipped = !practiceMode && mySeat === 1;
  const bottomPlayer: 0 | 1 = flipped ? 1 : 0;
  const topPlayer: 0 | 1 = flipped ? 0 : 1;

  // Top row runs right-to-left counter-clockwise
  const topPits = flipped ? [5, 4, 3, 2, 1, 0] : [12, 11, 10, 9, 8, 7];
  const bottomPits = flipped ? [7, 8, 9, 10, 11, 12] : [0, 1, 2, 3, 4, 5];
  const leftStore = flipped ? 6 : 13;
  const rightStore = flipped ? 13 : 6;

  const canPlayPit = (pitIdx: number): boolean => {
    if (isAnimating) return false;
    if (state.winner !== null) return false;
    if (state.pits[pitIdx] <= 0) return false;
    const owner: 0 | 1 = pitIdx <= 5 ? 0 : 1;
    if (owner !== state.turn) return false;
    return practiceMode || mySeat === owner;
  };

  const handlePitClick = (pitIdx: number) => {
    if (!canPlayPit(pitIdx)) return;
    onAction({ pitIndex: pitIdx });
  };

  const p0Name = practiceMode ? '1. Oyuncu (Pratik)' : seatNames[0] ?? '1. Oyuncu';
  const p1Name = practiceMode ? '2. Oyuncu (Pratik)' : seatNames[1] ?? '2. Oyuncu';
  const topName = topPlayer === 0 ? p0Name : p1Name;
  const bottomName = bottomPlayer === 0 ? p0Name : p1Name;

  const setPitRef = (pitIdx: number) => (el: HTMLElement | null) => {
    pitRefs.current[pitIdx] = el;
  };

  return (
    <div className="flex flex-col items-center justify-center gap-4 mland:gap-1.5 w-full h-full max-w-4xl mx-auto px-2 py-2 mland:py-0">
      {/* Turn & Event Banner (fixed single-line height so board never shifts) */}
      <div className="w-full h-11 mland:h-8 shrink-0 flex flex-nowrap items-center justify-between gap-2 px-4 mland:px-3 rounded-xl bg-[#21140d]/95 border border-amber-200/12">
        <div
          className="min-w-0 flex-1 text-sm mland:text-xs font-semibold text-[#f7ebd9] truncate"
          title={isAnimating ? 'Taşlar dağıtılıyor...' : state.notice}
        >
          {isAnimating ? 'Taşlar dağıtılıyor...' : state.notice}
        </div>
        <div className="shrink-0 text-xs mland:text-[11px] text-amber-200/65 font-mono-num whitespace-nowrap">
          {p0Name}: {displayPits[6]} · {p1Name}: {displayPits[13]}
        </div>
      </div>

      {/* Top Owner Label */}
      <div className="w-full h-5 mland:h-4 shrink-0 flex flex-nowrap items-center justify-between gap-2 px-4 mland:px-2 text-xs mland:text-[11px]">
        <span
          className={`min-w-0 truncate ${
            state.turn === topPlayer && state.winner === null && !isAnimating
              ? 'text-amber-300 font-semibold'
              : 'text-amber-100/60'
          }`}
        >
          {topName}{' '}
          {state.turn === topPlayer && state.winner === null && !isAnimating
            ? '· Hamle Sırası'
            : ''}
        </span>
        <span className="shrink-0 text-amber-200/45 whitespace-nowrap">
          ← Saat yönünün tersine dağıtılır
        </span>
      </div>

      {/* Carved Walnut Mangala Board */}
      <div
        ref={boardRef}
        className="relative w-full p-3 sm:p-5 mland:p-2 rounded-3xl mland:rounded-2xl bg-gradient-to-b from-[#663d21] to-[#472814] border-2 border-[#8e5a34] shadow-2xl"
      >
        <div className="grid grid-cols-[64px_1fr_64px] sm:grid-cols-[88px_1fr_88px] mland:grid-cols-[62px_1fr_62px] gap-2.5 sm:gap-4 mland:gap-2 items-stretch">
          {/* Left Hazine (Top Player's Store) */}
          <div
            ref={setPitRef(leftStore)}
            className={`rounded-2xl mland:rounded-xl bg-[#2a160b] border-2 flex flex-col items-center justify-between py-3 mland:py-1.5 px-1 shadow-inner transition-transform duration-150 ${
              activePit === leftStore
                ? 'border-amber-300 scale-[1.03] ring-2 ring-amber-400/50'
                : !isAnimating && state.lastLandingPit === leftStore
                ? 'border-amber-400'
                : 'border-[#4a2915]'
            }`}
          >
            <span className="text-[10px] mland:text-[9px] text-amber-200/55 text-center leading-tight">
              Hazine
            </span>
            <PebbleCluster count={displayPits[leftStore]} />
            <span className="text-xl mland:text-base font-mono-num font-bold text-amber-200">
              {displayPits[leftStore]}
            </span>
          </div>

          {/* 2 Rows x 6 Pits */}
          <div className="flex flex-col gap-3 sm:gap-5 mland:gap-2.5 justify-center">
            {/* Top Row */}
            <div className="grid grid-cols-6 gap-1.5 sm:gap-3 mland:gap-2">
              {topPits.map((pitIdx) => {
                const playable = canPlayPit(pitIdx);
                const isActiveStep = activePit === pitIdx;
                const isCaptured = capturePits.includes(pitIdx);
                const isLanding = !isAnimating && state.lastLandingPit === pitIdx;
                return (
                  <button
                    key={pitIdx}
                    ref={setPitRef(pitIdx)}
                    type="button"
                    onClick={() => handlePitClick(pitIdx)}
                    disabled={!playable}
                    className={`aspect-square min-h-[52px] mland:min-h-0 mland:h-[min(22dvh,76px)] mland:w-[min(22dvh,76px)] mland:mx-auto rounded-full bg-[#2a160b] border-2 flex flex-col items-center justify-center relative shadow-inner transition-transform duration-150 ${
                      isCaptured
                        ? 'border-emerald-300 scale-105 ring-2 ring-emerald-400/60'
                        : isActiveStep
                        ? 'border-amber-300 scale-105 ring-2 ring-amber-400/60'
                        : playable
                        ? 'border-amber-400/75 hover:border-amber-300 hover:scale-105 cursor-pointer'
                        : isLanding
                        ? 'border-emerald-400/70'
                        : 'border-[#4a2915] cursor-default'
                    }`}
                  >
                    <PebbleCluster count={displayPits[pitIdx]} />
                    <span className="absolute -top-2.5 mland:-top-2 px-1.5 py-0.5 rounded bg-[#1a0f08] border border-amber-200/15 text-[11px] mland:text-[10px] font-mono-num font-bold text-[#f7ebd9]">
                      {displayPits[pitIdx]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Row */}
            <div className="grid grid-cols-6 gap-1.5 sm:gap-3 mland:gap-2">
              {bottomPits.map((pitIdx) => {
                const playable = canPlayPit(pitIdx);
                const isActiveStep = activePit === pitIdx;
                const isCaptured = capturePits.includes(pitIdx);
                const isLanding = !isAnimating && state.lastLandingPit === pitIdx;
                return (
                  <button
                    key={pitIdx}
                    ref={setPitRef(pitIdx)}
                    type="button"
                    onClick={() => handlePitClick(pitIdx)}
                    disabled={!playable}
                    className={`aspect-square min-h-[52px] mland:min-h-0 mland:h-[min(22dvh,76px)] mland:w-[min(22dvh,76px)] mland:mx-auto rounded-full bg-[#2a160b] border-2 flex flex-col items-center justify-center relative shadow-inner transition-transform duration-150 ${
                      isCaptured
                        ? 'border-emerald-300 scale-105 ring-2 ring-emerald-400/60'
                        : isActiveStep
                        ? 'border-amber-300 scale-105 ring-2 ring-amber-400/60'
                        : playable
                        ? 'border-amber-400 hover:border-amber-200 hover:scale-105 cursor-pointer'
                        : isLanding
                        ? 'border-emerald-400/70'
                        : 'border-[#4a2915] cursor-default'
                    }`}
                  >
                    <PebbleCluster count={displayPits[pitIdx]} />
                    <span className="absolute -bottom-2.5 mland:-bottom-2 px-1.5 py-0.5 rounded bg-[#1a0f08] border border-amber-200/15 text-[11px] mland:text-[10px] font-mono-num font-bold text-[#f7ebd9]">
                      {displayPits[pitIdx]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Hazine (Bottom Player's Store) */}
          <div
            ref={setPitRef(rightStore)}
            className={`rounded-2xl mland:rounded-xl bg-[#2a160b] border-2 flex flex-col items-center justify-between py-3 mland:py-1.5 px-1 shadow-inner transition-transform duration-150 ${
              activePit === rightStore
                ? 'border-amber-300 scale-[1.03] ring-2 ring-amber-400/50'
                : !isAnimating && state.lastLandingPit === rightStore
                ? 'border-amber-400'
                : 'border-[#4a2915]'
            }`}
          >
            <span className="text-[10px] mland:text-[9px] text-amber-200/55 text-center leading-tight">
              Hazine
            </span>
            <PebbleCluster count={displayPits[rightStore]} />
            <span className="text-xl mland:text-base font-mono-num font-bold text-amber-200">
              {displayPits[rightStore]}
            </span>
          </div>
        </div>

        {/* Stone-by-Stone Lift & Drop Animation Layer (compositor-only transforms) */}
        <div className="pointer-events-none absolute inset-0 overflow-visible z-30">
          {flyingStones.map((stone) => {
            if (stone.isDrop) {
              return (
                <motion.div
                  key={stone.id}
                  initial={{
                    x: stone.fromX,
                    y: stone.fromY,
                    scale: 1.15,
                    opacity: 1,
                  }}
                  animate={{
                    x: stone.toX,
                    y: stone.toY,
                    scale: 0.92,
                    opacity: 0.95,
                  }}
                  transition={{
                    duration: stone.durationSec,
                    ease: [0.32, 0, 0.67, 1],
                  }}
                  className="absolute top-0 left-0"
                >
                  <div className="-translate-x-1/2 -translate-y-1/2">
                    <span className="block w-4 h-4 rounded-full shadow-lg border bg-gradient-to-br from-[#fff7e8] to-[#cfa468] border-amber-100/90" />
                  </div>
                </motion.div>
              );
            }

            const midX = (stone.fromX + stone.toX) / 2;
            const midY = Math.min(stone.fromY, stone.toY) - 40;
            return (
              <motion.div
                key={stone.id}
                initial={{
                  x: stone.fromX,
                  y: stone.fromY,
                  scale: 1.05,
                  opacity: 0.95,
                }}
                animate={{
                  x: [stone.fromX, midX, stone.toX],
                  y: [stone.fromY, midY, stone.toY],
                  scale: [1.05, 1.32, 0.95],
                  opacity: [0.95, 1, 0.9],
                }}
                transition={{
                  duration: stone.durationSec,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="absolute top-0 left-0"
              >
                <div className="-translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
                  <span className="w-[18px] h-[18px] rounded-full shadow-lg border bg-gradient-to-br from-[#fef3c7] to-[#f59e0b] border-amber-200" />
                  {stone.badgeCount && (
                    <span className="ml-1 px-1.5 py-0.5 rounded bg-[#180f0a]/90 border border-amber-300/40 text-[10px] font-mono-num font-bold text-amber-200">
                      +{stone.badgeCount}
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })}

          {/* Lifted stones hovering in hand: spawns directly inside the clicked pit, rises UP, then glides pit-to-pit */}
          {handCluster && (
            <motion.div
              key={`hand-${handCluster.moveId}`}
              initial={{
                x: handCluster.originX,
                y: handCluster.originY,
                scale: 0.72,
                opacity: 0.9,
              }}
              animate={{
                x: handCluster.x,
                y: handCluster.y,
                scale: 1,
                opacity: 1,
              }}
              transition={{
                duration: handCluster.durationSec,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="absolute top-0 left-0"
            >
              <div className="-translate-x-1/2 -translate-y-1/2 relative flex items-center justify-center">
                {/* Floating pebble cluster */}
                <div className="relative w-10 h-10 drop-shadow-[0_10px_8px_rgba(0,0,0,0.55)]">
                  {Array.from({ length: Math.min(handCluster.count, 7) }).map((_, i) => {
                    const [ox, oy] = HAND_PEBBLE_OFFSETS[i % HAND_PEBBLE_OFFSETS.length];
                    return (
                      <span
                        key={i}
                        style={{ transform: `translate(${ox}px, ${oy}px)` }}
                        className={`absolute left-1/2 top-1/2 -ml-2 -mt-2 w-3.5 h-3.5 rounded-full border border-amber-100/70 shadow-md ${
                          i % 3 === 0
                            ? 'bg-gradient-to-br from-[#fff7e8] to-[#cfa468]'
                            : i % 3 === 1
                            ? 'bg-gradient-to-br from-[#f2c886] to-[#a77336]'
                            : 'bg-gradient-to-br from-[#e7dfd3] to-[#988774]'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#180f0a]/95 border border-amber-400/55 text-[10px] font-mono-num font-bold text-amber-200 shadow-lg whitespace-nowrap">
                  {handCluster.count}
                </span>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Bottom Owner & Quick Rules Reminder (fixed height to prevent layout shift) */}
      <div className="w-full h-10 mland:h-8 shrink-0 flex flex-nowrap items-center justify-between gap-2 px-4 mland:px-2 text-xs mland:text-[11px]">
        <span
          className={`shrink-0 whitespace-nowrap ${
            state.turn === bottomPlayer && state.winner === null && !isAnimating
              ? 'text-emerald-400 font-semibold'
              : 'text-amber-100/60'
          }`}
        >
          {bottomName}{' '}
          {state.turn === bottomPlayer && state.winner === null && !isAnimating
            ? '· Hamle Sırası Sende'
            : ''}
        </span>
        {state.winner !== null && !isAnimating ? (
          <button
            type="button"
            onClick={onRematch}
            className="shrink-0 flex items-center gap-2 px-4 py-1.5 mland:px-3 mland:py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-semibold text-sm mland:text-xs transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 mland:w-3.5 mland:h-3.5" />
            Tekrar Oyna
          </button>
        ) : (
          <span className="min-w-0 text-right text-amber-200/50 mland:text-[10px] truncate">
            Son taş hazineye → tekrar oyna · Rakip kuyuyu çiftle → tüm taşları al
          </span>
        )}
      </div>
    </div>
  );
}
