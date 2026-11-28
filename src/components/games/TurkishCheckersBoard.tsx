import { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Eye, Flag, RotateCcw } from 'lucide-react';
import {
  getLegalTurkishCheckersMoves,
  type TurkishCheckersPiece,
  type TurkishCheckersState,
} from '../../shared/turkishCheckers';
import { sound } from '../../game/sound';

interface TurkishCheckersBoardProps {
  state: TurkishCheckersState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

interface FlightAnim {
  piece: TurkishCheckersPiece;
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  isJump: boolean;
  seq: number;
}

function CheckerDisc({
  piece,
  selected,
  mustCapture,
  compact = false,
}: {
  piece: TurkishCheckersPiece;
  selected?: boolean;
  mustCapture?: boolean;
  compact?: boolean;
}) {
  const isWhite = piece.color === 'w';
  return (
    <div
      className={`relative rounded-full flex items-center justify-center transition-transform duration-150 ${
        compact ? 'w-[78%] h-[78%]' : 'w-[80%] h-[80%]'
      } ${selected ? 'scale-110 -translate-y-0.5' : ''} ${
        isWhite
          ? 'bg-gradient-to-br from-[#fffaf0] via-[#f0dec0] to-[#caa979] border-2 border-[#a88250] shadow-[0_3px_6px_rgba(18,10,4,0.65),inset_0_2px_3px_rgba(255,255,255,0.85)]'
          : 'bg-gradient-to-br from-[#473328] via-[#281b14] to-[#120b08] border-2 border-[#6b4d3b] shadow-[0_3px_6px_rgba(0,0,0,0.75),inset_0_2px_3px_rgba(255,220,180,0.18)]'
      }`}
    >
      {/* Turned wood concentric groove */}
      <span
        className={`absolute inset-[14%] rounded-full border pointer-events-none ${
          isWhite ? 'border-[#b99361]/55' : 'border-[#7c5a44]/40'
        }`}
      />
      <span
        className={`absolute inset-[27%] rounded-full border pointer-events-none ${
          isWhite ? 'border-[#b99361]/35' : 'border-[#7c5a44]/25'
        }`}
      />

      {/* Promoted Dama (King) Gold Inlay Crown */}
      {piece.king && (
        <span
          className={`relative z-10 flex items-center justify-center rounded-full p-1 ${
            isWhite
              ? 'bg-amber-600/20 text-amber-800 drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]'
              : 'bg-amber-400/15 text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
          }`}
        >
          <Crown className="w-[clamp(0.85rem,2.6vw,1.35rem)] h-[clamp(0.85rem,2.6vw,1.35rem)] mland:w-[clamp(0.75rem,3dvh,1.1rem)] mland:h-[clamp(0.75rem,3dvh,1.1rem)] stroke-[2.4]" />
        </span>
      )}

      {/* Mandatory capture ring */}
      {mustCapture && !selected && (
        <span className="absolute -inset-1 rounded-full border-2 border-amber-400/90 animate-pulse pointer-events-none" />
      )}
    </div>
  );
}

export function TurkishCheckersBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: TurkishCheckersBoardProps) {
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [flight, setFlight] = useState<FlightAnim | null>(null);
  const [flightMoved, setFlightMoved] = useState(false);
  const lastAnimSeqRef = useRef<number>(state.lastMove?.seq ?? 0);

  const isSpectator = mySeat === null && !practiceMode;
  const flipped = !practiceMode && mySeat === 1;
  const isMyTurn =
    !state.winner &&
    !isSpectator &&
    (practiceMode ||
      (mySeat === 0 && state.turn === 'w') ||
      (mySeat === 1 && state.turn === 'b'));

  const legalMoves = useMemo(() => getLegalTurkishCheckersMoves(state), [state]);
  const mustCapture = useMemo(
    () => legalMoves.some((m) => m.captured !== null),
    [legalMoves]
  );

  // Pieces that are allowed to move on this turn
  const movableOriginKeys = useMemo(() => {
    const set = new Set<string>();
    for (const m of legalMoves) {
      set.add(`${m.from[0]},${m.from[1]}`);
    }
    return set;
  }, [legalMoves]);

  // Auto-select chain piece when mid-chain, or clear selection when turn changes
  useEffect(() => {
    if (state.chainPos && isMyTurn) {
      setSelected(state.chainPos);
    } else if (!isMyTurn) {
      setSelected(null);
    } else if (selected && !movableOriginKeys.has(`${selected[0]},${selected[1]}`)) {
      setSelected(null);
    }
  }, [state.chainPos, state.turn, isMyTurn, movableOriginKeys, selected]);

  // Smooth piece slide/jump animation on every move
  useEffect(() => {
    const lm = state.lastMove;
    if (!lm || lm.seq === lastAnimSeqRef.current) return;
    lastAnimSeqRef.current = lm.seq;

    const landedPiece = state.board[lm.to[0]][lm.to[1]];
    if (!landedPiece) return;

    if (lm.captured) {
      sound.playWoodTap(230, 0.16);
    } else {
      sound.playWoodTap(340, 0.11);
    }

    setFlight({
      piece: landedPiece,
      fromR: lm.from[0],
      fromC: lm.from[1],
      toR: lm.to[0],
      toC: lm.to[1],
      isJump: Boolean(lm.captured),
      seq: lm.seq,
    });
    setFlightMoved(false);

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setFlightMoved(true);
      });
    });

    const timer = window.setTimeout(() => {
      setFlight((cur) => (cur?.seq === lm.seq ? null : cur));
    }, 240);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [state.lastMove, state.board]);

  const targetsForSelected = useMemo(() => {
    if (!selected || !isMyTurn) return [];
    return legalMoves.filter(
      (m) => m.from[0] === selected[0] && m.from[1] === selected[1]
    );
  }, [legalMoves, selected, isMyTurn]);

  const handleSquareClick = (r: number, c: number) => {
    if (state.winner || !isMyTurn) return;

    // 1. Clicking a legal destination of the currently selected piece
    if (selected) {
      const targetMove = targetsForSelected.find(
        (m) => m.to[0] === r && m.to[1] === c
      );
      if (targetMove) {
        onAction({ kind: 'move', from: selected, to: [r, c] });
        if (targetMove.captureDepth <= 1) {
          setSelected(null);
        }
        return;
      }
    }

    // 2. If mid-chain, keep chain piece selected
    if (state.chainPos) {
      setSelected(state.chainPos);
      return;
    }

    // 3. Selecting one of our movable pieces
    const piece = state.board[r][c];
    if (piece && piece.color === state.turn) {
      if (movableOriginKeys.has(`${r},${c}`)) {
        if (selected && selected[0] === r && selected[1] === c) {
          setSelected(null);
        } else {
          setSelected([r, c]);
          sound.playWoodTap(450, 0.06);
        }
      } else {
        // Gentle feedback tap when another piece has mandatory capture
        sound.playWoodTap(190, 0.08);
      }
    } else {
      setSelected(null);
    }
  };

  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const whiteName = practiceMode ? 'Beyaz (Pratik)' : seatNames[0] ?? 'Beyaz';
  const blackName = practiceMode ? 'Siyah (Pratik)' : seatNames[1] ?? 'Siyah';

  const topSeatColor = flipped ? 'w' : 'b';
  const bottomSeatColor = flipped ? 'b' : 'w';

  const counts = useMemo(() => {
    let w = 0;
    let b = 0;
    let wKing = 0;
    let bKing = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p) continue;
        if (p.color === 'w') {
          w++;
          if (p.king) wKing++;
        } else {
          b++;
          if (p.king) bKing++;
        }
      }
    }
    return { w, b, wKing, bKing };
  }, [state.board]);

  const visualCoords = (r: number, c: number) => ({
    vr: flipped ? 7 - r : r,
    vc: flipped ? 7 - c : c,
  });

  return (
    <div className="flex flex-col lg:flex-row mland:flex-row items-center lg:items-stretch mland:items-center justify-center gap-4 mland:gap-3 w-full h-full max-w-5xl mx-auto px-2 py-1 mland:px-1 mland:py-0">
      {/* Main Board Column */}
      <div className="flex flex-col items-center justify-center gap-2 mland:gap-0 w-full max-w-[min(86vw,500px)] mland:w-auto mland:max-w-none mland:h-full mland:shrink-0">
        {/* Top Player Strip (hidden in mland; shown in right panel) */}
        <div className="w-full mland:hidden flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#241710]/90 border border-amber-200/10 text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-3.5 h-3.5 rounded-full shrink-0 border ${
                topSeatColor === 'w'
                  ? 'bg-[#f6ead4] border-amber-900/50'
                  : 'bg-[#231711] border-amber-200/45'
              }`}
            />
            <span className="font-semibold text-[#f5ece1] truncate">
              {topSeatColor === 'w' ? whiteName : blackName}
            </span>
            {state.turn === topSeatColor && !state.winner && (
              <span className="text-xs font-medium text-amber-400">· Hamle Sırası</span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs font-mono-num text-amber-100/80 shrink-0">
            <span>{topSeatColor === 'w' ? counts.w : counts.b} taş</span>
            {(topSeatColor === 'w' ? counts.wKing : counts.bKing) > 0 && (
              <span className="flex items-center gap-0.5 text-amber-300">
                <Crown className="w-3 h-3" />
                {topSeatColor === 'w' ? counts.wKing : counts.bKing}
              </span>
            )}
          </div>
        </div>

        {/* 8x8 Walnut & Maple Board */}
        <div className="relative w-full mland:w-[min(calc(100dvh-54px),54vw)] aspect-square p-2 mland:p-1.5 rounded-xl bg-[#3d2314] border-2 border-[#7c4d2b] shadow-2xl">
          <div className="relative grid grid-cols-8 grid-rows-8 w-full h-full rounded-md overflow-hidden border border-[#241309]">
            {rows.map((r) =>
              cols.map((c) => {
                const isLight = (r + c) % 2 === 0;
                const piece = state.board[r][c];
                const isSel = selected?.[0] === r && selected?.[1] === c;
                const targetMove = targetsForSelected.find(
                  (m) => m.to[0] === r && m.to[1] === c
                );
                const isLast =
                  (state.lastMove?.from[0] === r && state.lastMove?.from[1] === c) ||
                  (state.lastMove?.to[0] === r && state.lastMove?.to[1] === c);
                const isPieceMustCapture =
                  isMyTurn &&
                  mustCapture &&
                  Boolean(piece && piece.color === state.turn && movableOriginKeys.has(`${r},${c}`));
                const hideForFlight =
                  flight !== null && flight.toR === r && flight.toC === c;

                let bgClass = isLight ? 'bg-[#ecd9b8]' : 'bg-[#8d5b37]';
                if (isLast) bgClass = isLight ? 'bg-[#e7cc7d]' : 'bg-[#b58b35]';
                if (isSel) bgClass = 'bg-[#d99b38]';

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleSquareClick(r, c)}
                    aria-label={`${FILES[c]}${8 - r}`}
                    className={`relative flex items-center justify-center transition-colors duration-100 select-none focus:outline-none ${bgClass} ${
                      isSpectator ? 'cursor-default' : ''
                    }`}
                  >
                    {/* Coordinate annotations */}
                    {c === cols[0] && (
                      <span
                        className={`absolute top-0.5 left-1 text-[9px] mland:text-[8px] font-mono-num font-bold pointer-events-none ${
                          isLight ? 'text-[#7c4d2b]' : 'text-[#ecd9b8]/85'
                        }`}
                      >
                        {8 - r}
                      </span>
                    )}
                    {r === rows[7] && (
                      <span
                        className={`absolute bottom-0.5 right-1 text-[9px] mland:text-[8px] font-mono-num font-bold pointer-events-none ${
                          isLight ? 'text-[#7c4d2b]' : 'text-[#ecd9b8]/85'
                        }`}
                      >
                        {FILES[c]}
                      </span>
                    )}

                    {/* Valid move marker */}
                    {targetMove && !targetMove.captured && (
                      <span className="w-3.5 h-3.5 mland:w-2.5 mland:h-2.5 rounded-full bg-[#1a100a]/35 pointer-events-none" />
                    )}
                    {targetMove && targetMove.captured && (
                      <span className="relative flex items-center justify-center w-6 h-6 mland:w-4.5 mland:h-4.5 rounded-full bg-amber-500/85 border-2 border-[#1c1008] shadow pointer-events-none">
                        {targetMove.captureDepth > 1 && (
                          <span className="text-[10px] font-mono-num font-extrabold text-[#180f0a] leading-none">
                            ×{targetMove.captureDepth}
                          </span>
                        )}
                      </span>
                    )}

                    {/* Checker Disc */}
                    {piece && !hideForFlight && (
                      <CheckerDisc
                        piece={piece}
                        selected={isSel}
                        mustCapture={isPieceMustCapture}
                      />
                    )}
                  </button>
                );
              })
            )}

            {/* Animated Piece Slide / Jump Overlay */}
            {flight && (() => {
              const fromV = visualCoords(flight.fromR, flight.fromC);
              const toV = visualCoords(flight.toR, flight.toC);
              const curRow = flightMoved ? toV.vr : fromV.vr;
              const curCol = flightMoved ? toV.vc : fromV.vc;
              return (
                <div
                  className="pointer-events-none absolute top-0 left-0 w-[12.5%] h-[12.5%] flex items-center justify-center z-20 transition-transform duration-200 ease-out"
                  style={{
                    transform: `translate(${curCol * 100}%, ${curRow * 100}%) scale(${
                      flight.isJump && !flightMoved ? 1.12 : 1
                    })`,
                  }}
                >
                  <CheckerDisc piece={flight.piece} />
                </div>
              );
            })()}
          </div>
        </div>

        {/* Bottom Player Strip (hidden in mland) */}
        <div className="w-full mland:hidden flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#241710]/90 border border-amber-200/10 text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-3.5 h-3.5 rounded-full shrink-0 border ${
                bottomSeatColor === 'w'
                  ? 'bg-[#f6ead4] border-amber-900/50'
                  : 'bg-[#231711] border-amber-200/45'
              }`}
            />
            <span className="font-semibold text-[#f5ece1] truncate">
              {bottomSeatColor === 'w' ? whiteName : blackName}
            </span>
            {state.turn === bottomSeatColor && !state.winner && (
              <span className="text-xs font-medium text-emerald-400">· Hamle Sırası</span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs font-mono-num text-amber-100/80 shrink-0">
            <span>{bottomSeatColor === 'w' ? counts.w : counts.b} taş</span>
            {(bottomSeatColor === 'w' ? counts.wKing : counts.bKing) > 0 && (
              <span className="flex items-center gap-0.5 text-amber-300">
                <Crown className="w-3 h-3" />
                {bottomSeatColor === 'w' ? counts.wKing : counts.bKing}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Side Panel: Players (in mland), Status, Rules Reminder, Controls */}
      <div className="w-full lg:w-64 mland:flex-1 mland:max-w-[290px] mland:h-full mland:max-h-[calc(100dvh-54px)] flex flex-col justify-between gap-3 mland:gap-2 bg-[#1d120c]/90 border border-amber-200/10 rounded-xl p-3.5 mland:p-2.5 max-h-[220px] lg:max-h-[540px]">
        {/* Compact Players Summary shown in Mobile Landscape */}
        <div className="hidden mland:flex flex-col gap-1.5 pb-1.5 border-b border-amber-200/10 text-xs">
          {[topSeatColor, bottomSeatColor].map((col) => {
            const isW = col === 'w';
            const cnt = isW ? counts.w : counts.b;
            const kings = isW ? counts.wKing : counts.bKing;
            return (
              <div key={col} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-3 h-3 rounded-full shrink-0 border ${
                      isW
                        ? 'bg-[#f6ead4] border-amber-900/50'
                        : 'bg-[#231711] border-amber-200/45'
                    }`}
                  />
                  <span
                    className={`font-semibold truncate ${
                      state.turn === col && !state.winner ? 'text-amber-300' : 'text-[#f5ece1]'
                    }`}
                  >
                    {isW ? whiteName : blackName}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-amber-100/75 shrink-0">
                  <span>{cnt}</span>
                  {kings > 0 && (
                    <span className="flex items-center gap-0.5 text-amber-300">
                      <Crown className="w-3 h-3" />
                      {kings}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Status Box */}
        <div className="space-y-1 mland:space-y-0.5">
          <div className="text-xs mland:text-[11px] text-amber-200/60">
            {state.winner
              ? 'Oyun Sonucu'
              : mustCapture
              ? 'Zorunlu Yeme Hamlesi'
              : 'Türk Daması'}
          </div>
          <div className="text-sm mland:text-xs font-semibold text-[#f7ebd9]">
            {state.winner
              ? state.winner === 'draw'
                ? state.endReason ?? 'Berabere'
                : `${state.winner === 'w' ? whiteName : blackName} kazandı · ${state.endReason}`
              : `${state.turn === 'w' ? whiteName : blackName} oynuyor`}
          </div>
          <p className="text-xs mland:text-[11px] text-amber-200/75 leading-snug">
            {state.notice}
          </p>
        </div>

        {/* Score & Official Rules Summary */}
        <div className="flex-1 min-h-0 overflow-y-auto cafe-scroll border-y border-amber-200/10 py-2.5 mland:py-1.5 space-y-2 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2 rounded-lg bg-[#271810] border border-amber-200/10">
              <div className="text-[10px] text-amber-200/55 truncate">{whiteName}</div>
              <div className="font-mono-num text-sm font-bold text-[#fbf2e4] mt-0.5">
                {counts.w} taş
              </div>
              <div className="text-[10px] text-amber-300/75">
                Alınan: {state.capturedCount.w}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-[#271810] border border-amber-200/10">
              <div className="text-[10px] text-amber-200/55 truncate">{blackName}</div>
              <div className="font-mono-num text-sm font-bold text-[#fbf2e4] mt-0.5">
                {counts.b} taş
              </div>
              <div className="text-[10px] text-amber-300/75">
                Alınan: {state.capturedCount.b}
              </div>
            </div>
          </div>

          <div className="text-[11px] mland:hidden text-amber-200/55 leading-relaxed space-y-1">
            <p>
              • Taşlar öne, sola ve sağa 1 kare düz gider; geri gitmez.
            </p>
            <p>
              • En fazla taşı alma kuralı zorunludur.
            </p>
            <p>
              • Karşı son sıraya ulaşan taş <strong className="text-amber-300">Dama</strong> olur ve 4 yöne sınırsız gider.
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          {isSpectator ? (
            <div className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 mland:py-1.5 rounded-lg bg-[#261810] border border-amber-200/10 text-xs text-amber-200/80">
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              Seyirci Modu
            </div>
          ) : state.winner ? (
            <button
              type="button"
              onClick={onRematch}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 mland:py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tekrar Oyna
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAction({ kind: 'resign' })}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 mland:py-1.5 rounded-lg bg-[#2e1c13] hover:bg-red-900/50 text-amber-100/80 hover:text-red-200 border border-amber-200/10 font-medium text-xs transition-colors whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5" />
              Terk Et
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
