import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import type {
  CardSuit,
  PistiClientState,
  PlayingCard,
} from '../../shared/pisti';
import { sound } from '../../game/sound';

interface PistiBoardProps {
  state: PistiClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

interface CaptureAnimState {
  seq: number;
  stage: 'land' | 'sweep';
  seat: number;
  playedCard: PlayingCard;
  prevVisibleCards: PlayingCard[];
  prevHiddenCount: number;
  totalCount: number;
  capturedWithJack: boolean;
  isPisti: boolean;
  dx: number;
  dy: number;
}

const SUIT_SYMBOL: Record<CardSuit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

const IS_RED_SUIT: Record<CardSuit, boolean> = {
  spades: false,
  clubs: false,
  hearts: true,
  diamonds: true,
};

function cardRotation(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) % 13;
  }
  return hash - 6; // -6deg to +6deg subtle natural tilt
}

function MiniCardIcon({
  rank,
  suit,
}: {
  rank: string;
  suit?: CardSuit;
}) {
  const red = suit ? IS_RED_SUIT[suit] : false;
  const sym = suit ? SUIT_SYMBOL[suit] : '';
  return (
    <span
      className={`inline-flex items-center justify-center gap-0.5 px-1.5 h-6 min-w-[24px] rounded border border-[#d6c3a3] bg-gradient-to-b from-[#fffdf8] to-[#ede0c7] font-mono-num text-[11px] font-extrabold leading-none shadow-xs align-middle ${
        red ? 'text-[#c41e3a]' : 'text-[#1c1917]'
      }`}
    >
      <span>{rank}</span>
      {sym && <span className="text-[11px]">{sym}</span>}
    </span>
  );
}

function CardBack({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`relative rounded-xl border border-amber-200/40 bg-gradient-to-br from-[#7c1d24] via-[#5c1219] to-[#3f0c11] shadow-md select-none overflow-hidden ${
        compact
          ? 'w-9 h-13 mland:w-6 mland:h-8 rounded-md'
          : 'w-[74px] h-[106px] sm:w-[88px] sm:h-[126px] mland:w-[54px] mland:h-[76px] mland:rounded-lg'
      }`}
    >
      <div
        className={`absolute inset-1 rounded-lg border border-amber-300/35 flex items-center justify-center ${
          compact ? 'inset-0.5 rounded-sm' : 'mland:inset-0.5 mland:rounded-md'
        }`}
      >
        <div
          className={`border border-amber-300/25 rotate-45 ${
            compact ? 'w-3 h-3 mland:w-2 mland:h-2' : 'w-8 h-8 sm:w-9 sm:h-9 mland:w-5 mland:h-5'
          }`}
        />
      </div>
    </div>
  );
}

function SideCardBack() {
  return (
    <div className="relative w-10 h-6 sm:w-13 sm:h-8 mland:w-8 mland:h-5 rounded-md border border-amber-200/40 bg-gradient-to-br from-[#7c1d24] via-[#5c1219] to-[#3f0c11] shadow-md select-none overflow-hidden">
      <div className="absolute inset-0.5 rounded-sm border border-amber-300/35 flex items-center justify-center">
        <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 mland:w-2 mland:h-2 border border-amber-300/25 rotate-45" />
      </div>
    </div>
  );
}

