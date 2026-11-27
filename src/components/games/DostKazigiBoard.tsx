import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, Flame, RotateCcw, Target, X } from 'lucide-react';
import type { CardSuit, PlayingCard } from '../../shared/pisti';
import {
  getDostKazigiCardPoints,
  type DostKazigiClientState,
} from '../../shared/dostKazigi';
import { sound } from '../../game/sound';

interface DostKazigiBoardProps {
  state: DostKazigiClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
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

function MiniCardTag({
  rank,
  accent,
}: {
  rank: string;
  accent?: 'danger' | 'warn' | 'neutral';
}) {
  const color =
    accent === 'danger'
      ? 'text-[#b91c1c] border-red-400/70'
      : accent === 'warn'
      ? 'text-[#b45309] border-amber-400/70'
      : 'text-[#1c1917] border-[#d6c3a3]';
  return (
    <span
      className={`inline-flex items-center justify-center px-1.5 h-6 min-w-[24px] rounded border bg-gradient-to-b from-[#fffdf8] to-[#ede0c7] font-mono-num text-[11px] font-extrabold leading-none shadow-xs align-middle ${color}`}
    >
      {rank}
    </span>
  );
}

function CardBack({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`relative rounded-xl border border-amber-200/40 bg-gradient-to-br from-[#7c1d24] via-[#5c1219] to-[#3f0c11] shadow-md select-none overflow-hidden ${
        compact
          ? 'w-7 h-10 mland:w-5 mland:h-7 rounded-md'
          : 'w-[62px] h-[90px] sm:w-[74px] sm:h-[108px] mland:w-[46px] mland:h-[66px] mland:rounded-lg'
      }`}
    >
      <div
        className={`absolute rounded-lg border border-amber-300/35 flex items-center justify-center ${
          compact ? 'inset-0.5 rounded-sm' : 'inset-1 mland:inset-0.5 mland:rounded-md'
        }`}
      >
        <div
          className={`border border-amber-300/25 rotate-45 ${
            compact ? 'w-2.5 h-2.5 mland:w-1.5 mland:h-1.5' : 'w-7 h-7 mland:w-4 mland:h-4'
          }`}
        />
      </div>
    </div>
  );
}

