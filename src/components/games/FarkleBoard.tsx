import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Dices,
  Flame,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  evaluateFarkleValues,
  getBestScoringDiceIds,
  type FarkleState,
} from '../../shared/farkle';
import { sound } from '../../game/sound';

interface FarkleBoardProps {
  state: FarkleState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
}

const DIE_PIP_COORDS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [27, 27],
    [73, 73],
  ],
  3: [
    [27, 27],
    [50, 50],
    [73, 73],
  ],
  4: [
    [27, 27],
    [73, 27],
    [27, 73],
    [73, 73],
  ],
  5: [
    [27, 27],
    [73, 27],
    [50, 50],
    [27, 73],
    [73, 73],
  ],
  6: [
    [27, 23],
    [73, 23],
    [27, 50],
    [73, 50],
    [27, 77],
    [73, 77],
  ],
};

function DiePips({ value, compact }: { value: number; compact?: boolean }) {
  const pips = DIE_PIP_COORDS[value] ?? [];
  const isOne = value === 1;
  const radius = isOne ? (compact ? 16 : 15) : compact ? 11.5 : 10.5;
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full block" aria-hidden="true">
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={radius}
          fill={isOne ? '#b91c1c' : '#1f1611'}
        />
      ))}
    </svg>
  );
}

const KCD_SINGLES_AND_STRAIGHTS: { combo: string; pts: string }[] = [
  { combo: 'Tek 1', pts: '100' },
  { combo: 'Tek 5', pts: '50' },
  { combo: 'Seri 1–2–3–4–5', pts: '500' },
  { combo: 'Seri 2–3–4–5–6', pts: '750' },
  { combo: 'Tam Seri 1–2–3–4–5–6', pts: '1.500' },
];

const KCD_MULTIPLES_MATRIX: { face: number; x3: number; x4: number; x5: number; x6: number }[] = [
  { face: 1, x3: 1000, x4: 2000, x5: 4000, x6: 8000 },
  { face: 2, x3: 200, x4: 400, x5: 800, x6: 1600 },
  { face: 3, x3: 300, x4: 600, x5: 1200, x6: 2400 },
  { face: 4, x3: 400, x4: 800, x5: 1600, x6: 3200 },
  { face: 5, x3: 500, x4: 1000, x5: 2000, x6: 4000 },
  { face: 6, x3: 600, x4: 1200, x5: 2400, x6: 4800 },
];

