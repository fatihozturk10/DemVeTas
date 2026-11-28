import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Building2,
  Car,
  Coins,
  Crown,
  Dices,
  Home,
  KeyRound,
  Landmark,
  MapPin,
  ParkingCircle,
  RotateCcw,
  ShieldAlert,
  Ship,
  Sparkles,
  TrainFront,
  Trophy,
} from 'lucide-react';
import {
  EMLAK_BOARD,
  EMLAK_GROUP_COLORS,
  EMLAK_JAIL_BAIL,
  EMLAK_PLAYER_COLORS,
  EMLAK_STATION_RENTS,
  canBuildHouseOnTile,
  canMortgageTile,
  canSellHouseOnTile,
  canUnmortgageTile,
  computeTileRent,
  getGroupTileIndices,
  getPlayerNetWorth,
  ownsFullColorGroup,
  type EmlakColorGroup,
  type EmlakState,
  type EmlakTileDef,
  type EmlakVisualEvent,
} from '../../shared/emlak';
import { sound } from '../../game/sound';

interface EmlakBoardProps {
  state: EmlakState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

function getTileGridPos(index: number): { row: number; col: number } {
  if (index <= 7) {
    return { row: 8, col: 8 - index };
  }
  if (index <= 14) {
    return { row: 8 - (index - 7), col: 1 };
  }
  if (index <= 21) {
    return { row: 1, col: 1 + (index - 14) };
  }
  return { row: 1 + (index - 21), col: 8 };
}

function formatTL(amount: number): string {
  return `${amount.toLocaleString('tr-TR')} ₺`;
}

function AnimatedTL({ value }: { value: number }) {
  const [displayed, setDisplayed] = useState<number>(value);
  const displayedRef = useRef<number>(value);

  useEffect(() => {
    const startVal = displayedRef.current;
    if (startVal === value) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      displayedRef.current = value;
      setDisplayed(value);
      return;
    }

    const duration = Math.min(620, Math.max(280, Math.abs(value - startVal) * 0.18));
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Smooth ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startVal + (value - startVal) * eased);
      displayedRef.current = current;
      setDisplayed(current);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        displayedRef.current = value;
        setDisplayed(value);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value]);

  return <>{formatTL(displayed)}</>;
}

const VICTORY_CONFETTI = Array.from({ length: 28 }, (_, i) => {
  const colors = ['#d97706', '#dc2626', '#059669', '#2563eb', '#eab308', '#db2777'];
  return {
    id: i,
    leftPct: 5 + ((i * 37) % 90),
    delayMs: (i * 85) % 1100,
    durationMs: 1750 + ((i * 193) % 850),
    dx: ((i % 2 === 0 ? 1 : -1) * (14 + ((i * 19) % 32))),
    rot: (i % 2 === 0 ? 1 : -1) * (360 + ((i * 73) % 360)),
    color: colors[i % colors.length],
    width: i % 3 === 0 ? 8 : 6,
    height: i % 3 === 0 ? 5 : 10,
  };
});

const PAWN_META = [
  { label: 'Taç', bg: '#d97706', border: '#fef3c7', text: '#ffffff' },
  { label: 'Vapur', bg: '#dc2626', border: '#fee2e2', text: '#ffffff' },
  { label: 'Otomobil', bg: '#059669', border: '#d1fae5', text: '#ffffff' },
  { label: 'Ekspres', bg: '#2563eb', border: '#dbeafe', text: '#ffffff' },
];

function PawnIcon({ seat, className }: { seat: number; className?: string }) {
  const idx = seat % 4;
  if (idx === 0) return <Crown className={className} />;
  if (idx === 1) return <Ship className={className} />;
  if (idx === 2) return <Car className={className} />;
  return <TrainFront className={className} />;
}