function CardFace({
  card,
  interactive,
  disabled,
  highlighted,
  selected,
  onClick,
  size = 'md',
}: {
  card: PlayingCard;
  interactive?: boolean;
  disabled?: boolean;
  highlighted?: boolean;
  selected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
}) {
  const red = IS_RED_SUIT[card.suit];
  const sym = SUIT_SYMBOL[card.suit];
  const colorClass = red ? 'text-[#c41e3a]' : 'text-[#1c1917]';
  const isThree = card.rank === '3';
  const isJack = card.rank === 'J';

  const sizeClass =
    size === 'sm'
      ? 'w-[46px] h-[66px] sm:w-[52px] sm:h-[74px] mland:w-[34px] mland:h-[48px] p-1 mland:p-0.5 rounded-lg mland:rounded-md'
      : size === 'lg'
      ? 'w-[70px] h-[102px] sm:w-[84px] sm:h-[122px] mland:w-[54px] mland:h-[76px] p-1.5 sm:p-2 mland:p-1 rounded-xl mland:rounded-lg'
      : 'w-[58px] h-[84px] sm:w-[68px] sm:h-[98px] mland:w-[46px] mland:h-[66px] p-1.5 mland:p-1 rounded-xl mland:rounded-lg';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !interactive}
      className={`relative flex flex-col justify-between border bg-gradient-to-b from-[#fffdf8] via-[#faf4e8] to-[#eee0c6] shadow-lg select-none transition-transform duration-150 ${sizeClass} ${
        selected
          ? '-translate-y-4 mland:-translate-y-2 ring-2 ring-amber-300 border-amber-400 shadow-2xl'
          : highlighted
          ? 'border-amber-400 ring-2 ring-amber-400/70'
          : isThree
          ? 'border-red-400/80'
          : 'border-[#d6c3a3]'
      } ${
        interactive && !disabled
          ? 'cursor-pointer hover:-translate-y-2.5 mland:hover:-translate-y-1.5 hover:shadow-2xl hover:border-amber-400 active:translate-y-0'
          : 'cursor-default'
      }`}
    >
      {/* Top-left rank & suit */}
      <div className={`flex flex-col items-center leading-none self-start ${colorClass}`}>
        <span
          className={`font-mono-num font-bold ${
            size === 'sm' ? 'text-xs mland:text-[10px]' : 'text-sm sm:text-base mland:text-xs'
          }`}
        >
          {card.rank}
        </span>
        <span className={size === 'sm' ? 'text-[10px] mland:text-[9px] -mt-0.5' : 'text-xs mland:text-[10px] -mt-0.5'}>
          {sym}
        </span>
      </div>

      {/* Center pip */}
      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass}`}
      >
        <span
          className={
            size === 'sm'
              ? 'text-lg mland:text-sm font-bold'
              : card.rank === 'J' || card.rank === 'Q' || card.rank === 'K' || card.rank === 'A'
              ? 'text-2xl sm:text-3xl mland:text-lg font-bold'
              : 'text-xl sm:text-2xl mland:text-base'
          }
        >
          {sym}
        </span>
      </div>

      {/* Penalty point subtle corner hint for high-penalty cards (3 = 30p, J = 20p) */}
      {size !== 'sm' && (isThree || isJack) && (
        <span
          className={`absolute top-1 right-1 mland:top-0.5 mland:right-0.5 font-mono-num text-[9px] mland:text-[8px] font-extrabold leading-none px-1 py-0.5 mland:px-0.5 rounded ${
            isThree
              ? 'bg-red-700 text-amber-50'
              : 'bg-amber-700 text-amber-50'
          }`}
        >
          {isThree ? '30p' : '20p'}
        </span>
      )}

      {/* Bottom-right inverted rank & suit */}
      {size !== 'sm' && (
        <div
          className={`flex flex-col items-center leading-none self-end rotate-180 ${colorClass}`}
        >
          <span className="font-mono-num font-bold text-xs sm:text-sm mland:text-[10px]">{card.rank}</span>
          <span className="text-[10px] mland:text-[9px] -mt-0.5">{sym}</span>
        </div>
      )}
    </button>
  );
}

export function DostKazigiBoard({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: DostKazigiBoardProps) {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [kazikBanner, setKazikBanner] = useState<{
    id: number;
    title: string;
    detail: string;
    severe: boolean;
  } | null>(null);
  const lastSeqRef = useRef<number>(0);

  const seatLabel = (s: number) =>
    practiceMode ? `${s + 1}. Oyuncu (Pratik)` : seatNames[s] ?? `Oyuncu ${s + 1}`;

  const isMyTurn =
    state.phase === 'playing' &&
    (practiceMode || (state.mySeat !== null && state.mySeat === state.turnSeat));

  const viewerSeat = state.mySeat ?? state.activeSeats[0] ?? 0;

  const opponents = useMemo(
    () => state.activeSeats.filter((s) => s !== viewerSeat),
    [state.activeSeats, viewerSeat]
  );

  // Clear pending card selection whenever hand/turn changes
  useEffect(() => {
    setSelectedCardId((prev) =>
      prev && state.myHand.some((c) => c.id === prev) ? prev : null
    );
  }, [state.myHand, state.turnSeat, state.phase]);

  // Sound + animated Kazık banner on new events
  useEffect(() => {
    const ev = state.lastEvent;
    if (!ev || ev.seq === lastSeqRef.current) return;
    lastSeqRef.current = ev.seq;

    if (ev.type === 'kazik' && ev.targetSeat !== undefined) {
      const pts = ev.addedPoints ?? 0;
      const severe = pts >= 30;
      if (severe) sound.playVictory();
      else sound.playWoodTap(420, 0.14);

      setKazikBanner({
        id: ev.seq,
        title: ev.card?.rank === '3'
          ? `ÜÇLÜ KAZIK! +${pts}p`
          : ev.viaOpponentTop
          ? `ÜSTÜNE YÜKLEDİ! +${pts}p`
          : `KAZIK ATILDI! +${pts}p`,
        detail: `${seatLabel(ev.actorSeat)} → ${seatLabel(ev.targetSeat)}`,
        severe,
      });
    } else if (ev.type === 'drop') {
      sound.playWoodTap(260, 0.08);
    }
  }, [state.lastEvent]);

  // Dedicated independent auto-dismiss timer so banner never freezes on screen
  useEffect(() => {
    if (!kazikBanner) return;
    const timer = window.setTimeout(() => setKazikBanner(null), 1650);
    return () => window.clearTimeout(timer);
  }, [kazikBanner]);

  // Compute valid target opponents for any card in hand
  const getValidTargetsForCard = (card: PlayingCard): number[] => {
    const hasCenterMatch = state.centerCards.some((c) => c.rank === card.rank);
    if (hasCenterMatch) return opponents;
    return opponents.filter((opp) => state.penaltyTopCards[opp]?.rank === card.rank);
  };

  const selectedCard = useMemo(
    () => state.myHand.find((c) => c.id === selectedCardId) ?? null,
    [state.myHand, selectedCardId]
  );

  const selectedValidTargets = useMemo(
    () => (selectedCard ? getValidTargetsForCard(selectedCard) : []),
    [selectedCard, state.centerCards, state.penaltyTopCards, opponents]
  );

  const handRanks = useMemo(
    () => new Set(state.myHand.map((c) => c.rank)),
    [state.myHand]
  );

  const handleCardClick = (card: PlayingCard) => {
    if (!isMyTurn) return;
    const targets = getValidTargetsForCard(card);

    // No match -> drop directly onto center
    if (targets.length === 0) {
      sound.playWoodTap(260, 0.08);
      setSelectedCardId(null);
      onAction({ kind: 'play', cardId: card.id });
      return;
    }

    // Only 1 valid opponent target -> slam the Kazık in 1 click!
    if (targets.length === 1) {
      sound.playWoodTap(440, 0.12);
      setSelectedCardId(null);
      onAction({ kind: 'play', cardId: card.id, targetSeat: targets[0] });
      return;
    }

    // 2+ opponents -> select card so player picks which friend gets the Kazık
    sound.playWoodTap(380, 0.06);
    setSelectedCardId((prev) => (prev === card.id ? null : card.id));
  };

  const handleTargetOpponent = (targetSeat: number) => {
    if (!isMyTurn || !selectedCard) return;
    if (!selectedValidTargets.includes(targetSeat)) return;
    sound.playWoodTap(460, 0.14);
    onAction({ kind: 'play', cardId: selectedCard.id, targetSeat });
    setSelectedCardId(null);
  };

  const myTopPenalty = state.penaltyTopCards[viewerSeat] ?? null;
  const myPenaltyCount = state.penaltyCounts[viewerSeat] ?? 0;
  const myLivePenalty = state.penaltyPointsLive[viewerSeat] ?? 0;

  return (
    <div className="flex flex-col justify-between gap-2 mland:gap-1 w-full h-full max-w-4xl mland:max-w-full mx-auto px-2 py-1 mland:px-0 mland:py-0">
      {/* Top Scoreboard & Round Strip (Zero-pill clean inline layout) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:px-2.5 mland:py-1 rounded-xl bg-[#18110c]/95 border border-amber-200/12 text-xs mland:text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 mland:gap-x-2 gap-y-0.5">
          <span className="font-mono-num font-bold text-amber-300">
            El {state.round}/{state.options.totalRounds}
          </span>
          <span className="text-amber-200/30">·</span>
          {state.activeSeats.map((s) => {
            const isTurn = state.turnSeat === s && state.phase === 'playing';
            return (
              <span
                key={s}
                className={`font-mono-num ${
                  isTurn ? 'text-amber-300 font-bold' : 'text-amber-100/75'
                }`}
              >
                {seatLabel(s)}: {state.scores[s] ?? 0}p
                {(state.penaltyPointsLive[s] ?? 0) > 0 && state.phase === 'playing' && (
                  <span className="text-red-300/90"> (+{state.penaltyPointsLive[s]})</span>
                )}
              </span>
            );
          })}
        </div>
        <div className="mland:hidden text-[11px] text-amber-200/60">
          3&apos;lü 30p · J 20p · A/K/Q 10p · En az ceza kazanır
        </div>
      </div>

      {/* Main Emerald Card Table Felt */}
      <div className="relative flex-1 min-h-[290px] mland:min-h-0 rounded-2xl mland:rounded-xl border-2 border-[#6a4024] overflow-hidden shadow-2xl flex flex-col justify-between p-3 sm:p-4 mland:p-1.5 bg-[#10472f]">
        <img
          src="/src/assets/images/felt_table_texture_1795690137339.jpg"
          alt="Dost Kazığı çuha masa yüzeyi"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-125 opacity-60 pointer-events-none"
        />
        <div className="absolute inset-0 bg-[#0c3925]/45 pointer-events-none" />

        {/* Floating Kazık Banner */}
        <AnimatePresence>
          {kazikBanner && (
            <motion.div
              key={kazikBanner.id}
              initial={{ opacity: 0, scale: 0.78, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -14 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-0.5 px-5 py-2.5 rounded-xl bg-[#1a0d0a]/95 border-2 border-red-400/80 shadow-2xl text-center"
            >
              <div
                className={`flex items-center gap-1.5 font-display text-lg sm:text-xl font-bold whitespace-nowrap ${
                  kazikBanner.severe ? 'text-red-300' : 'text-amber-300'
                }`}
              >
                <Flame className="w-5 h-5" />
                {kazikBanner.title}
              </div>
              <span className="text-xs text-amber-100/85 whitespace-nowrap">
                {kazikBanner.detail}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Opponents Row (with exposed Top Penalty Cards & clickable Kazık targets) */}
        <div className="relative z-10 flex flex-wrap items-start justify-center gap-3 sm:gap-5 mland:gap-2">
          {opponents.map((oppSeat) => {
            const isOppTurn = state.turnSeat === oppSeat && state.phase === 'playing';
            const topCard = state.penaltyTopCards[oppSeat];
            const pileCount = state.penaltyCounts[oppSeat] ?? 0;
            const livePts = state.penaltyPointsLive[oppSeat] ?? 0;
            const canHitThisOpp = selectedValidTargets.includes(oppSeat);
            const matchesAnyHand =
              isMyTurn && topCard !== null && handRanks.has(topCard.rank);

            return (
              <div
                key={oppSeat}
                onClick={() => canHitThisOpp && handleTargetOpponent(oppSeat)}
                className={`flex items-center gap-2.5 mland:gap-1.5 px-3 py-2 mland:px-2 mland:py-1 rounded-xl border transition-all ${
                  canHitThisOpp
                    ? 'bg-red-950/75 border-red-400 ring-2 ring-red-400/80 cursor-pointer hover:scale-105 shadow-xl'
                    : isOppTurn
                    ? 'bg-[#123d28]/85 border-amber-300/60'
                    : 'bg-[#09291b]/70 border-emerald-200/15'
                }`}
              >
                <div className="flex flex-col items-start gap-1 mland:gap-0.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-xs mland:text-[11px] font-semibold whitespace-nowrap ${
                        isOppTurn ? 'text-amber-300' : 'text-emerald-50/90'
                      }`}
                    >
                      {seatLabel(oppSeat)}
                    </span>
                    {canHitThisOpp && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-red-200">
                        <Target className="w-3 h-3" />
                        Kazık At!
                      </span>
                    )}
                  </div>

                  {/* Opponent hand backs */}
                  <div className="flex items-center -space-x-2 mland:-space-x-1.5">
                    {Array.from({ length: Math.min(4, state.handCounts[oppSeat] ?? 0) }).map(
                      (_, i) => (
                        <CardBack key={i} compact />
                      )
                    )}
                    {(state.handCounts[oppSeat] ?? 0) === 0 && (
                      <span className="text-[10px] text-emerald-100/45">Kart yok</span>
                    )}
                  </div>

                  <span className="text-[10px] mland:text-[9px] font-mono-num text-amber-200/75">
                    Ceza: {pileCount} · {livePts}p
                  </span>
                </div>

                {/* Exposed top card of opponent's penalty pile */}
                <div className="flex flex-col items-center gap-0.5">
                  {topCard ? (
                    <CardFace
                      card={topCard}
                      size="sm"
                      highlighted={canHitThisOpp || matchesAnyHand}
                    />
                  ) : (
                    <div className="w-[46px] h-[66px] sm:w-[52px] sm:h-[74px] mland:w-[34px] mland:h-[48px] rounded-lg mland:rounded-md border border-dashed border-emerald-200/25 bg-[#072116]/45 flex items-center justify-center text-[9px] mland:text-[8px] text-emerald-100/40 text-center px-1">
                      Boş
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Felt: Draw Deck + Open Center Cards */}
        <div className="relative z-10 flex items-center justify-center gap-4 sm:gap-7 mland:gap-3 my-2 mland:my-0.5">
          {/* Draw Deck */}
          <div className="flex flex-col items-center gap-1 mland:gap-0.5 shrink-0">
            <div className="relative">
              {state.deckCount > 0 ? (
                <CardBack />
              ) : (
                <div className="w-[62px] h-[90px] sm:w-[74px] sm:h-[108px] mland:w-[46px] mland:h-[66px] rounded-xl mland:rounded-lg border-2 border-dashed border-emerald-200/20 flex items-center justify-center text-[10px] text-emerald-100/40">
                  Bitti
                </div>
              )}
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 mland:px-1.5 rounded bg-[#18100b] border border-amber-300/30 font-mono-num text-[11px] mland:text-[10px] font-bold text-amber-200 whitespace-nowrap">
                {state.deckCount}
              </span>
            </div>
            <span className="text-[10px] mland:hidden text-emerald-100/65 mt-1">Deste</span>
          </div>

          {/* Open Center Cards */}
          <div className="flex-1 flex flex-col items-center gap-1.5 mland:gap-0.5 min-w-0">
            {state.centerCards.length === 0 ? (
              <div className="h-[90px] sm:h-[108px] mland:h-[66px] px-5 rounded-xl border-2 border-dashed border-emerald-200/20 flex items-center justify-center text-xs mland:text-[11px] text-emerald-100/50 text-center">
                Ortada kart kalmadı — elinden bir kart bırak
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 max-w-xl">
                {state.centerCards.map((card) => {
                  const matchesSelected =
                    selectedCard !== null && selectedCard.rank === card.rank;
                  const matchesHand =
                    isMyTurn && selectedCard === null && handRanks.has(card.rank);
                  return (
                    <motion.div
                      key={card.id}
                      layout
                      initial={{ opacity: 0, scale: 0.85, y: -8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.16 }}
                    >
                      <CardFace
                        card={card}
                        size="md"
                        highlighted={matchesSelected || matchesHand}
                      />
                    </motion.div>
                  );
                })}
              </div>
            )}
            <span className="text-[11px] text-emerald-100/75 text-center">
              {selectedCard
                ? `${selectedCard.rank} ile kime kazık atacağını seç!`
                : state.notice}
            </span>
          </div>
        </div>

        {/* Inline Target Selector Bar (for 3-4 player Kazık targeting) */}
        {selectedCard && selectedValidTargets.length > 1 && isMyTurn && (
          <div className="relative z-20 mx-auto flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[#1a0f0a]/95 border border-red-400/55 shadow-xl">
            <span className="text-xs font-semibold text-amber-200">
              Kime Kazık Atacaksın?
            </span>
            {selectedValidTargets.map((opp) => (
              <button
                key={opp}
                type="button"
                onClick={() => handleTargetOpponent(opp)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Target className="w-3.5 h-3.5" />
                {seatLabel(opp)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelectedCardId(null)}
              className="p-1.5 rounded-lg bg-[#2d1c13] hover:bg-[#3f271a] text-amber-200/80"
              title="İptal"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Bottom Local Player Zone: Own Penalty Pile + Hand Cards */}
        <div className="relative z-10 flex flex-col sm:flex-row mland:flex-row items-center justify-between gap-3 mland:gap-2 pt-2 mland:pt-1 border-t border-emerald-200/15">
          {/* Local Player's Own Penalty Pile */}
          <div className="flex items-center gap-2.5 mland:gap-1.5 px-2.5 py-1.5 mland:px-2 mland:py-1 rounded-xl bg-[#09281b]/75 border border-emerald-200/15 shrink-0">
            {myTopPenalty ? (
              <CardFace card={myTopPenalty} size="sm" />
            ) : (
              <div className="w-[46px] h-[66px] mland:w-[34px] mland:h-[48px] rounded-lg mland:rounded-md border border-dashed border-emerald-200/25 bg-[#061d13]/45 flex items-center justify-center text-[9px] text-emerald-100/40 text-center px-1">
                Temiz
              </div>
            )}
            <div className="text-left">
              <div className="text-[11px] mland:text-[10px] font-semibold text-amber-200">Senin Cezan</div>
              <div className="text-xs mland:text-[11px] font-mono-num text-emerald-50/90">
                {myPenaltyCount} kart ·{' '}
                <span className={myLivePenalty > 0 ? 'text-red-300 font-bold' : 'text-emerald-300'}>
                  {myLivePenalty}p
                </span>
              </div>
              <div className="mland:hidden text-[10px] text-emerald-100/50">
                Üst kart rakiplere açık
              </div>
            </div>
          </div>

          {/* Local Player's Hand */}
          <div className="flex-1 flex flex-col items-center gap-1.5 mland:gap-0.5">
            <div className="text-[11px] mland:text-[10px] font-semibold text-amber-200/90">
              {isMyTurn
                ? `${seatLabel(viewerSeat)} — Sıra Sende`
                : `Sıra: ${seatLabel(state.turnSeat)}`}
            </div>
            <div className="flex items-center justify-center gap-2 sm:gap-3 mland:gap-2">
              {state.myHand.map((card) => {
                const targets = isMyTurn ? getValidTargetsForCard(card) : [];
                const canKazik = targets.length > 0;
                const isSelected = selectedCardId === card.id;
                const pts = getDostKazigiCardPoints(card);
                return (
                  <div key={card.id} className="flex flex-col items-center gap-1 mland:gap-0.5">
                    <CardFace
                      card={card}
                      size="lg"
                      interactive={isMyTurn}
                      disabled={!isMyTurn}
                      highlighted={canKazik && !isSelected}
                      selected={isSelected}
                      onClick={() => handleCardClick(card)}
                    />
                    <span
                      className={`text-[10px] mland:text-[9px] font-mono-num font-semibold ${
                        canKazik ? 'text-amber-300' : 'text-emerald-100/50'
                      }`}
                    >
                      {canKazik ? 'Kazık!' : `${pts}p`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Front-Layer Round Summary / Match Finished Modal */}
      {(state.phase === 'round_summary' || state.phase === 'match_finished') &&
        state.roundSummary && (
          <div className="fixed inset-x-0 bottom-0 top-[52px] mland:top-[40px] z-50 flex items-center justify-center p-4 mland:p-2 bg-[#0d0805]/80 backdrop-blur-[2px]">
            <div className="w-full max-w-2xl mland:max-h-full mland:overflow-y-auto cafe-scroll rounded-2xl bg-[#1b110b] border border-amber-300/30 p-5 sm:p-6 mland:p-3.5 shadow-2xl space-y-4 mland:space-y-2.5">
              <div className="text-center space-y-1">
                <h3 className="font-display text-2xl font-bold text-[#fbf2e4]">
                  {state.phase === 'match_finished'
                    ? state.winnerSeats.length === 1
                      ? `${seatLabel(state.winnerSeats[0])} Kazandı!`
                      : 'Berabere Bitti!'
                    : `El ${state.roundSummary.round} Özeti`}
                </h3>
                <p className="text-xs text-amber-200/70">
                  {state.phase === 'match_finished'
                    ? `${state.options.totalRounds} el sonunda en az ceza puanını toplayan kazandı.`
                    : `Toplam ${state.options.totalRounds} el üzerinden en az ceza puanı kazanır.`}
                </p>
              </div>

              <div className="space-y-2.5">
                {[...state.roundSummary.rows]
                  .sort((a, b) => a.totalPenalty - b.totalPenalty)
                  .map((row, idx) => {
                    const isLeader = idx === 0;
                    const parts: { key: string; node: React.ReactNode }[] = [];

                    if (row.threesCount > 0) {
                      parts.push({
                        key: '3s',
                        node: (
                          <span className="inline-flex items-center gap-1">
                            <MiniCardTag rank="3" accent="danger" />
                            <span className="text-red-300 font-semibold">
                              ×{row.threesCount} ({row.threesCount * 30}p)
                            </span>
                          </span>
                        ),
                      });
                    }
                    if (row.jacksCount > 0) {
                      parts.push({
                        key: 'J',
                        node: (
                          <span className="inline-flex items-center gap-1">
                            <MiniCardTag rank="J" accent="warn" />
                            <span className="text-amber-300 font-semibold">
                              ×{row.jacksCount} ({row.jacksCount * 20}p)
                            </span>
                          </span>
                        ),
                      });
                    }
                    if (row.faceAceCount > 0) {
                      parts.push({
                        key: 'AKQ',
                        node: (
                          <span className="inline-flex items-center gap-1">
                            <MiniCardTag rank="A/K/Q" />
                            <span>
                              ×{row.faceAceCount} ({row.faceAceCount * 10}p)
                            </span>
                          </span>
                        ),
                      });
                    }
                    if (row.numberPoints > 0) {
                      parts.push({
                        key: 'nums',
                        node: <span className="text-amber-100/80">Sayılar {row.numberPoints}p</span>,
                      });
                    }

                    return (
                      <div
                        key={row.seat}
                        className={`p-3 rounded-xl border ${
                          isLeader
                            ? 'bg-emerald-950/50 border-emerald-400/45'
                            : 'bg-[#120b07] border-amber-200/12'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <span className="font-semibold text-[#fbf2e4]">
                            {seatLabel(row.seat)}
                            {isLeader && (
                              <span className="ml-2 text-emerald-300 text-xs font-medium">
                                · En Az Ceza
                              </span>
                            )}
                          </span>
                          <span className="font-mono-num font-bold text-amber-200">
                            +{row.roundPenalty}p · Toplam {row.totalPenalty}p
                          </span>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-amber-100/85 font-mono-num">
                          {parts.length === 0 ? (
                            <span className="text-emerald-300">Hiç ceza almadı (0p)</span>
                          ) : (
                            parts.map((part, pi) => (
                              <span key={part.key} className="inline-flex items-center gap-1.5">
                                {pi > 0 && <span className="text-amber-200/45">+</span>}
                                {part.node}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="flex justify-center pt-1">
                {state.phase === 'match_finished' ? (
                  <button
                    type="button"
                    onClick={onRematch}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Yeni Maç Başlat
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playWoodTap(420, 0.1);
                      onAction({ kind: 'next_round' });
                    }}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    Sonraki El ({state.round + 1}/{state.options.totalRounds})
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
