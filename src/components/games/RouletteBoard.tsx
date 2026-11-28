import { useEffect, useMemo, useRef, useState } from 'react';
import { Coins, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import type { CafePlayer } from '../../shared/types';
import { STARTING_CHIPS } from '../../shared/types';
import {
  ROULETTE_CHIP_VALUES,
  ROULETTE_SPIN_DURATION_MS,
  ROULETTE_WHEEL_ORDER,
  doesBetWin,
  getRouletteBetKey,
  getRouletteColor,
  type RouletteBetType,
  type RouletteState,
} from '../../shared/roulette';
import { sound } from '../../game/sound';

interface RouletteBoardProps {
  state: RouletteState;
  localPlayer: CafePlayer;
  players: Record<string, CafePlayer>;
  seatIds: (string | null)[];
  isSpectator: boolean;
  onAction: (action: Record<string, unknown>) => void;
  onRefillChips: () => void;
}

const SLICE_DEG = 360 / 37;

const NUMBER_ROWS: number[][] = [
  [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36],
  [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35],
  [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34],
];

const COL_BET_TYPES: RouletteBetType[] = ['col3', 'col2', 'col1'];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function wedgePath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  return `M ${p1.x} ${p1.y} A ${rOuter} ${rOuter} 0 0 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${rInner} ${rInner} 0 0 0 ${p4.x} ${p4.y} Z`;
}

function formatCompactChip(n: number): string {
  if (n >= 1000) {
    return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  }
  return String(n);
}