function CardFace({
  card,
  interactive,
  disabled,
  onClick,
  size = 'md',
}: {
  card: PlayingCard;
  interactive?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  size?: 'md' | 'lg';
}) {
  const red = IS_RED_SUIT[card.suit];
  const sym = SUIT_SYMBOL[card.suit];
  const colorClass = red ? 'text-[#c41e3a]' : 'text-[#1c1917]';

  const sizeClass =
    size === 'lg'
      ? 'w-[74px] h-[108px] sm:w-[88px] sm:h-[128px] mland:w-[58px] mland:h-[82px] mland:rounded-lg p-1.5 sm:p-2 mland:p-1'
      : 'w-[70px] h-[100px] sm:w-[84px] sm:h-[120px] mland:w-[54px] mland:h-[76px] mland:rounded-lg p-1.5 sm:p-2 mland:p-1';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !interactive}
      className={`relative flex flex-col justify-between rounded-xl border border-[#d6c3a3] bg-gradient-to-b from-[#fffdf8] via-[#faf4e8] to-[#eee0c6] shadow-lg select-none transition-transform duration-150 ${sizeClass} ${
        interactive && !disabled
          ? 'cursor-pointer hover:-translate-y-3 mland:hover:-translate-y-1.5 hover:shadow-2xl hover:border-amber-400 active:translate-y-0'
          : 'cursor-default'
      }`}
    >
      {/* Top-left rank & suit */}
      <div className={`flex flex-col items-center leading-none self-start ${colorClass}`}>
        <span className="font-mono-num font-bold text-sm sm:text-base mland:text-xs">{card.rank}</span>
        <span className="text-xs sm:text-sm mland:text-[10px] -mt-0.5">{sym}</span>
      </div>

      {/* Center suit pip */}
      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass}`}
      >
        <span
          className={
            card.rank === 'J' || card.rank === 'Q' || card.rank === 'K' || card.rank === 'A'
              ? 'text-3xl sm:text-4xl mland:text-xl font-bold drop-shadow-xs'
              : 'text-2xl sm:text-3xl mland:text-lg opacity-90'
          }
        >
          {sym}
        </span>
      </div>

      {/* Bottom-right mirrored rank & suit */}
      <div
        className={`flex flex-col items-center leading-none self-end rotate-180 ${colorClass}`}
      >
        <span className="font-mono-num font-bold text-sm sm:text-base mland:text-xs">{card.rank}</span>
        <span className="text-xs sm:text-sm mland:text-[10px] -mt-0.5">{sym}</span>
      </div>
    </button>
  );
}

export function PistiBoard({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: PistiBoardProps) {
  const lastEventSeqRef = useRef<number>(state.lastEvent?.seq ?? 0);
  const timersRef = useRef<number[]>([]);
  const centerPileRef = useRef<HTMLDivElement | null>(null);
  const myHandRef = useRef<HTMLDivElement | null>(null);
  const seatCardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const [pistiBanner, setPistiBanner] = useState<{ label: string; key: number } | null>(null);
  const [captureAnim, setCaptureAnim] = useState<CaptureAnimState | null>(null);
  const [lastPlayOrigin, setLastPlayOrigin] = useState<{
    cardId: string;
    dx: number;
    dy: number;
  } | null>(null);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const isMyTurn =
    state.phase === 'playing' &&
    (practiceMode || (state.mySeat !== null && state.mySeat === state.turnSeat));

  // Audio, directional card throw-in, and two-stage capture sweep choreography
  useLayoutEffect(() => {
    const ev = state.lastEvent;
    if (!ev || ev.seq <= lastEventSeqRef.current) {
      if (!ev || ev.seq < lastEventSeqRef.current) {
        clearTimers();
        setCaptureAnim(null);
        lastEventSeqRef.current = ev?.seq ?? 0;
      }
      return;
    }
    lastEventSeqRef.current = ev.seq;
    clearTimers();

    const measureSeatOffset = (actorSeat: number): { dx: number; dy: number } => {
      const centerEl = centerPileRef.current;
      const targetEl =
        actorSeat === state.mySeat
          ? myHandRef.current
          : seatCardRefs.current[actorSeat] ?? myHandRef.current;
      if (centerEl && targetEl) {
        const cRect = centerEl.getBoundingClientRect();
        const tRect = targetEl.getBoundingClientRect();
        return {
          dx: tRect.left + tRect.width / 2 - (cRect.left + cRect.width / 2),
          dy: tRect.top + tRect.height / 2 - (cRect.top + cRect.height / 2),
        };
      }
      return { dx: 0, dy: actorSeat === state.mySeat ? 160 : -150 };
    };

    const isCapture =
      ev.type === 'capture' || ev.type === 'pisti' || ev.type === 'j_pisti';

    if (isCapture && ev.card) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const isPisti = ev.type === 'pisti' || ev.type === 'j_pisti';

      if (prefersReduced) {
        setCaptureAnim(null);
        if (isPisti) {
          sound.playVictory();
          setPistiBanner({
            label: ev.type === 'j_pisti' ? 'VALE PİŞTİ! +20' : 'PİŞTİ! +10',
            key: ev.seq,
          });
        } else {
          sound.playTurnChime();
        }
        return;
      }

      const { dx, dy } = measureSeatOffset(ev.seat);
      const prevVisibleCards = ev.prevVisibleCards ?? [];
      const prevHiddenCount = ev.prevHiddenCount ?? 0;
      const totalCount = ev.capturedCount ?? prevVisibleCards.length + prevHiddenCount + 1;

      // Stage 1: Throw the capturing card (Jack/Vale or matching rank) onto the center pile first
      sound.playTileClink();
      setCaptureAnim({
        seq: ev.seq,
        stage: 'land',
        seat: ev.seat,
        playedCard: ev.card,
        prevVisibleCards,
        prevHiddenCount,
        totalCount,
        capturedWithJack: Boolean(ev.capturedWithJack),
        isPisti,
        dx,
        dy,
      });

      const landHoldMs = 680;
      const sweepDurationMs = 430;

      // Stage 2: Sweep the entire center pile together toward the capturing player
      const sweepTimer = window.setTimeout(() => {
        if (isPisti) {
          sound.playVictory();
          setPistiBanner({
            label: ev.type === 'j_pisti' ? 'VALE PİŞTİ! +20' : 'PİŞTİ! +10',
            key: ev.seq,
          });
        } else {
          sound.playTurnChime();
        }
        setCaptureAnim((prev) =>
          prev && prev.seq === ev.seq ? { ...prev, stage: 'sweep' } : prev
        );
      }, landHoldMs);

      const doneTimer = window.setTimeout(() => {
        setCaptureAnim((prev) => (prev && prev.seq === ev.seq ? null : prev));
      }, landHoldMs + sweepDurationMs);

      timersRef.current.push(sweepTimer, doneTimer);
      return;
    }

    setCaptureAnim(null);

    if (ev.type === 'play' && ev.card) {
      const { dx, dy } = measureSeatOffset(ev.seat);
      setLastPlayOrigin({
        cardId: ev.card.id,
        dx: dx * 0.45,
        dy: dy * 0.45,
      });
      sound.playTileClink();
    }
  }, [state.lastEvent, state.mySeat]);

  // Dedicated auto-dismiss timer so subsequent moves never cancel clearing the banner
  useEffect(() => {
    if (!pistiBanner) return;
    const timer = window.setTimeout(() => setPistiBanner(null), 1600);
    return () => window.clearTimeout(timer);
  }, [pistiBanner]);

  const seatLabel = (s: number) =>
    practiceMode ? `${s + 1}. Oyuncu (Pratik)` : seatNames[s] ?? `Koltuk ${s + 1}`;

  // Order opponents cleanly starting with next turn seat (excluding mySeat)
  const opponentSeats = useMemo(() => {
    if (state.mySeat === null) return state.activeSeats;
    const idx = state.activeSeats.indexOf(state.mySeat);
    if (idx === -1) return state.activeSeats;
    const ordered: number[] = [];
    for (let offset = 1; offset < state.activeSeats.length; offset++) {
      ordered.push(state.activeSeats[(idx + offset) % state.activeSeats.length]);
    }
    return ordered;
  }, [state.activeSeats, state.mySeat]);

  // 4-player compass layout: one opponent on Left, one Across (Top / partner in 2v2), one on Right
  const compassSeats = useMemo(() => {
    if (state.activeSeats.length !== 4) return null;
    if (state.mySeat !== null && opponentSeats.length === 3) {
      return {
        right: opponentSeats[0],
        top: opponentSeats[1],
        left: opponentSeats[2],
        bottomSpectator: null as number | null,
      };
    }
    // Spectator view for 4-player table: place all 4 seats on N/E/S/W sides
    return {
      bottomSpectator: state.activeSeats[0],
      right: state.activeSeats[1],
      top: state.activeSeats[2],
      left: state.activeSeats[3],
    };
  }, [state.activeSeats, state.mySeat, opponentSeats]);

  const handlePlayCard = (cardId: string) => {
    if (!isMyTurn) return;
    onAction({ kind: 'play', cardId });
  };

  const handleNextRound = () => {
    sound.playTurnChime();
    onAction({ kind: 'next_round' });
  };

  // Up to last 3 visible center cards to create an authentic layered stack
  const visibleStack = state.centerVisibleCards.slice(-3);
  const shownHiddenBacks = Math.min(state.hiddenCenterCount, 3);

  return (
    <div className="flex flex-col justify-between gap-2.5 mland:gap-1 w-full h-full max-w-4xl mland:max-w-full mx-auto px-2 py-1 mland:px-0 mland:py-0">
      {/* Top Score & Match Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 mland:px-2.5 mland:py-1 rounded-xl bg-[#18110c]/95 border border-amber-200/12 text-xs mland:text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 mland:gap-x-2 gap-y-0.5">
          {state.teamScores ? (
            <>
              <span className="text-amber-200 font-semibold font-mono-num">
                Takım 1 ({seatLabel(state.activeSeats[0])} &amp; {seatLabel(state.activeSeats[2])}):{' '}
                <strong className="text-amber-300">{state.teamScores[0]}</strong>
              </span>
              <span className="text-amber-200/30">·</span>
              <span className="text-amber-200 font-semibold font-mono-num">
                Takım 2 ({seatLabel(state.activeSeats[1])} &amp; {seatLabel(state.activeSeats[3])}):{' '}
                <strong className="text-amber-300">{state.teamScores[1]}</strong>
              </span>
            </>
          ) : (
            state.activeSeats.map((s) => {
              const isTurn = state.phase === 'playing' && state.turnSeat === s;
              const pistiCnt = state.pistiCounts[s] ?? 0;
              return (
                <div
                  key={s}
                  className={`flex items-center gap-1.5 ${
                    isTurn ? 'text-amber-300 font-semibold' : 'text-amber-100/75'
                  }`}
                >
                  <span>{seatLabel(s)}</span>
                  <span className="font-mono-num text-amber-200">
                    {state.matchScores[s] ?? 0}p
                  </span>
                  <span className="font-mono-num text-amber-200/50">
                    ({state.capturedCounts[s] ?? 0} kart
                    {pistiCnt > 0 ? ` · ${pistiCnt} pişti` : ''})
                  </span>
                </div>
              );
            })
          )}
        </div>

        <div className="text-amber-200/65 font-mono-num whitespace-nowrap">
          El {state.roundNumber} · Hedef {state.options.targetScore}
        </div>
      </div>

      {/* Main Felt Card Arena */}
      <div
        className={`relative flex-1 min-h-[260px] mland:min-h-0 rounded-2xl mland:rounded-xl border-2 border-[#6a4024] shadow-2xl flex flex-col justify-between bg-[#10472f] ${
          compassSeats ? 'px-2 py-2.5 sm:p-4 mland:p-1.5' : 'p-3 sm:p-4 mland:p-1.5'
        }`}
      >
        <div className="absolute inset-0 rounded-[inherit] overflow-hidden pointer-events-none">
          <img
            src="/src/assets/images/felt_table_texture_1795690137339.jpg"
            alt="Pişti çuha kart masası"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover scale-125 opacity-60 pointer-events-none"
          />
          <div className="absolute inset-0 bg-[#0d3b27]/45 pointer-events-none" />
        </div>

        {/* Helper renderers for horizontal (Top/Bottom) and side (Left/Right) seats */}
        {(() => {
          const renderHorizontalSeat = (s: number, showPartnerTag = false) => {
            const count = state.handCounts[s] ?? 0;
            const isTurn = state.phase === 'playing' && state.turnSeat === s;
            const isSweepingHere = captureAnim?.stage === 'sweep' && captureAnim.seat === s;
            return (
              <div
                key={s}
                ref={(el) => {
                  seatCardRefs.current[s] = el;
                }}
                className={`flex flex-col mland:flex-row items-center gap-1.5 mland:gap-2 px-3 py-1.5 mland:px-2 mland:py-0.5 rounded-xl border transition-all ${
                  isSweepingHere
                    ? 'bg-amber-900/70 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.4)] scale-105'
                    : isTurn
                    ? 'bg-[#1a110b]/85 border-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                    : 'bg-[#0a2a1c]/65 border-emerald-200/12'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] mland:text-[10px]">
                  <span className={isTurn ? 'text-amber-300 font-semibold' : 'text-amber-100/80'}>
                    {seatLabel(s)}
                  </span>
                  {showPartnerTag && state.teamScores && (
                    <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 border border-emerald-300/35 text-[9px] font-bold text-emerald-200">
                      Eş
                    </span>
                  )}
                  <span className="text-amber-200/50 font-mono-num">
                    · {state.capturedCounts[s] ?? 0}
                  </span>
                </div>
                <div className="flex items-center -space-x-3 mland:-space-x-2 h-13 mland:h-8">
                  {count > 0 ? (
                    Array.from({ length: count }).map((_, i) => <CardBack key={i} compact />)
                  ) : (
                    <span className="text-[10px] text-emerald-100/45 px-2">Boş</span>
                  )}
                </div>
              </div>
            );
          };

          const renderSideSeat = (s: number, side: 'left' | 'right') => {
            const count = state.handCounts[s] ?? 0;
            const isTurn = state.phase === 'playing' && state.turnSeat === s;
            const isSweepingHere = captureAnim?.stage === 'sweep' && captureAnim.seat === s;
            return (
              <div
                key={s}
                ref={(el) => {
                  seatCardRefs.current[s] = el;
                }}
                className={`flex flex-col items-center gap-1.5 mland:gap-1 px-1.5 py-2 sm:px-2.5 sm:py-2.5 mland:px-1.5 mland:py-1 rounded-xl border transition-all shrink-0 w-[64px] sm:w-[110px] mland:w-[88px] ${
                  isSweepingHere
                    ? 'bg-amber-900/70 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.4)] scale-105'
                    : isTurn
                    ? 'bg-[#1a110b]/85 border-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                    : 'bg-[#0a2a1c]/65 border-emerald-200/12'
                }`}
              >
                <div className="flex flex-col items-center text-center leading-tight w-full">
                  <span
                    className={`text-[10px] sm:text-[11px] mland:text-[10px] truncate max-w-full ${
                      isTurn ? 'text-amber-300 font-semibold' : 'text-amber-100/85'
                    }`}
                    title={seatLabel(s)}
                  >
                    {seatLabel(s)}
                  </span>
                  <span className="text-[9px] sm:text-[10px] mland:text-[9px] text-amber-200/55 font-mono-num">
                    {state.capturedCounts[s] ?? 0} kart
                  </span>
                </div>
                <div
                  className={`flex flex-col items-center -space-y-3.5 sm:-space-y-4.5 mland:-space-y-2.5 min-h-[44px] sm:min-h-[64px] mland:min-h-[34px] justify-center ${
                    side === 'left' ? '-rotate-3' : 'rotate-3'
                  }`}
                >
                  {count > 0 ? (
                    Array.from({ length: count }).map((_, i) => <SideCardBack key={i} />)
                  ) : (
                    <span className="text-[10px] text-emerald-100/45 py-1">Boş</span>
                  )}
                </div>
              </div>
            );
          };

          const centerArea = (
            <div className="relative flex-1 flex flex-col items-center justify-center min-w-0">
              <div
                className={`flex items-center justify-center ${
                  compassSeats
                    ? 'gap-2.5 sm:gap-12 mland:gap-6'
                    : 'gap-8 sm:gap-14 mland:gap-8'
                }`}
              >
                {/* Remaining Deck Stack */}
                <div className="flex flex-col items-center gap-1.5 mland:gap-0.5">
                  <div className="relative w-[74px] h-[106px] sm:w-[88px] sm:h-[126px] mland:w-[54px] mland:h-[76px] flex items-center justify-center">
                    {state.deckCount > 0 ? (
                      <>
                        {state.deckCount > 12 && (
                          <div className="absolute translate-x-1.5 translate-y-1.5 opacity-60">
                            <CardBack />
                          </div>
                        )}
                        {state.deckCount > 4 && (
                          <div className="absolute translate-x-0.5 translate-y-0.5 opacity-85">
                            <CardBack />
                          </div>
                        )}
                        <div className="relative">
                          <CardBack />
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-full rounded-xl border-2 border-dashed border-emerald-200/20 flex items-center justify-center text-[11px] mland:text-[10px] text-emerald-100/45 text-center px-2">
                        Son El
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] mland:text-[10px] font-mono-num text-emerald-100/75">
                    Deste: {state.deckCount}
                  </span>
                </div>

                {/* Center Discard Pile */}
                <div className="flex flex-col items-center gap-1.5 mland:gap-0.5">
                  <div
                    ref={centerPileRef}
                    className={`relative flex items-center justify-center ${
                      compassSeats
                        ? 'w-[80px] h-[112px] sm:w-[112px] sm:h-[138px] mland:w-[70px] mland:h-[80px]'
                        : 'w-[96px] h-[118px] sm:w-[112px] sm:h-[138px] mland:w-[70px] mland:h-[80px]'
                    }`}
                  >
                    {captureAnim ? (
                      <>
                        {/* Empty outline stays beneath while the captured bundle lifts & sweeps away */}
                        <div className="w-[74px] h-[106px] sm:w-[88px] sm:h-[126px] mland:w-[54px] mland:h-[76px] rounded-xl border-2 border-dashed border-amber-200/20 bg-[#082417]/30" />

                        {/* Unified Capture Bundle: Stage 1 (played card lands on top) -> Stage 2 (all cards sweep to winner) */}
                        <motion.div
                          key={`capture-bundle-${captureAnim.seq}`}
                          initial={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 }}
                          animate={
                            captureAnim.stage === 'sweep'
                              ? {
                                  x: captureAnim.dx,
                                  y: captureAnim.dy,
                                  scale: 0.42,
                                  opacity: 0,
                                  rotate: captureAnim.dx >= 0 ? 12 : -12,
                                }
                              : { x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 }
                          }
                          transition={{
                            duration: 0.42,
                            ease: [0.34, 0, 0.22, 1],
                          }}
                          className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
                        >
                          {/* Pre-capture hidden opening backs */}
                          {Array.from({ length: captureAnim.prevHiddenCount }).map((_, i) => (
                            <div
                              key={`cap-hidden-${i}`}
                              style={{
                                transform: `translate(${(i - 1) * 4}px, ${(1 - i) * 3}px) rotate(${
                                  (i - 1) * 4
                                }deg)`,
                              }}
                              className="absolute"
                            >
                              <CardBack />
                            </div>
                          ))}

                          {/* Pre-capture visible cards underneath */}
                          {captureAnim.prevVisibleCards.map((card) => (
                            <div
                              key={`cap-prev-${card.id}`}
                              style={{ transform: `rotate(${cardRotation(card.id)}deg)` }}
                              className="absolute"
                            >
                              <CardFace card={card} />
                            </div>
                          ))}

                          {/* Winning card (Jack/Vale or matching rank) thrown clearly onto the top of the pile */}
                          <motion.div
                            key={`cap-top-${captureAnim.seq}-${captureAnim.playedCard.id}`}
                            initial={{
                              x: captureAnim.dx * 0.55,
                              y: captureAnim.dy * 0.55,
                              scale: 0.88,
                              opacity: 0.5,
                              rotate: cardRotation(captureAnim.playedCard.id) * 2,
                            }}
                            animate={{
                              x: 0,
                              y: 0,
                              scale: 1.05,
                              opacity: 1,
                              rotate: cardRotation(captureAnim.playedCard.id),
                            }}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                            className={`absolute rounded-xl ${
                              captureAnim.capturedWithJack || captureAnim.isPisti
                                ? 'ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.55)]'
                                : 'ring-2 ring-emerald-300/90 shadow-[0_0_18px_rgba(52,211,153,0.4)]'
                            }`}
                          >
                            <CardFace card={captureAnim.playedCard} />
                          </motion.div>
                        </motion.div>
                      </>
                    ) : state.centerCount === 0 ? (
                      <div className="w-[74px] h-[106px] sm:w-[88px] sm:h-[126px] mland:w-[54px] mland:h-[76px] rounded-xl border-2 border-dashed border-amber-200/25 bg-[#082417]/40 flex items-center justify-center text-xs mland:text-[10px] text-emerald-100/50 text-center px-2">
                        Orta Boş
                      </div>
                    ) : (
                      <>
                        {/* Hidden opening cards underneath */}
                        {Array.from({ length: shownHiddenBacks }).map((_, i) => (
                          <div
                            key={`hidden-${i}`}
                            style={{
                              transform: `translate(${(i - 1) * 4}px, ${(1 - i) * 3}px) rotate(${
                                (i - 1) * 4
                              }deg)`,
                            }}
                            className="absolute"
                          >
                            <CardBack />
                          </div>
                        ))}

                        {/* Visible face-up played cards */}
                        <AnimatePresence mode="popLayout">
                          {visibleStack.map((card, i) => {
                            const isTop = i === visibleStack.length - 1;
                            const rot = cardRotation(card.id);
                            const origin =
                              isTop && lastPlayOrigin?.cardId === card.id
                                ? lastPlayOrigin
                                : null;
                            return (
                              <motion.div
                                key={card.id}
                                initial={
                                  isTop
                                    ? {
                                        x: origin ? origin.dx : 0,
                                        y: origin ? origin.dy : 28,
                                        scale: 0.9,
                                        opacity: 0.7,
                                        rotate: rot * 1.6,
                                      }
                                    : false
                                }
                                animate={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: rot }}
                                exit={{ scale: 0.75, opacity: 0 }}
                                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                                className="absolute"
                              >
                                <CardFace card={card} />
                              </motion.div>
                            );
                          })}
                        </AnimatePresence>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] font-mono-num text-amber-200/85">
                    {captureAnim
                      ? captureAnim.stage === 'land'
                        ? `Ortada: ${captureAnim.totalCount} kart`
                        : `${captureAnim.totalCount} kart toplandı`
                      : `Ortada: ${state.centerCount} kart`}
                  </span>
                </div>
              </div>

              {/* Celebratory PİŞTİ! Flash Overlay */}
              <AnimatePresence>
                {pistiBanner && (
                  <motion.div
                    key={pistiBanner.key}
                    initial={{ scale: 0.65, opacity: 0, y: 12 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 1.15, opacity: 0, y: -14 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-[#180f0a] font-display font-extrabold text-xl sm:text-2xl shadow-2xl border-2 border-amber-100 whitespace-nowrap"
                  >
                    <Sparkles className="w-5 h-5" />
                    {pistiBanner.label}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );

          if (compassSeats) {
            return (
              <>
                {/* Top (Across) Opponent */}
                <div className="relative z-10 flex items-center justify-center">
                  {renderHorizontalSeat(compassSeats.top, state.mySeat !== null)}
                </div>

                {/* Middle Row: Left Opponent — Center Deck & Pile — Right Opponent */}
                <div className="relative z-10 flex-1 flex items-center justify-between gap-1.5 sm:gap-4 mland:gap-2 py-2 mland:py-0.5 min-h-0">
                  {renderSideSeat(compassSeats.left, 'left')}
                  {centerArea}
                  {renderSideSeat(compassSeats.right, 'right')}
                </div>

                {/* Bottom Seat inside felt only for Spectators */}
                {compassSeats.bottomSpectator !== null && (
                  <div className="relative z-10 flex items-center justify-center pb-1">
                    {renderHorizontalSeat(compassSeats.bottomSpectator)}
                  </div>
                )}
              </>
            );
          }

          return (
            <>
              {/* 2–3 Player Opponent Hands Row */}
              <div className="relative z-10 flex flex-wrap items-center justify-center gap-4 sm:gap-8 mland:gap-2">
                {opponentSeats.map((s) => renderHorizontalSeat(s))}
              </div>

              {/* Center Deck + Discard Pile */}
              <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-3 mland:py-0.5">
                {centerArea}
              </div>
            </>
          );
        })()}

        {/* Live Notice Footer inside Felt */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs mland:text-[11px] text-emerald-50/90 pt-1.5 mland:pt-0.5 border-t border-emerald-200/12">
          <span className="font-medium truncate">{state.notice}</span>
          <span className="mland:hidden text-emerald-200/65 text-[11px]">
            A=1 · J=1 · Sinek 2=2 · Karo 10=3 · Pişti=10 · Vale Pişti=20 · Fazla Kart=3
          </span>
        </div>
      </div>

      {/* Local Player's Hand */}
      <div
        ref={myHandRef}
        className={`rounded-xl bg-[#1f130c]/95 border px-3 py-2.5 mland:px-2.5 mland:py-1 shadow-2xl transition-colors ${
          captureAnim?.stage === 'sweep' && captureAnim.seat === state.mySeat
            ? 'border-amber-300/75 shadow-[0_0_20px_rgba(251,191,36,0.28)]'
            : 'border-amber-200/15'
        }`}
      >
        <div className="flex items-center justify-between text-xs mland:text-[11px] mb-2 mland:mb-1 px-1">
          <span className={isMyTurn ? 'text-emerald-400 font-semibold' : 'text-amber-100/70'}>
            {state.mySeat !== null ? seatLabel(state.mySeat) : 'İzleyici'}
            {isMyTurn ? ' · Hamle Sırası Sende — Bir kart seç' : ''}
          </span>
          {state.mySeat !== null && (
            <span className="font-mono-num text-amber-200/65">
              Toplanan: {state.capturedCounts[state.mySeat] ?? 0} kart
              {(state.pistiCounts[state.mySeat] ?? 0) > 0
                ? ` · ${state.pistiCounts[state.mySeat]} pişti`
                : ''}
            </span>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 sm:gap-3.5 mland:gap-2.5 min-h-[112px] sm:min-h-[132px] mland:min-h-[84px]">
          {state.myHand.length === 0 ? (
            <span className="text-xs text-amber-200/45">Elde kart kalmadı</span>
          ) : (
            state.myHand.map((card) => (
              <CardFace
                key={card.id}
                card={card}
                size="lg"
                interactive={isMyTurn}
                disabled={!isMyTurn}
                onClick={() => handlePlayCard(card.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* Elevated Front-Layer Round / Match Summary Modal */}
      {!captureAnim && (state.phase === 'round_finished' || state.phase === 'match_finished') && (
        <div className="fixed inset-x-0 bottom-0 top-[52px] mland:top-[40px] z-50 flex items-center justify-center p-4 mland:p-2 bg-[#100906]/82 overflow-y-auto cafe-scroll">
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg mland:max-h-full mland:overflow-y-auto cafe-scroll rounded-2xl bg-[#1c120c] border border-amber-300/35 p-5 sm:p-6 mland:p-3.5 text-center space-y-4 mland:space-y-2 shadow-2xl"
          >
            <div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-amber-200">
                {state.phase === 'match_finished'
                  ? state.winnerTeam !== null
                    ? `Takım ${state.winnerTeam + 1} Maçı Kazandı!`
                    : state.winnerSeat !== null
                    ? `${seatLabel(state.winnerSeat)} Maçı Kazandı!`
                    : 'Maç Tamamlandı'
                  : `El ${state.roundNumber} Özeti`}
              </div>
              {/* Single-line visual scoring legend */}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-amber-100/75">
                <span className="inline-flex items-center gap-1">
                  <MiniCardIcon rank="2" suit="clubs" /> 2p
                </span>
                <span className="text-amber-200/35">+</span>
                <span className="inline-flex items-center gap-1">
                  <MiniCardIcon rank="10" suit="diamonds" /> 3p
                </span>
                <span className="text-amber-200/35">+</span>
                <span className="inline-flex items-center gap-1">
                  <MiniCardIcon rank="A" suit="spades" /> 1p
                </span>
                <span className="text-amber-200/35">+</span>
                <span className="inline-flex items-center gap-1">
                  <MiniCardIcon rank="J" suit="hearts" /> 1p
                </span>
                <span className="text-amber-200/35">+</span>
                <span>Pişti 10p</span>
                <span className="text-amber-200/35">+</span>
                <span>Fazla Kart 3p</span>
              </div>
            </div>

            {state.teamScores && state.lastRoundSummary?.teamRoundTotals && (
              <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
                <div className="p-2.5 rounded-xl bg-[#27180f] border border-amber-300/20">
                  <div className="font-sans text-amber-200/70">Takım 1</div>
                  <div className="text-base font-bold text-amber-300 mt-0.5">
                    {state.teamScores[0]} puan{' '}
                    <span className="text-xs text-emerald-300">
                      (+{state.lastRoundSummary.teamRoundTotals[0]})
                    </span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#27180f] border border-amber-300/20">
                  <div className="font-sans text-amber-200/70">Takım 2</div>
                  <div className="text-base font-bold text-amber-300 mt-0.5">
                    {state.teamScores[1]} puan{' '}
                    <span className="text-xs text-emerald-300">
                      (+{state.lastRoundSummary.teamRoundTotals[1]})
                    </span>
                  </div>
                </div>
              </div>
            )}

            {state.lastRoundSummary && (
              <div className="space-y-2 text-xs">
                {state.lastRoundSummary.seats.map((b) => {
                  const parts: React.ReactNode[] = [];
                  if (b.hasClubs2) {
                    parts.push(
                      <span key="c2" className="inline-flex items-center gap-1 whitespace-nowrap">
                        <MiniCardIcon rank="2" suit="clubs" />
                        <span className="font-mono-num text-amber-100">2p</span>
                      </span>
                    );
                  }
                  if (b.hasDiamonds10) {
                    parts.push(
                      <span key="d10" className="inline-flex items-center gap-1 whitespace-nowrap">
                        <MiniCardIcon rank="10" suit="diamonds" />
                        <span className="font-mono-num text-amber-100">3p</span>
                      </span>
                    );
                  }
                  if (b.jackCount > 0) {
                    parts.push(
                      <span key="j" className="inline-flex items-center gap-1 whitespace-nowrap">
                        <MiniCardIcon rank="J" suit="hearts" />
                        <span className="font-mono-num text-amber-100">
                          {b.jackCount > 1 ? `×${b.jackCount} (${b.jackCount}p)` : '1p'}
                        </span>
                      </span>
                    );
                  }
                  if (b.aceCount > 0) {
                    parts.push(
                      <span key="a" className="inline-flex items-center gap-1 whitespace-nowrap">
                        <MiniCardIcon rank="A" suit="spades" />
                        <span className="font-mono-num text-amber-100">
                          {b.aceCount > 1 ? `×${b.aceCount} (${b.aceCount}p)` : '1p'}
                        </span>
                      </span>
                    );
                  }
                  if (b.pistiCount > 0) {
                    parts.push(
                      <span
                        key="pisti"
                        className="inline-flex items-center gap-1 font-mono-num text-amber-300 font-semibold whitespace-nowrap"
                      >
                        Pişti{b.pistiCount > 1 ? ` ×${b.pistiCount}` : ''} ({b.pistiPoints}p)
                      </span>
                    );
                  }
                  if (b.majorityBonus > 0) {
                    parts.push(
                      <span
                        key="maj"
                        className="inline-flex items-center font-mono-num text-sky-300 font-semibold whitespace-nowrap"
                      >
                        Kart Fazlası 3p
                      </span>
                    );
                  }

                  return (
                    <div
                      key={b.seat}
                      className="px-3.5 py-2.5 rounded-xl bg-[#26170e] border border-amber-200/15 text-left space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-sm text-[#fbf2e4] truncate">
                            {seatLabel(b.seat)}
                          </span>
                          <span className="text-[11px] font-mono-num text-amber-200/55 shrink-0">
                            ({b.capturedCards} kart)
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono-num shrink-0">
                          <span className="text-emerald-300 font-bold">+{b.roundTotal}p</span>
                          <span className="text-amber-200/40">·</span>
                          <span className="text-amber-200 font-bold">
                            Toplam {state.matchScores[b.seat] ?? 0}
                          </span>
                        </div>
                      </div>

                      {/* Single-line equation with mini card graphics */}
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-amber-100/85 pt-1 border-t border-amber-200/10">
                        {parts.length === 0 ? (
                          <span className="text-amber-200/45">Bu elde puan kartı yok (0p)</span>
                        ) : (
                          parts.map((part, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1.5">
                              {idx > 0 && <span className="text-amber-200/40 font-bold">+</span>}
                              {part}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-1 flex justify-center">
              {state.phase === 'match_finished' ? (
                <button
                  type="button"
                  onClick={onRematch}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm transition-colors shadow-lg"
                >
                  <RotateCcw className="w-4 h-4" />
                  Yeni Maç Başlat
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm transition-colors shadow-lg"
                >
                  Sonraki Eli Dağıt
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
