import { useEffect, useRef, useState } from 'react';
import { Coins, Crown, Medal, Plus, Sparkles, Trophy, X } from 'lucide-react';
import {
  SLOT_BET_OPTIONS,
  SLOT_SYMBOLS,
  STARTING_CHIPS,
  type SlotLeaderboardEntry,
  type SlotMachineDef,
  type SlotSpinResult,
  type SlotSymbolId,
} from '../shared/types';
import { sound } from '../game/sound';

interface SlotMachineModalProps {
  machine: SlotMachineDef;
  localPlayerId: string;
  chips: number;
  lastResult: SlotSpinResult | null;
  leaderboard: SlotLeaderboardEntry[];
  onSpin: (machineId: string, bet: number) => void;
  onRefillChips: () => void;
  onClose: () => void;
}

const SYMBOL_BY_ID = Object.fromEntries(
  SLOT_SYMBOLS.map((s) => [s.id, s])
) as Record<SlotSymbolId, (typeof SLOT_SYMBOLS)[number]>;

const ALL_IDS: SlotSymbolId[] = SLOT_SYMBOLS.map((s) => s.id);

export function SlotMachineModal({
  machine,
  localPlayerId,
  chips,
  lastResult,
  leaderboard,
  onSpin,
  onRefillChips,
  onClose,
}: SlotMachineModalProps) {
  const [bet, setBet] = useState<number>(25);
  const [mobileTab, setMobileTab] = useState<'machine' | 'leaderboard'>('machine');
  const [displayedReels, setDisplayedReels] = useState<[SlotSymbolId, SlotSymbolId, SlotSymbolId]>([
    'seven',
    'diamond',
    'cherry',
  ]);
  const [spinningReels, setSpinningReels] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [leverPulled, setLeverPulled] = useState(false);
  const [revealedResult, setRevealedResult] = useState<SlotSpinResult | null>(null);
  const [pendingSpin, setPendingSpin] = useState(false);
  const [visibleLeaderboard, setVisibleLeaderboard] = useState<SlotLeaderboardEntry[]>(leaderboard);
  const [visibleChips, setVisibleChips] = useState<number>(chips ?? STARTING_CHIPS);

  const lastHandledAtRef = useRef<number>(lastResult?.at ?? 0);
  const timersRef = useRef<number[]>([]);
  const intervalRef = useRef<number | null>(null);
  const spinningReelsRef = useRef<[boolean, boolean, boolean]>([false, false, false]);
  const lockedReelsRef = useRef<[SlotSymbolId | null, SlotSymbolId | null, SlotSymbolId | null]>([
    null,
    null,
    null,
  ]);

  const isAnySpinning = spinningReels[0] || spinningReels[1] || spinningReels[2] || pendingSpin;
  const safeChips = chips ?? STARTING_CHIPS;

  // Sync displayed leaderboard & chips whenever reels aren't mid-spin so local spin outcomes aren't spoiled early
  useEffect(() => {
    if (!isAnySpinning) {
      setVisibleLeaderboard(leaderboard);
      setVisibleChips(safeChips);
    }
  }, [leaderboard, safeChips, isAnySpinning]);

  const stopSpinInterval = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    stopSpinInterval();
  };

  const startSpinInterval = () => {
    stopSpinInterval();
    intervalRef.current = window.setInterval(() => {
      const active = spinningReelsRef.current;
      const locked = lockedReelsRef.current;
      if (!active[0] && !active[1] && !active[2]) {
        stopSpinInterval();
        return;
      }
      setDisplayedReels((prev) => [
        active[0]
          ? ALL_IDS[Math.floor(Math.random() * ALL_IDS.length)]
          : (locked[0] ?? prev[0]),
        active[1]
          ? ALL_IDS[Math.floor(Math.random() * ALL_IDS.length)]
          : (locked[1] ?? prev[1]),
        active[2]
          ? ALL_IDS[Math.floor(Math.random() * ALL_IDS.length)]
          : (locked[2] ?? prev[2]),
      ]);
    }, 65);
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  // React to server-authoritative spin result
  useEffect(() => {
    if (!lastResult) return;
    if (lastResult.machineId !== machine.id) return;
    if (lastResult.at <= lastHandledAtRef.current) return;
    lastHandledAtRef.current = lastResult.at;

    clearTimers();
    spinningReelsRef.current = [true, true, true];
    lockedReelsRef.current = [null, null, null];
    setPendingSpin(false);
    setRevealedResult(null);
    setSpinningReels([true, true, true]);
    startSpinInterval();

    const finalReels: [SlotSymbolId, SlotSymbolId, SlotSymbolId] = [...lastResult.reels] as [
      SlotSymbolId,
      SlotSymbolId,
      SlotSymbolId,
    ];
    const stopDelays = [620, 1080, 1560];
    stopDelays.forEach((delay, idx) => {
      const tid = window.setTimeout(() => {
        // Synchronously lock this reel before React state updates so the spin interval can never overwrite it
        spinningReelsRef.current[idx] = false;
        lockedReelsRef.current[idx] = finalReels[idx];

        if (idx === 2) {
          stopSpinInterval();
          setDisplayedReels([finalReels[0], finalReels[1], finalReels[2]]);
        } else {
          setDisplayedReels((prev) => [
            lockedReelsRef.current[0] ?? prev[0],
            lockedReelsRef.current[1] ?? prev[1],
            lockedReelsRef.current[2] ?? prev[2],
          ]);
        }

        setSpinningReels([...spinningReelsRef.current] as [boolean, boolean, boolean]);
        sound.playSlotStop(idx);

        if (idx === 2) {
          setRevealedResult(lastResult);
          setVisibleChips(lastResult.chips);
          if (lastResult.isJackpot) {
            sound.playJackpot();
          } else if (lastResult.payout > 0) {
            sound.playVictory();
          }
        }
      }, delay);
      timersRef.current.push(tid);
    });
  }, [lastResult, machine.id]);

  // Safety timeout if socket drops mid-request
  useEffect(() => {
    if (!pendingSpin) return;
    const tid = window.setTimeout(() => {
      stopSpinInterval();
      spinningReelsRef.current = [false, false, false];
      setPendingSpin(false);
      setSpinningReels([false, false, false]);
    }, 3500);
    return () => window.clearTimeout(tid);
  }, [pendingSpin]);

  const handlePull = () => {
    if (isAnySpinning) return;
    if (safeChips < bet) {
      sound.playGuardDeny();
      return;
    }
    setLeverPulled(true);
    setPendingSpin(true);
    setRevealedResult(null);
    setVisibleChips(Math.max(0, safeChips - bet));
    spinningReelsRef.current = [true, true, true];
    lockedReelsRef.current = [null, null, null];
    setSpinningReels([true, true, true]);
    startSpinInterval();
    onSpin(machine.id, bet);
    window.setTimeout(() => setLeverPulled(false), 420);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (document.activeElement?.tagName === 'BUTTON') return;
        if (mobileTab !== 'machine') return;
        e.preventDefault();
        handlePull();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const wonThisSpin = Boolean(revealedResult && revealedResult.payout > 0);
  const jackpotWin = Boolean(revealedResult?.isJackpot);
  const myRankIndex = visibleLeaderboard.findIndex((e) => e.playerId === localPlayerId);
  const myEntry = myRankIndex >= 0 ? visibleLeaderboard[myRankIndex] : null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0d0704]/85 flex items-center justify-center p-3 sm:p-5">
      <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#1d110a] border-2 border-amber-500/45 rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Top Brass Marquee Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-gradient-to-b from-[#331d10] to-[#23140b] border-b border-amber-400/25 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0 shadow-[0_0_10px_currentColor]"
              style={{ backgroundColor: machine.accent, color: machine.accent }}
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-[#fbf2e4] leading-tight truncate">
                {machine.label}
              </h2>
              <p className="text-[11px] text-amber-200/60">
                Kollu Slot Makinesi · Oyun Fişi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#140b06] border border-amber-400/30">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono-num text-sm font-bold text-amber-200">
                {visibleChips}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="p-1.5 rounded-lg bg-[#2b1a10] hover:bg-[#3f2618] border border-amber-200/15 text-amber-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="md:hidden grid grid-cols-2 border-b border-amber-400/20 bg-[#170d07] shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab('machine')}
            className={`py-2 text-xs font-bold transition-colors border-b-2 ${
              mobileTab === 'machine'
                ? 'border-amber-400 text-amber-200 bg-[#25150c]'
                : 'border-transparent text-amber-200/55 hover:text-amber-100'
            }`}
          >
            Slot Makinesi
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('leaderboard')}
            className={`py-2 text-xs font-bold transition-colors border-b-2 flex items-center justify-center gap-1.5 ${
              mobileTab === 'leaderboard'
                ? 'border-amber-400 text-amber-200 bg-[#25150c]'
                : 'border-transparent text-amber-200/55 hover:text-amber-100'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Puan Listesi</span>
            {visibleLeaderboard.length > 0 && (
              <span className="font-mono-num text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300">
                {visibleLeaderboard.length}
              </span>
            )}
          </button>
        </div>

        {/* Main Content: Left Slot Cabinet + Right Live Leaderboard */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
          {/* Left Column: Slot Cabinet */}
          <div
            className={`${
              mobileTab === 'machine' ? 'flex' : 'hidden md:flex'
            } flex-1 flex-col justify-between p-4 sm:p-5 space-y-4 min-w-0`}
          >
            <div className="space-y-4">
              <div className="flex items-center gap-3 sm:gap-4">
                {/* Recessed 3-Reel Window */}
                <div
                  className={`relative flex-1 rounded-xl p-3 bg-gradient-to-b from-[#130b06] via-[#21130b] to-[#130b06] border-2 transition-colors ${
                    jackpotWin
                      ? 'border-amber-300 shadow-[0_0_28px_rgba(245,158,11,0.45)]'
                      : wonThisSpin
                      ? 'border-emerald-400/75 shadow-[0_0_20px_rgba(16,185,129,0.28)]'
                      : 'border-amber-500/40'
                  }`}
                >
                  {/* Center Brass Payline Indicator */}
                  <div className="pointer-events-none absolute inset-x-1.5 top-1/2 -translate-y-1/2 h-[2px] bg-amber-400/35 z-10" />
                  <div className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-amber-400 z-10" />
                  <div className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-amber-400 z-10" />

                  <div className="grid grid-cols-3 gap-2.5">
                    {displayedReels.map((symId, idx) => {
                      const activeSpin = spinningReels[idx];
                      const authoritativeId =
                        !activeSpin && revealedResult
                          ? revealedResult.reels[idx]
                          : !activeSpin && lockedReelsRef.current[idx]
                          ? lockedReelsRef.current[idx]!
                          : symId;
                      const sym = SYMBOL_BY_ID[authoritativeId];
                      const isMatchingReel =
                        Boolean(!activeSpin && revealedResult && revealedResult.payout > 0) &&
                        revealedResult!.reels.filter((r) => r === authoritativeId).length >= 2;
                      return (
                        <div
                          key={idx}
                          className={`relative h-24 sm:h-28 rounded-lg bg-gradient-to-b from-[#e9dfc8] via-[#fffaf0] to-[#dfd1b5] border-2 shadow-[inset_0_8px_14px_rgba(0,0,0,0.28),inset_0_-8px_14px_rgba(0,0,0,0.28)] flex flex-col items-center justify-center overflow-hidden select-none ${
                            isMatchingReel
                              ? jackpotWin
                                ? 'border-amber-400 ring-2 ring-amber-300/60'
                                : 'border-emerald-500 ring-2 ring-emerald-400/45'
                              : 'border-[#78532a]'
                          } ${
                            activeSpin ? 'scale-[0.99]' : 'scale-100 transition-transform duration-150'
                          }`}
                        >
                          <span
                            className={`text-4xl sm:text-5xl leading-none transition-transform duration-75 ${
                              activeSpin ? 'blur-[1px] -translate-y-0.5' : 'translate-y-0'
                            }`}
                          >
                            {sym.icon}
                          </span>
                          <span className="mt-1 text-[10px] font-bold tracking-tight text-[#5a3b1c]/80">
                            {activeSpin ? '···' : sym.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Mechanical Pull Lever Arm */}
                <button
                  type="button"
                  onClick={handlePull}
                  disabled={isAnySpinning || safeChips < bet}
                  title="Kolu çek!"
                  aria-label="Slot kolunu çek"
                  className="group relative w-12 h-32 shrink-0 flex flex-col items-center justify-center focus:outline-none disabled:opacity-50"
                >
                  {/* Side Mount Socket */}
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-12 rounded-r-lg bg-gradient-to-r from-[#5a381b] to-[#b47b35] border border-amber-300/40 shadow-inner" />
                  {/* Vertical Chrome Shaft */}
                  <div
                    className={`relative w-2.5 rounded-full bg-gradient-to-r from-[#a1a1aa] via-[#fafafa] to-[#71717a] border border-black/30 origin-bottom transition-all duration-300 ${
                      leverPulled ? 'h-10 translate-y-6' : 'h-20 -translate-y-2'
                    }`}
                  >
                    {/* Classic Red Bakelite Ball Knob */}
                    <span
                      className={`absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-[#f87171] via-[#dc2626] to-[#7f1d1d] border-2 border-red-200/50 shadow-[0_4px_12px_rgba(0,0,0,0.55)] group-hover:scale-110 transition-transform ${
                        leverPulled ? 'scale-95' : ''
                      }`}
                    >
                      <span className="block w-2.5 h-2 rounded-full bg-white/45 mt-1 ml-1.5" />
                    </span>
                  </div>
                  <span className="mt-auto text-[10px] font-bold text-amber-300/80 tracking-wide">
                    ÇEK
                  </span>
                </button>
              </div>

              {/* Outcome / Status Bar */}
              <div
                className={`min-h-[42px] px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold ${
                  jackpotWin
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : wonThisSpin
                    ? 'bg-emerald-900/40 border-emerald-400/50 text-emerald-200'
                    : 'bg-[#140b06] border-amber-200/12 text-amber-100/75'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {jackpotWin && <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />}
                  <span className="truncate">
                    {isAnySpinning
                      ? 'Makaralar dönüyor...'
                      : revealedResult
                      ? revealedResult.label
                      : 'Bahsini seç ve kolu çek!'}
                  </span>
                </div>
                {revealedResult && revealedResult.payout > 0 && (
                  <span className="font-mono-num text-sm font-bold text-emerald-300 shrink-0">
                    +{revealedResult.payout}
                  </span>
                )}
              </div>

              {/* Bet Selection & Spin CTA */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-amber-200/60 mr-0.5">Bahis:</span>
                  {SLOT_BET_OPTIONS.map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      disabled={isAnySpinning}
                      onClick={() => {
                        sound.playChipClink();
                        setBet(amount);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg font-mono-num text-xs font-bold border transition-colors whitespace-nowrap ${
                        bet === amount
                          ? 'bg-amber-500 text-[#180f0a] border-amber-300'
                          : 'bg-[#2a190f] text-amber-100/80 border-amber-200/15 hover:border-amber-300/40'
                      }`}
                    >
                      {amount}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  {safeChips < 250 && (
                    <button
                      type="button"
                      onClick={onRefillChips}
                      className="flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-800/80 hover:bg-emerald-700 border border-emerald-400/40 text-emerald-100 text-xs font-bold whitespace-nowrap transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      +500 Fiş
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isAnySpinning || safeChips < bet}
                    onClick={handlePull}
                    className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-amber-900/40 disabled:text-amber-200/40 text-[#180f0a] font-bold text-sm shadow-lg transition-colors whitespace-nowrap"
                  >
                    {isAnySpinning ? 'Dönüyor...' : `Kolu Çek (${bet})`}
                  </button>
                </div>
              </div>
            </div>

            {/* Clear Symbol Payout Table (2'li & 3'lü) */}
            <div className="pt-3 border-t border-amber-200/12 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-amber-100/90 tracking-wide">
                  Sembol Puan Tablosu
                </span>
                <span className="font-mono-num text-amber-200/55">
                  Bahis: {bet} fiş
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {SLOT_SYMBOLS.map((sym) => {
                  const pairPayout = Math.round(bet * sym.pairMultiplier);
                  const triplePayout = Math.round(bet * sym.tripleMultiplier);
                  const isTripleHit =
                    Boolean(revealedResult && revealedResult.payout > 0) &&
                    revealedResult!.reels[0] === sym.id &&
                    revealedResult!.reels[1] === sym.id &&
                    revealedResult!.reels[2] === sym.id;
                  const matchCount = revealedResult
                    ? revealedResult.reels.filter((r) => r === sym.id).length
                    : 0;
                  const isPairHit =
                    Boolean(revealedResult && revealedResult.payout > 0) && matchCount === 2;
                  const isHighlighted = isTripleHit || isPairHit;

                  return (
                    <div
                      key={sym.id}
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                        isTripleHit
                          ? 'bg-amber-500/20 border-amber-400/70'
                          : isPairHit
                          ? 'bg-emerald-900/35 border-emerald-400/55'
                          : 'bg-[#140b06] border-amber-200/10'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-base leading-none shrink-0">{sym.icon}</span>
                        <span className="text-xs font-semibold text-amber-50 truncate">
                          {sym.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 font-mono-num text-[11px]">
                        <div
                          className={`text-right leading-tight ${
                            isPairHit ? 'text-emerald-300' : 'text-amber-200/70'
                          }`}
                        >
                          <div className="text-[9px] text-amber-200/45">
                            2&apos;li ({sym.pairMultiplier}x)
                          </div>
                          <div className="font-bold">+{pairPayout}</div>
                        </div>
                        <div className="w-px h-5 bg-amber-200/12" />
                        <div
                          className={`text-right leading-tight ${
                            isHighlighted && isTripleHit
                              ? 'text-amber-200'
                              : 'text-amber-300'
                          }`}
                        >
                          <div className="text-[9px] text-amber-200/50">
                            3&apos;lü ({sym.tripleMultiplier}x)
                          </div>
                          <div className="font-bold">+{triplePayout}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Live Slot Puan Listesi (Leaderboard) */}
          <aside
            className={`${
              mobileTab === 'leaderboard' ? 'flex' : 'hidden md:flex'
            } md:w-72 shrink-0 flex-col bg-[#140b06] border-t md:border-t-0 md:border-l border-amber-400/20 min-h-[260px] md:min-h-0`}
          >
            <div className="px-3.5 py-2.5 border-b border-amber-200/10 flex items-center justify-between gap-2 bg-[#1a0f08]">
              <div className="flex items-center gap-2 min-w-0">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="font-display text-sm font-bold text-[#fbf2e4] truncate">
                  Puan Listesi
                </h3>
              </div>
              <span className="text-[10px] font-medium text-amber-200/55 whitespace-nowrap">
                Toplam Kazanç
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {visibleLeaderboard.length === 0 ? (
                <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center px-4 py-6">
                  <Trophy className="w-7 h-7 text-amber-500/30 mb-2" />
                  <p className="text-xs font-semibold text-amber-100/70">
                    Henüz puan yazılmadı
                  </p>
                  <p className="text-[11px] text-amber-200/45 mt-1 leading-relaxed">
                    Kolu ilk çeken ve kazanan adını bu tabloya yazdırır.
                  </p>
                </div>
              ) : (
                visibleLeaderboard.map((entry, idx) => {
                  const isMe = entry.playerId === localPlayerId;
                  const rank = idx + 1;
                  return (
                    <div
                      key={entry.playerId}
                      className={`px-2.5 py-2 rounded-xl border transition-colors ${
                        isMe
                          ? 'bg-amber-500/15 border-amber-400/45'
                          : rank === 1
                          ? 'bg-[#26180c] border-amber-400/30'
                          : 'bg-[#1d110a] border-amber-200/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-mono-num font-bold shrink-0 ${
                              rank === 1
                                ? 'bg-amber-400 text-[#180f0a]'
                                : rank === 2
                                ? 'bg-stone-300 text-[#180f0a]'
                                : rank === 3
                                ? 'bg-amber-700 text-amber-50'
                                : 'bg-[#2a190f] text-amber-200/65'
                            }`}
                          >
                            {rank === 1 ? (
                              <Crown className="w-3 h-3" />
                            ) : rank <= 3 ? (
                              <Medal className="w-3 h-3" />
                            ) : (
                              rank
                            )}
                          </span>
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                            style={{ backgroundColor: entry.jacketColor }}
                          />
                          <span className="text-xs font-semibold text-amber-50 truncate">
                            {entry.playerName}
                            {isMe && (
                              <span className="ml-1 text-[10px] font-normal text-amber-300/80">
                                (Sen)
                              </span>
                            )}
                          </span>
                        </div>
                        <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                          {entry.totalWon}
                        </span>
                      </div>

                      <div className="mt-1 pl-7 flex items-center justify-between gap-2 text-[10px] text-amber-200/55">
                        <span className="font-mono-num truncate">
                          En iyi: +{entry.bestWin} · {entry.spins} el
                        </span>
                        {entry.jackpots > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold shrink-0">
                            <Sparkles className="w-2.5 h-2.5" />
                            {entry.jackpots}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {myEntry && (
              <div className="px-3.5 py-2 border-t border-amber-200/12 bg-[#1b1008] flex items-center justify-between text-[11px]">
                <span className="text-amber-200/70">
                  Sıran:{' '}
                  <strong className="font-mono-num text-amber-200">#{myRankIndex + 1}</strong>
                </span>
                <span className="font-mono-num font-bold text-amber-300">
                  {myEntry.totalWon} puan
                </span>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

