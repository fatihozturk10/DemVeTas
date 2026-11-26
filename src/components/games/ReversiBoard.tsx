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
    <div className="flex flex-col items-center justify-center gap-3 w-full h-full max-w-xl mx-auto px-2 py-1">
      {/* Top Scoreboard & Turn Notice */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#21140d]/95 border border-amber-200/12 text-xs sm:text-sm">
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
      <div className="w-full max-w-[min(86vw,480px)] aspect-square p-2.5 rounded-2xl bg-[#3e2313] border-2 border-[#7c4d2b] shadow-2xl">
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
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-300/20 border border-amber-300/60 text-[10px] font-mono-num font-bold text-amber-200">
                      +{flipCount}
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Hint or Rematch CTA */}
      <div className="w-full flex items-center justify-between gap-2 px-3 text-xs">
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
