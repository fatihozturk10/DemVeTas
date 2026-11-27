import { useMemo } from 'react';
import { motion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { getLegalReversiMoves, type ReversiState } from '../../shared/reversi';
import { sound } from '../../game/sound';

interface ReversiBoardProps {
  state: ReversiState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

export function ReversiBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: ReversiBoardProps) {
  const isMyTurn =
    state.winner === null && (practiceMode || mySeat === state.turn);

  const legalMoves = useMemo(
    () => (isMyTurn ? getLegalReversiMoves(state.board, state.turn) : []),
    [state.board, state.turn, isMyTurn]
  );

  const legalMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of legalMoves) {
      map.set(`${m.row}-${m.col}`, m.flips.length);
    }
    return map;
  }, [legalMoves]);

  const flippedSet = useMemo(() => {
    const set = new Set<string>();
    for (const [r, c] of state.flippedCells) {
      set.add(`${r}-${c}`);
    }
    return set;
  }, [state.flippedCells]);

  const handleCellClick = (r: number, c: number) => {
    if (!isMyTurn) return;
    const flipCount = legalMap.get(`${r}-${c}`);
    if (!flipCount) return;
    sound.playWoodTap(340 + Math.min(flipCount, 6) * 35, 0.14);
    onAction({ row: r, col: c });
  };

  const p0Name = practiceMode ? 'Siyah (Pratik)' : seatNames[0] ?? 'Siyah';
  const p1Name = practiceMode ? 'Beyaz (Pratik)' : seatNames[1] ?? 'Beyaz';

  return (
    <div className="flex flex-col mland:flex-row items-center justify-center gap-3 w-full h-full max-w-xl mland:max-w-4xl mx-auto px-2 py-1 mland:py-0">
      {/* Top Scoreboard & Turn Notice (portrait & desktop) */}
      <div className="w-full mland:hidden flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#21140d]/95 border border-amber-200/12 text-xs sm:text-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#3b332f] to-[#110d0b] border border-amber-200/40" />
            <span className={state.turn === 0 && state.winner === null ? 'font-bold text-amber-300' : 'text-[#e9dbc8]'}>
              {p0Name}
            </span>
            <span className="font-mono-num font-bold text-amber-100">{state.counts[0]}</span>
          </div>
          <span className="text-amber-200/30">·</span>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#ffffff] to-[#d6cbb9] border border-amber-900/40" />
            <span className={state.turn === 1 && state.winner === null ? 'font-bold text-amber-300' : 'text-[#e9dbc8]'}>
              {p1Name}
            </span>
            <span className="font-mono-num font-bold text-amber-100">{state.counts[1]}</span>
          </div>
        </div>
        <div className="text-amber-100/85 font-medium">{state.notice}</div>
      </div>

      {/* 8x8 Emerald Felt Reversi Board */}
      <div className="w-full max-w-[min(86vw,480px)] mland:w-[min(calc(100dvh-54px),54vw)] mland:max-w-none mland:shrink-0 aspect-square p-2.5 mland:p-1.5 rounded-2xl mland:rounded-xl bg-[#3e2313] border-2 border-[#7c4d2b] shadow-2xl">
        <div className="grid grid-cols-8 grid-rows-8 w-full h-full gap-[2px] p-[2px] rounded-lg bg-[#0d3523]">
          {state.board.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r}-${c}`;
              const flipCount = legalMap.get(key);
              const isLast =
                state.lastMove?.[0] === r && state.lastMove?.[1] === c;
              const wasFlipped = flippedSet.has(key);

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  disabled={!flipCount}
                  aria-label={`Kare ${r + 1}-${c + 1}`}
                  className={`relative flex items-center justify-center rounded-[3px] transition-colors duration-150 focus:outline-none ${
                    isLast
                      ? 'bg-[#1d6e49]'
                      : flipCount
                      ? 'bg-[#165c3c] hover:bg-[#1e7a50] cursor-pointer'
                      : 'bg-[#124d32] cursor-default'
                  }`}
                >
                  {cell !== null ? (
                    <motion.div
                      key={`${key}-${state.moveCount}-${wasFlipped ? 'f' : 's'}`}
                      initial={
                        wasFlipped
                          ? { scaleX: 0.15, scaleY: 1.08 }
                          : isLast
                          ? { scale: 0.65, opacity: 0.7 }
                          : false
                      }
                      animate={{ scaleX: 1, scaleY: 1, scale: 1, opacity: 1 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className={`w-[78%] h-[78%] rounded-full shadow-md border-2 ${
                        cell === 0
                          ? 'bg-gradient-to-br from-[#3c3531] via-[#1c1715] to-[#0b0807] border-[#5c5049]'
                          : 'bg-gradient-to-br from-[#ffffff] via-[#f3eadb] to-[#cbbca5] border-[#b59d7a]'
                      } ${isLast ? 'ring-2 ring-amber-400/80' : ''}`}
                    />
                  ) : flipCount ? (
                    <span className="flex items-center justify-center w-6 h-6 mland:w-5 mland:h-5 rounded-full bg-amber-300/20 border border-amber-300/60 text-[10px] mland:text-[9px] font-mono-num font-bold text-amber-200">
                      +{flipCount}
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Mobile Landscape Side Panel */}
      <div className="hidden mland:flex flex-col justify-between gap-2.5 flex-1 max-w-[270px] h-full max-h-[calc(100dvh-54px)] p-3 rounded-xl bg-[#21140d]/95 border border-amber-200/12">
        <div className="space-y-2">
          <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#160e09] border border-amber-200/10 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#3b332f] to-[#110d0b] border border-amber-200/40 shrink-0" />
              <span className={`truncate ${state.turn === 0 && state.winner === null ? 'font-bold text-amber-300' : 'text-[#e9dbc8]'}`}>
                {p0Name}
              </span>
            </div>
            <span className="font-mono-num text-base font-bold text-amber-100">{state.counts[0]}</span>
          </div>
          <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#160e09] border border-amber-200/10 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#ffffff] to-[#d6cbb9] border border-amber-900/40 shrink-0" />
              <span className={`truncate ${state.turn === 1 && state.winner === null ? 'font-bold text-amber-300' : 'text-[#e9dbc8]'}`}>
                {p1Name}
              </span>
            </div>
            <span className="font-mono-num text-base font-bold text-amber-100">{state.counts[1]}</span>
          </div>
        </div>

        <div className="text-xs font-semibold text-amber-100/90 leading-snug">
          {state.notice}
        </div>

        <div className="space-y-2">
          <p className="text-[11px] text-amber-200/55 leading-snug">
            Rakip taşları yatay, dikey veya çapraz sıkıştırarak kendi rengine çevir.
          </p>
          {state.winner !== null && (
            <button
              type="button"
              onClick={onRematch}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tekrar Oyna
            </button>
          )}
        </div>
      </div>

      {/* Bottom Hint or Rematch CTA (portrait & desktop) */}
      <div className="w-full mland:hidden flex items-center justify-between gap-2 px-3 text-xs">
        <span className="text-amber-200/55">
          Rakip taşları yatay, dikey veya çapraz sıkıştırarak kendi rengine çevir.
        </span>
        {state.winner !== null && (
          <button
            type="button"
            onClick={onRematch}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-semibold text-sm transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Tekrar Oyna
          </button>
        )}
      </div>
    </div>
  );
}
