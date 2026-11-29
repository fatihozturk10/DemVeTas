import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  FlipHorizontal2,
  Lightbulb,
  RotateCcw,
  RotateCw,
  SkipForward,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  BLOKUS_COLOR_META,
  BLOKUS_PIECE_MAP,
  findSmartBlokusMove,
  getValidCornerAnchors,
  transformBlokusPiece,
  validateBlokusPlacement,
  type BlokusCandidateMove,
  type BlokusColorIndex,
  type BlokusPlayerSlot,
  type BlokusState,
} from '../../shared/blokus';
import { sound } from '../../game/sound';

interface BlokusBoardProps {
  state: BlokusState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  isSpectator?: boolean;
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnLobby?: () => void;
}

function MiniPiecePreview({
  pieceId,
  colorIdx,
  rotation = 0,
  flipped = false,
  cellPx = 9,
}: {
  pieceId: string;
  colorIdx: BlokusColorIndex;
  rotation?: number;
  flipped?: boolean;
  cellPx?: number;
}) {
  const shape = useMemo(
    () => transformBlokusPiece(pieceId, rotation, flipped),
    [pieceId, rotation, flipped]
  );
  const meta = BLOKUS_COLOR_META[colorIdx];
  const filledSet = useMemo(
    () => new Set(shape.cells.map(([r, c]) => `${r},${c}`)),
    [shape.cells]
  );

  return (
    <div
      className="grid gap-[1.5px] shrink-0"
      style={{
        gridTemplateColumns: `repeat(${shape.cols}, ${cellPx}px)`,
        gridTemplateRows: `repeat(${shape.rows}, ${cellPx}px)`,
      }}
    >
      {Array.from({ length: shape.rows }).map((_, r) =>
        Array.from({ length: shape.cols }).map((__, c) => {
          const filled = filledSet.has(`${r},${c}`);
          return (
            <div
              key={`${r}-${c}`}
              className="rounded-[2px]"
              style={
                filled
                  ? {
                      background: `linear-gradient(135deg, ${meta.light} 0%, ${meta.fill} 55%, ${meta.dark} 100%)`,
                      boxShadow: `inset 0 1px 0 rgba(255,255,255,0.4), inset 0 -1px 0 rgba(0,0,0,0.35)`,
                    }
                  : undefined
              }
            />
          );
        })
      )}
    </div>
  );
}