function DieFace({ value, rollKey }: { value: number; rollKey: number }) {
  const pips: Record<number, number[]> = {
    1: [4],
    2: [2, 6],
    3: [2, 4, 6],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = pips[value] ?? [4];
  return (
    <div
      key={rollKey}
      style={{
        animation: rollKey > 0 ? 'emlakDiceTumble 280ms cubic-bezier(0.22, 1, 0.36, 1)' : undefined,
      }}
      className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white border-2 border-[#cbbba0] shadow-[0_5px_14px_rgba(32,24,14,0.22),inset_0_-2px_0_rgba(0,0,0,0.06)] grid grid-cols-3 grid-rows-3 p-1.5 gap-0.5"
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`rounded-full m-auto w-2 h-2 ${
            active.includes(idx) ? 'bg-[#1c1917]' : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
}

// Micro-offsets (% of 1 cell) when multiple pawns stand on the same square
function getMultiPawnOffset(slotIdx: number, count: number): { dx: number; dy: number } {
  if (count <= 1) return { dx: 0, dy: 0 };
  if (count === 2) {
    return slotIdx === 0 ? { dx: -17, dy: 4 } : { dx: 17, dy: -6 };
  }
  if (count === 3) {
    const presets = [
      { dx: -18, dy: 12 },
      { dx: 18, dy: 12 },
      { dx: 0, dy: -16 },
    ];
    return presets[slotIdx % 3];
  }
  const presets = [
    { dx: -18, dy: -14 },
    { dx: 18, dy: -14 },
    { dx: -18, dy: 16 },
    { dx: 18, dy: 16 },
  ];
  return presets[slotIdx % 4];
}

export function EmlakBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: EmlakBoardProps) {
  const [selectedTileIdx, setSelectedTileIdx] = useState<number>(27);
  const [rollAnimKey, setRollAnimKey] = useState<number>(0);

  // Smooth step-by-step pawn animation state
  const [visualPositions, setVisualPositions] = useState<Record<number, number>>(() => {
    const init: Record<number, number> = {};
    for (const seat of state.activeSeats) {
      init[seat] = state.players[seat]?.position ?? 0;
    }
    return init;
  });
  const [hopCounts, setHopCounts] = useState<Record<number, number>>({});
  const [stepDurations, setStepDurations] = useState<Record<number, number>>({});
  const [trailTile, setTrailTile] = useState<number | null>(null);
  const [movingSeats, setMovingSeats] = useState<Record<number, boolean>>({});

  // Rich financial & event animations (rent banknote flights, tile popups, cash deltas, pot pulse)
  const [tileBursts, setTileBursts] = useState<
    Array<{ uid: number; tileIndex: number; text: string; tone: 'gain' | 'loss' | 'gold' | 'jail' }>
  >([]);
  const [cashDeltas, setCashDeltas] = useState<
    Array<{ uid: number; seat: number; amount: number; positive: boolean }>
  >([]);
  const [spotlightEvent, setSpotlightEvent] = useState<{
    uid: number;
    event: EmlakVisualEvent;
  } | null>(null);
  const [potPulseKey, setPotPulseKey] = useState<number>(0);
  const [builtTileFx, setBuiltTileFx] = useState<{
    tileIndex: number;
    uid: number;
    isHotel: boolean;
  } | null>(null);
  const [monopolyGlowTiles, setMonopolyGlowTiles] = useState<number[]>([]);
  const [monopolyBanner, setMonopolyBanner] = useState<{
    uid: number;
    group: EmlakColorGroup;
    title: string;
    subtitle: string;
    ownerName: string;
  } | null>(null);
  const [bankruptShakeSeat, setBankruptShakeSeat] = useState<number | null>(null);
  const [bankruptBanner, setBankruptBanner] = useState<{
    uid: number;
    seatName: string;
  } | null>(null);
  const [cardFlipKey, setCardFlipKey] = useState<number>(0);

  const prevPositionsRef = useRef<Record<number, number>>({ ...visualPositions });
  const seatTimersRef = useRef<Record<number, number[]>>({});
  const fxTimersRef = useRef<number[]>([]);
  const trailTimerRef = useRef<number | null>(null);
  const lastLogRef = useRef<string>(state.log[0] ?? '');
  const lastDiceRef = useRef<string>(state.dice ? state.dice.join('-') : '');
  const lastCardSigRef = useRef<string>('');
  const processedEventIdRef = useRef<number>(state.eventSeq ?? 0);
  const uidCounterRef = useRef<number>(1);
  const seatNamesRef = useRef<(string | null)[]>(seatNames);
  seatNamesRef.current = seatNames;

  const actingSeat = practiceMode ? state.currentSeat : mySeat;
  const isMyTurn =
    state.turnPhase !== 'game_over' &&
    actingSeat !== null &&
    actingSeat === state.currentSeat;
  const currentPlayer = state.players[state.currentSeat];
  const currentSeatName =
    seatNames[state.currentSeat] ?? `${state.currentSeat + 1}. Oyuncu`;

  const isAnyPawnMoving = Object.values(movingSeats).some(Boolean);

  const fireVisualEvents = useCallback((events: EmlakVisualEvent[]) => {
    if (events.length === 0) return;

    const nextBursts: Array<{
      uid: number;
      tileIndex: number;
      text: string;
      tone: 'gain' | 'loss' | 'gold' | 'jail';
    }> = [];
    const nextDeltas: Array<{
      uid: number;
      seat: number;
      amount: number;
      positive: boolean;
    }> = [];
    let nextSpotlight: { uid: number; event: EmlakVisualEvent } | null = null;
    let shouldPulsePot = false;

    for (const ev of events) {
      const baseUid = uidCounterRef.current++;

      // Tactile audio cues matched to event type
      if (ev.kind === 'parking_jackpot' || ev.kind === 'monopoly') {
        sound.playJackpot();
      } else if (ev.kind === 'rent' || ev.kind === 'transfer') {
        sound.playChipClink();
        const t2 = window.setTimeout(() => sound.playChipClink(), 130);
        fxTimersRef.current.push(t2);
      } else if (
        ev.kind === 'buy' ||
        ev.kind === 'build' ||
        ev.kind === 'pass_start' ||
        ev.kind === 'card_gain'
      ) {
        sound.playChipClink();
      } else if (ev.kind === 'jail') {
        sound.playWoodTap(190, 0.14);
      } else if (ev.kind === 'bankrupt') {
        sound.playWoodTap(145, 0.16);
        const t2 = window.setTimeout(() => sound.playWoodTap(115, 0.18), 140);
        fxTimersRef.current.push(t2);
      } else if (ev.kind === 'tax' || ev.kind === 'bail' || ev.kind === 'card_loss') {
        sound.playWoodTap(260, 0.09);
      }

      // House / Hotel spring-drop animation on the tile itself
      if (ev.kind === 'build' && ev.tileIndex !== undefined) {
        const buildUid = uidCounterRef.current++;
        setBuiltTileFx({
          tileIndex: ev.tileIndex,
          uid: buildUid,
          isHotel: ev.title.includes('OTEL'),
        });
        const tid = window.setTimeout(() => {
          setBuiltTileFx((cur) => (cur?.uid === buildUid ? null : cur));
        }, 780);
        fxTimersRef.current.push(tid);
      }

      // Color-group Monopoly (Tekel 2× Kira) celebration banner + dual-tile golden shimmer
      if (ev.kind === 'monopoly' && ev.group) {
        const monoUid = uidCounterRef.current++;
        const grpTiles = getGroupTileIndices(ev.group);
        const ownerName =
          ev.toSeat !== undefined
            ? seatNamesRef.current[ev.toSeat] ?? `${ev.toSeat + 1}. Oyuncu`
            : 'Oyuncu';
        setMonopolyGlowTiles(grpTiles);
        setMonopolyBanner({
          uid: monoUid,
          group: ev.group,
          title: ev.title,
          subtitle: ev.subtitle ?? '2× Kira & Ev İnşaatı Açıldı',
          ownerName,
        });
        const tid = window.setTimeout(() => {
          setMonopolyGlowTiles([]);
          setMonopolyBanner((cur) => (cur?.uid === monoUid ? null : cur));
        }, 2300);
        fxTimersRef.current.push(tid);
      }

      // Bankruptcy shake & dramatic stamp banner
      if (ev.kind === 'bankrupt' && ev.fromSeat !== undefined) {
        const bUid = uidCounterRef.current++;
        const loserSeat = ev.fromSeat;
        setBankruptShakeSeat(loserSeat);
        setBankruptBanner({
          uid: bUid,
          seatName: ev.subtitle ?? seatNamesRef.current[loserSeat] ?? `${loserSeat + 1}. Oyuncu`,
        });
        const shakeTid = window.setTimeout(() => {
          setBankruptShakeSeat((cur) => (cur === loserSeat ? null : cur));
        }, 620);
        const banTid = window.setTimeout(() => {
          setBankruptBanner((cur) => (cur?.uid === bUid ? null : cur));
        }, 2150);
        fxTimersRef.current.push(shakeTid, banTid);
      }

      // Sidebar cash delta floaters for payer & receiver
      if (ev.fromSeat !== undefined && ev.amount && ev.amount > 0) {
        nextDeltas.push({
          uid: uidCounterRef.current++,
          seat: ev.fromSeat,
          amount: ev.amount,
          positive: false,
        });
      }
      if (ev.toSeat !== undefined && ev.amount && ev.amount > 0) {
        nextDeltas.push({
          uid: uidCounterRef.current++,
          seat: ev.toSeat,
          amount: ev.amount,
          positive: true,
        });
      }

      // Tile floating pop-up badge
      if (ev.tileIndex !== undefined && ev.kind !== 'monopoly') {
        let text = ev.title;
        let tone: 'gain' | 'loss' | 'gold' | 'jail' = 'gold';
        if (ev.kind === 'rent') {
          text = `-${ev.amount?.toLocaleString('tr-TR')}₺ KİRA`;
          tone = 'loss';
        } else if (ev.kind === 'pass_start') {
          text = `+${ev.amount?.toLocaleString('tr-TR')}₺ MAAŞ`;
          tone = 'gain';
        } else if (ev.kind === 'parking_jackpot') {
          text = `+${ev.amount?.toLocaleString('tr-TR')}₺!`;
          tone = 'gold';
        } else if (ev.kind === 'tax' || ev.kind === 'bail') {
          text = `-${ev.amount?.toLocaleString('tr-TR')}₺`;
          tone = 'loss';
        } else if (ev.kind === 'buy') {
          text = 'TAPU ALINDI!';
          tone = 'gold';
        } else if (ev.kind === 'build') {
          text = ev.title.includes('OTEL') ? 'OTEL!' : '+1 EV!';
          tone = 'gain';
        } else if (ev.kind === 'sell_house' || ev.kind === 'mortgage') {
          text = `+${ev.amount?.toLocaleString('tr-TR')}₺`;
          tone = 'gain';
        } else if (ev.kind === 'unmortgage') {
          text = `-${ev.amount?.toLocaleString('tr-TR')}₺`;
          tone = 'loss';
        } else if (ev.kind === 'jail') {
          text = 'NEZARETE!';
          tone = 'jail';
        } else if (ev.kind === 'bankrupt') {
          text = 'İFLAS!';
          tone = 'jail';
        } else if (ev.kind === 'card_gain') {
          text = ev.amount ? `+${ev.amount.toLocaleString('tr-TR')}₺` : ev.title;
          tone = 'gain';
        } else if (ev.kind === 'card_loss') {
          text = ev.amount ? `-${ev.amount.toLocaleString('tr-TR')}₺` : ev.title;
          tone = 'loss';
        } else if (ev.kind === 'transfer' && ev.amount) {
          text = `${ev.amount.toLocaleString('tr-TR')}₺`;
          tone = 'gold';
        }

        nextBursts.push({
          uid: baseUid,
          tileIndex: ev.tileIndex,
          text,
          tone,
        });
      }

      // Free Parking Pot pulse
      if (ev.kind === 'tax' || ev.kind === 'bail' || ev.kind === 'parking_jackpot') {
        shouldPulsePot = true;
      }

      // Center-stage animated banknote transfer spotlight for high-impact payments
      if (
        ev.kind === 'rent' ||
        ev.kind === 'transfer' ||
        ev.kind === 'parking_jackpot' ||
        ev.kind === 'tax' ||
        ev.kind === 'bail'
      ) {
        nextSpotlight = { uid: uidCounterRef.current++, event: ev };
      }
    }

    if (shouldPulsePot) {
      setPotPulseKey((k) => k + 1);
    }

    if (nextBursts.length > 0) {
      const burstIds = new Set(nextBursts.map((b) => b.uid));
      setTileBursts((prev) => [...prev, ...nextBursts]);
      const tid = window.setTimeout(() => {
        setTileBursts((prev) => prev.filter((b) => !burstIds.has(b.uid)));
      }, 1550);
      fxTimersRef.current.push(tid);
    }

    if (nextDeltas.length > 0) {
      const deltaIds = new Set(nextDeltas.map((d) => d.uid));
      setCashDeltas((prev) => [...prev, ...nextDeltas]);
      const tid = window.setTimeout(() => {
        setCashDeltas((prev) => prev.filter((d) => !deltaIds.has(d.uid)));
      }, 1650);
      fxTimersRef.current.push(tid);
    }

    if (nextSpotlight) {
      const spotUid = nextSpotlight.uid;
      setSpotlightEvent(nextSpotlight);
      const tid = window.setTimeout(() => {
        setSpotlightEvent((cur) => (cur?.uid === spotUid ? null : cur));
      }, 1900);
      fxTimersRef.current.push(tid);
    }
  }, []);

  // Trigger dice tumble animation whenever dice values or roll logs update
  useEffect(() => {
    const diceSig = state.dice ? `${state.dice[0]}-${state.dice[1]}-${state.log[0] ?? ''}` : '';
    if (state.dice && diceSig !== lastDiceRef.current) {
      lastDiceRef.current = diceSig;
      setRollAnimKey((k) => k + 1);
    }
  }, [state.dice, state.log]);

  // Trigger 3D flip animation whenever a new Chance / Treasury card is revealed
  useEffect(() => {
    const sig = state.lastCard
      ? `${state.lastCard.deck}-${state.lastCard.title}-${state.eventSeq ?? 0}`
      : '';
    if (sig && sig !== lastCardSigRef.current) {
      lastCardSigRef.current = sig;
      setCardFlipKey((k) => k + 1);
    }
  }, [state.lastCard, state.eventSeq]);

  // Step-by-step pawn movement animation synchronized with rent/tax/start-pass visual events
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isFreshGame =
      state.dice === null &&
      state.turnPhase === 'await_roll' &&
      Object.keys(state.properties).length === 0;

    // Collect unseen structured events from this state transition
    const incomingEvents = (state.recentEvents ?? []).filter(
      (ev) => ev.id > processedEventIdRef.current
    );
    if (incomingEvents.length > 0) {
      processedEventIdRef.current = Math.max(...incomingEvents.map((ev) => ev.id));
    }
    if (isFreshGame) {
      processedEventIdRef.current = state.eventSeq ?? 0;
      setTileBursts([]);
      setCashDeltas([]);
      setSpotlightEvent(null);
    }

    let anySeatAnimated = false;

    for (const seat of state.activeSeats) {
      const p = state.players[seat];
      if (!p) continue;
      const targetPos = p.position;
      const prevPos = prevPositionsRef.current[seat];

      if (prevPos === undefined || isFreshGame) {
        const existingTimers = seatTimersRef.current[seat] ?? [];
        for (const tid of existingTimers) window.clearTimeout(tid);
        seatTimersRef.current[seat] = [];
        prevPositionsRef.current[seat] = targetPos;
        setVisualPositions((prev) => ({ ...prev, [seat]: targetPos }));
        setMovingSeats((prev) => ({ ...prev, [seat]: false }));
        continue;
      }

      if (prevPos === targetPos) continue;
      prevPositionsRef.current[seat] = targetPos;

      // Clear any previous animation timers for this seat
      const existingTimers = seatTimersRef.current[seat] ?? [];
      for (const tid of existingTimers) window.clearTimeout(tid);
      seatTimersRef.current[seat] = [];

      if (prefersReduced || p.bankrupt) {
        setVisualPositions((prev) => ({ ...prev, [seat]: targetPos }));
        setMovingSeats((prev) => ({ ...prev, [seat]: false }));
        continue;
      }

      anySeatAnimated = true;
      const boardLen = EMLAK_BOARD.length;
      const path: number[] = [];
      let stepMs = 135;

      // Direct swoop to Nezaret when sent to jail
      if (p.inJail && targetPos === 7) {
        path.push(7);
        stepMs = 340;
      } else {
        const backDist = (prevPos - targetPos + boardLen) % boardLen;
        const fwdDist = (targetPos - prevPos + boardLen) % boardLen;

        if (backDist > 0 && backDist <= 3) {
          for (let step = 1; step <= backDist; step++) {
            path.push((prevPos - step + boardLen) % boardLen);
          }
          stepMs = 160;
        } else {
          for (let step = 1; step <= fwdDist; step++) {
            path.push((prevPos + step) % boardLen);
          }
          stepMs = fwdDist > 12 ? 85 : fwdDist > 8 ? 115 : 138;
        }
      }

      const passStartEvents = incomingEvents.filter(
        (e) => e.kind === 'pass_start' && e.amount === 2000
      );
      const landingEvents = incomingEvents.filter(
        (e) => !(e.kind === 'pass_start' && e.amount === 2000)
      );
      let passStartFired = false;

      setMovingSeats((prev) => ({ ...prev, [seat]: true }));
      setStepDurations((prev) => ({ ...prev, [seat]: stepMs }));

      const timers: number[] = [];
      path.forEach((tileIdx, stepIdx) => {
        const tid = window.setTimeout(() => {
          setVisualPositions((prev) => ({ ...prev, [seat]: tileIdx }));
          setHopCounts((prev) => ({ ...prev, [seat]: (prev[seat] ?? 0) + 1 }));
          setTrailTile(tileIdx);

          // Fire Başlangıç Maaşı burst the exact moment the pawn crosses tile 0!
          if (tileIdx === 0 && passStartEvents.length > 0 && !passStartFired) {
            passStartFired = true;
            fireVisualEvents(passStartEvents);
          }

          const isLast = stepIdx === path.length - 1;
          if (isLast) {
            sound.playWoodTap(370, 0.06);
            setSelectedTileIdx(tileIdx);

            // Fire landing events (rent banknote flight, tax, jackpot, jail, etc.) right on impact!
            const toFireOnLand = [
              ...(!passStartFired ? passStartEvents : []),
              ...landingEvents,
            ];
            if (toFireOnLand.length > 0) {
              const landFxTid = window.setTimeout(() => {
                fireVisualEvents(toFireOnLand);
              }, 90);
              timers.push(landFxTid);
            }

            const endTid = window.setTimeout(() => {
              setMovingSeats((prev) => ({ ...prev, [seat]: false }));
            }, Math.min(220, stepMs + 40));
            timers.push(endTid);

            if (trailTimerRef.current) window.clearTimeout(trailTimerRef.current);
            trailTimerRef.current = window.setTimeout(() => {
              setTrailTile(null);
            }, 420);
          } else {
            sound.playWoodTap(520 + (stepIdx % 6) * 34, 0.032);
          }
        }, stepIdx * stepMs);
        timers.push(tid);
      });

      seatTimersRef.current[seat] = timers;
    }

    // If no pawn moved (buy, build, sell, mortgage, unmortgage, bail, or reduced motion), fire events right away!
    if (!anySeatAnimated && incomingEvents.length > 0) {
      fireVisualEvents(incomingEvents);
    }
  }, [
    state.activeSeats,
    state.players,
    state.dice,
    state.turnPhase,
    state.properties,
    state.recentEvents,
    state.eventSeq,
    fireVisualEvents,
  ]);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      for (const timers of Object.values(seatTimersRef.current)) {
        for (const tid of timers) window.clearTimeout(tid);
      }
      for (const tid of fxTimersRef.current) window.clearTimeout(tid);
      if (trailTimerRef.current) window.clearTimeout(trailTimerRef.current);
    };
  }, []);

  // Auto-focus inspector on pending unowned tile
  useEffect(() => {
    if (state.pendingTileIndex !== null) {
      setSelectedTileIdx(state.pendingTileIndex);
    }
  }, [state.pendingTileIndex]);

  // Victory fanfare
  useEffect(() => {
    const latest = state.log[0] ?? '';
    if (latest === lastLogRef.current) return;
    lastLogRef.current = latest;
    if (state.turnPhase === 'game_over') {
      sound.playVictory();
    }
  }, [state.log, state.turnPhase]);

  // Group visual pawns per square so shared squares fan out neatly
  const visualOccupantsByTile = useMemo(() => {
    const map: Record<number, number[]> = {};
    for (const seat of state.activeSeats) {
      const p = state.players[seat];
      if (!p || p.bankrupt) continue;
      const pos = visualPositions[seat] ?? p.position;
      if (!map[pos]) map[pos] = [];
      map[pos].push(seat);
    }
    return map;
  }, [state.activeSeats, state.players, visualPositions]);

  // Quick map of owned tiles per player for sidebar portfolio chips
  const ownedTilesBySeat = useMemo(() => {
    const map: Record<number, number[]> = {};
    for (const [idxStr, prop] of Object.entries(state.properties)) {
      if (!map[prop.ownerSeat]) map[prop.ownerSeat] = [];
      map[prop.ownerSeat].push(Number(idxStr));
    }
    for (const seatKey of Object.keys(map)) {
      map[Number(seatKey)].sort((a, b) => a - b);
    }
    return map;
  }, [state.properties]);

  const inspectedTile: EmlakTileDef = EMLAK_BOARD[selectedTileIdx] ?? EMLAK_BOARD[0];
  const inspectedProp = state.properties[inspectedTile.index] ?? null;

  const pendingTile =
    state.pendingTileIndex !== null ? EMLAK_BOARD[state.pendingTileIndex] : null;
  const canAffordPending = Boolean(
    pendingTile && pendingTile.price && currentPlayer && currentPlayer.cash >= pendingTile.price
  );

  const canBuildSelected =
    isMyTurn &&
    actingSeat !== null &&
    canBuildHouseOnTile(state, actingSeat, inspectedTile.index);
  const canSellSelected =
    isMyTurn &&
    actingSeat !== null &&
    canSellHouseOnTile(state, actingSeat, inspectedTile.index);
  const canMortgageSelected =
    isMyTurn &&
    actingSeat !== null &&
    canMortgageTile(state, actingSeat, inspectedTile.index);
  const canUnmortgageSelected =
    isMyTurn &&
    actingSeat !== null &&
    canUnmortgageTile(state, actingSeat, inspectedTile.index);

  const send = (action: Record<string, unknown>) => {
    if (!isMyTurn) return;
    sound.playWoodTap(440, 0.06);
    onAction(action);
  };

  return (
    <div className="w-full h-full flex flex-col lg:flex-row bg-[#ede4d4] text-[#1f1a16] overflow-y-auto lg:overflow-hidden">
      {/* Left / Main Area: Bright Classic 8x8 Square Anadolu Emlak Board */}
      <div className="flex-1 min-w-0 flex items-center justify-center p-2 sm:p-4 bg-gradient-to-br from-[#efe6d6] via-[#e5d8c2] to-[#dbcab0]">
        {/* Outer Warm Walnut Tabletop Frame */}
        <div className="relative w-full max-w-[min(85vh,690px)] aspect-square p-2 rounded-2xl bg-[#4f3421] border-2 border-[#765237] shadow-[0_20px_50px_rgba(48,30,15,0.28)]">
          {/* Inner 8x8 Grid Container (exact coordinate space for animated pawns) */}
          <div className="relative w-full h-full">
            <div className="w-full h-full grid grid-cols-8 grid-rows-8 gap-[2px] bg-[#b8a78c] rounded-xl overflow-hidden p-[2px]">
              {/* 28 Perimeter Tiles */}
              {EMLAK_BOARD.map((tile) => {
                const { row, col } = getTileGridPos(tile.index);
                const prop = state.properties[tile.index];
                const isSelected = selectedTileIdx === tile.index;
                const isPending = state.pendingTileIndex === tile.index && !isAnyPawnMoving;
                const isTrail = trailTile === tile.index;
                const canBuildHere =
                  isMyTurn &&
                  actingSeat !== null &&
                  canBuildHouseOnTile(state, actingSeat, tile.index);

                const ownerColor =
                  prop !== undefined
                    ? EMLAK_PLAYER_COLORS[prop.ownerSeat % EMLAK_PLAYER_COLORS.length]
                    : null;
                const isCorner =
                  tile.index === 0 || tile.index === 7 || tile.index === 14 || tile.index === 21;

                // Bright high-contrast ivory / pastel tile backgrounds
                let tileBg = 'bg-[#fdfbf6] hover:bg-white';
                if (tile.kind === 'start') tileBg = 'bg-[#dcfce7] hover:bg-[#ecfdf5]';
                else if (tile.kind === 'jail') tileBg = 'bg-[#e2e8f0] hover:bg-[#f1f5f9]';
                else if (tile.kind === 'parking') tileBg = 'bg-[#fef3c7] hover:bg-[#fef9c3]';
                else if (tile.kind === 'goto_jail') tileBg = 'bg-[#fee2e2] hover:bg-[#fef2f2]';
                else if (tile.kind === 'chance') tileBg = 'bg-[#fffbeb] hover:bg-[#fef3c7]';
                else if (tile.kind === 'treasury') tileBg = 'bg-[#f0f9ff] hover:bg-[#e0f2fe]';
                else if (tile.kind === 'tax') tileBg = 'bg-[#fff1f2] hover:bg-[#ffe4e6]';
                else if (tile.kind === 'station') tileBg = 'bg-[#f8fafc] hover:bg-white';

                const isMonopolyGlow = monopolyGlowTiles.includes(tile.index);
                const isNewlyBuilt = builtTileFx?.tileIndex === tile.index;

                return (
                  <button
                    key={tile.index}
                    type="button"
                    onClick={() => setSelectedTileIdx(tile.index)}
                    style={{
                      gridRow: row,
                      gridColumn: col,
                      animation: isMonopolyGlow
                        ? 'emlakMonopolyGlow 720ms ease-in-out 3'
                        : undefined,
                    }}
                    className={`relative flex flex-col justify-between overflow-hidden text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] select-none ${tileBg} ${
                      isMonopolyGlow
                        ? 'z-20'
                        : isTrail
                        ? 'ring-2 ring-inset ring-[#d97706] bg-[#fef3c7] z-10'
                        : isPending
                        ? 'ring-2 ring-inset ring-[#059669] bg-[#ecfdf5] z-10'
                        : isSelected
                        ? 'ring-2 ring-inset ring-[#b45309] z-10'
                        : ''
                    } ${prop?.mortgaged ? 'opacity-65' : ''}`}
                  >
                    {/* City Color Header Band + Crisp Houses / Hotel with Build Pop */}
                    {tile.kind === 'city' && tile.color ? (
                      <div
                        className="w-full h-3.5 sm:h-4 px-1 flex items-center justify-center gap-0.5 shrink-0 border-b border-black/15"
                        style={{ backgroundColor: tile.color }}
                      >
                        {prop &&
                          prop.houses > 0 &&
                          prop.houses < 5 &&
                          Array.from({ length: prop.houses }).map((_, hIdx) => {
                            const animateHouse =
                              isNewlyBuilt && !builtTileFx?.isHotel && hIdx === prop.houses - 1;
                            return (
                              <span
                                key={animateHouse ? `h-${hIdx}-${builtTileFx?.uid}` : hIdx}
                                style={{
                                  animation: animateHouse
                                    ? 'emlakHousePop 480ms cubic-bezier(0.22, 1, 0.36, 1)'
                                    : undefined,
                                }}
                                className="w-2 h-2 rounded-[2px] bg-[#22c55e] border border-white shadow-sm"
                                title={`${prop.houses} Ev`}
                              />
                            );
                          })}
                        {prop && prop.houses === 5 && (
                          <span
                            key={isNewlyBuilt && builtTileFx?.isHotel ? `ht-${builtTileFx.uid}` : 'ht'}
                            style={{
                              animation:
                                isNewlyBuilt && builtTileFx?.isHotel
                                  ? 'emlakHotelDrop 520ms cubic-bezier(0.22, 1, 0.36, 1)'
                                  : undefined,
                            }}
                            className="px-1 rounded-[2px] bg-[#dc2626] border border-white text-white text-[8px] font-black leading-tight shadow-sm"
                          >
                            OTEL
                          </span>
                        )}
                        {canBuildHere && (!prop || prop.houses < 5) && (
                          <span className="ml-auto w-2 h-2 rounded-full bg-[#fef08a] border border-black/40" />
                        )}
                      </div>
                    ) : tile.kind === 'station' ? (
                      <div className="w-full h-2 bg-[#334155] shrink-0" />
                    ) : (
                      <div className="w-full h-1 shrink-0" />
                    )}

                    {/* Center Tile Name, Icon & Price */}
                    <div className="flex-1 px-0.5 sm:px-1 flex flex-col items-center justify-center text-center leading-[1.12] min-h-0">
                      {tile.kind === 'station' && (
                        <TrainFront className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#334155] mb-0.5 shrink-0" />
                      )}
                      {tile.kind === 'chance' && (
                        <Sparkles className="w-3.5 h-3.5 text-[#d97706] mb-0.5 shrink-0" />
                      )}
                      {tile.kind === 'treasury' && (
                        <Landmark className="w-3.5 h-3.5 text-[#0284c7] mb-0.5 shrink-0" />
                      )}
                      {tile.kind === 'tax' && (
                        <Coins className="w-3.5 h-3.5 text-[#dc2626] mb-0.5 shrink-0" />
                      )}
                      {tile.kind === 'goto_jail' && (
                        <ShieldAlert className="w-3.5 h-3.5 text-[#dc2626] mb-0.5 shrink-0" />
                      )}
                      {tile.kind === 'parking' && (
                        <ParkingCircle className="w-3.5 h-3.5 text-[#b45309] mb-0.5 shrink-0" />
                      )}
                      {tile.kind === 'start' && (
                        <MapPin className="w-3.5 h-3.5 text-[#059669] mb-0.5 shrink-0" />
                      )}
                      <span
                        className={`font-bold tracking-tight line-clamp-2 ${
                          isCorner
                            ? 'text-[8.5px] sm:text-[10px] text-[#1c1917]'
                            : 'text-[8.5px] sm:text-[10px] text-[#1c1917]'
                        }`}
                      >
                        {tile.shortName}
                      </span>
                      {tile.price && (
                        <span className="font-mono-num text-[8px] sm:text-[9px] font-semibold text-[#57534e] mt-0.5">
                          {tile.price}₺
                        </span>
                      )}
                      {tile.kind === 'tax' && tile.taxAmount && (
                        <span className="font-mono-num text-[8px] sm:text-[9px] font-bold text-[#b91c1c] mt-0.5">
                          -{tile.taxAmount}₺
                        </span>
                      )}
                      {tile.kind === 'start' && (
                        <span className="font-mono-num text-[8px] sm:text-[9px] font-bold text-[#047857] mt-0.5">
                          +2000₺
                        </span>
                      )}
                      {prop?.mortgaged && (
                        <span className="text-[7px] font-black tracking-tight text-[#b91c1c]">
                          İPOTEKLİ
                        </span>
                      )}
                    </div>

                    {/* Owner Ribbon Bar along Bottom */}
                    <div
                      className="w-full h-1.5 shrink-0"
                      style={{
                        backgroundColor: ownerColor ?? 'transparent',
                      }}
                    />
                  </button>
                );
              })}

              {/* Inner 6x6 Classic Bright Anadolu Mint Board Center */}
              <div
                style={{ gridRow: '2 / span 6', gridColumn: '2 / span 6' }}
                className="relative bg-gradient-to-br from-[#d9eee0] via-[#cbe6d4] to-[#bdddc8] p-3 sm:p-4 flex flex-col items-center justify-between text-center overflow-hidden"
              >
                {/* Subtle classic inner board frame */}
                <div className="pointer-events-none absolute inset-2 rounded-lg border border-[#7ea88c]/55" />

                {/* Header: Brand & Free Parking Pot */}
                <div className="relative z-10 space-y-1 pt-0.5">
                  <div className="inline-block px-3 py-0.5 rounded-md bg-[#14532d] text-[#fefce8] font-display text-sm sm:text-lg font-bold tracking-wider shadow-sm">
                    ANADOLU EMLAK
                  </div>
                  <div
                    key={potPulseKey}
                    style={{
                      animation:
                        potPulseKey > 0 ? 'emlakPotPulse 450ms cubic-bezier(0.22, 1, 0.36, 1)' : undefined,
                    }}
                    className="text-[11px] sm:text-xs font-medium text-[#1e4631]"
                  >
                    Otopark Havuzu{' '}
                    <span className="font-mono-num font-bold text-[#92400e]">
                      <AnimatedTL value={state.freeParkingPot} />
                    </span>
                  </div>
                </div>

                {/* Victory Confetti Shower across Center Board */}
                {state.turnPhase === 'game_over' && state.winnerSeat !== null && (
                  <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
                    {VICTORY_CONFETTI.map((c) => (
                      <span
                        key={c.id}
                        style={
                          {
                            left: `${c.leftPct}%`,
                            top: '-8px',
                            width: `${c.width}px`,
                            height: `${c.height}px`,
                            backgroundColor: c.color,
                            '--confetti-dx': `${c.dx}px`,
                            '--confetti-rot': `${c.rot}deg`,
                            animation: `emlakConfettiFall ${c.durationMs}ms linear ${c.delayMs}ms infinite`,
                          } as React.CSSProperties
                        }
                        className="absolute rounded-[2px] shadow-xs"
                      />
                    ))}
                  </div>
                )}

                {/* Center Action Stage: Winner / Dice / Event Card / Buy Prompt / Turn Controls */}
                <div className="relative z-10 w-full max-w-[290px] flex flex-col items-center gap-2.5 my-auto">
                  {state.turnPhase === 'game_over' && state.winnerSeat !== null ? (
                    <div
                      style={{
                        animation: 'emlakCardFlip 520ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                      className="relative z-30 w-full p-4 rounded-xl bg-white border-2 border-[#d97706] shadow-lg space-y-3"
                    >
                      <Trophy className="w-8 h-8 text-[#d97706] mx-auto" />
                      <div>
                        <div className="font-display text-lg font-bold text-[#1c1917]">
                          {seatNames[state.winnerSeat] ?? `${state.winnerSeat + 1}. Oyuncu`} Kazandı!
                        </div>
                        <div className="text-xs text-[#57534e] mt-0.5">
                          Tüm Anadolu tapularının tek hâkimi oldu.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onRematch}
                        className="w-full min-h-[42px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f766e] hover:bg-[#0d655e] text-white font-bold text-xs sm:text-sm transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Yeni Oyun Başlat
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Dice Display with Roll Tumble */}
                      {state.dice && (
                        <div className="flex flex-col items-center gap-1">
                          <div className="flex items-center gap-3">
                            <DieFace value={state.dice[0]} rollKey={rollAnimKey} />
                            <DieFace value={state.dice[1]} rollKey={rollAnimKey} />
                          </div>
                          {state.rolledDouble && !currentPlayer?.inJail && (
                            <span className="text-[11px] font-bold text-[#b45309]">
                              Çift geldi ({state.dice[0]}–{state.dice[1]}) · Tekrar atış hakkı
                            </span>
                          )}
                        </div>
                      )}

                      {/* Drawn Chance / Treasury Event Card with 3D Flip Reveal */}
                      {state.lastCard && !isAnyPawnMoving && (
                        <div
                          key={`card-${cardFlipKey}`}
                          style={{
                            animation: 'emlakCardFlip 480ms cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                          className={`w-full px-3 py-2.5 rounded-xl bg-[#fffdf8] border-2 shadow-md text-left ${
                            state.lastCard.deck === 'chance'
                              ? 'border-[#f59e0b]/80'
                              : 'border-[#0284c7]/75'
                          }`}
                        >
                          <div
                            className={`text-[10px] font-bold flex items-center gap-1 ${
                              state.lastCard.deck === 'chance'
                                ? 'text-[#b45309]'
                                : 'text-[#0369a1]'
                            }`}
                          >
                            {state.lastCard.deck === 'chance' ? (
                              <Sparkles className="w-3 h-3 shrink-0" />
                            ) : (
                              <Landmark className="w-3 h-3 shrink-0" />
                            )}
                            <span>
                              {state.lastCard.deck === 'chance' ? 'Şans Kartı' : 'Devlet Hazinesi'} ·{' '}
                              {state.lastCard.title}
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs text-[#292524] mt-1 leading-snug">
                            {state.lastCard.description}
                          </p>
                        </div>
                      )}

                      {/* Pending Unowned Property Buy Prompt */}
                      {state.turnPhase === 'await_decision' && pendingTile && !isAnyPawnMoving && (
                        <div className="w-full rounded-xl bg-white border-2 border-[#cbbba0] shadow-md overflow-hidden">
                          {pendingTile.color && (
                            <div
                              className="h-2.5 w-full"
                              style={{ backgroundColor: pendingTile.color }}
                            />
                          )}
                          <div className="p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs sm:text-sm font-bold text-[#1c1917] truncate">
                                {pendingTile.name}
                              </span>
                              <span className="font-mono-num text-xs sm:text-sm font-bold text-[#0f766e] shrink-0">
                                {formatTL(pendingTile.price ?? 0)}
                              </span>
                            </div>
                            {isMyTurn ? (
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  disabled={!canAffordPending}
                                  onClick={() => send({ kind: 'buy' })}
                                  className="min-h-[40px] px-3 py-2 rounded-lg bg-[#15803d] hover:bg-[#166534] disabled:opacity-40 text-white font-bold text-xs transition-colors whitespace-nowrap"
                                >
                                  Tapuyu Al
                                </button>
                                <button
                                  type="button"
                                  onClick={() => send({ kind: 'skip_buy' })}
                                  className="min-h-[40px] px-3 py-2 rounded-lg bg-[#f3ede2] hover:bg-[#e7decb] border border-[#cbbba0] text-[#292524] font-semibold text-xs transition-colors whitespace-nowrap"
                                >
                                  Pas Geç
                                </button>
                              </div>
                            ) : (
                              <p className="text-[11px] text-[#57534e]">
                                {currentSeatName} karar veriyor...
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Moving Status Hint while Pawn is Hopping */}
                      {isAnyPawnMoving && (
                        <div className="text-xs font-semibold text-[#14532d]">
                          {currentSeatName} ilerliyor...
                        </div>
                      )}

                      {/* Turn Action Buttons */}
                      {isMyTurn && state.turnPhase === 'await_roll' && !isAnyPawnMoving && (
                        <div className="w-full flex flex-col items-center gap-2">
                          {currentPlayer?.inJail && (
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              <button
                                type="button"
                                disabled={(currentPlayer?.cash ?? 0) < EMLAK_JAIL_BAIL}
                                onClick={() => send({ kind: 'pay_jail' })}
                                className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#fef3c7] disabled:opacity-40 border border-[#d97706] text-[#92400e] text-xs font-bold shadow-xs whitespace-nowrap"
                              >
                                500 ₺ Kefalet Öde
                              </button>
                              {(currentPlayer?.jailFreeCards ?? 0) > 0 && (
                                <button
                                  type="button"
                                  onClick={() => send({ kind: 'use_jail_card' })}
                                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold shadow-xs whitespace-nowrap"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                  Avukat Kartı
                                </button>
                              )}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => send({ kind: 'roll' })}
                            className="min-h-[44px] px-7 py-2.5 rounded-xl bg-[#d97706] hover:bg-[#b45309] active:scale-[0.98] text-white font-bold text-sm shadow-[0_6px_16px_rgba(180,83,9,0.32)] flex items-center gap-2 transition-all whitespace-nowrap"
                          >
                            <Dices className="w-4 h-4" />
                            {currentPlayer?.inJail ? 'Çift İçin Zar At' : 'Zar At'}
                          </button>
                        </div>
                      )}

                      {isMyTurn && state.turnPhase === 'turn_end' && !isAnyPawnMoving && (
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          {(currentPlayer?.cash ?? 0) < 0 ? (
                            <div className="p-2.5 rounded-xl bg-[#fef2f2] border border-[#f87171] space-y-1.5">
                              <p className="text-[11px] font-semibold text-[#991b1b]">
                                Bakiyen eksi! Tapu ipotek et / ev sat veya iflas et.
                              </p>
                              <button
                                type="button"
                                onClick={() => send({ kind: 'declare_bankrupt' })}
                                className="px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold text-xs whitespace-nowrap"
                              >
                                İflas Et
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => send({ kind: 'end_turn' })}
                              className="min-h-[42px] px-6 py-2 rounded-xl bg-[#0f766e] hover:bg-[#0d655e] active:scale-[0.98] text-white font-bold text-sm shadow-md transition-all whitespace-nowrap"
                            >
                              {state.rolledDouble && !currentPlayer?.inJail
                                ? 'Tekrar Zar At (Çift!)'
                                : 'Sırayı Bitir'}
                            </button>
                          )}
                        </div>
                      )}

                      {!isMyTurn && state.turnPhase !== 'await_decision' && !isAnyPawnMoving && (
                        <p className="text-xs font-medium text-[#1e4631]">
                          Sıra <strong className="text-[#14532d]">{currentSeatName}</strong> oyuncusunda...
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* Quiet Turn Footer inside Center Board */}
                <div className="relative z-10 text-[11px] font-medium text-[#1e4631]/80 truncate max-w-full">
                  {practiceMode
                    ? `Pratik Modu · Aktif: ${currentSeatName}`
                    : `Sıra: ${currentSeatName}`}
                </div>

                {/* Animated Banknote Flight Spotlight (Rent / Transfer / Tax / Jackpot) */}
                {spotlightEvent && (() => {
                  const ev = spotlightEvent.event;
                  const fromSeat = ev.fromSeat;
                  const toSeat = ev.toSeat;
                  const fromName =
                    fromSeat !== undefined
                      ? seatNames[fromSeat] ?? `${fromSeat + 1}. Oyuncu`
                      : 'Otopark';
                  const toName =
                    toSeat !== undefined
                      ? seatNames[toSeat] ?? `${toSeat + 1}. Oyuncu`
                      : 'Otopark';
                  const isJackpot = ev.kind === 'parking_jackpot';
                  const isRentOrTransfer = ev.kind === 'rent' || ev.kind === 'transfer';

                  return (
                    <div
                      key={spotlightEvent.uid}
                      style={{
                        animation: 'emlakTransferBanner 1900ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                      }}
                      className="pointer-events-none absolute inset-x-3 sm:inset-x-5 top-14 sm:top-16 z-30 rounded-xl bg-white/97 border-2 border-[#d97706] shadow-[0_12px_30px_rgba(30,20,10,0.28)] px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide text-[#92400e]">
                        <span className="truncate">{ev.title}</span>
                        {ev.amount !== undefined && (
                          <span
                            className={`font-mono-num text-xs font-black shrink-0 ${
                              isJackpot ? 'text-[#059669]' : 'text-[#dc2626]'
                            }`}
                          >
                            {isJackpot ? '+' : ''}
                            {formatTL(ev.amount)}
                          </span>
                        )}
                      </div>

                      {/* Payer -> Flying Banknotes -> Receiver */}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        {/* Left Actor */}
                        <div className="flex items-center gap-1.5 min-w-0 max-w-[38%]">
                          {fromSeat !== undefined ? (
                            <span
                              className="w-6 h-6 rounded-full flex items-center justify-center text-white shrink-0 shadow-xs"
                              style={{
                                backgroundColor: PAWN_META[fromSeat % PAWN_META.length].bg,
                              }}
                            >
                              <PawnIcon seat={fromSeat} className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span className="w-6 h-6 rounded-full bg-[#fef3c7] text-[#b45309] flex items-center justify-center shrink-0 border border-[#f59e0b]">
                              <ParkingCircle className="w-3.5 h-3.5" />
                            </span>
                          )}
                          <span className="text-[11px] font-bold text-[#1c1917] truncate">
                            {fromName}
                          </span>
                        </div>

                        {/* 3 Staggered Flying Turkish Lira Banknotes */}
                        <div className="relative flex-1 h-7 flex items-center justify-center overflow-visible">
                          <div className="w-full h-[2px] bg-gradient-to-r from-[#dc2626]/25 via-[#d97706]/50 to-[#059669]/35 rounded-full" />
                          {[0, 140, 280].map((delayMs, idx) => (
                            <span
                              key={idx}
                              style={{
                                animation: `emlakBillFly 820ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms 2 both`,
                              }}
                              className={`absolute flex items-center gap-0.5 px-1.5 py-0.5 rounded-[4px] border text-[10px] font-black shadow-sm ${
                                isJackpot
                                  ? 'bg-[#fef08a] border-[#ca8a04] text-[#854d0e]'
                                  : isRentOrTransfer
                                  ? 'bg-[#dcfce7] border-[#15803d] text-[#14532d]'
                                  : 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]'
                              }`}
                            >
                              <Banknote className="w-3 h-3" />
                              ₺
                            </span>
                          ))}
                        </div>

                        {/* Right Actor */}
                        <div className="flex items-center justify-end gap-1.5 min-w-0 max-w-[38%]">
                          <span className="text-[11px] font-bold text-[#1c1917] truncate">
                            {toName}
                          </span>
                          {toSeat !== undefined ? (
                            <span
                              className="w-6 h-6 rounded-full flex items-center justify-center text-white shrink-0 shadow-xs"
                              style={{
                                backgroundColor: PAWN_META[toSeat % PAWN_META.length].bg,
                              }}
                            >
                              <PawnIcon seat={toSeat} className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span className="w-6 h-6 rounded-full bg-[#fef3c7] text-[#b45309] flex items-center justify-center shrink-0 border border-[#f59e0b]">
                              <ParkingCircle className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Color-Group Monopoly (Tekel 2× Kira) Celebration Banner */}
                {monopolyBanner && (
                  <div
                    key={monopolyBanner.uid}
                    style={{
                      animation: 'emlakTransferBanner 2300ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                    }}
                    className="pointer-events-none absolute inset-x-3 sm:inset-x-5 top-14 sm:top-16 z-35 rounded-xl bg-white border-2 border-[#f59e0b] shadow-[0_14px_34px_rgba(180,83,9,0.32)] overflow-hidden"
                  >
                    <div
                      className="px-3 py-1 flex items-center justify-between text-[10px] font-black tracking-wide text-white"
                      style={{ backgroundColor: EMLAK_GROUP_COLORS[monopolyBanner.group].hex }}
                    >
                      <span className="flex items-center gap-1">
                        <Crown className="w-3 h-3" />
                        TEKEL TAMAMLANDI!
                      </span>
                      <span>2× KİRA</span>
                    </div>
                    <div className="px-3 py-2 text-center">
                      <div className="text-xs sm:text-sm font-bold text-[#1c1917]">
                        {monopolyBanner.ownerName} · {monopolyBanner.title}
                      </div>
                      <div className="text-[11px] font-medium text-[#047857] mt-0.5">
                        {monopolyBanner.subtitle}
                      </div>
                    </div>
                  </div>
                )}

                {/* Dramatic Bankruptcy Stamp Banner */}
                {bankruptBanner && (
                  <div
                    key={bankruptBanner.uid}
                    style={{
                      animation: 'emlakTransferBanner 2150ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                    }}
                    className="pointer-events-none absolute inset-x-4 sm:inset-x-6 top-16 z-35 rounded-xl bg-[#fef2f2] border-2 border-[#dc2626] shadow-[0_14px_34px_rgba(185,28,28,0.28)] px-3 py-2.5 text-center"
                  >
                    <div className="flex items-center justify-center gap-1.5 text-xs font-black text-[#b91c1c] tracking-wide">
                      <ShieldAlert className="w-4 h-4" />
                      İFLAS ETTİ!
                    </div>
                    <div className="text-xs font-bold text-[#1c1917] mt-0.5">
                      {bankruptBanner.seatName} oyundan elendi · Tapuları bankaya geçti.
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* GPU-Composited Animated Pawn Layer floating over the 8x8 Grid */}
            <div className="pointer-events-none absolute inset-[2px] z-20">
              {state.activeSeats.map((seat) => {
                const p = state.players[seat];
                if (!p || p.bankrupt) return null;

                const tileIdx = visualPositions[seat] ?? p.position;
                const { row, col } = getTileGridPos(tileIdx);
                const shared = visualOccupantsByTile[tileIdx] ?? [seat];
                const slotIdx = Math.max(0, shared.indexOf(seat));
                const { dx, dy } = getMultiPawnOffset(slotIdx, shared.length);

                const pawnStyle = PAWN_META[seat % PAWN_META.length];
                const isTurn = seat === state.currentSeat && state.turnPhase !== 'game_over';
                const hopKey = hopCounts[seat] ?? 0;
                const moveMs = stepDurations[seat] ?? 135;

                const translateX = (col - 1) * 100 + dx;
                const translateY = (row - 1) * 100 + dy;

                return (
                  <div
                    key={seat}
                    style={{
                      width: '12.5%',
                      height: '12.5%',
                      transform: `translate3d(${translateX}%, ${translateY}%, 0)`,
                      transitionProperty: 'transform',
                      transitionDuration: `${moveMs}ms`,
                      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                      zIndex: isTurn ? 30 : 20 + seat,
                    }}
                    className="absolute top-0 left-0 flex items-center justify-center will-change-transform"
                  >
                    <div className="relative flex flex-col items-center justify-center">
                      {/* Dynamic Ground Shadow */}
                      <span
                        key={`sh-${hopKey}`}
                        style={{
                          animation:
                            hopKey > 0
                              ? `emlakShadowBounce ${Math.max(140, moveMs)}ms ease-out`
                              : undefined,
                        }}
                        className="absolute -bottom-1 w-5 sm:w-6 h-2 rounded-full bg-black/40 blur-[1px]"
                      />
                      {/* Hopping Tactile Pawn Figure */}
                      <div
                        key={`hop-${hopKey}`}
                        style={{
                          backgroundColor: pawnStyle.bg,
                          borderColor: pawnStyle.border,
                          animation:
                            hopKey > 0
                              ? `emlakPawnHop ${Math.max(140, moveMs)}ms cubic-bezier(0.22, 1, 0.36, 1)`
                              : undefined,
                        }}
                        className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 shadow-[0_3px_8px_rgba(0,0,0,0.35)] flex items-center justify-center ${
                          isTurn ? 'ring-2 ring-[#fef08a] scale-110' : ''
                        }`}
                      >
                        <PawnIcon seat={seat} className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                        <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-[#1c1917] text-white text-[8px] font-black flex items-center justify-center border border-white">
                          {seat + 1}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Floating Tile Burst Layer (Rent / Tax / Start Salary / Tapu / Build / Jail Popups) */}
            {tileBursts.length > 0 && (
              <div className="pointer-events-none absolute inset-[2px] z-40 overflow-visible">
                {tileBursts.map((burst) => {
                  const { row, col } = getTileGridPos(burst.tileIndex);
                  const tx = (col - 1) * 100;
                  const ty = (row - 1) * 100;
                  const toneClasses =
                    burst.tone === 'loss'
                      ? 'bg-[#dc2626] text-white border-white'
                      : burst.tone === 'gain'
                      ? 'bg-[#059669] text-white border-white'
                      : burst.tone === 'jail'
                      ? 'bg-[#1e293b] text-[#fef08a] border-[#f87171]'
                      : 'bg-[#d97706] text-white border-[#fef3c7]';

                  return (
                    <div
                      key={burst.uid}
                      style={{
                        width: '12.5%',
                        height: '12.5%',
                        transform: `translate3d(${tx}%, ${ty}%, 0)`,
                      }}
                      className="absolute top-0 left-0 flex items-center justify-center"
                    >
                      <span
                        style={{
                          animation: 'emlakTileFloat 1550ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                        }}
                        className={`px-2 py-0.5 rounded-md border-2 font-mono-num text-[10px] sm:text-[11px] font-black whitespace-nowrap shadow-[0_6px_14px_rgba(0,0,0,0.32)] ${toneClasses}`}
                      >
                        {burst.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Sidebar: Bright Parchment Players, Classic Tapu Deed Card & Activity Log */}
      <aside className="w-full lg:w-80 xl:w-[350px] shrink-0 bg-[#faf6ee] border-t lg:border-t-0 lg:border-l border-[#d4c6b0] flex flex-col min-h-0">
        {/* Players Cash, Net Worth & Clickable Mini Tapu Portfolio */}
        <div className="p-3.5 border-b border-[#e2d6c3] space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#44403c]">
            <span>Oyuncular</span>
            <span className="font-normal text-[11px] text-[#78716c]">Nakit / Toplam</span>
          </div>
          <div className="space-y-2">
            {state.activeSeats.map((seat) => {
              const p = state.players[seat];
              if (!p) return null;
              const pawnStyle = PAWN_META[seat % PAWN_META.length];
              const isTurn = seat === state.currentSeat && state.turnPhase !== 'game_over';
              const ownedTiles = ownedTilesBySeat[seat] ?? [];
              const netWorth = getPlayerNetWorth(state, seat);

              const seatDeltas = cashDeltas.filter((d) => d.seat === seat);
              const latestDelta = seatDeltas[seatDeltas.length - 1] ?? null;

              const isShaking = bankruptShakeSeat === seat;

              return (
                <div
                  key={seat}
                  style={{
                    animation: isShaking ? 'emlakBankruptShake 520ms ease-in-out' : undefined,
                  }}
                  className={`relative px-3 py-2 rounded-xl border transition-colors ${
                    p.bankrupt
                      ? 'bg-[#f5f0e6] border-[#e5d8c5] opacity-55'
                      : latestDelta
                      ? latestDelta.positive
                        ? 'bg-[#ecfdf5] border-[#10b981] shadow-sm'
                        : 'bg-[#fef2f2] border-[#ef4444] shadow-sm'
                      : isTurn
                      ? 'bg-[#fffbeb] border-[#d97706] shadow-xs'
                      : 'bg-white border-[#e2d6c3]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-6 h-6 rounded-full text-white flex items-center justify-center shrink-0 shadow-xs"
                        style={{ backgroundColor: pawnStyle.bg }}
                      >
                        <PawnIcon seat={seat} className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#1c1917] truncate">
                          {seatNames[seat] ?? `${seat + 1}. Oyuncu`}
                        </div>
                        <div className="text-[10px] text-[#78716c] truncate">
                          {p.bankrupt
                            ? 'İflas etti'
                            : `${ownedTiles.length} tapu${p.inJail ? ' · Nezarette' : ''}${
                                p.jailFreeCards > 0 ? ` · ${p.jailFreeCards} avukat kartı` : ''
                              }`}
                        </div>
                      </div>
                    </div>
                    <div className="relative text-right font-mono-num shrink-0">
                      {/* Floating + / - Cash Delta Animation */}
                      {seatDeltas.map((d) => (
                        <span
                          key={d.uid}
                          style={{
                            animation: 'emlakCashDelta 1600ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                          }}
                          className={`pointer-events-none absolute -top-4 right-0 text-[11px] font-black whitespace-nowrap drop-shadow-xs ${
                            d.positive ? 'text-[#059669]' : 'text-[#dc2626]'
                          }`}
                        >
                          {d.positive ? '+' : '-'}
                          {formatTL(d.amount)}
                        </span>
                      ))}
                      <div
                        className={`text-xs font-bold ${
                          p.cash < 0 ? 'text-[#dc2626]' : 'text-[#0f766e]'
                        }`}
                      >
                        <AnimatedTL value={p.cash} />
                      </div>
                      <div className="text-[10px] text-[#78716c]">
                        <AnimatedTL value={netWorth} />
                      </div>
                    </div>
                  </div>

                  {/* Clickable Owned Property Swatches for Quick Inspection/Building */}
                  {ownedTiles.length > 0 && !p.bankrupt && (
                    <div className="mt-1.5 pt-1.5 border-t border-[#f0e7d8] flex flex-wrap gap-1">
                      {ownedTiles.map((tIdx) => {
                        const t = EMLAK_BOARD[tIdx];
                        const pr = state.properties[tIdx];
                        if (!t) return null;
                        return (
                          <button
                            key={tIdx}
                            type="button"
                            onClick={() => setSelectedTileIdx(tIdx)}
                            title={`${t.name}${pr?.houses ? ` (${pr.houses === 5 ? 'Otel' : `${pr.houses} Ev`})` : ''}${pr?.mortgaged ? ' · İpotekli' : ''}`}
                            style={{
                              backgroundColor: t.color ?? '#475569',
                            }}
                            className={`h-3.5 px-1.5 rounded-[4px] text-[9px] font-bold text-white leading-none flex items-center gap-0.5 hover:brightness-110 transition-all ${
                              selectedTileIdx === tIdx ? 'ring-2 ring-[#1c1917]' : ''
                            } ${pr?.mortgaged ? 'opacity-45' : ''}`}
                          >
                            <span className="truncate max-w-[54px]">{t.shortName}</span>
                            {pr && pr.houses > 0 && (
                              <span className="text-[8px] text-[#fef08a]">
                                {pr.houses === 5 ? '★' : pr.houses}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Classic Physical Tapu Senedi (Title Deed) Inspector */}
        <div className="p-3.5 border-b border-[#e2d6c3]">
          <div className="rounded-xl bg-white border-2 border-[#cbbba0] shadow-xs overflow-hidden">
            {inspectedTile.color ? (
              <div
                className="px-3.5 py-2 flex items-center justify-between text-xs font-bold text-white"
                style={{ backgroundColor: inspectedTile.color }}
              >
                <span className="truncate">{inspectedTile.name}</span>
                {inspectedTile.group && (
                  <span className="text-[10px] font-medium opacity-95 shrink-0">
                    {EMLAK_GROUP_COLORS[inspectedTile.group].label}
                  </span>
                )}
              </div>
            ) : (
              <div className="px-3.5 py-2 bg-[#f3ede2] border-b border-[#e2d6c3] flex items-center justify-between">
                <span className="text-xs font-bold text-[#1c1917]">{inspectedTile.name}</span>
                <span className="text-[10px] font-medium text-[#78716c]">Kare Bilgisi</span>
              </div>
            )}

            <div className="p-3 space-y-2">
              {inspectedTile.kind === 'city' && inspectedTile.rents ? (
                <>
                  <div className="flex items-center justify-between text-xs text-[#57534e]">
                    <span>Tapu Bedeli</span>
                    <span className="font-mono-num font-bold text-[#1c1917]">
                      {formatTL(inspectedTile.price ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#57534e]">
                    <span>Sahibi</span>
                    <span className="font-semibold text-[#1c1917]">
                      {inspectedProp
                        ? `${seatNames[inspectedProp.ownerSeat] ?? `${inspectedProp.ownerSeat + 1}. Oyuncu`}${
                            inspectedProp.mortgaged ? ' (İpotekli)' : ''
                          }`
                        : 'Bankada'}
                    </span>
                  </div>
                  {inspectedProp && !inspectedProp.mortgaged && (
                    <div className="flex items-center justify-between text-xs text-[#047857] font-bold">
                      <span>Güncel Kira</span>
                      <span className="font-mono-num">
                        {formatTL(computeTileRent(state, inspectedTile.index))}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#ede4d4] grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono-num text-[#44403c]">
                    <div className="flex justify-between">
                      <span className="text-[#78716c]">Arsa</span>
                      <span>{inspectedTile.rents[0]}₺</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#78716c]">Tekel 2×</span>
                      <span>{inspectedTile.rents[0] * 2}₺</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#78716c]">1 Ev</span>
                      <span>{inspectedTile.rents[1]}₺</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#78716c]">2 Ev</span>
                      <span>{inspectedTile.rents[2]}₺</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#78716c]">3 Ev</span>
                      <span>{inspectedTile.rents[3]}₺</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#78716c]">4 Ev</span>
                      <span>{inspectedTile.rents[4]}₺</span>
                    </div>
                    <div className="col-span-2 flex justify-between pt-1 border-t border-[#f3ede2] font-bold text-[#b45309]">
                      <span>Otel Kirası</span>
                      <span>{inspectedTile.rents[5]}₺</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-[#78716c] leading-snug">
                    Ev/Otel Maliyeti: <strong className="text-[#44403c]">{formatTL(inspectedTile.houseCost ?? 0)}</strong> · İnşaat için aynı renk grubundaki iki şehre sahip olmalısın.
                  </div>
                </>
              ) : inspectedTile.kind === 'station' ? (
                <>
                  <div className="flex items-center justify-between text-xs text-[#57534e]">
                    <span>Gar Bedeli</span>
                    <span className="font-mono-num font-bold text-[#1c1917]">
                      {formatTL(inspectedTile.price ?? 1500)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#57534e]">
                    <span>Sahibi</span>
                    <span className="font-semibold text-[#1c1917]">
                      {inspectedProp
                        ? seatNames[inspectedProp.ownerSeat] ??
                          `${inspectedProp.ownerSeat + 1}. Oyuncu`
                        : 'Bankada'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#ede4d4] grid grid-cols-2 gap-1 text-[11px] font-mono-num text-[#44403c]">
                    <span>1 Gar: {EMLAK_STATION_RENTS[1]}₺</span>
                    <span>2 Gar: {EMLAK_STATION_RENTS[2]}₺</span>
                    <span>3 Gar: {EMLAK_STATION_RENTS[3]}₺</span>
                    <span>4 Gar: {EMLAK_STATION_RENTS[4]}₺</span>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#57534e] leading-relaxed">
                  {inspectedTile.kind === 'start'
                    ? 'Her turda geçince +2.000 ₺ maaş, tam üzerine gelince ekstra +500 ₺ bonus kazanırsın.'
                    : inspectedTile.kind === 'parking'
                    ? `Vergiler ve cezalar burada birikir. Üzerine gelen oyuncu ${formatTL(
                        state.freeParkingPot
                      )} ikramiyeyi kapar!`
                    : inspectedTile.kind === 'jail'
                    ? 'Nezaretteyken çift atarak, 500 ₺ kefalet ödeyerek veya Avukat Kartı ile çıkabilirsin.'
                    : inspectedTile.kind === 'goto_jail'
                    ? 'Üzerine gelen oyuncu doğrudan Nezarete gönderilir.'
                    : inspectedTile.kind === 'tax'
                    ? `${formatTL(inspectedTile.taxAmount ?? 1000)} vergi otopark havuzuna aktarılır.`
                    : 'Sürpriz kazançlar, cezalar veya şehir yolculukları içeren kart çekilir.'}
                </p>
              )}

              {/* Owner Property Management Buttons */}
              {isMyTurn && inspectedProp && inspectedProp.ownerSeat === actingSeat && (
                <div className="pt-2 border-t border-[#ede4d4] flex flex-wrap gap-1.5">
                  {inspectedTile.kind === 'city' && inspectedTile.group && (
                    <>
                      <button
                        type="button"
                        disabled={!canBuildSelected}
                        onClick={() =>
                          send({ kind: 'build_house', tileIndex: inspectedTile.index })
                        }
                        title={
                          ownsFullColorGroup(state, actingSeat, inspectedTile.group)
                            ? 'Ev / Otel inşa et'
                            : 'İnşaat için renk grubundaki iki şehre sahip olmalısın'
                        }
                        className="flex-1 min-h-[36px] flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#15803d] hover:bg-[#166534] disabled:opacity-35 text-white text-[11px] font-bold whitespace-nowrap"
                      >
                        {inspectedProp.houses === 4 ? (
                          <Building2 className="w-3.5 h-3.5" />
                        ) : (
                          <Home className="w-3.5 h-3.5" />
                        )}
                        {inspectedProp.houses === 4 ? 'Otel Yap' : 'Ev Yap'}
                      </button>
                      <button
                        type="button"
                        disabled={!canSellSelected}
                        onClick={() =>
                          send({ kind: 'sell_house', tileIndex: inspectedTile.index })
                        }
                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#f3ede2] hover:bg-[#e7decb] disabled:opacity-35 border border-[#cbbba0] text-[#292524] text-[11px] font-semibold whitespace-nowrap"
                      >
                        Ev Sat
                      </button>
                    </>
                  )}
                  {!inspectedProp.mortgaged ? (
                    <button
                      type="button"
                      disabled={!canMortgageSelected}
                      onClick={() => send({ kind: 'mortgage', tileIndex: inspectedTile.index })}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#f3ede2] hover:bg-[#e7decb] disabled:opacity-35 border border-[#cbbba0] text-[#92400e] text-[11px] font-semibold whitespace-nowrap"
                    >
                      İpotek (+{Math.floor((inspectedTile.price ?? 0) * 0.5)}₺)
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canUnmortgageSelected}
                      onClick={() => send({ kind: 'unmortgage', tileIndex: inspectedTile.index })}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#d97706] hover:bg-[#b45309] disabled:opacity-35 text-white text-[11px] font-bold whitespace-nowrap"
                    >
                      İpotek Kaldır ({Math.round((inspectedTile.price ?? 0) * 0.55)}₺)
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Game Activity Feed */}
        <div className="flex-1 min-h-[120px] overflow-y-auto p-3.5 space-y-1.5 bg-[#f5efe4]">
          <div className="text-[11px] font-bold text-[#57534e]">Masa Günlüğü</div>
          {state.log.map((entry, idx) => (
            <div
              key={idx}
              className={`text-[11px] leading-snug ${
                idx === 0 ? 'text-[#1c1917] font-semibold' : 'text-[#57534e]'
              }`}
            >
              {entry}
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
