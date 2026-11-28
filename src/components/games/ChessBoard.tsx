import { useMemo, useState } from 'react';
import { Eye, Flag, RotateCcw } from 'lucide-react';
import {
  getLegalChessMoves,
  type ChessPieceType,
  type ChessState,
} from '../../shared/chess';
import { sound } from '../../game/sound';

interface ChessBoardProps {
  state: ChessState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

const PIECE_UNICODE: Record<string, string> = {
  wk: '♔',
  wq: '♕',
  wr: '♖',
  wb: '♗',
  wn: '♘',
  wp: '♙',
  bk: '♚',
  bq: '♛',
  br: '♜',
  bb: '♝',
  bn: '♞',
  bp: '♟',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function ChessBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: ChessBoardProps) {
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: [number, number];
    to: [number, number];
  } | null>(null);

  const flipped = !practiceMode && mySeat === 1;
  const isMyTurn =
    !state.winner &&
    (practiceMode ||
      (mySeat === 0 && state.turn === 'w') ||
      (mySeat === 1 && state.turn === 'b'));

  const legalTargets = useMemo(() => {
    if (!selected || !isMyTurn) return [];
    return getLegalChessMoves(state, selected[0], selected[1]);
  }, [state, selected, isMyTurn]);

  const handleSquareClick = (r: number, c: number) => {
    if (state.winner || !isMyTurn) return;

    const piece = state.board[r][c];
    // If a legal destination was clicked
    if (selected && legalTargets.some(([lr, lc]) => lr === r && lc === c)) {
      const movingPiece = state.board[selected[0]][selected[1]];
      if (movingPiece?.type === 'p' && (r === 0 || r === 7)) {
        setPendingPromotion({ from: selected, to: [r, c] });
        return;
      }
      sound.playWoodTap(piece ? 240 : 340, piece ? 0.17 : 0.12);
      onAction({ from: selected, to: [r, c] });
      setSelected(null);
      return;
    }

    // Select own piece
    if (piece && piece.color === state.turn) {
      if (selected && selected[0] === r && selected[1] === c) {
        setSelected(null);
      } else {
        setSelected([r, c]);
        sound.playWoodTap(460, 0.06);
      }
    } else {
      setSelected(null);
    }
  };

  const submitPromotion = (promo: ChessPieceType) => {
    if (!pendingPromotion) return;
    sound.playWoodTap(300, 0.16);
    onAction({ from: pendingPromotion.from, to: pendingPromotion.to, promotion: promo });
    setPendingPromotion(null);
    setSelected(null);
  };

  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const whiteName = practiceMode ? 'Beyaz (Pratik)' : seatNames[0] ?? 'Beyaz';
  const blackName = practiceMode ? 'Siyah (Pratik)' : seatNames[1] ?? 'Siyah';

  const topSeatColor = flipped ? 'w' : 'b';
  const bottomSeatColor = flipped ? 'b' : 'w';