export function BlokusBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  isSpectator = false,
  onAction,
  onRematch,
  onReturnLobby,
}: BlokusBoardProps) {
  const activeSlot: BlokusPlayerSlot | undefined = state.players[state.currentTurnIdx];
  const isMyTurn =
    !isSpectator &&
    state.phase === 'playing' &&
    Boolean(activeSlot) &&
    !activeSlot.isBot &&
    (mySeat === activeSlot.seatIndex || practiceMode);

  // Determine which player's piece tray to display (player's own color when seated, else active turn)
  const displaySlot: BlokusPlayerSlot = useMemo(() => {
    if (isMyTurn && activeSlot) return activeSlot;
    if (!isSpectator && mySeat !== null) {
      const owned = state.players.find((p) => !p.isBot && p.seatIndex === mySeat);
      if (owned) return owned;
    }
    return activeSlot ?? state.players[0];
  }, [activeSlot, isMyTurn, isSpectator, mySeat, state.players]);

  const [selectedPieceId, setSelectedPieceId] = useState<string>(
    () => displaySlot?.remainingPieces[0] ?? 'F5'
  );
  const [rotation, setRotation] = useState<0 | 1 | 2 | 3>(0);
  const [flipped, setFlipped] = useState(false);
  const [hoverCell, setHoverCell] = useState<{ r: number; c: number } | null>(null);
  const [hintMove, setHintMove] = useState<BlokusCandidateMove | null>(null);
  const [errorFlash, setErrorFlash] = useState<string | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const prevMoveCountRef = useRef<number>(state.moveCount);
  const prevPhaseRef = useRef<BlokusState['phase']>(state.phase);

  // Ensure selectedPieceId always points to an available piece in displaySlot's tray
  useEffect(() => {
    if (!displaySlot) return;
    if (
      displaySlot.remainingPieces.length > 0 &&
      !displaySlot.remainingPieces.includes(selectedPieceId)
    ) {
      setSelectedPieceId(displaySlot.remainingPieces[0]);
      setRotation(0);
      setFlipped(false);
      setHintMove(null);
    }
  }, [displaySlot, selectedPieceId]);

  // Clear hint & transient hover preview when turn/move advances
  useEffect(() => {
    if (state.moveCount !== prevMoveCountRef.current) {
      if (state.moveCount > prevMoveCountRef.current) {
        sound.playTileClink();
      }
      prevMoveCountRef.current = state.moveCount;
      setHintMove(null);
      setHoverCell(null);
    }
  }, [state.moveCount]);

  useEffect(() => {
    if (state.phase === 'finished' && prevPhaseRef.current !== 'finished') {
      sound.playVictory();
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    };
  }, []);

  const flashError = useCallback((msg: string) => {
    setErrorFlash(msg);
    sound.playGuardDeny();
    if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    errorTimerRef.current = window.setTimeout(() => {
      setErrorFlash(null);
    }, 2200);
  }, []);

  const rotateCw = useCallback(() => {
    setRotation((r) => (((r + 1) % 4) as 0 | 1 | 2 | 3));
    setHintMove(null);
    sound.playWoodTap(440, 0.05);
  }, []);

  const toggleFlip = useCallback(() => {
    setFlipped((f) => !f);
    setHintMove(null);
    sound.playWoodTap(380, 0.05);
  }, []);

  const requestHint = useCallback(() => {
    if (!isMyTurn || !activeSlot) return;
    const suggestion = findSmartBlokusMove(state, activeSlot.colorIdx);
    if (!suggestion) {
      flashError('Geçerli hamle bulunamadı.');
      return;
    }
    setSelectedPieceId(suggestion.pieceId);
    setRotation(suggestion.rotation);
    setFlipped(suggestion.flipped);
    setHoverCell({ r: suggestion.anchorRow, c: suggestion.anchorCol });
    setHintMove(suggestion);
    sound.playTurnChime();
  }, [activeSlot, flashError, isMyTurn, state]);

  // Keyboard shortcuts for snappy desktop play (R/Space rotate, F flip, H hint)
  useEffect(() => {
    if (!isMyTurn) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'r' || e.key === 'R' || e.key === ' ') {
        e.preventDefault();
        rotateCw();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFlip();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        requestHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn, requestHint, rotateCw, toggleFlip]);

  // Valid corner anchors for active turn player
  const validAnchorSet = useMemo(() => {
    if (!isMyTurn || !activeSlot) return new Set<string>();
    const anchors = getValidCornerAnchors(state, activeSlot.colorIdx);
    return new Set(anchors.map(([r, c]) => `${r},${c}`));
  }, [activeSlot, isMyTurn, state]);

  // Start mark lookup (shown until that color places its first piece)
  const startMarkMap = useMemo(() => {
    const map = new Map<string, BlokusColorIndex>();
    for (const mark of state.startMarks) {
      const p = state.players.find((pl) => pl.colorIdx === mark.colorIdx);
      if (p && p.placedSquares === 0) {
        map.set(`${mark.row},${mark.col}`, mark.colorIdx);
      }
    }
    return map;
  }, [state.players, state.startMarks]);

  const lastMoveSet = useMemo(() => {
    if (!state.lastMove) return new Set<string>();
    return new Set(state.lastMove.cells.map(([r, c]) => `${r},${c}`));
  }, [state.lastMove]);

  // Live ghost preview calculation
  const preview = useMemo(() => {
    if (!isMyTurn || !activeSlot || !hoverCell || !selectedPieceId) return null;
    if (!activeSlot.remainingPieces.includes(selectedPieceId)) return null;
    return validateBlokusPlacement(
      state,
      activeSlot.colorIdx,
      selectedPieceId,
      rotation,
      flipped,
      hoverCell.r,
      hoverCell.c
    );
  }, [activeSlot, flipped, hoverCell, isMyTurn, rotation, selectedPieceId, state]);

  const previewCellSet = useMemo(() => {
    if (!preview) return new Set<string>();
    return new Set(preview.cells.map(([r, c]) => `${r},${c}`));
  }, [preview]);

  const commitPlacement = useCallback(
    (r: number, c: number) => {
      if (!isMyTurn || !activeSlot || !selectedPieceId) return;
      const check = validateBlokusPlacement(
        state,
        activeSlot.colorIdx,
        selectedPieceId,
        rotation,
        flipped,
        r,
        c
      );
      if (!check.valid) {
        flashError(check.reason ?? 'Bu parça buraya yerleştirilemez.');
        return;
      }
      setErrorFlash(null);
      setHintMove(null);
      onAction({
        kind: 'place',
        pieceId: selectedPieceId,
        rotation,
        flipped,
        anchorRow: r,
        anchorCol: c,
      });
    },
    [activeSlot, flashError, flipped, isMyTurn, onAction, rotation, selectedPieceId, state]
  );

  const handleCellPointerDown = (r: number, c: number, e: React.PointerEvent) => {
    if (!isMyTurn) return;
    if (e.button === 2) return; // right click handled by contextmenu
    if (e.pointerType === 'touch') {
      // Touch: first tap previews; second tap on same valid cell confirms immediately
      if (hoverCell && hoverCell.r === r && hoverCell.c === c && preview?.valid) {
        commitPlacement(r, c);
      } else {
        setHoverCell({ r, c });
        setHintMove(null);
      }
      return;
    }
    commitPlacement(r, c);
  };

  const getSlotDisplayName = (slot: BlokusPlayerSlot): string => {
    if (slot.isBot) return `Kafe Bot (${BLOKUS_COLOR_META[slot.colorIdx].name})`;
    const seated = seatNames[slot.seatIndex];
    return seated ?? BLOKUS_COLOR_META[slot.colorIdx].name;
  };

  const sortedStandings = useMemo(() => {
    return [...state.players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.remainingPieces.length - b.remainingPieces.length;
    });
  }, [state.players]);

  const activeMeta = activeSlot ? BLOKUS_COLOR_META[activeSlot.colorIdx] : BLOKUS_COLOR_META[0];
  const displayMeta = BLOKUS_COLOR_META[displaySlot.colorIdx];
  const boardN = state.boardSize;

  return (
    <div className="w-full max-w-[1060px] mx-auto flex flex-col lg:flex-row items-center lg:items-start justify-center gap-3.5 sm:gap-4 select-none">
      {/* Left / Primary Column: Scoreboard + Blokus Board */}
      <div className="w-full max-w-[560px] flex flex-col gap-2.5">
        {/* Compact Scoreboard Bar */}
        <div
          className={`grid gap-2 ${
            state.players.length === 2
              ? 'grid-cols-2'
              : state.players.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {state.players.map((slot, idx) => {
            const meta = BLOKUS_COLOR_META[slot.colorIdx];
            const isActive = state.phase === 'playing' && state.currentTurnIdx === idx;
            const isWinner =
              state.phase === 'finished' && state.winnerColorIndices.includes(slot.colorIdx);
            return (
              <div
                key={slot.colorIdx}
                className={`px-2.5 py-2 rounded-xl border transition-all ${
                  isWinner
                    ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                    : isActive
                    ? `${meta.bgSoft} shadow-lg`
                    : 'bg-[#1a100a] border-amber-200/12 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-[3px] shrink-0 shadow-sm"
                      style={{
                        background: `linear-gradient(135deg, ${meta.light}, ${meta.dark})`,
                        boxShadow: isActive ? `0 0 8px ${meta.glow}` : undefined,
                      }}
                    />
                    <span className="text-xs font-bold text-[#fbf2e4] truncate">
                      {getSlotDisplayName(slot)}
                    </span>
                  </div>
                  {slot.isBot && <Bot className="w-3.5 h-3.5 text-amber-300/70 shrink-0" />}
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-1 text-[11px]">
                  <span className="font-mono-num font-extrabold text-sm text-[#fbf2e4]">
                    {slot.score} <span className="text-[10px] font-normal text-amber-200/60">puan</span>
                  </span>
                  <span className="font-mono-num text-[10px] text-amber-200/65">
                    {slot.passed
                      ? slot.remainingPieces.length === 0
                        ? 'Bitti!'
                        : 'Pas'
                      : `${slot.remainingPieces.length} parça`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Turn Status Strip */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1b110b] border border-amber-200/15 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-[2px] shrink-0"
              style={{ backgroundColor: activeMeta.fill }}
            />
            {state.phase === 'finished' ? (
              <span className="font-bold text-amber-300 truncate">
                Oyun Sona Erdi — Kazanan:{' '}
                {state.winnerColorIndices.map((c) => BLOKUS_COLOR_META[c].name).join(' & ')}
              </span>
            ) : activeSlot?.isBot ? (
              <span className="text-amber-100 truncate">
                <strong>{getSlotDisplayName(activeSlot)}</strong> hamle düşünüyor...
              </span>
            ) : isMyTurn ? (
              <span className="font-semibold text-[#fbf2e4] truncate">
                Sıra Sende ({activeMeta.name}) · Parçayı köşeden bağla!
              </span>
            ) : (
              <span className="text-amber-100/80 truncate">
                Sıra <strong>{activeSlot ? getSlotDisplayName(activeSlot) : ''}</strong> oyuncusunda
              </span>
            )}
          </div>
          <span className="font-mono-num text-[11px] text-amber-200/55 shrink-0">
            {boardN}×{boardN}
          </span>
        </div>

        {/* Recessed Cabinet Board Frame */}
        <div
          className="relative w-full aspect-square p-2 sm:p-2.5 rounded-2xl bg-gradient-to-br from-[#352014] via-[#24150d] to-[#170d08] border-2 border-amber-500/30 shadow-[0_18px_48px_rgba(0,0,0,0.65)]"
          onContextMenu={(e) => {
            if (!isMyTurn) return;
            e.preventDefault();
            rotateCw();
          }}
          onWheel={(e) => {
            if (!isMyTurn) return;
            if (Math.abs(e.deltaY) > 12) {
              rotateCw();
            }
          }}
          onMouseLeave={() => {
            if (!hintMove) setHoverCell(null);
          }}
        >
          <div
            className="w-full h-full grid gap-[1px] sm:gap-[1.5px] p-[2px] rounded-xl bg-[#0e131b] border border-slate-700/60 overflow-hidden"
            style={{
              gridTemplateColumns: `repeat(${boardN}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${boardN}, minmax(0, 1fr))`,
            }}
          >
            {state.board.map((row, r) =>
              row.map((cellColor, c) => {
                const key = `${r},${c}`;
                const isPreview = previewCellSet.has(key);
                const isLastMove = lastMoveSet.has(key);
                const startMarkColor = startMarkMap.get(key);
                const isCornerAnchor = validAnchorSet.has(key);
                const cellMeta = cellColor !== null ? BLOKUS_COLOR_META[cellColor] : null;
                const previewValid = Boolean(preview?.valid);

                return (
                  <button
                    key={key}
                    type="button"
                    onMouseEnter={() => {
                      if (isMyTurn) {
                        setHoverCell({ r, c });
                        if (hintMove) setHintMove(null);
                      }
                    }}
                    onPointerDown={(e) => handleCellPointerDown(r, c, e)}
                    className={`relative w-full h-full rounded-[2px] sm:rounded-[3px] transition-transform duration-75 focus:outline-none ${
                      isMyTurn ? 'cursor-pointer' : 'cursor-default'
                    }`}
                    style={
                      cellMeta
                        ? {
                            background: `linear-gradient(135deg, ${cellMeta.light} 0%, ${cellMeta.fill} 52%, ${cellMeta.dark} 100%)`,
                            boxShadow: isLastMove
                              ? `inset 0 0 0 1.5px #fef08a, inset 0 1px 0 rgba(255,255,255,0.45)`
                              : `inset 0 1px 0 rgba(255,255,255,0.42), inset 0 -1px 0 rgba(0,0,0,0.4)`,
                          }
                        : {
                            backgroundColor: (r + c) % 2 === 0 ? '#18202c' : '#141b26',
                            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.45)',
                          }
                    }
                    aria-label={`Kare ${r + 1}, ${c + 1}`}
                  >
                    {/* Starting Mark Star (for first move) */}
                    {cellColor === null && startMarkColor !== undefined && !isPreview && (
                      <span
                        className="absolute inset-0 flex items-center justify-center text-[10px] sm:text-xs font-black leading-none pointer-events-none"
                        style={{
                          color: BLOKUS_COLOR_META[startMarkColor].light,
                          textShadow: `0 0 8px ${BLOKUS_COLOR_META[startMarkColor].glow}`,
                        }}
                      >
                        ★
                      </span>
                    )}

                    {/* Glowing Legal Corner Anchor Dot */}
                    {cellColor === null &&
                      startMarkColor === undefined &&
                      isCornerAnchor &&
                      !isPreview && (
                        <span
                          className="absolute inset-0 m-auto w-[34%] h-[34%] rounded-full pointer-events-none animate-pulse"
                          style={{
                            backgroundColor: activeMeta.light,
                            boxShadow: `0 0 6px ${activeMeta.glow}`,
                            opacity: 0.78,
                          }}
                        />
                      )}

                    {/* Ghost Piece Preview Overlay */}
                    {isPreview && activeSlot && (
                      <span
                        className="absolute inset-0 rounded-[2px] sm:rounded-[3px] pointer-events-none"
                        style={
                          previewValid
                            ? {
                                background: `linear-gradient(135deg, ${activeMeta.light}cc, ${activeMeta.fill}cc)`,
                                boxShadow: `inset 0 0 0 1.5px #ffffff, 0 0 8px ${activeMeta.glow}`,
                              }
                            : {
                                backgroundColor: 'rgba(239, 68, 68, 0.45)',
                                boxShadow: 'inset 0 0 0 1.5px rgba(252, 165, 165, 0.9)',
                              }
                        }
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Victory / Final Standings Overlay */}
          {state.phase === 'finished' && (
            <div className="absolute inset-2 sm:inset-2.5 rounded-xl bg-[#120b07]/92 backdrop-blur-sm border border-amber-400/40 flex flex-col items-center justify-center p-4 sm:p-6 text-center z-20">
              <Trophy className="w-10 h-10 text-amber-400 mb-2 drop-shadow-[0_0_16px_rgba(245,158,11,0.5)]" />
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#fbf2e4]">
                {state.winnerColorIndices.length > 1 ? 'Beraberlik!' : 'Blokus Şampiyonu!'}
              </h3>
              <p className="text-xs sm:text-sm text-amber-200/80 mt-0.5 mb-4">
                {state.winnerColorIndices.map((c) => BLOKUS_COLOR_META[c].name).join(' & ')} kazandı
              </p>

              <div className="w-full max-w-sm space-y-1.5 mb-5">
                {sortedStandings.map((slot, rank) => {
                  const meta = BLOKUS_COLOR_META[slot.colorIdx];
                  const isWin = state.winnerColorIndices.includes(slot.colorIdx);
                  return (
                    <div
                      key={slot.colorIdx}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
                        isWin
                          ? 'bg-amber-500/20 border-amber-400/60 text-[#fbf2e4]'
                          : 'bg-[#1f130c] border-amber-200/12 text-amber-100/80'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-num font-bold text-amber-400 w-4">
                          #{rank + 1}
                        </span>
                        <span
                          className="w-3 h-3 rounded-[3px] shrink-0"
                          style={{ backgroundColor: meta.fill }}
                        />
                        <span className="font-semibold truncate">{getSlotDisplayName(slot)}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono-num">
                        {slot.bonus > 0 && (
                          <span className="text-[10px] font-bold text-emerald-400">
                            +{slot.bonus} bonus
                          </span>
                        )}
                        <span className="font-extrabold text-sm">{slot.score} p</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!isSpectator && (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onRematch}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-xs sm:text-sm transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Rövanş
                  </button>
                  {onReturnLobby && (
                    <button
                      type="button"
                      onClick={onReturnLobby}
                      className="px-4 py-2.5 rounded-xl bg-[#2a1a11] hover:bg-[#3a2417] border border-amber-200/20 text-amber-100 font-semibold text-xs sm:text-sm transition-colors"
                    >
                      Masa Lobisi
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Feedback / Error / Last Log Line */}
        <div className="min-h-[26px] px-3 py-1 rounded-lg bg-[#180f0a] border border-amber-200/10 flex items-center justify-between gap-2 text-[11px]">
          {errorFlash ? (
            <span className="font-semibold text-red-400">{errorFlash}</span>
          ) : preview && !preview.valid && preview.reason ? (
            <span className="text-amber-300/85">{preview.reason}</span>
          ) : (
            <span className="text-amber-200/65 truncate">
              {state.log[state.log.length - 1] ?? 'Kendi rengine sadece köşeden bağlan, kenardan değme!'}
            </span>
          )}
          <span className="hidden sm:inline text-[10px] text-amber-200/40 shrink-0">
            Sağ tık / R: Döndür · F: Çevir
          </span>
        </div>
      </div>

      {/* Right Column: Piece Controls & 21-Piece Acrylic Tray */}
      <div className="w-full max-w-[560px] lg:w-[410px] flex flex-col gap-3 bg-[#1a100a] border border-amber-200/15 rounded-2xl p-3 sm:p-3.5 shadow-xl">
        {/* Selected Piece Inspector & Transform Controls */}
        <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#120b07] border border-amber-200/12">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-16 h-16 rounded-lg bg-[#18202c] border border-slate-700/70 flex items-center justify-center shrink-0">
              {selectedPieceId && displaySlot.remainingPieces.includes(selectedPieceId) ? (
                <MiniPiecePreview
                  pieceId={selectedPieceId}
                  colorIdx={displaySlot.colorIdx}
                  rotation={rotation}
                  flipped={flipped}
                  cellPx={10}
                />
              ) : (
                <Sparkles className="w-5 h-5 text-amber-400/50" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#fbf2e4] flex items-center gap-1.5">
                <span className={displayMeta.textClass}>{displayMeta.name}</span>
                <span>·</span>
                <span className="font-mono-num">
                  {BLOKUS_PIECE_MAP[selectedPieceId]?.size ?? 0} Kare
                </span>
              </div>
              <div className="text-[11px] text-amber-200/60 mt-0.5">
                {displaySlot.remainingPieces.length}/21 parça kaldı
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={rotateCw}
              className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-[#2b1a10] hover:bg-[#3d2618] disabled:opacity-40 border border-amber-200/15 text-xs font-semibold text-amber-100 transition-colors"
              title="90° Döndür (R veya Sağ Tık)"
            >
              <RotateCw className="w-3.5 h-3.5 text-amber-400" />
              Döndür
            </button>
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={toggleFlip}
              className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-[#2b1a10] hover:bg-[#3d2618] disabled:opacity-40 border border-amber-200/15 text-xs font-semibold text-amber-100 transition-colors"
              title="Ayna Çevir (F)"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5 text-amber-400" />
              Çevir
            </button>
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={requestHint}
              className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 disabled:opacity-40 border border-amber-400/40 text-xs font-semibold text-amber-200 transition-colors"
              title="Akıllı Hamle Önerisi (H)"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
              İpucu
            </button>
            {preview?.valid && hoverCell ? (
              <button
                type="button"
                onClick={() => commitPlacement(hoverCell.r, hoverCell.c)}
                className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors shadow"
              >
                <Check className="w-3.5 h-3.5" />
                Yerleştir
              </button>
            ) : (
              <button
                type="button"
                disabled={!isMyTurn}
                onClick={() => onAction({ kind: 'pass' })}
                className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-[#23140d] hover:bg-red-950/50 disabled:opacity-35 border border-amber-200/12 text-xs font-semibold text-amber-200/75 transition-colors"
                title="Turdan çekil (Pas)"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Pas
              </button>
            )}
          </div>
        </div>

        {/* 21-Piece Polyomino Tray */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-amber-200/65 px-0.5">
            <span className="font-semibold text-amber-100">
              {displayMeta.name} Taş Tepsisi
            </span>
            <span>Büyükten küçüğe · 89 kare</span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-7 lg:grid-cols-4 gap-1.5 max-h-[260px] lg:max-h-[370px] overflow-y-auto cafe-scroll pr-0.5">
            {displaySlot.remainingPieces.map((pid) => {
              const selected = pid === selectedPieceId;
              const def = BLOKUS_PIECE_MAP[pid];
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => {
                    setSelectedPieceId(pid);
                    setRotation(0);
                    setFlipped(false);
                    setHintMove(null);
                    sound.playWoodTap(520, 0.04);
                  }}
                  className={`relative h-[62px] rounded-xl border flex items-center justify-center p-1.5 transition-all ${
                    selected
                      ? 'bg-[#2a1d14] border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.28)] scale-[1.02]'
                      : 'bg-[#130c08] border-amber-200/12 hover:border-amber-200/35 hover:bg-[#1e130c]'
                  }`}
                >
                  <MiniPiecePreview
                    pieceId={pid}
                    colorIdx={displaySlot.colorIdx}
                    cellPx={8}
                  />
                  <span className="absolute bottom-1 right-1.5 font-mono-num text-[9px] font-bold text-amber-200/50">
                    {def?.size ?? 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Official Rule Summary */}
        <div className="px-2.5 py-2 rounded-xl bg-[#130c08] border border-amber-200/10 text-[11px] text-amber-200/65 leading-relaxed">
          <strong className="text-amber-200">Kural:</strong> İlk taşını yıldız/köşeye koy. Sonraki taşların kendi rengine{' '}
          <strong className="text-[#fbf2e4]">yalnızca köşeden</strong> değmeli, kenardan temas edemez. Tüm 21 taşı bitiren{' '}
          <strong className="text-emerald-300">+15</strong> (son taş 1&apos;li ise <strong className="text-emerald-300">+20</strong>) bonus alır!
        </div>
      </div>
    </div>
  );
}
