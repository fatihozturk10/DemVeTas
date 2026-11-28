import { useEffect, useRef, useState } from 'react';
import { Coins, Plus, RotateCcw, Split, Trash2 } from 'lucide-react';
import type { CafePlayer } from '../../shared/types';
import { STARTING_CHIPS } from '../../shared/types';
import {
  BLACKJACK_CHIP_VALUES,
  canDoubleBlackjackHand,
  canSplitBlackjackHand,
  evaluateBlackjackHand,
  type BlackjackCard,
  type BlackjackClientState,
  type BlackjackHand,
  type BlackjackSuit,
} from '../../shared/blackjack';
import { sound } from '../../game/sound';

interface BlackjackBoardProps {
  state: BlackjackClientState;
  localPlayer: CafePlayer;
  players: Record<string, CafePlayer>;
  seatIds: (string | null)[];
  isSpectator: boolean;
  onAction: (action: Record<string, unknown>) => void;
  onRefillChips: () => void;
}

const SUIT_SYMBOL: Record<BlackjackSuit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

const CHIP_STYLE: Record<number, { bg: string; ring: string; text: string }> = {
  10: { bg: 'bg-[#1d4ed8]', ring: 'border-blue-300', text: 'text-white' },
  25: { bg: 'bg-[#15803d]', ring: 'border-emerald-300', text: 'text-white' },
  50: { bg: 'bg-[#b91c1c]', ring: 'border-red-300', text: 'text-white' },
  100: { bg: 'bg-[#18181b]', ring: 'border-amber-300', text: 'text-amber-200' },
  250: { bg: 'bg-[#6d28d9]', ring: 'border-violet-300', text: 'text-white' },
};

function PlayingCardView({ card, compact = false }: { card: BlackjackCard; compact?: boolean }) {
  const sizeCls = compact
    ? 'w-12 h-[68px] sm:w-14 sm:h-20 rounded-lg'
    : 'w-14 h-20 sm:w-[68px] sm:h-24 rounded-lg';

  if (card.hidden) {
    return (
      <div
        aria-label="Kapalı kart"
        className={`${sizeCls} relative shrink-0 bg-[#6e1620] border-2 border-[#e5c17b] shadow-[0_6px_14px_rgba(0,0,0,0.45)] flex items-center justify-center overflow-hidden select-none`}
      >
        <div
          className="absolute inset-1 rounded-[5px] border border-amber-300/45"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(229,193,123,0.16) 0, rgba(229,193,123,0.16) 4px, transparent 4px, transparent 8px)',
          }}
        />
        <span className="relative text-amber-200/85 font-display text-lg font-bold">21</span>
      </div>
    );
  }

  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const symbol = SUIT_SYMBOL[card.suit];

  return (
    <div
      className={`${sizeCls} relative shrink-0 bg-[#fffdf7] border border-[#d6c9b2] shadow-[0_6px_14px_rgba(0,0,0,0.42)] flex flex-col justify-between p-1.5 select-none`}
    >
      <div
        className={`flex flex-col items-start leading-none font-bold ${
          isRed ? 'text-[#dc2626]' : 'text-[#18181b]'
        }`}
      >
        <span className={compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}>{card.rank}</span>
        <span className={compact ? 'text-[10px]' : 'text-xs'}>{symbol}</span>
      </div>
      <div
        className={`self-center leading-none ${
          compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
        } ${isRed ? 'text-[#dc2626]' : 'text-[#18181b]'}`}
      >
        {symbol}
      </div>
      <div
        className={`self-end rotate-180 flex flex-col items-start leading-none font-bold ${
          isRed ? 'text-[#dc2626]' : 'text-[#18181b]'
        }`}
      >
        <span className={compact ? 'text-[10px]' : 'text-xs'}>{card.rank}</span>
      </div>
    </div>
  );
}