export function RouletteBoard({
  state,
  localPlayer,
  players,
  seatIds,
  isSpectator,
  onAction,
  onRefillChips,
}: RouletteBoardProps) {
  const [selectedChip, setSelectedChip] = useState<number>(25);
  const [wheelAngle, setWheelAngle] = useState<number>(0);
  const [ballAngle, setBallAngle] = useState<number>(0);
  const [ballRadius, setBallRadius] = useState<number>(80);
  const [animatingSpinId, setAnimatingSpinId] = useState<number | null>(null);
  const [revealedSpinId, setRevealedSpinId] = useState<number>(state.lastResult?.spinId ?? 0);

  const lastAnimatedSpinIdRef = useRef<number>(state.lastResult?.spinId ?? 0);
  const wheelAngleRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  const safeChips = localPlayer.chips ?? STARTING_CHIPS;
  const isSpinning = animatingSpinId !== null;

  // Trigger synchronized wheel & ivory ball animation whenever a new server spin arrives
  useEffect(() => {
    const res = state.lastResult;
    if (!res) return;
    if (res.spinId <= lastAnimatedSpinIdRef.current) return;
    lastAnimatedSpinIdRef.current = res.spinId;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    const pocketIndex = ROULETTE_WHEEL_ORDER.indexOf(res.winningNumber);
    const pocketCenterDeg = pocketIndex * SLICE_DEG;

    const startWheel = wheelAngleRef.current % 360;
    const totalWheelSpin = 360 * 3 + 120 + Math.random() * 140;
    const endWheel = startWheel + totalWheelSpin;

    // Final world angle of winning pocket center
    const winningWorldDeg = (endWheel + pocketCenterDeg) % 360;
    // Counter-rotating ball starts ~5.5 full revolutions ahead in negative direction
    const startBall = winningWorldDeg + 360 * 5;
    const endBall = winningWorldDeg;

    const duration = ROULETTE_SPIN_DURATION_MS - 180;
    const startTime = performance.now();
    let lastTickStep = 0;

    setAnimatingSpinId(res.spinId);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Smooth quintic ease-out for wheel & ball
      const easeWheel = 1 - Math.pow(1 - t, 3);
      const easeBall = 1 - Math.pow(1 - t, 4);

      const curWheel = startWheel + (endWheel - startWheel) * easeWheel;
      const curBall = startBall + (endBall - startBall) * easeBall;

      // Ball spirals inward from rim (92) down into pocket track (63) in final 35% of spin
      let curR = 92;
      if (t > 0.62) {
        const dropT = Math.min(1, (t - 0.62) / 0.32);
        const bounce = dropT < 1 ? Math.sin(dropT * Math.PI * 3) * (1 - dropT) * 4 : 0;
        curR = 92 - (92 - 63) * (1 - Math.pow(1 - dropT, 2)) + bounce;
      }

      // Play subtle ivory ball tick sound as ball crosses frets
      const tickStep = Math.floor(Math.abs(curBall - startBall) / 42);
      if (tickStep > lastTickStep && t < 0.94) {
        lastTickStep = tickStep;
        sound.playRouletteTick(880 + (1 - t) * 420);
      }

      wheelAngleRef.current = curWheel;
      setWheelAngle(curWheel);
      setBallAngle(curBall);
      setBallRadius(curR);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        setAnimatingSpinId(null);
        setRevealedSpinId(res.spinId);
        const myPayout = res.payouts.find((p) => p.playerId === localPlayer.id);
        if (myPayout && myPayout.returned > 0) {
          if (myPayout.net >= myPayout.wagered * 4) {
            sound.playJackpot();
          } else {
            sound.playVictory();
          }
        } else {
          sound.playWoodTap(260, 0.1);
        }
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [state.lastResult, localPlayer.id]);

  // Aggregate chips placed on each cell (mine vs others)
  const betsByCell = useMemo(() => {
    const map = new Map<string, { mine: number; total: number }>();
    for (const b of state.bets) {
      const key = getRouletteBetKey(b.betType, b.number);
      const entry = map.get(key) ?? { mine: 0, total: 0 };
      entry.total += b.amount;
      if (b.playerId === localPlayer.id) {
        entry.mine += b.amount;
      }
      map.set(key, entry);
    }
    return map;
  }, [state.bets, localPlayer.id]);

  const myTotalBet = useMemo(
    () => state.bets.filter((b) => b.playerId === localPlayer.id).reduce((s, b) => s + b.amount, 0),
    [state.bets, localPlayer.id]
  );

  const tableTotalBet = useMemo(
    () => state.bets.reduce((s, b) => s + b.amount, 0),
    [state.bets]
  );

  const hasPreviousBets = Boolean(state.previousBetsByPlayer[localPlayer.id]?.length);
  const revealedResult =
    state.lastResult && state.lastResult.spinId === revealedSpinId ? state.lastResult : null;

  const placeBet = (betType: RouletteBetType, number?: number) => {
    if (isSpectator || isSpinning) return;
    if (safeChips < selectedChip) {
      sound.playGuardDeny();
      return;
    }
    sound.playChipClink();
    onAction({
      kind: 'place_bet',
      betType,
      number,
      amount: selectedChip,
    });
  };

  const renderChipBadge = (betType: RouletteBetType, number?: number) => {
    const entry = betsByCell.get(getRouletteBetKey(betType, number));
    if (!entry || entry.total <= 0) return null;
    const isMine = entry.mine > 0;
    return (
      <span
        className={`pointer-events-none absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 rounded-full font-mono-num text-[10px] font-extrabold flex items-center justify-center border-2 shadow-md z-10 ${
          isMine
            ? 'bg-amber-400 text-[#180f0a] border-white'
            : 'bg-sky-400 text-[#0c1929] border-white/90'
        }`}
      >
        {formatCompactChip(entry.total)}
      </span>
    );
  };

  const seatedPlayers = seatIds
    .filter((id): id is string => Boolean(id))
    .map((id) => players[id])
    .filter((p): p is CafePlayer => Boolean(p));

  const ballPos = polarToCartesian(120, 120, ballRadius, ballAngle);

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-3 select-none">
      {/* Top Info Strip: Seated Players & Recent Winning Numbers */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#18100a] border border-amber-200/15">
        <div className="flex items-center gap-2 text-xs text-amber-200/80 min-w-0">
          <span className="font-semibold text-amber-300 whitespace-nowrap">Masadakiler:</span>
          <span className="truncate">
            {seatedPlayers.map((p) => p.name).join(' · ') || '—'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
          <span className="text-[11px] text-amber-200/50 whitespace-nowrap mr-0.5">Son:</span>
          {state.history.slice(0, 12).map((num, idx) => {
            const col = getRouletteColor(num);
            return (
              <span
                key={`${num}-${idx}`}
                className={`w-6 h-6 rounded-md font-mono-num text-[11px] font-bold flex items-center justify-center shrink-0 border ${
                  idx === 0 ? 'ring-1 ring-amber-300 scale-105' : 'opacity-85'
                } ${
                  col === 'green'
                    ? 'bg-emerald-700 border-emerald-400/60 text-white'
                    : col === 'red'
                    ? 'bg-[#b91c1c] border-red-400/50 text-white'
                    : 'bg-[#1f1c1a] border-stone-500/50 text-stone-100'
                }`}
              >
                {num}
              </span>
            );
          })}
        </div>
      </div>

      {/* Main Layout: European Wheel + Emerald Felt Betting Cloth */}
      <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-3.5 items-center">
        {/* Left: SVG European Roulette Wheel */}
        <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-[#170e09] border border-amber-400/25 shadow-inner">
          <div className="relative w-[224px] h-[224px] sm:w-[244px] sm:h-[244px]">
            <svg viewBox="0 0 240 240" className="w-full h-full drop-shadow-[0_12px_22px_rgba(0,0,0,0.65)]">
              {/* Outer Mahogany Bowl */}
              <circle cx="120" cy="120" r="116" fill="#3b2011" stroke="#b47b35" strokeWidth="4" />
              <circle cx="120" cy="120" r="103" fill="#261309" stroke="#7c5223" strokeWidth="1.5" />

              {/* Brass Ball Track Deflectors */}
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                const pt = polarToCartesian(120, 120, 99, deg);
                return (
                  <circle
                    key={deg}
                    cx={pt.x}
                    cy={pt.y}
                    r="2.2"
                    fill="#f5d07a"
                    opacity="0.85"
                  />
                );
              })}

              {/* Rotating 37-Pocket Rotor */}
              <g transform={`rotate(${wheelAngle} 120 120)`}>
                {ROULETTE_WHEEL_ORDER.map((num, idx) => {
                  const startDeg = idx * SLICE_DEG - SLICE_DEG / 2;
                  const endDeg = startDeg + SLICE_DEG;
                  const col = getRouletteColor(num);
                  const fill =
                    col === 'green' ? '#15803d' : col === 'red' ? '#b91c1c' : '#18181b';
                  const midDeg = idx * SLICE_DEG;
                  const labelPt = polarToCartesian(120, 120, 77, midDeg);
                  const isWinHighlight =
                    !isSpinning && revealedResult && revealedResult.winningNumber === num;
                  return (
                    <g key={num}>
                      <path
                        d={wedgePath(120, 120, 88, 54, startDeg, endDeg)}
                        fill={fill}
                        stroke={isWinHighlight ? '#fde047' : '#d4a259'}
                        strokeWidth={isWinHighlight ? '1.8' : '0.7'}
                      />
                      <text
                        x={labelPt.x}
                        y={labelPt.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#fff8eb"
                        fontSize="6.6"
                        fontWeight="700"
                        transform={`rotate(${midDeg} ${labelPt.x} ${labelPt.y})`}
                      >
                        {num}
                      </text>
                    </g>
                  );
                })}
                {/* Inner Brass Pocket Divider Ring */}
                <circle cx="120" cy="120" r="54" fill="#1a0e08" stroke="#d4a259" strokeWidth="2.2" />
                {/* Turret Spokes */}
                {[0, 90, 180, 270].map((deg) => {
                  const p = polarToCartesian(120, 120, 44, deg);
                  return (
                    <line
                      key={deg}
                      x1="120"
                      y1="120"
                      x2={p.x}
                      y2={p.y}
                      stroke="#d4a259"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  );
                })}
                <circle cx="120" cy="120" r="24" fill="#2c180c" stroke="#eab308" strokeWidth="2" />
              </g>

              {/* Center Hub Result Readout */}
              <circle
                cx="120"
                cy="120"
                r="19"
                fill={
                  !isSpinning && revealedResult
                    ? revealedResult.color === 'green'
                      ? '#15803d'
                      : revealedResult.color === 'red'
                      ? '#b91c1c'
                      : '#1c1917'
                    : '#24140b'
                }
                stroke="#f5d07a"
                strokeWidth="1.6"
              />
              <text
                x="120"
                y="120"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#fef3c7"
                fontSize={isSpinning ? '9' : '14'}
                fontWeight="800"
              >
                {isSpinning ? '···' : revealedResult ? revealedResult.winningNumber : '0–36'}
              </text>

              {/* Orbiting Ivory Ball */}
              {(isSpinning || revealedResult) && (
                <g>
                  <circle cx={ballPos.x + 1.2} cy={ballPos.y + 1.2} r="4.4" fill="rgba(0,0,0,0.45)" />
                  <circle
                    cx={ballPos.x}
                    cy={ballPos.y}
                    r="4.2"
                    fill="#fffbeb"
                    stroke="#d6d3d1"
                    strokeWidth="0.7"
                  />
                </g>
              )}
            </svg>
          </div>

          {/* Wheel Status / Payout Readout */}
          <div className="mt-2 text-center min-h-[36px] flex flex-col items-center justify-center">
            {isSpinning ? (
              <span className="text-xs font-semibold text-amber-300 animate-pulse">
                Top dönüyor... Bol şans!
              </span>
            ) : revealedResult ? (
              <>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#fbf2e4]">
                  <span>
                    Kazanan:{' '}
                    <span className="font-mono-num text-amber-300">
                      {revealedResult.winningNumber}
                    </span>{' '}
                    (
                    {revealedResult.color === 'green'
                      ? 'Yeşil'
                      : revealedResult.color === 'red'
                      ? 'Kırmızı'
                      : 'Siyah'}
                    )
                  </span>
                </div>
                {revealedResult.payouts.length > 0 && (
                  <div className="text-[11px] text-amber-200/75 mt-0.5 flex flex-wrap justify-center gap-x-2">
                    {revealedResult.payouts.map((p) => (
                      <span
                        key={p.playerId}
                        className={
                          p.returned > 0 ? 'text-emerald-300 font-semibold' : 'text-amber-200/50'
                        }
                      >
                        {p.playerName}:{' '}
                        {p.returned > 0 ? `+${p.returned}` : `-${p.wagered}`}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <span className="text-xs text-amber-200/60">
                Çuha üzerine fiş koyup çarkı çevir
              </span>
            )}
          </div>
        </div>

        {/* Right: Classic Emerald Felt European Betting Table */}
        <div className="p-3 sm:p-4 rounded-2xl bg-[#0e4d30] border-2 border-[#b47b35]/65 shadow-[inset_0_0_32px_rgba(0,0,0,0.4)] space-y-2 overflow-x-auto">
          <div className="min-w-[540px] space-y-1.5">
            {/* Top Grid: 0 + 3x12 Numbers + 2:1 Columns */}
            <div className="grid grid-cols-[44px_1fr_46px] gap-1.5 items-stretch">
              {/* Zero (0) Cell */}
              <button
                type="button"
                disabled={isSpectator || isSpinning}
                onClick={() => placeBet('straight', 0)}
                className={`relative rounded-l-xl bg-emerald-700 hover:bg-emerald-600 border border-amber-200/40 font-mono-num text-base font-extrabold text-white flex items-center justify-center transition-colors ${
                  !isSpinning && revealedResult?.winningNumber === 0
                    ? 'ring-2 ring-amber-300 bg-emerald-500'
                    : ''
                }`}
              >
                0
                {renderChipBadge('straight', 0)}
              </button>

              {/* 3x12 Number Matrix */}
              <div className="grid grid-rows-3 gap-1">
                {NUMBER_ROWS.map((row, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-12 gap-1">
                    {row.map((num) => {
                      const col = getRouletteColor(num);
                      const isWinner =
                        !isSpinning && revealedResult?.winningNumber === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          disabled={isSpectator || isSpinning}
                          onClick={() => placeBet('straight', num)}
                          className={`relative h-10 sm:h-11 rounded-md border font-mono-num text-xs sm:text-sm font-bold text-white flex items-center justify-center transition-transform active:scale-95 ${
                            col === 'red'
                              ? 'bg-[#b91c1c] hover:bg-[#dc2626] border-amber-200/30'
                              : 'bg-[#1c1917] hover:bg-[#292524] border-amber-200/30'
                          } ${isWinner ? 'ring-2 ring-amber-300 scale-[1.04] z-10' : ''}`}
                        >
                          {num}
                          {renderChipBadge('straight', num)}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* 2:1 Columns */}
              <div className="grid grid-rows-3 gap-1">
                {COL_BET_TYPES.map((colType) => {
                  const isWinner =
                    !isSpinning &&
                    revealedResult &&
                    doesBetWin({ betType: colType }, revealedResult.winningNumber);
                  return (
                    <button
                      key={colType}
                      type="button"
                      disabled={isSpectator || isSpinning}
                      onClick={() => placeBet(colType)}
                      className={`relative rounded-r-md bg-[#115e3b] hover:bg-[#157348] border border-amber-200/35 text-[11px] font-bold text-amber-100 flex items-center justify-center transition-colors ${
                        isWinner ? 'ring-2 ring-amber-300 bg-[#178051]' : ''
                      }`}
                    >
                      2:1
                      {renderChipBadge(colType)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dozens Row */}
            <div className="grid grid-cols-[44px_1fr_46px] gap-1.5">
              <div />
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { type: 'dozen1' as RouletteBetType, label: '1. Düzine (1–12)' },
                    { type: 'dozen2' as RouletteBetType, label: '2. Düzine (13–24)' },
                    { type: 'dozen3' as RouletteBetType, label: '3. Düzine (25–36)' },
                  ] as const
                ).map((d) => {
                  const isWinner =
                    !isSpinning &&
                    revealedResult &&
                    doesBetWin({ betType: d.type }, revealedResult.winningNumber);
                  return (
                    <button
                      key={d.type}
                      type="button"
                      disabled={isSpectator || isSpinning}
                      onClick={() => placeBet(d.type)}
                      className={`relative py-2 rounded-md bg-[#115e3b] hover:bg-[#157348] border border-amber-200/35 text-xs font-bold text-amber-100 transition-colors whitespace-nowrap ${
                        isWinner ? 'ring-2 ring-amber-300 bg-[#178051]' : ''
                      }`}
                    >
                      {d.label}
                      {renderChipBadge(d.type)}
                    </button>
                  );
                })}
              </div>
              <div />
            </div>

            {/* Even-Money Outside Bets Row */}
            <div className="grid grid-cols-[44px_1fr_46px] gap-1.5">
              <div />
              <div className="grid grid-cols-6 gap-1.5">
                {(
                  [
                    { type: 'low' as RouletteBetType, label: '1–18', cls: 'bg-[#115e3b] hover:bg-[#157348]' },
                    { type: 'even' as RouletteBetType, label: 'ÇİFT', cls: 'bg-[#115e3b] hover:bg-[#157348]' },
                    { type: 'red' as RouletteBetType, label: 'KIRMIZI', cls: 'bg-[#b91c1c] hover:bg-[#dc2626]' },
                    { type: 'black' as RouletteBetType, label: 'SİYAH', cls: 'bg-[#1c1917] hover:bg-[#292524]' },
                    { type: 'odd' as RouletteBetType, label: 'TEK', cls: 'bg-[#115e3b] hover:bg-[#157348]' },
                    { type: 'high' as RouletteBetType, label: '19–36', cls: 'bg-[#115e3b] hover:bg-[#157348]' },
                  ] as const
                ).map((item) => {
                  const isWinner =
                    !isSpinning &&
                    revealedResult &&
                    doesBetWin({ betType: item.type }, revealedResult.winningNumber);
                  return (
                    <button
                      key={item.type}
                      type="button"
                      disabled={isSpectator || isSpinning}
                      onClick={() => placeBet(item.type)}
                      className={`relative py-2.5 rounded-md border border-amber-200/35 text-xs font-bold text-white transition-colors whitespace-nowrap ${item.cls} ${
                        isWinner ? 'ring-2 ring-amber-300' : ''
                      }`}
                    >
                      {item.label}
                      {renderChipBadge(item.type)}
                    </button>
                  );
                })}
              </div>
              <div />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Controls Bar: Chips, Balance, Bet Actions & Spin CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#18100a] border border-amber-200/15">
        {/* Balance + Refill */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="text-xs text-amber-200/65">Fiş:</span>
            <span className="font-mono-num text-sm font-bold text-amber-200">
              {safeChips}
            </span>
          </div>
          <span className="text-xs text-amber-200/55 font-mono-num">
            · Bahsin: <strong className="text-[#fbf2e4]">{myTotalBet}</strong>
          </span>
          {!isSpectator && safeChips < 250 && (
            <button
              type="button"
              onClick={onRefillChips}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-800/80 hover:bg-emerald-700 border border-emerald-400/40 text-emerald-100 text-xs font-bold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              +500 Fiş
            </button>
          )}
        </div>

        {/* Chip Denominations */}
        {!isSpectator && (
          <div className="flex items-center gap-1.5">
            {ROULETTE_CHIP_VALUES.map((val) => {
              const active = selectedChip === val;
              const chipColors: Record<number, string> = {
                10: 'bg-sky-600 border-sky-200 text-white',
                25: 'bg-emerald-600 border-emerald-200 text-white',
                50: 'bg-red-600 border-red-200 text-white',
                100: 'bg-zinc-900 border-amber-300 text-amber-200',
                250: 'bg-purple-700 border-purple-200 text-white',
              };
              return (
                <button
                  key={val}
                  type="button"
                  disabled={isSpinning}
                  onClick={() => {
                    sound.playChipClink();
                    setSelectedChip(val);
                  }}
                  className={`w-10 h-10 rounded-full border-2 border-dashed font-mono-num text-[11px] font-extrabold flex items-center justify-center transition-transform ${
                    chipColors[val]
                  } ${
                    active
                      ? 'scale-110 ring-2 ring-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        )}

        {/* Action Buttons */}
        {!isSpectator && (
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              disabled={isSpinning || myTotalBet === 0}
              onClick={() => onAction({ kind: 'clear_bets' })}
              className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#2b1a10] hover:bg-[#3e2517] disabled:opacity-40 border border-amber-200/15 text-xs font-semibold text-amber-100 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Temizle
            </button>
            <button
              type="button"
              disabled={isSpinning || myTotalBet === 0 || safeChips < myTotalBet}
              onClick={() => onAction({ kind: 'double_bets' })}
              className="px-2.5 py-2 rounded-lg bg-[#2b1a10] hover:bg-[#3e2517] disabled:opacity-40 border border-amber-200/15 font-mono-num text-xs font-bold text-amber-100 whitespace-nowrap"
            >
              2x
            </button>
            <button
              type="button"
              disabled={isSpinning || !hasPreviousBets}
              onClick={() => onAction({ kind: 'rebet' })}
              className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#2b1a10] hover:bg-[#3e2517] disabled:opacity-40 border border-amber-200/15 text-xs font-semibold text-amber-100 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tekrarla
            </button>
            <button
              type="button"
              disabled={isSpinning || tableTotalBet === 0}
              onClick={() => onAction({ kind: 'spin' })}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-amber-900/40 disabled:text-amber-200/40 text-[#180f0a] font-bold text-xs sm:text-sm shadow-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              {isSpinning ? 'Dönüyor...' : 'Çarkı Çevir'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
