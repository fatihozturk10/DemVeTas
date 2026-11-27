import { useMemo, useState } from 'react';
import { Dices, RotateCcw, Undo2 } from 'lucide-react';
import { getLegalTavlaMoves, type TavlaState } from '../../shared/tavla';
import { sound } from '../../game/sound';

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

function DieFace({ value, spent }: { value: number; spent: boolean }) {
  const pips = DIE_PIPS[value] ?? [];
  return (
    <div
      className={`w-10 h-10 mland:w-8 mland:h-8 rounded-lg border transition-all duration-150 ${
        spent
          ? 'bg-[#d9c8ae]/35 border-amber-100/15 opacity-45 scale-90'
          : 'bg-[#fbf4e7] border-[#b79468] shadow-md'
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={10} fill="#1f140e" />
        ))}
      </svg>
    </div>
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
      sound.playWoodTap(260, 0.16);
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
      sound.playWoodTap(340, 0.16);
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

  const renderPoint = (idx: number, isTop: boolean) => {
    const val = state.points[idx];
    const count = Math.abs(val);
    const isWhite = val > 0;
    const isSelected = effectiveSelectedFrom === idx;
    const targetMove = targetsForSelected.find((m) => m.to === idx);
    const isPlayableSource = playableSources.has(idx);
    const isDarkTri = idx % 2 === 0;
    const visibleCount = Math.min(count, 5);

    return (
      <button
        key={idx}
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
          {Array.from({ length: visibleCount }).map((_, ci) => (
            <div
              key={ci}
              className={`w-[min(82cqw,18.2cqh)] h-[min(82cqw,18.2cqh)] shrink-0 rounded-full border-2 flex items-center justify-center text-[10px] leading-none font-mono-num font-bold shadow-md transition-transform duration-150 ${
                isWhite
                  ? 'bg-gradient-to-br from-[#fffaf0] to-[#d9c3a0] border-[#8b6b43] text-[#2a190e]'
                  : 'bg-gradient-to-br from-[#3b2920] to-[#170f0b] border-[#8e6746] text-[#f5e7d0]'
              } ${
                isSelected && ci === visibleCount - 1
                  ? 'ring-2 ring-amber-400 scale-105'
                  : isPlayableSource && ci === visibleCount - 1 && !effectiveSelectedFrom
                  ? 'ring-1 ring-amber-300/70'
                  : ''
              }`}
            >
              {ci === visibleCount - 1 && count > 5 ? count : ''}
            </div>
          ))}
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
      <div className="w-full mland:flex-1 mland:min-w-0 mland:h-full flex items-stretch gap-2 mland:gap-1.5">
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
            <div className="flex flex-col items-center gap-1">
              {state.bar[topSeat] > 0 && (
                <div
                  className={`w-7 h-7 mland:w-6 mland:h-6 rounded-full border-2 text-xs mland:text-[10px] font-mono-num font-bold flex items-center justify-center ${
                    topSeat === 0
                      ? 'bg-[#faf1e1] border-amber-800 text-[#1f130c]'
                      : 'bg-[#1b120d] border-amber-300/70 text-amber-100'
                  } ${
                    effectiveSelectedFrom === -1 && state.turn === topSeat ? 'ring-2 ring-amber-400' : ''
                  }`}
                >
                  {state.bar[topSeat]}
                </div>
              )}
            </div>
            <span className="text-[9px] text-amber-200/40 tracking-wider">BAR</span>
            {/* Own (Bottom) Bar Checkers */}
            <div className="flex flex-col items-center gap-1">
              {state.bar[bottomSeat] > 0 && (
                <div
                  className={`w-7 h-7 mland:w-6 mland:h-6 rounded-full border-2 text-xs mland:text-[10px] font-mono-num font-bold flex items-center justify-center ${
                    bottomSeat === 0
                      ? 'bg-[#faf1e1] border-amber-800 text-[#1f130c]'
                      : 'bg-[#1b120d] border-amber-300/70 text-amber-100'
                  } ${
                    effectiveSelectedFrom === -1 && state.turn === bottomSeat ? 'ring-2 ring-amber-400' : ''
                  }`}
                >
                  {state.bar[bottomSeat]}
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
          <div className="text-center">
            <div className="text-[10px] mland:text-[9px] text-amber-200/60">
              {topSeat === 0 ? 'Beyaz' : 'Koyu'}
            </div>
            <div className="text-sm mland:text-xs font-mono-num font-bold text-[#f5ece1]">
              {state.borneOff[topSeat]}
            </div>
          </div>
          <div className="text-[10px] mland:text-[9px] font-semibold text-center text-amber-300 leading-tight">
            {canBearOffNow ? 'TOPLA' : 'PUL'}
          </div>
          <div className="text-center">
            <div className="text-[10px] mland:text-[9px] text-amber-200/60">
              {bottomSeat === 0 ? 'Beyaz' : 'Koyu'}
            </div>
            <div className="text-sm mland:text-xs font-mono-num font-bold text-[#f5ece1]">
              {state.borneOff[bottomSeat]}
            </div>
          </div>
        </button>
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
            displayDice.map((d, i) => <DieFace key={i} value={d.val} spent={d.spent} />)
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