export function FarkleBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
  onReturnToLobby,
}: FarkleBoardProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showGuide, setShowGuide] = useState(false);

  const prevRollRef = useRef<number>(state.rollCount);
  const prevPhaseRef = useRef<string>(state.phase);
  const prevTurnRef = useRef<number>(state.turnSeat);

  // Clear local selection whenever roll, turn, or phase changes
  useEffect(() => {
    setSelectedIds([]);
  }, [state.rollCount, state.turnSeat, state.phase]);

  // Tactile audio feedback on dice rolls, phase transitions, and victory
  useEffect(() => {
    if (state.rollCount > prevRollRef.current) {
      sound.playDiceRoll();
    }
    if (state.phase === 'finished' && prevPhaseRef.current !== 'finished') {
      sound.playVictory();
    } else if (
      state.turnSeat !== prevTurnRef.current &&
      state.phase === 'ready_to_roll' &&
      prevPhaseRef.current !== 'finished'
    ) {
      sound.playTurnChime();
    }
    prevRollRef.current = state.rollCount;
    prevPhaseRef.current = state.phase;
    prevTurnRef.current = state.turnSeat;
  }, [state.rollCount, state.phase, state.turnSeat]);

  const isMyTurn = practiceMode || mySeat === state.turnSeat;
  const nextSeat = state.activeSeats[(state.turnSeatIndex + 1) % state.activeSeats.length];
  const canClearFarkle =
    state.phase === 'farkled' && (practiceMode || mySeat === state.turnSeat || mySeat === nextSeat);

  const getSeatName = (seat: number) => {
    if (practiceMode) return `${seat + 1}. Oyuncu (Pratik)`;
    return seatNames[seat] ?? `${seat + 1}. Oyuncu`;
  };

  const lockedDice = useMemo(() => state.dice.filter((d) => d.locked), [state.dice]);
  const activeDice = useMemo(() => state.dice.filter((d) => !d.locked), [state.dice]);

  const selectedDiceValues = useMemo(
    () =>
      selectedIds
        .map((id) => state.dice.find((d) => d.id === id && !d.locked)?.value)
        .filter((v): v is number => typeof v === 'number'),
    [selectedIds, state.dice]
  );

  const selectionEval = useMemo(
    () => evaluateFarkleValues(selectedDiceValues),
    [selectedDiceValues]
  );

  const bestScoringIds = useMemo(
    () => (state.phase === 'selecting' ? getBestScoringDiceIds(state.dice) : []),
    [state.dice, state.phase]
  );

  const potentialTurnTotal = state.turnScore + (selectionEval.valid ? selectionEval.points : 0);
  const currentTotalScore = state.scores[state.turnSeat] ?? 0;
  const needsEntryThreshold =
    currentTotalScore === 0 &&
    state.options.entryThreshold > 0 &&
    potentialTurnTotal < state.options.entryThreshold;

  const remainingAfterSelection = activeDice.length - selectedIds.length;
  const willTriggerHotDice =
    state.phase === 'selecting' && selectionEval.valid && remainingAfterSelection === 0;

  const toggleDie = (id: number) => {
    if (!isMyTurn || state.phase !== 'selecting') return;
    sound.playWoodTap(470, 0.08);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllScoring = () => {
    if (!isMyTurn || state.phase !== 'selecting' || bestScoringIds.length === 0) return;
    sound.playWoodTap(520, 0.09);
    setSelectedIds(bestScoringIds);
  };

  const handleInitialRoll = () => {
    if (!isMyTurn || state.phase !== 'ready_to_roll') return;
    onAction({ kind: 'roll' });
  };

  const handleKeepAndRoll = () => {
    if (!isMyTurn || state.phase !== 'selecting' || !selectionEval.valid) return;
    onAction({ kind: 'keep_and_roll', diceIds: selectedIds });
  };

  const handleBank = () => {
    if (!isMyTurn || state.phase !== 'selecting' || !selectionEval.valid || needsEntryThreshold) {
      return;
    }
    onAction({ kind: 'bank', diceIds: selectedIds });
  };

  const handleEndFarkle = () => {
    if (!canClearFarkle) return;
    onAction({ kind: 'end_farkle' });
  };

  const sortedStandings = useMemo(
    () =>
      [...state.activeSeats].sort(
        (a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0)
      ),
    [state.activeSeats, state.scores]
  );

  const activePlayerName = getSeatName(state.turnSeat);

  return (
    <div className="relative flex flex-col mland:flex-row items-center mland:items-stretch justify-center gap-3 mland:gap-2 w-full h-full max-w-4xl mx-auto px-1.5 py-1 mland:py-0">
      {/* Main Velvet Dice Tray Column */}
      <div className="w-full mland:flex-1 mland:min-w-0 flex flex-col gap-2.5 mland:gap-1.5 min-h-0">
        {/* Fixed-height Single-Line Notice Bar (prevents vertical layout shift) */}
        <div className="w-full h-10 mland:h-8 shrink-0 flex flex-nowrap items-center justify-between gap-2 px-3.5 mland:px-2.5 rounded-xl bg-[#21140d]/95 border border-amber-200/12">
          <div className="min-w-0 flex-1 flex items-center gap-2">
            {state.finalRoundTriggerSeat !== null && state.phase !== 'finished' && (
              <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-[10px] font-bold text-amber-300 whitespace-nowrap">
                SON TUR
              </span>
            )}
            <span
              className={`min-w-0 truncate text-xs sm:text-sm mland:text-xs font-semibold ${
                state.phase === 'farkled' ? 'text-red-300' : 'text-[#f7ebd9]'
              }`}
              title={state.notice}
            >
              {state.notice}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playWoodTap(420, 0.06);
              setShowGuide(true);
            }}
            className="shrink-0 flex items-center gap-1 px-2.5 py-1 mland:px-2 mland:py-0.5 rounded-lg bg-[#301c12] hover:bg-[#422619] border border-amber-200/15 text-[11px] font-semibold text-amber-200 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            Puan Tablosu
          </button>
        </div>

        {/* Scoreboard Strip (visible on desktop & portrait; moves to right column in mland) */}
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2 mland:hidden">
          {state.activeSeats.map((seat) => {
            const score = state.scores[seat] ?? 0;
            const pct = Math.min(100, Math.round((score / state.options.targetScore) * 100));
            const active = state.turnSeat === seat && state.phase !== 'finished';
            return (
              <div
                key={seat}
                className={`px-3 py-2 rounded-xl border transition-colors ${
                  active
                    ? 'bg-[#2e1c11] border-amber-400/65 shadow-md'
                    : 'bg-[#1a100a]/90 border-amber-200/10'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`text-xs font-semibold truncate ${
                      active ? 'text-amber-300' : 'text-amber-100/75'
                    }`}
                  >
                    {getSeatName(seat)}
                  </span>
                  <span className="font-mono-num text-sm font-bold text-[#fbf2e4] shrink-0">
                    {score.toLocaleString('tr-TR')}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#120a06] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      active ? 'bg-amber-400' : 'bg-amber-700/80'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Carved Walnut & Deep Crimson Velvet Dice Tray */}
        <div className="relative flex-1 min-h-[250px] sm:min-h-[280px] mland:min-h-0 rounded-2xl p-2.5 sm:p-3.5 mland:p-2 bg-gradient-to-b from-[#663d21] to-[#472814] border-2 border-[#8e5a34] shadow-2xl flex flex-col">
          <div className="flex-1 min-h-0 rounded-xl bg-gradient-to-b from-[#3d151b] via-[#2f1015] to-[#230b0f] border border-amber-300/30 shadow-inner p-3 sm:p-4 mland:p-2 flex flex-col justify-between gap-2.5 mland:gap-1.5">
            {/* Tray Top Bar: Turn Owner + Locked Dice Rail + Accumulated Turn Points */}
            <div className="flex items-center justify-between gap-2 pb-2 mland:pb-1 border-b border-amber-200/12">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs mland:text-[11px] font-semibold text-amber-200 truncate">
                  {activePlayerName}
                </span>
                {state.hotDiceCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-400/45 text-[10px] font-bold text-orange-300 whitespace-nowrap">
                    <Flame className="w-3 h-3" />
                    Sıcak Zar ×{state.hotDiceCount}
                  </span>
                )}
              </div>

              {/* Accumulated Turn Score Readout */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <span className="text-[10px] text-amber-200/55 mr-1.5">Bu El:</span>
                  <span className="font-mono-num text-base sm:text-lg mland:text-sm font-bold text-amber-300">
                    {state.turnScore.toLocaleString('tr-TR')}
                  </span>
                  {selectionEval.valid && (
                    <span className="font-mono-num text-xs sm:text-sm mland:text-xs font-bold text-emerald-400 ml-1">
                      +{selectionEval.points}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Locked Dice Rail (from earlier rolls in the same turn) */}
            {lockedDice.length > 0 && (
              <div className="flex items-center gap-2 px-2.5 py-1.5 mland:py-1 rounded-lg bg-[#1d090d]/70 border border-amber-200/10">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-200/60 shrink-0">
                  <Lock className="w-3 h-3 text-amber-400/75" />
                  Tutulan:
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {lockedDice.map((die) => (
                    <div
                      key={die.id}
                      className="w-8 h-8 mland:w-6 mland:h-6 rounded-md bg-[#dfd3be]/85 border border-amber-700/40 shadow-sm opacity-85"
                    >
                      <DiePips value={die.value} compact />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Center Velvet Rolling Zone: Active 6 Dice */}
            <div className="flex-1 flex flex-col items-center justify-center py-2 mland:py-0.5">
              {state.phase === 'ready_to_roll' ? (
                <div className="flex flex-col items-center justify-center gap-3 mland:gap-2 text-center">
                  <div className="flex items-center gap-2 opacity-60">
                    {[1, 2, 3, 4, 5, 6].map((val) => (
                      <div
                        key={val}
                        className="w-10 h-10 sm:w-12 sm:h-12 mland:w-9 mland:h-9 rounded-lg bg-[#faf3e4]/80 border border-[#cbb794] shadow-md"
                      >
                        <DiePips value={val} compact />
                      </div>
                    ))}
                  </div>
                  <p className="text-xs sm:text-sm mland:text-xs text-amber-100/80">
                    {isMyTurn
                      ? 'Sıra sende! 6 zarı atarak puan toplamaya başla.'
                      : `${activePlayerName} zar atmak için hazırlanıyor...`}
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 mland:gap-2.5">
                  {activeDice.map((die, i) => {
                    const isSelected = selectedIds.includes(die.id);
                    const isFarkled = state.phase === 'farkled';
                    const canToggle = isMyTurn && state.phase === 'selecting';
                    const isHelpful =
                      canToggle && !isSelected && bestScoringIds.includes(die.id);

                    return (
                      <motion.button
                        key={`${die.id}-${state.rollCount}`}
                        type="button"
                        disabled={!canToggle}
                        onClick={() => toggleDie(die.id)}
                        initial={{
                          scale: 0.72,
                          rotate: (i % 2 === 0 ? -1 : 1) * (18 + i * 7),
                          y: -14,
                          opacity: 0.65,
                        }}
                        animate={{
                          scale: isSelected ? 1.07 : 1,
                          rotate: 0,
                          y: isSelected ? -6 : 0,
                          opacity: 1,
                        }}
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 22,
                          delay: i * 0.035,
                        }}
                        aria-label={`Zar ${die.value}`}
                        className={`relative w-14 h-14 sm:w-20 sm:h-20 mland:w-13 mland:h-13 rounded-2xl mland:rounded-xl bg-gradient-to-br from-[#fffaf0] via-[#f7ecda] to-[#dfd0b6] border-2 shadow-[0_6px_14px_rgba(0,0,0,0.5),inset_0_2px_2px_rgba(255,255,255,0.85)] transition-shadow select-none ${
                          isFarkled
                            ? 'border-red-500/80 ring-2 ring-red-500/40 opacity-85 cursor-default'
                            : isSelected
                            ? 'border-amber-400 ring-3 ring-amber-400/55 shadow-[0_10px_22px_rgba(245,158,11,0.35)] cursor-pointer'
                            : canToggle
                            ? isHelpful
                              ? 'border-emerald-300/70 hover:border-amber-300 cursor-pointer'
                              : 'border-[#c4b090] hover:border-amber-200/70 cursor-pointer'
                            : 'border-[#b9a585] cursor-default'
                        }`}
                      >
                        <DiePips value={die.value} />
                        {isSelected && (
                          <span className="absolute -top-2 -right-2 w-5 h-5 mland:w-4 mland:h-4 rounded-full bg-amber-500 text-[#180f0a] flex items-center justify-center shadow-md">
                            <CheckCircle2 className="w-3.5 h-3.5 mland:w-3 mland:h-3" />
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tray Footer: Live Selection Feedback (fixed height to avoid jumps) */}
            <div className="h-6 mland:h-5 flex items-center justify-between gap-2 text-xs mland:text-[11px]">
              {state.phase === 'farkled' ? (
                <span className="text-red-300 font-semibold truncate">
                  FARKLE!{' '}
                  {state.lastFarkleLost > 0
                    ? `Bu eldeki ${state.lastFarkleLost} puan sıfırlandı.`
                    : 'Puan getiren zar gelmedi.'}
                </span>
              ) : state.phase === 'selecting' ? (
                selectedIds.length === 0 ? (
                  <span className="text-amber-200/65 truncate">
                    {isMyTurn
                      ? 'Tutmak istediğin puanlı zarlara dokun.'
                      : `${activePlayerName} zar seçiyor...`}
                  </span>
                ) : selectionEval.valid ? (
                  <span className="text-emerald-300 font-semibold truncate">
                    Seçim: {selectionEval.labels.join(' + ')} = +{selectionEval.points} puan
                  </span>
                ) : (
                  <span className="text-amber-300 truncate">
                    {selectionEval.reason}
                  </span>
                )
              ) : (
                <span className="text-amber-200/55 truncate">
                  Hedef: {state.options.targetScore.toLocaleString('tr-TR')} puan
                  {state.options.entryThreshold > 0
                    ? ` · Açılış Barajı: ${state.options.entryThreshold}`
                    : ' · Baraj Yok'}
                </span>
              )}

              {isMyTurn && state.phase === 'selecting' && bestScoringIds.length > 0 && (
                <button
                  type="button"
                  onClick={selectAllScoring}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-900/60 hover:bg-emerald-800/70 border border-emerald-400/35 text-[11px] mland:text-[10px] font-semibold text-emerald-200 whitespace-nowrap"
                >
                  <Sparkles className="w-3 h-3" />
                  Puanlıları Seç
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Portrait & Desktop Action Bar (hidden in mland where actions live in right panel) */}
        <div className="w-full flex flex-wrap items-center justify-center gap-2.5 mland:hidden">
          {state.phase === 'ready_to_roll' && (
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={handleInitialRoll}
              className={`flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition-colors shadow-lg whitespace-nowrap ${
                isMyTurn
                  ? 'bg-amber-500 hover:bg-amber-400 text-[#180f0a]'
                  : 'bg-[#2d1c12] text-amber-200/40 cursor-not-allowed'
              }`}
            >
              <Dices className="w-5 h-5" />
              {isMyTurn ? 'Zarları At (6 Zar)' : `${activePlayerName} Bekleniyor...`}
            </button>
          )}

          {state.phase === 'selecting' && (
            <>
              <button
                type="button"
                disabled={!isMyTurn || !selectionEval.valid}
                onClick={handleKeepAndRoll}
                className={`flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-colors shadow-lg whitespace-nowrap ${
                  isMyTurn && selectionEval.valid
                    ? willTriggerHotDice
                      ? 'bg-orange-500 hover:bg-orange-400 text-[#180f0a]'
                      : 'bg-amber-500 hover:bg-amber-400 text-[#180f0a]'
                    : 'bg-[#2d1c12] text-amber-200/35 cursor-not-allowed'
                }`}
              >
                {willTriggerHotDice ? (
                  <>
                    <Flame className="w-4 h-4" />
                    Sıcak Zarlar! 6 Zarla Devam
                  </>
                ) : (
                  <>
                    <Dices className="w-4 h-4" />
                    Tut &amp; Tekrar At ({remainingAfterSelection} Zar)
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!isMyTurn || !selectionEval.valid || needsEntryThreshold}
                onClick={handleBank}
                className={`flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-colors shadow-lg whitespace-nowrap ${
                  isMyTurn && selectionEval.valid && !needsEntryThreshold
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-[#22150e] text-amber-200/35 border border-amber-200/10 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {needsEntryThreshold
                  ? `Açılış En Az ${state.options.entryThreshold}p`
                  : `Kasaya At (+${potentialTurnTotal})`}
              </button>
            </>
          )}

          {state.phase === 'farkled' && (
            <button
              type="button"
              disabled={!canClearFarkle}
              onClick={handleEndFarkle}
              className={`flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition-colors shadow-lg whitespace-nowrap ${
                canClearFarkle
                  ? 'bg-red-700 hover:bg-red-600 text-white'
                  : 'bg-[#2d1c12] text-amber-200/40 cursor-not-allowed'
              }`}
            >
              Sırayı Geç ({getSeatName(nextSeat)})
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dedicated Right Control & Scoreboard Panel (Mobile Landscape Only) */}
      <div className="hidden mland:flex flex-col justify-between gap-1.5 w-[224px] shrink-0 bg-[#1c120c]/95 border border-amber-200/12 rounded-2xl p-2">
        {/* Compact Player Standings */}
        <div className="space-y-1 overflow-y-auto cafe-scroll min-h-0">
          <div className="flex items-center justify-between text-[10px] text-amber-200/55 px-0.5">
            <span>Skor Tablosu</span>
            <span className="font-mono-num">
              Hedef {state.options.targetScore.toLocaleString('tr-TR')}
            </span>
          </div>
          {state.activeSeats.map((seat) => {
            const score = state.scores[seat] ?? 0;
            const pct = Math.min(100, Math.round((score / state.options.targetScore) * 100));
            const active = state.turnSeat === seat && state.phase !== 'finished';
            return (
              <div
                key={seat}
                className={`px-2 py-1 rounded-lg border ${
                  active
                    ? 'bg-[#2f1d11] border-amber-400/60'
                    : 'bg-[#140c08] border-amber-200/10'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] font-semibold truncate ${
                      active ? 'text-amber-300' : 'text-amber-100/75'
                    }`}
                  >
                    {getSeatName(seat)}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[#fbf2e4] shrink-0">
                    {score.toLocaleString('tr-TR')}
                  </span>
                </div>
                <div className="mt-0.5 h-1 w-full rounded-full bg-[#0e0805] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${active ? 'bg-amber-400' : 'bg-amber-700/80'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Landscape Action Controls */}
        <div className="space-y-1.5 pt-1.5 border-t border-amber-200/10 shrink-0">
          {state.phase === 'ready_to_roll' && (
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={handleInitialRoll}
              className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-bold text-xs transition-colors whitespace-nowrap ${
                isMyTurn
                  ? 'bg-amber-500 hover:bg-amber-400 text-[#180f0a]'
                  : 'bg-[#2d1c12] text-amber-200/40 cursor-not-allowed'
              }`}
            >
              <Dices className="w-4 h-4" />
              {isMyTurn ? 'Zarları At (6)' : 'Sıra Bekleniyor'}
            </button>
          )}

          {state.phase === 'selecting' && (
            <>
              <button
                type="button"
                disabled={!isMyTurn || !selectionEval.valid}
                onClick={handleKeepAndRoll}
                className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl font-bold text-xs transition-colors whitespace-nowrap ${
                  isMyTurn && selectionEval.valid
                    ? willTriggerHotDice
                      ? 'bg-orange-500 hover:bg-orange-400 text-[#180f0a]'
                      : 'bg-amber-500 hover:bg-amber-400 text-[#180f0a]'
                    : 'bg-[#2d1c12] text-amber-200/35 cursor-not-allowed'
                }`}
              >
                {willTriggerHotDice ? (
                  <>
                    <Flame className="w-3.5 h-3.5" />
                    Sıcak Zar! 6 At
                  </>
                ) : (
                  <>
                    <Dices className="w-3.5 h-3.5" />
                    Tekrar At ({remainingAfterSelection})
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!isMyTurn || !selectionEval.valid || needsEntryThreshold}
                onClick={handleBank}
                className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl font-bold text-xs transition-colors whitespace-nowrap ${
                  isMyTurn && selectionEval.valid && !needsEntryThreshold
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-[#22150e] text-amber-200/35 border border-amber-200/10 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {needsEntryThreshold
                  ? `Açılış Min ${state.options.entryThreshold}p`
                  : `Kasaya At (+${potentialTurnTotal})`}
              </button>
            </>
          )}

          {state.phase === 'farkled' && (
            <button
              type="button"
              disabled={!canClearFarkle}
              onClick={handleEndFarkle}
              className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-bold text-xs transition-colors whitespace-nowrap ${
                canClearFarkle
                  ? 'bg-red-700 hover:bg-red-600 text-white'
                  : 'bg-[#2d1c12] text-amber-200/40 cursor-not-allowed'
              }`}
            >
              Sırayı Geç
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scoring Reference Modal Overlay */}
      {showGuide && (
        <div
          onClick={() => setShowGuide(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto cafe-scroll rounded-2xl bg-[#1e120c] border border-amber-300/25 p-4 sm:p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/12">
              <div className="flex items-center gap-2">
                <Dices className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-lg font-bold text-[#fbf2e4]">
                  Farkle Puan Tablosu
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg bg-[#2d1a10] hover:bg-[#3f2517] text-amber-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Singles & Straights */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {KCD_SINGLES_AND_STRAIGHTS.map((row) => (
                  <div
                    key={row.combo}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#140c08] border border-amber-200/10 text-xs"
                  >
                    <span className="text-amber-100/85">{row.combo}</span>
                    <span className="font-mono-num font-bold text-amber-300 shrink-0">
                      {row.pts}
                    </span>
                  </div>
                ))}
              </div>

              {/* 3x / 4x / 5x / 6x Doubling Matrix */}
              <div className="rounded-xl bg-[#140c08] border border-amber-200/12 overflow-hidden">
                <div className="grid grid-cols-5 px-2.5 py-1.5 bg-[#26160e] text-[11px] font-semibold text-amber-200/80 border-b border-amber-200/10">
                  <span>Zar</span>
                  <span className="text-right">3×</span>
                  <span className="text-right">4×</span>
                  <span className="text-right">5×</span>
                  <span className="text-right">6×</span>
                </div>
                <div className="divide-y divide-amber-200/8">
                  {KCD_MULTIPLES_MATRIX.map((row) => (
                    <div
                      key={row.face}
                      className="grid grid-cols-5 items-center px-2.5 py-1.5 text-xs font-mono-num"
                    >
                      <span className="flex items-center gap-1.5">
                        <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#fffaf0] to-[#dfd0b6] border border-[#b9a585] shadow-xs inline-flex items-center justify-center shrink-0">
                          <DiePips value={row.face} compact />
                        </span>
                      </span>
                      <span className="text-right text-amber-100/85">
                        {row.x3.toLocaleString('tr-TR')}
                      </span>
                      <span className="text-right text-amber-200">
                        {row.x4.toLocaleString('tr-TR')}
                      </span>
                      <span className="text-right text-amber-300 font-semibold">
                        {row.x5.toLocaleString('tr-TR')}
                      </span>
                      <span className="text-right text-emerald-300 font-bold">
                        {row.x6.toLocaleString('tr-TR')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-amber-200/70 leading-relaxed space-y-1 pt-1 border-t border-amber-200/10">
              <p>
                <strong className="text-amber-300">Katlama Kuralı:</strong> 3 aynı zardan sonra gelen her ek aynı zar puanı 2&apos;ye katlar (4× → 2 kat, 5× → 4 kat, 6× → 8 kat).
              </p>
              <p>
                <strong className="text-amber-300">Farkle:</strong> Atılan zarlarda hiç puanlı kombinasyon yoksa o eldeki birikmiş puan yanar ve sıra geçer.
              </p>
              <p>
                <strong className="text-orange-300">Sıcak Zarlar:</strong> 6 zarın tamamı puan getirirse puanını koruyup 6 zarı birden yeniden atabilirsin!
              </p>
              <p>
                <strong className="text-emerald-300">Son Tur:</strong> Bir oyuncu hedef puana ({state.options.targetScore.toLocaleString('tr-TR')}) ulaştığında diğer oyuncuların son bir tur hakkı olur.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Match Finished Overlay */}
      {state.phase === 'finished' && (
        <div className="fixed inset-0 top-[52px] mland:top-[40px] z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md mland:max-h-full mland:overflow-y-auto cafe-scroll rounded-2xl bg-[#1e120c] border border-amber-300/30 p-5 mland:p-3.5 shadow-2xl space-y-4 mland:space-y-2.5 text-center">
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-12 h-12 mland:w-9 mland:h-9 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
                <Trophy className="w-6 h-6 mland:w-5 mland:h-5 text-amber-300" />
              </div>
              <h3 className="font-display text-2xl mland:text-lg font-bold text-[#fbf2e4]">
                {state.winnerSeats.length > 1
                  ? 'Berabere!'
                  : `${getSeatName(state.winnerSeats[0])} Kazandı!`}
              </h3>
              <p className="text-xs text-amber-200/70">{state.notice}</p>
            </div>

            <div className="space-y-1.5 text-left">
              {sortedStandings.map((seat, rank) => {
                const isWinner = state.winnerSeats.includes(seat);
                return (
                  <div
                    key={seat}
                    className={`flex items-center justify-between px-3 py-2 mland:py-1.5 rounded-xl border ${
                      isWinner
                        ? 'bg-amber-600/20 border-amber-400/50'
                        : 'bg-[#140c08] border-amber-200/10'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-semibold text-[#fbf2e4]">
                      {rank + 1}. {getSeatName(seat)}
                    </span>
                    <span className="font-mono-num text-sm font-bold text-amber-300">
                      {(state.scores[seat] ?? 0).toLocaleString('tr-TR')} p
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={onRematch}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 mland:py-2 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm mland:text-xs transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Tekrar Oyna
              </button>
              <button
                type="button"
                onClick={onReturnToLobby}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 mland:py-2 px-4 rounded-xl bg-[#2d1c12] hover:bg-[#3f281a] border border-amber-200/20 text-amber-100 font-semibold text-sm mland:text-xs transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                Masa Menüsüne Dön
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