function formatHandScore(cards: BlackjackCard[], hideHole: boolean): string {
  if (cards.length === 0) return '—';
  const ev = evaluateBlackjackHand(cards);
  if (hideHole) {
    return `${ev.total} + ?`;
  }
  if (ev.isSoft && ev.total < 21) {
    return `${ev.total - 10} / ${ev.total}`;
  }
  return String(ev.total);
}

function getOutcomeLabel(hand: BlackjackHand): { text: string; tone: string } | null {
  switch (hand.outcome) {
    case 'blackjack':
      return {
        text: `BLACKJACK! +${hand.returned}`,
        tone: 'text-amber-300',
      };
    case 'win':
      return {
        text: `Kazandı +${hand.returned}`,
        tone: 'text-emerald-300',
      };
    case 'push':
      return {
        text: `Berabere (${hand.returned})`,
        tone: 'text-amber-100/85',
      };
    case 'bust':
      return {
        text: 'Yandı (21+)',
        tone: 'text-red-300',
      };
    case 'lose':
      return {
        text: 'Kaybetti',
        tone: 'text-red-300/90',
      };
    default:
      return null;
  }
}

export function BlackjackBoard({
  state,
  localPlayer,
  players,
  seatIds,
  isSpectator,
  onAction,
  onRefillChips,
}: BlackjackBoardProps) {
  const [selectedChip, setSelectedChip] = useState<number>(25);
  const lastSoundPhaseRef = useRef<string>(`${state.roundNumber}:${state.phase}`);

  const safeChips = localPlayer.chips ?? STARTING_CHIPS;
  const mySeatData = state.playerSeats[localPlayer.id] ?? null;
  const myPendingBet = mySeatData?.pendingBet ?? 0;
  const myPreviousBet = state.previousBetsByPlayer[localPlayer.id] ?? 0;

  const isMyTurn =
    !isSpectator && state.phase === 'playing' && state.activePlayerId === localPlayer.id;
  const myActiveHand =
    isMyTurn && mySeatData ? (mySeatData.hands[state.activeHandIndex] ?? null) : null;

  const canDouble = Boolean(myActiveHand && canDoubleBlackjackHand(myActiveHand, safeChips));
  const canSplit = Boolean(
    myActiveHand &&
      mySeatData &&
      canSplitBlackjackHand(myActiveHand, mySeatData.hands.length, safeChips)
  );

  // Total pending bets across the table during betting phase
  const totalTablePendingBets = Object.values(state.playerSeats).reduce(
    (sum, s) => sum + (s.pendingBet ?? 0),
    0
  );

  // Audio cue when round settles or turn reaches local player
  useEffect(() => {
    const key = `${state.roundNumber}:${state.phase}:${state.activePlayerId ?? ''}:${state.activeHandIndex}`;
    if (key === lastSoundPhaseRef.current) return;
    lastSoundPhaseRef.current = key;

    if (state.phase === 'settled' && mySeatData && mySeatData.hands.length > 0) {
      const hasBlackjack = mySeatData.hands.some((h) => h.outcome === 'blackjack');
      const totalReturn = mySeatData.hands.reduce((s, h) => s + h.returned, 0);
      const totalWager = mySeatData.hands.reduce((s, h) => s + h.bet, 0);
      if (hasBlackjack) {
        sound.playJackpot();
      } else if (totalReturn > totalWager) {
        sound.playVictory();
      } else if (totalReturn === totalWager && totalWager > 0) {
        sound.playWoodTap(420, 0.08);
      } else {
        sound.playWoodTap(220, 0.1);
      }
    } else if (isMyTurn) {
      sound.playTurnChime();
    }
  }, [
    state.roundNumber,
    state.phase,
    state.activePlayerId,
    state.activeHandIndex,
    isMyTurn,
    mySeatData,
  ]);

  const handleAddBet = (amount: number) => {
    if (isSpectator || state.phase === 'playing') return;
    if (safeChips < amount) {
      sound.playGuardDeny();
      return;
    }
    sound.playChipClink();
    onAction({ kind: 'place_bet', amount });
  };

  const handleClearBet = () => {
    if (isSpectator || state.phase !== 'betting' || myPendingBet <= 0) return;
    sound.playWoodTap(260, 0.08);
    onAction({ kind: 'clear_bet' });
  };

  const handleDoubleBet = () => {
    if (isSpectator || state.phase !== 'betting' || myPendingBet <= 0) return;
    if (safeChips < myPendingBet) {
      sound.playGuardDeny();
      return;
    }
    sound.playChipClink();
    onAction({ kind: 'double_bet' });
  };

  const handleRebet = () => {
    if (isSpectator || state.phase === 'playing' || myPreviousBet <= 0) return;
    if (safeChips < myPreviousBet) {
      sound.playGuardDeny();
      return;
    }
    sound.playChipClink();
    onAction({ kind: 'rebet' });
  };

  const handleDeal = () => {
    if (isSpectator || state.phase !== 'betting' || totalTablePendingBets <= 0) return;
    sound.playWoodTap(460, 0.09);
    onAction({ kind: 'deal' });
  };

  const handleNewRound = () => {
    if (isSpectator || state.phase !== 'settled') return;
    sound.playWoodTap(380, 0.08);
    onAction({ kind: 'new_round' });
  };

  const handleHit = () => {
    if (!isMyTurn) return;
    sound.playWoodTap(520, 0.07);
    onAction({ kind: 'hit' });
  };

  const handleStand = () => {
    if (!isMyTurn) return;
    sound.playWoodTap(320, 0.08);
    onAction({ kind: 'stand' });
  };

  const handleDouble = () => {
    if (!isMyTurn || !canDouble) return;
    sound.playChipClink();
    onAction({ kind: 'double' });
  };

  const handleSplit = () => {
    if (!isMyTurn || !canSplit) return;
    sound.playChipClink();
    onAction({ kind: 'split' });
  };

  // Keyboard shortcuts during player's turn (H = Hit, S = Stand, D = Double)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (!isMyTurn) return;
      const k = e.key.toLowerCase();
      if (k === 'h') {
        e.preventDefault();
        handleHit();
      } else if (k === 's') {
        e.preventDefault();
        handleStand();
      } else if (k === 'd' && canDouble) {
        e.preventDefault();
        handleDouble();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Build ordered list of visible player slots (active round participants or seated players)
  const visibleSeatIds: string[] = [];
  if (state.phase === 'betting') {
    for (const pid of seatIds) {
      if (pid && !visibleSeatIds.includes(pid)) visibleSeatIds.push(pid);
    }
  } else {
    for (const pid of state.playerOrder) {
      if (!visibleSeatIds.includes(pid)) visibleSeatIds.push(pid);
    }
    for (const pid of seatIds) {
      if (pid && !visibleSeatIds.includes(pid)) visibleSeatIds.push(pid);
    }
  }

  const dealerScoreText = formatHandScore(state.dealerCards, !state.dealerRevealed);
  const dealerEval = evaluateBlackjackHand(state.dealerCards);

  const activeTurnName =
    state.phase === 'playing' && state.activePlayerId
      ? state.playerSeats[state.activePlayerId]?.playerName ??
        players[state.activePlayerId]?.name ??
        'Oyuncu'
      : null;

  return (
    <div className="w-full h-full flex flex-col bg-[#0c261b] text-[#f5ece1] overflow-hidden">
      {/* Top Info Strip (Clean unboxed metadata) */}
      <div className="px-4 py-2.5 bg-[#120d09] border-b border-amber-400/20 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 text-xs text-amber-200/75">
          <span className="font-semibold text-amber-100">Blackjack 21</span>
          <span aria-hidden="true">·</span>
          <span>Ödeme 3:2</span>
          <span aria-hidden="true">·</span>
          <span>Krupiye 17&apos;de Kalır</span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline font-mono-num">
            Deste: {state.shoeCount} kart
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!isSpectator && safeChips < 250 && (
            <button
              type="button"
              onClick={onRefillChips}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-800/85 hover:bg-emerald-700 border border-emerald-400/40 text-emerald-100 text-xs font-bold whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              +500 Fiş
            </button>
          )}
          <div className="flex items-center gap-1.5 text-sm font-mono-num font-bold text-amber-200">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>{safeChips}</span>
          </div>
        </div>
      </div>

      {/* Main Emerald Felt Table Surface */}
      <div
        className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 flex flex-col justify-between gap-5"
        style={{
          background:
            'radial-gradient(ellipse at 50% 20%, #155c3c 0%, #0f442c 52%, #08291b 100%)',
        }}
      >
        {/* Top Zone: Dealer (Krupiye) */}
        <section className="flex flex-col items-center">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-100/85 mb-2.5">
            <span className="font-display font-bold tracking-wide text-amber-100">Krupiye</span>
            {state.dealerCards.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-mono-num font-bold ${
                    state.dealerRevealed && dealerEval.isBust
                      ? 'text-red-300'
                      : state.dealerRevealed && dealerEval.isBlackjack
                      ? 'text-amber-300'
                      : 'text-emerald-200'
                  }`}
                >
                  {dealerScoreText}
                  {state.dealerRevealed && dealerEval.isBust ? ' (Yandı)' : ''}
                </span>
              </>
            )}
          </div>

          <div className="min-h-[84px] sm:min-h-[100px] flex items-center justify-center">
            {state.dealerCards.length === 0 ? (
              <div className="px-5 py-3 rounded-xl border border-dashed border-amber-200/25 text-xs text-emerald-100/60">
                Bahisler konulduğunda krupiye kartları dağıtır
              </div>
            ) : (
              <div className="flex items-center justify-center">
                {state.dealerCards.map((card, idx) => (
                  <div key={card.id} className={idx > 0 ? '-ml-4 sm:-ml-5' : ''}>
                    <PlayingCardView card={card} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Subtle Felt Arc Line & Table Status Banner */}
          <div className="w-full max-w-2xl mt-4 pt-2.5 border-t border-amber-300/20 text-center">
            <p className="text-xs sm:text-sm font-medium text-amber-100/85">
              {state.phase === 'betting'
                ? totalTablePendingBets > 0
                  ? `Masada toplam ${totalTablePendingBets} fiş bahis var · Hazır olduğunda Kartları Dağıt`
                  : 'Başlamak için aşağıdan fiş seçip bahis koy'
                : state.phase === 'playing'
                ? isMyTurn
                  ? 'Sıra sende! Kart Çek, Kal, 2x Katla veya Böl'
                  : `Sıra ${activeTurnName} oyuncusunda...`
                : state.lastSummary ?? 'El tamamlandı · Yeni el için bahis koyabilirsin'}
            </p>
          </div>
        </section>

        {/* Center Zone: Seated Players' Hands */}
        <section className="w-full max-w-5xl mx-auto">
          <div className="flex flex-wrap items-stretch justify-center gap-3 sm:gap-4">
            {visibleSeatIds.map((pid) => {
              const pInfo = players[pid];
              const seatData = state.playerSeats[pid];
              const name = seatData?.playerName ?? pInfo?.name ?? 'Oyuncu';
              const color = seatData?.jacketColor ?? pInfo?.avatar.jacketColor ?? '#d97706';
              const isMe = pid === localPlayer.id;
              const isTurnPlayer = state.phase === 'playing' && state.activePlayerId === pid;
              const hands = seatData?.hands ?? [];
              const pendingBet = seatData?.pendingBet ?? 0;

              return (
                <div
                  key={pid}
                  className={`flex flex-col justify-between min-w-[205px] max-w-[340px] flex-1 p-3.5 rounded-2xl border transition-colors ${
                    isTurnPlayer
                      ? 'bg-[#093221]/90 border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.28)]'
                      : isMe
                      ? 'bg-[#0a2f20]/80 border-amber-300/35'
                      : 'bg-[#072318]/75 border-emerald-200/15'
                  }`}
                >
                  {/* Player Header */}
                  <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-emerald-200/12">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: color }}
                      />
                      <span className="text-xs sm:text-sm font-bold text-amber-50 truncate">
                        {name}
                        {isMe && (
                          <span className="ml-1 text-[11px] font-normal text-amber-300/80">
                            (Sen)
                          </span>
                        )}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono-num text-amber-200/75 shrink-0">
                      {state.phase === 'betting'
                        ? pendingBet > 0
                          ? `Bahis: ${pendingBet}`
                          : 'Bahis bekliyor'
                        : isTurnPlayer
                        ? 'Oynuyor'
                        : hands.length === 0
                        ? 'Bu el izliyor'
                        : `${hands.reduce((s, h) => s + h.bet, 0)} fiş`}
                    </span>
                  </div>

                  {/* Cards / Betting Circle */}
                  {state.phase === 'betting' ? (
                    <div className="py-4 flex flex-col items-center justify-center gap-2">
                      <div
                        className={`w-16 h-16 rounded-full border-2 flex items-center justify-center font-mono-num text-sm font-bold transition-colors ${
                          pendingBet > 0
                            ? 'bg-amber-500/20 border-amber-300 text-amber-200'
                            : 'border-dashed border-amber-200/25 text-emerald-100/40'
                        }`}
                      >
                        {pendingBet > 0 ? pendingBet : '0'}
                      </div>
                      <span className="text-[11px] text-emerald-100/60">
                        {pendingBet > 0 ? 'Bahis hazır' : 'Fiş koy'}
                      </span>
                    </div>
                  ) : hands.length === 0 ? (
                    <div className="py-6 text-center text-xs text-emerald-100/50">
                      Sonraki elde katılabilir
                    </div>
                  ) : (
                    <div
                      className={`grid gap-3 ${hands.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}
                    >
                      {hands.map((hand, hIdx) => {
                        const isActiveHand = isTurnPlayer && state.activeHandIndex === hIdx;
                        const scoreStr = formatHandScore(hand.cards, false);
                        const outcome = getOutcomeLabel(hand);
                        const compactCards = hands.length > 1;
                        return (
                          <div
                            key={hand.id}
                            className={`flex flex-col items-center gap-2 p-2 rounded-xl transition-colors ${
                              isActiveHand
                                ? 'bg-amber-400/12 ring-1 ring-amber-400/65'
                                : 'bg-black/15'
                            }`}
                          >
                            {hands.length > 1 && (
                              <span className="text-[10px] font-semibold text-amber-200/75">
                                {hIdx + 1}. El · {hand.bet} fiş
                              </span>
                            )}

                            <div className="flex items-center justify-center min-h-[76px] sm:min-h-[96px]">
                              {hand.cards.map((card, cIdx) => (
                                <div
                                  key={card.id}
                                  className={
                                    cIdx > 0
                                      ? compactCards
                                        ? '-ml-5'
                                        : '-ml-5 sm:-ml-6'
                                      : ''
                                  }
                                >
                                  <PlayingCardView card={card} compact={compactCards} />
                                </div>
                              ))}
                            </div>

                            <div className="flex items-center justify-center gap-2 text-xs font-mono-num">
                              <span className="font-bold text-amber-100">
                                Toplam: {scoreStr}
                              </span>
                              {hand.doubled && (
                                <span className="text-amber-300 font-semibold">· 2x</span>
                              )}
                            </div>

                            {outcome && (
                              <div className={`text-xs font-bold ${outcome.tone}`}>
                                {outcome.text}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Action Bar */}
      <div className="px-4 py-3 bg-[#150d08] border-t border-amber-400/25 shrink-0">
        {isSpectator ? (
          <div className="text-center text-xs text-amber-200/70 py-1">
            Masayı izliyorsun. Bahis koyup oynamak için üstten boş bir sandalyeye oturabilirsin.
          </div>
        ) : state.phase === 'playing' ? (
          <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-2.5">
            {isMyTurn ? (
              <>
                <button
                  type="button"
                  onClick={handleHit}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#072116] font-bold text-sm shadow-lg transition-colors whitespace-nowrap"
                >
                  Kart Çek (H)
                </button>
                <button
                  type="button"
                  onClick={handleStand}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-sm shadow-lg transition-colors whitespace-nowrap"
                >
                  Kal (S)
                </button>
                <button
                  type="button"
                  disabled={!canDouble}
                  onClick={handleDouble}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2a1a10] hover:bg-[#3d2618] disabled:opacity-35 border border-amber-300/35 text-amber-100 font-bold text-sm transition-colors whitespace-nowrap"
                >
                  2x Katla (D)
                </button>
                <button
                  type="button"
                  disabled={!canSplit}
                  onClick={handleSplit}
                  className="min-h-[44px] flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2a1a10] hover:bg-[#3d2618] disabled:opacity-35 border border-amber-300/35 text-amber-100 font-bold text-sm transition-colors whitespace-nowrap"
                >
                  <Split className="w-4 h-4 text-amber-400" />
                  Böl
                </button>
              </>
            ) : (
              <div className="text-xs sm:text-sm text-amber-200/75 py-2">
                {activeTurnName
                  ? `${activeTurnName} hamlesini yapıyor...`
                  : 'Krupiye kartları açıyor...'}
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
            {/* Chip Tray */}
            <div className="flex flex-wrap items-center gap-2">
              {BLACKJACK_CHIP_VALUES.map((val) => {
                const st = CHIP_STYLE[val];
                const active = selectedChip === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setSelectedChip(val);
                      handleAddBet(val);
                    }}
                    title={`+${val} fiş bahis ekle`}
                    className={`w-11 h-11 rounded-full ${st.bg} border-2 border-dashed ${st.ring} ${st.text} font-mono-num text-xs font-bold shadow-md flex items-center justify-center transition-transform hover:scale-105 active:scale-95 ${
                      active ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-[#150d08]' : ''
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>

            {/* Secondary Bet Utilities + Primary Deal CTA */}
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {state.phase === 'betting' && myPendingBet > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleClearBet}
                    className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2a190f] hover:bg-[#3c2416] border border-amber-200/15 text-amber-100/85 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Temizle
                  </button>
                  <button
                    type="button"
                    disabled={safeChips < myPendingBet}
                    onClick={handleDoubleBet}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-[#2a190f] hover:bg-[#3c2416] disabled:opacity-40 border border-amber-200/15 text-amber-100 text-xs font-mono-num font-bold transition-colors whitespace-nowrap"
                  >
                    2x
                  </button>
                </>
              )}

              {myPreviousBet > 0 && (state.phase === 'settled' || myPendingBet === 0) && (
                <button
                  type="button"
                  disabled={safeChips < myPreviousBet}
                  onClick={handleRebet}
                  className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2a190f] hover:bg-[#3c2416] disabled:opacity-40 border border-amber-300/25 text-amber-100 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  Tekrarla ({myPreviousBet})
                </button>
              )}

              {state.phase === 'settled' ? (
                <button
                  type="button"
                  onClick={handleNewRound}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-sm shadow-lg transition-colors whitespace-nowrap"
                >
                  Yeni El
                </button>
              ) : (
                <button
                  type="button"
                  disabled={totalTablePendingBets <= 0}
                  onClick={handleDeal}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-amber-900/40 disabled:text-amber-200/40 text-[#180f0a] font-bold text-sm shadow-lg transition-colors whitespace-nowrap"
                >
                  Kartları Dağıt
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