  return (
    <div className="flex flex-col lg:flex-row mland:flex-row items-center lg:items-stretch mland:items-center justify-center gap-4 mland:gap-3 w-full h-full max-w-5xl mx-auto px-2 py-1 mland:px-1 mland:py-0">
      {/* Main Board Column */}
      <div className="flex flex-col items-center justify-center gap-2 mland:gap-0 w-full max-w-[min(86vw,500px)] mland:w-auto mland:max-w-none mland:h-full mland:shrink-0">
        {/* Top Player Strip (hidden in mland; shown inside right panel) */}
        <div className="w-full mland:hidden flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#241710]/90 border border-amber-200/10 text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-3.5 h-3.5 rounded-sm shrink-0 border ${
                topSeatColor === 'w'
                  ? 'bg-[#f6ead4] border-amber-900/40'
                  : 'bg-[#1f1612] border-amber-200/40'
              }`}
            />
            <span className="font-semibold text-[#f5ece1] truncate">
              {topSeatColor === 'w' ? whiteName : blackName}
            </span>
            {state.turn === topSeatColor && !state.winner && (
              <span className="text-xs font-medium text-amber-400">· Hamle Sırası</span>
            )}
          </div>
          <div className="flex items-center gap-0.5 text-base leading-none text-amber-100/80">
            {(topSeatColor === 'w' ? state.capturedByWhite : state.capturedByBlack).map((pt, i) => (
              <span key={i}>{PIECE_UNICODE[(topSeatColor === 'w' ? 'b' : 'w') + pt]}</span>
            ))}
          </div>
        </div>

        {/* 8x8 Walnut & Maple Board */}
        <div className="relative w-full mland:w-[min(calc(100dvh-54px),54vw)] aspect-square p-2 mland:p-1.5 rounded-xl bg-[#3d2314] border-2 border-[#7c4d2b] shadow-2xl">
          <div className="grid grid-cols-8 grid-rows-8 w-full h-full rounded-md overflow-hidden border border-[#241309]">
            {rows.map((r) =>
              cols.map((c) => {
                const isLight = (r + c) % 2 === 0;
                const piece = state.board[r][c];
                const isSel = selected?.[0] === r && selected?.[1] === c;
                const isLegal = legalTargets.some(([lr, lc]) => lr === r && lc === c);
                const isLast =
                  (state.lastMove?.from[0] === r && state.lastMove?.from[1] === c) ||
                  (state.lastMove?.to[0] === r && state.lastMove?.to[1] === c);
                const isCheckedKing =
                  piece?.type === 'k' && piece.color === state.inCheck;

                let bgClass = isLight ? 'bg-[#ecd9b8]' : 'bg-[#8d5b37]';
                if (isLast) bgClass = isLight ? 'bg-[#e7cc7d]' : 'bg-[#b58b35]';
                if (isSel) bgClass = 'bg-[#d99b38]';
                if (isCheckedKing) bgClass = 'bg-red-700';

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleSquareClick(r, c)}
                    aria-label={`${FILES[c]}${8 - r}`}
                    className={`relative flex items-center justify-center transition-colors duration-100 select-none focus:outline-none ${bgClass}`}
                  >
                    {/* Coordinate annotations on left/bottom edges */}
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

                    {/* Valid move dot / capture ring */}
                    {isLegal && !piece && (
                      <span className="w-3 h-3 mland:w-2.5 mland:h-2.5 rounded-full bg-[#1a100a]/35 pointer-events-none" />
                    )}
                    {isLegal && piece && (
                      <span className="absolute inset-1 rounded-full border-[3px] border-[#1a100a]/45 pointer-events-none" />
                    )}

                    {/* Piece Glyph */}
                    {piece && (
                      <span
                        className={`text-[clamp(1.6rem,5.5vw,2.75rem)] mland:text-[clamp(1.25rem,6.2dvh,2.2rem)] leading-none pointer-events-none transition-transform duration-150 ${
                          isSel ? 'scale-110' : ''
                        } ${
                          piece.color === 'w'
                            ? 'text-[#fffaf0] drop-shadow-[0_2px_2px_rgba(20,10,4,0.85)]'
                            : 'text-[#18100c] drop-shadow-[0_1px_1px_rgba(255,238,210,0.4)]'
                        }`}
                      >
                        {PIECE_UNICODE[piece.color + piece.type]}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Pawn Promotion Picker */}
          {pendingPromotion && (
            <div className="absolute inset-0 bg-black/65 flex items-center justify-center rounded-xl z-20 p-4">
              <div className="bg-[#23160f] border border-amber-300/25 rounded-xl p-4 text-center shadow-2xl">
                <p className="text-sm font-semibold text-amber-100 mb-3">
                  Piyon Terfisi Seç
                </p>
                <div className="flex items-center gap-2">
                  {(['q', 'r', 'b', 'n'] as ChessPieceType[]).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => submitPromotion(pt)}
                      className="w-12 h-12 rounded-lg bg-[#3c2416] hover:bg-amber-600/40 border border-amber-200/20 text-3xl flex items-center justify-center transition-colors"
                    >
                      {PIECE_UNICODE[state.turn + pt]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Player Strip (hidden in mland; shown inside right panel) */}
        <div className="w-full mland:hidden flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#241710]/90 border border-amber-200/10 text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-3.5 h-3.5 rounded-sm shrink-0 border ${
                bottomSeatColor === 'w'
                  ? 'bg-[#f6ead4] border-amber-900/40'
                  : 'bg-[#1f1612] border-amber-200/40'
              }`}
            />
            <span className="font-semibold text-[#f5ece1] truncate">
              {bottomSeatColor === 'w' ? whiteName : blackName}
            </span>
            {state.turn === bottomSeatColor && !state.winner && (
              <span className="text-xs font-medium text-emerald-400">· Hamle Sırası</span>
            )}
          </div>
          <div className="flex items-center gap-0.5 text-base leading-none text-amber-100/80">
            {(bottomSeatColor === 'w' ? state.capturedByWhite : state.capturedByBlack).map(
              (pt, i) => (
                <span key={i}>{PIECE_UNICODE[(bottomSeatColor === 'w' ? 'b' : 'w') + pt]}</span>
              )
            )}
          </div>
        </div>
      </div>

      {/* Side Panel: Players (in mland), Status, Move History, Actions */}
      <div className="w-full lg:w-64 mland:flex-1 mland:max-w-[290px] mland:h-full mland:max-h-[calc(100dvh-54px)] flex flex-col justify-between gap-3 mland:gap-2 bg-[#1d120c]/90 border border-amber-200/10 rounded-xl p-3.5 mland:p-2.5 max-h-[200px] lg:max-h-[540px]">
        {/* Compact Players Summary shown in Mobile Landscape */}
        <div className="hidden mland:flex flex-col gap-1.5 pb-1.5 border-b border-amber-200/10 text-xs">
          {[topSeatColor, bottomSeatColor].map((col) => {
            const isW = col === 'w';
            const captured = isW ? state.capturedByWhite : state.capturedByBlack;
            return (
              <div key={col} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-3 h-3 rounded-sm shrink-0 border ${
                      isW
                        ? 'bg-[#f6ead4] border-amber-900/40'
                        : 'bg-[#1f1612] border-amber-200/40'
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
                <div className="flex items-center gap-0.5 text-xs leading-none text-amber-100/75 truncate">
                  {captured.slice(0, 8).map((pt, i) => (
                    <span key={i}>{PIECE_UNICODE[(isW ? 'b' : 'w') + pt]}</span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-1 mland:space-y-0.5">
          <div className="text-xs mland:text-[11px] text-amber-200/60">
            {state.winner
              ? 'Oyun Sonucu'
              : state.inCheck
              ? 'Dikkat · Şah Çekildi'
              : 'Durum'}
          </div>
          <div className="text-sm mland:text-xs font-semibold text-[#f7ebd9]">
            {state.winner
              ? state.winner === 'draw'
                ? state.endReason ?? 'Berabere'
                : `${state.winner === 'w' ? whiteName : blackName} kazandı · ${state.endReason}`
              : `${state.turn === 'w' ? whiteName : blackName} oynuyor`}
          </div>
        </div>

        {/* Algebraic Move List */}
        <div className="flex-1 min-h-0 overflow-y-auto cafe-scroll border-y border-amber-200/10 py-2 mland:py-1.5">
          {state.history.length === 0 ? (
            <p className="text-xs text-amber-100/45">Henüz hamle yapılmadı.</p>
          ) : (
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs font-mono-num">
              {Array.from({ length: Math.ceil(state.history.length / 2) }).map((_, idx) => (
                <div key={idx} className="contents">
                  <div className="text-amber-100/90">
                    <span className="text-amber-200/40 mr-1.5">{idx + 1}.</span>
                    {state.history[idx * 2]?.notation}
                  </div>
                  <div className="text-amber-100/75">
                    {state.history[idx * 2 + 1]?.notation ?? ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          {mySeat === null && !practiceMode ? (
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
