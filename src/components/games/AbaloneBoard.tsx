import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Flag,
  Lightbulb,
  RotateCcw,
  Trophy,
  X,
} from 'lucide-react';
import {
  ABALONE_CELLS,
  ABALONE_DIRS,
  ABALONE_LAYOUT_LABELS,
  ABALONE_WIN_CAPTURES,
  findSmartAbaloneMove,
  hexKey,
  parseHexKey,
  validateAbaloneMove,
  validateSelectionGroup,
  type AbaloneCellKey,
  type AbaloneColor,
  type AbaloneMoveValidation,
  type AbaloneState,
} from '../../shared/abalone';
import { sound } from '../../game/sound';

interface AbaloneBoardProps {
  state: AbaloneState;
  mySeat: number | null;
  practiceMode: boolean;
  seatNames: (string | null)[];
  isSpectator?: boolean;
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnLobby?: () => void;
}

const SQRT3 = Math.sqrt(3);
const HEX_SPACING = 54; // distance between adjacent socket centers in SVG units
const MARBLE_R = 20.5;
const SOCKET_R = 22.5;

function axialToPixel(q: number, r: number, flipped: boolean): { x: number; y: number } {
  const rawX = HEX_SPACING * (q + r / 2);
  const rawY = HEX_SPACING * (r * (SQRT3 / 2));
  return flipped ? { x: -rawX, y: -rawY } : { x: rawX, y: rawY };
}

function buildHexPolygonPoints(radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i);
    pts.push(`${(Math.cos(angle) * radius).toFixed(1)},${(Math.sin(angle) * radius).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function AbaloneBoard({
  state,
  mySeat,
  practiceMode,
  seatNames,
  isSpectator = false,
  onAction,
  onRematch,
  onReturnLobby,
}: AbaloneBoardProps) {
  const activeColor: AbaloneColor = state.turn;
  const isBotTurn = state.botColor !== null && state.turn === state.botColor;
  const isMyTurn =
    !isSpectator &&
    state.phase === 'playing' &&
    !isBotTurn &&
    (practiceMode || mySeat === activeColor);

  // Flip board visually so Seat 1 (White) plays from the bottom toward the top
  const flippedView = !isSpectator && !practiceMode && mySeat === 1;

  const [selected, setSelected] = useState<AbaloneCellKey[]>([]);
  const [hoverDir, setHoverDir] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<{ marbles: AbaloneCellKey[]; dir: number } | null>(null);
  const [errorFlash, setErrorFlash] = useState<string | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const prevMoveCountRef = useRef<number>(state.moveCount);
  const prevPhaseRef = useRef<AbaloneState['phase']>(state.phase);

  // Clear local selection when a move completes
  useEffect(() => {
    if (state.moveCount !== prevMoveCountRef.current) {
      if (state.moveCount > prevMoveCountRef.current) {
        if (state.lastMove?.ejected) {
          sound.playTurnChime();
        } else if (state.lastMove?.isSumito) {
          sound.playChipClink();
        } else {
          sound.playTileClink();
        }
      }
      prevMoveCountRef.current = state.moveCount;
      setSelected([]);
      setHoverDir(null);
      setHintMove(null);
    }
  }, [state.lastMove?.ejected, state.lastMove?.isSumito, state.moveCount]);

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
    errorTimerRef.current = window.setTimeout(() => setErrorFlash(null), 2100);
  }, []);

  // Compute all legal directions for the current selection
  const legalByDir = useMemo(() => {
    const map = new Map<number, AbaloneMoveValidation>();
    if (!isMyTurn || selected.length === 0) return map;
    for (let d = 0; d < 6; d++) {
      const check = validateAbaloneMove(state.board, activeColor, selected, d);
      if (check.valid) {
        map.set(d, check);
      }
    }
    return map;
  }, [activeColor, isMyTurn, selected, state.board]);

  // Build clickable target cell -> matching directions lookup
  const targetCellDirs = useMemo(() => {
    const map = new Map<AbaloneCellKey, number[]>();
    for (const [dir, info] of legalByDir.entries()) {
      const newlyEntered = info.to.filter((k) => !selected.includes(k));
      for (const k of newlyEntered) {
        const list = map.get(k) ?? [];
        list.push(dir);
        map.set(k, list);
      }
    }
    return map;
  }, [legalByDir, selected]);

  // Precompute floating directional handle anchors (1 crisp button per legal direction)
  const dirHandles = useMemo(() => {
    const handles: Array<{
      dir: number;
      x: number;
      y: number;
      angleDeg: number;
      info: AbaloneMoveValidation;
    }> = [];
    if (selected.length === 0) return handles;

    for (const [dir, info] of legalByDir.entries()) {
      const d = ABALONE_DIRS[dir];
      const newTargets = info.to.filter((k) => !selected.includes(k));
      let cx = 0;
      let cy = 0;

      if (info.isInline) {
        // Place handle right on the leading target cell (or slightly outside if ejecting)
        const leadKey = newTargets[0] ?? info.to[info.to.length - 1];
        const c = parseHexKey(leadKey);
        const p = axialToPixel(c.q, c.r, flippedView);
        cx = p.x;
        cy = p.y;
      } else {
        // Broadside: average of newly entered destination cells
        for (const k of newTargets) {
          const c = parseHexKey(k);
          const p = axialToPixel(c.q, c.r, flippedView);
          cx += p.x;
          cy += p.y;
        }
        cx /= Math.max(1, newTargets.length);
        cy /= Math.max(1, newTargets.length);
      }

      const vec = axialToPixel(d.dq, d.dr, flippedView);
      const angleDeg = (Math.atan2(vec.y, vec.x) * 180) / Math.PI;
      handles.push({ dir, x: cx, y: cy, angleDeg, info });
    }
    return handles;
  }, [flippedView, legalByDir, selected]);

  const executeMove = useCallback(
    (marbles: AbaloneCellKey[], dir: number) => {
      if (!isMyTurn) return;
      const check = validateAbaloneMove(state.board, activeColor, marbles, dir);
      if (!check.valid) {
        flashError(check.reason ?? 'Geçersiz hamle.');
        return;
      }
      setErrorFlash(null);
      setHintMove(null);
      onAction({ kind: 'move', marbles, dir });
    },
    [activeColor, flashError, isMyTurn, onAction, state.board]
  );

  const handleCellClick = (key: AbaloneCellKey) => {
    if (!isMyTurn) return;
    const occ = state.board[key];

    // 1. Clicking an own marble modifies selection
    if (occ === activeColor) {
      setHintMove(null);
      setHoverDir(null);

      if (selected.includes(key)) {
        // Toggle off if single or endpoint; otherwise collapse to this marble
        if (selected.length === 1) {
          setSelected([]);
          sound.playWoodTap(320, 0.04);
          return;
        }
        const without = selected.filter((k) => k !== key);
        if (validateSelectionGroup(state.board, activeColor, without).valid) {
          setSelected(without);
        } else {
          setSelected([key]);
        }
        sound.playWoodTap(350, 0.04);
        return;
      }

      // Attempt to extend current selection
      if (selected.length > 0 && selected.length < 3) {
        const next = [...selected, key];
        if (validateSelectionGroup(state.board, activeColor, next).valid) {
          setSelected(next);
          sound.playWoodTap(490, 0.05);
          return;
        }

        // One-click 3-marble span shortcut: if 1 marble selected and clicked marble is 2 steps away
        if (selected.length === 1) {
          const a = parseHexKey(selected[0]);
          const b = parseHexKey(key);
          const dq = b.q - a.q;
          const dr = b.r - a.r;
          if (dq % 2 === 0 && dr % 2 === 0) {
            const stepQ = dq / 2;
            const stepR = dr / 2;
            const isUnitDir = ABALONE_DIRS.some((d) => d.dq === stepQ && d.dr === stepR);
            if (isUnitDir) {
              const midKey = hexKey(a.q + stepQ, a.r + stepR);
              if (state.board[midKey] === activeColor) {
                const triple = [selected[0], midKey, key];
                if (validateSelectionGroup(state.board, activeColor, triple).valid) {
                  setSelected(triple);
                  sound.playWoodTap(560, 0.06);
                  return;
                }
              }
            }
          }
        }
      }

      // Otherwise start a new 1-marble selection
      setSelected([key]);
      sound.playWoodTap(440, 0.05);
      return;
    }

    // 2. Clicking a highlighted empty or pushable enemy cell executes the move
    const matchingDirs = targetCellDirs.get(key);
    if (matchingDirs && matchingDirs.length > 0) {
      // If hovered direction is one of the matching dirs, prefer it; else prefer inline/first
      const chosenDir =
        hoverDir !== null && matchingDirs.includes(hoverDir)
          ? hoverDir
          : matchingDirs.find((d) => legalByDir.get(d)?.isInline) ?? matchingDirs[0];
      executeMove(selected, chosenDir);
      return;
    }

    // Clicking an unrelated empty/enemy cell clears selection cleanly
    if (selected.length > 0) {
      setSelected([]);
      setHoverDir(null);
      setHintMove(null);
    }
  };

  const requestHint = useCallback(() => {
    if (!isMyTurn) return;
    const suggestion = findSmartAbaloneMove(state, activeColor);
    if (!suggestion) {
      flashError('Önerilecek hamle bulunamadı.');
      return;
    }
    setSelected(suggestion.move.marbles);
    setHoverDir(suggestion.move.dir);
    setHintMove(suggestion.move);
    sound.playTurnChime();
  }, [activeColor, flashError, isMyTurn, state]);

  const activePreviewInfo: AbaloneMoveValidation | null = useMemo(() => {
    if (hoverDir === null) return null;
    return legalByDir.get(hoverDir) ?? null;
  }, [hoverDir, legalByDir]);

  const previewToSet = useMemo(
    () => new Set(activePreviewInfo?.to ?? []),
    [activePreviewInfo]
  );
  const previewPushedSet = useMemo(
    () => new Set(activePreviewInfo?.pushedFrom ?? []),
    [activePreviewInfo]
  );

  const lastToSet = useMemo(() => new Set(state.lastMove?.to ?? []), [state.lastMove]);
  const lastFromSet = useMemo(() => new Set(state.lastMove?.from ?? []), [state.lastMove]);

  const blackName = state.practiceMode
    ? seatNames[0] ?? seatNames[1] ?? 'Siyah'
    : seatNames[0] ?? 'Siyah';
  const whiteName =
    state.botColor === 1 ? 'Kafe Bot (Beyaz)' : seatNames[1] ?? 'Beyaz';

  const outerHexPts = useMemo(() => buildHexPolygonPoints(284), []);
  const rimHexPts = useMemo(() => buildHexPolygonPoints(266), []);
  const wellHexPts = useMemo(() => buildHexPolygonPoints(252), []);

  // Visual compass buttons arranged in a true hex ring matching board orientation
  const compassDirs = useMemo(() => {
    return ABALONE_DIRS.map((d) => {
      const vec = axialToPixel(d.dq, d.dr, flippedView);
      const len = Math.hypot(vec.x, vec.y) || 1;
      const nx = vec.x / len;
      const ny = vec.y / len;
      const angleDeg = (Math.atan2(ny, nx) * 180) / Math.PI;
      return { dir: d.id, label: d.label, nx, ny, angleDeg };
    });
  }, [flippedView]);

  const renderGutterMarbles = (
    capturedCount: number,
    capturedMarbleColor: AbaloneColor
  ) => (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: ABALONE_WIN_CAPTURES }).map((_, i) => {
        const filled = i < capturedCount;
        return (
          <span
            key={i}
            className="w-4 h-4 rounded-full transition-transform duration-200"
            style={
              filled
                ? capturedMarbleColor === 1
                  ? {
                      background:
                        'radial-gradient(circle at 32% 30%, #ffffff 0%, #ede6d6 55%, #b5a78e 100%)',
                      boxShadow:
                        '0 2px 5px rgba(0,0,0,0.55), inset 0 -1px 2px rgba(0,0,0,0.25)',
                    }
                  : {
                      background:
                        'radial-gradient(circle at 32% 30%, #64748b 0%, #1e293b 48%, #020617 100%)',
                      boxShadow:
                        '0 2px 5px rgba(0,0,0,0.65), inset 0 1px 1px rgba(255,255,255,0.28)',
                    }
                : {
                    backgroundColor: '#120b07',
                    boxShadow: 'inset 0 1.5px 3px rgba(0,0,0,0.75)',
                    border: '1px solid rgba(245, 185, 92, 0.14)',
                  }
            }
          />
        );
      })}
    </div>
  );

  return (
    <div className="w-full max-w-[1020px] mx-auto flex flex-col lg:flex-row items-center lg:items-start justify-center gap-4 select-none">
      {/* Left / Primary Column: Score Strip + Hexagonal Abalone Board */}
      <div className="w-full max-w-[560px] flex flex-col gap-2.5">
        {/* Player Score & Captured Marble Gutter Strip */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Black (Seat 0) */}
          <div
            className={`px-3 py-2.5 rounded-xl border transition-all ${
              state.phase === 'finished' && state.winner === 0
                ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                : state.phase === 'playing' && state.turn === 0
                ? 'bg-[#261810] border-amber-400/65 shadow-md'
                : 'bg-[#1a100a] border-amber-200/12 opacity-80'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-4 h-4 rounded-full shrink-0"
                  style={{
                    background:
                      'radial-gradient(circle at 32% 30%, #64748b 0%, #1e293b 50%, #020617 100%)',
                    boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.35), 0 1px 3px rgba(0,0,0,0.6)',
                  }}
                />
                <span className="text-xs sm:text-sm font-bold text-[#fbf2e4] truncate">
                  {blackName}
                </span>
              </div>
              <span className="font-mono-num text-xs font-extrabold text-amber-300 shrink-0">
                {state.capturedBy[0]}/{ABALONE_WIN_CAPTURES}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              {renderGutterMarbles(state.capturedBy[0], 1)}
            </div>
          </div>

          {/* White (Seat 1 / Bot) */}
          <div
            className={`px-3 py-2.5 rounded-xl border transition-all ${
              state.phase === 'finished' && state.winner === 1
                ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                : state.phase === 'playing' && state.turn === 1
                ? 'bg-[#261810] border-amber-400/65 shadow-md'
                : 'bg-[#1a100a] border-amber-200/12 opacity-80'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-4 h-4 rounded-full shrink-0"
                  style={{
                    background:
                      'radial-gradient(circle at 32% 30%, #ffffff 0%, #efe8d8 55%, #b5a78e 100%)',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.6)',
                  }}
                />
                <span className="text-xs sm:text-sm font-bold text-[#fbf2e4] truncate">
                  {whiteName}
                </span>
                {state.botColor === 1 && (
                  <Bot className="w-3.5 h-3.5 text-amber-300/75 shrink-0" />
                )}
              </div>
              <span className="font-mono-num text-xs font-extrabold text-amber-300 shrink-0">
                {state.capturedBy[1]}/{ABALONE_WIN_CAPTURES}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              {renderGutterMarbles(state.capturedBy[1], 0)}
            </div>
          </div>
        </div>

        {/* Turn Status Line */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1b110b] border border-amber-200/15 text-xs">
          <div className="min-w-0 truncate">
            {state.phase === 'finished' ? (
              <span className="font-bold text-amber-300">
                Oyun Bitti · Kazanan: {state.winner === 0 ? blackName : whiteName}
              </span>
            ) : isBotTurn ? (
              <span className="text-amber-100">
                <strong>{whiteName}</strong> hamle düşünüyor...
              </span>
            ) : isMyTurn ? (
              <span className="font-semibold text-[#fbf2e4]">
                Sıra Sende ({activeColor === 0 ? 'Siyah' : 'Beyaz'}) ·{' '}
                {selected.length === 0
                  ? '1–3 bilye seç'
                  : `${selected.length} bilye seçili — bir yön seç`}
              </span>
            ) : (
              <span className="text-amber-100/80">
                Sıra <strong>{activeColor === 0 ? blackName : whiteName}</strong> oyuncusunda
              </span>
            )}
          </div>
          <span className="text-[11px] text-amber-200/55 shrink-0">
            {ABALONE_LAYOUT_LABELS[state.layout]}
          </span>
        </div>

        {/* Sculpted Hexagonal Abalone Board */}
        <div className="relative w-full aspect-square rounded-2xl bg-gradient-to-br from-[#28180f] via-[#1c1009] to-[#120a06] border-2 border-amber-500/25 shadow-[0_20px_52px_rgba(0,0,0,0.68)] p-2 flex items-center justify-center">
          <svg
            viewBox="-300 -292 600 584"
            className="w-full h-full overflow-visible"
            role="img"
            aria-label="Abalone altıgen oyun tahtası"
          >
            <defs>
              <radialGradient id="abaloneWellBg" cx="45%" cy="35%" r="72%">
                <stop offset="0%" stopColor="#26303f" />
                <stop offset="65%" stopColor="#19202b" />
                <stop offset="100%" stopColor="#10151d" />
              </radialGradient>
              <linearGradient id="abaloneMahoganyRim" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#5a341e" />
                <stop offset="50%" stopColor="#3b2012" />
                <stop offset="100%" stopColor="#22120a" />
              </linearGradient>
              <radialGradient id="abaloneSocket" cx="45%" cy="45%" r="60%">
                <stop offset="0%" stopColor="#0a0e14" />
                <stop offset="72%" stopColor="#121822" />
                <stop offset="100%" stopColor="#273244" />
              </radialGradient>
              <radialGradient id="marbleBlack" cx="34%" cy="28%" r="70%">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="22%" stopColor="#334155" />
                <stop offset="58%" stopColor="#0f172a" />
                <stop offset="100%" stopColor="#020617" />
              </radialGradient>
              <radialGradient id="marbleWhite" cx="33%" cy="28%" r="70%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#f5efe2" />
                <stop offset="82%" stopColor="#d4c6ae" />
                <stop offset="100%" stopColor="#9c8c72" />
              </radialGradient>
              <filter id="marbleShadow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="3.5" stdDeviation="3.2" floodColor="#000000" floodOpacity="0.65" />
              </filter>
            </defs>

            {/* Outer Hexagonal Mahogany Tray */}
            <polygon
              points={outerHexPts}
              fill="url(#abaloneMahoganyRim)"
              stroke="#d97706"
              strokeOpacity="0.45"
              strokeWidth="2.4"
            />
            {/* Inner Beveled Groove */}
            <polygon
              points={rimHexPts}
              fill="#140c07"
              stroke="rgba(255,215,150,0.16)"
              strokeWidth="1.2"
            />
            {/* Recessed Slate Playing Surface */}
            <polygon
              points={wellHexPts}
              fill="url(#abaloneWellBg)"
              stroke="rgba(148,163,184,0.22)"
              strokeWidth="1.5"
            />

            {/* Subtle Axis Guide Lines through Center */}
            <g stroke="rgba(148,163,184,0.08)" strokeWidth="1.2">
              <line x1="-224" y1="0" x2="224" y2="0" />
              <line x1="-112" y1="-194" x2="112" y2="194" />
              <line x1="112" y1="-194" x2="-112" y2="194" />
            </g>

            {/* 61 Sockets & Marbles */}
            {ABALONE_CELLS.map((cell) => {
              const key = hexKey(cell.q, cell.r);
              const pos = axialToPixel(cell.q, cell.r, flippedView);
              const occ = state.board[key];
              const isSelected = selected.includes(key);
              const isLastTo = lastToSet.has(key);
              const isLastFrom = lastFromSet.has(key);
              const matchingDirs = targetCellDirs.get(key);
              const isTargetCell = Boolean(matchingDirs && matchingDirs.length > 0);
              const isPreviewDest = previewToSet.has(key);
              const isPreviewPushed = previewPushedSet.has(key);
              const isOwn = isMyTurn && occ === activeColor;

              return (
                <g
                  key={key}
                  transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}
                  onClick={() => handleCellClick(key)}
                  onMouseEnter={() => {
                    if (matchingDirs && matchingDirs.length > 0) {
                      const preferred =
                        matchingDirs.find((d) => legalByDir.get(d)?.isInline) ?? matchingDirs[0];
                      setHoverDir(preferred);
                    }
                  }}
                  onMouseLeave={() => {
                    if (matchingDirs && matchingDirs.length > 0 && !hintMove) {
                      setHoverDir(null);
                    }
                  }}
                  className={isOwn || isTargetCell ? 'cursor-pointer' : 'cursor-default'}
                >
                  {/* Concave Recessed Hole */}
                  <circle
                    r={SOCKET_R}
                    fill="url(#abaloneSocket)"
                    stroke={
                      isPreviewDest
                        ? activePreviewInfo?.isSumito
                          ? '#f59e0b'
                          : '#34d399'
                        : isTargetCell
                        ? 'rgba(52, 211, 153, 0.55)'
                        : 'rgba(148, 163, 184, 0.16)'
                    }
                    strokeWidth={isPreviewDest ? 2.5 : isTargetCell ? 1.8 : 1}
                  />

                  {/* Last-Move Origin Dot */}
                  {occ === undefined && isLastFrom && !isTargetCell && (
                    <circle r="4.5" fill="#fbbf24" fillOpacity="0.4" />
                  )}

                  {/* Preview Ghost Ring on Empty Destination */}
                  {occ === undefined && isPreviewDest && (
                    <circle
                      r={MARBLE_R - 2}
                      fill={activeColor === 0 ? 'rgba(51, 65, 85, 0.55)' : 'rgba(245, 239, 226, 0.45)'}
                      stroke={activePreviewInfo?.isSumito ? '#fbbf24' : '#34d399'}
                      strokeWidth="2.2"
                      strokeDasharray="4 3"
                    />
                  )}

                  {/* Available Empty Target Dot */}
                  {occ === undefined && isTargetCell && !isPreviewDest && (
                    <circle r="6.5" fill="#34d399" fillOpacity="0.72" />
                  )}

                  {/* Marble Piece */}
                  {occ !== undefined && (
                    <g filter="url(#marbleShadow)">
                      <circle
                        r={MARBLE_R}
                        fill={occ === 0 ? 'url(#marbleBlack)' : 'url(#marbleWhite)'}
                        stroke={
                          isSelected
                            ? '#fbbf24'
                            : isPreviewPushed
                            ? '#ef4444'
                            : isLastTo
                            ? 'rgba(251, 191, 36, 0.7)'
                            : occ === 0
                            ? 'rgba(148, 163, 184, 0.35)'
                            : 'rgba(120, 100, 75, 0.45)'
                        }
                        strokeWidth={isSelected ? 3.2 : isPreviewPushed ? 3 : isLastTo ? 2.2 : 1.1}
                      />
                      {/* Specular Glint */}
                      <ellipse
                        cx="-6.5"
                        cy="-7"
                        rx="6"
                        ry="3.6"
                        transform="rotate(-28 -6.5 -7)"
                        fill="#ffffff"
                        fillOpacity={occ === 0 ? 0.24 : 0.65}
                      />
                    </g>
                  )}

                  {/* Selected Halo Ring */}
                  {isSelected && (
                    <circle
                      r={MARBLE_R + 3.5}
                      fill="none"
                      stroke="#fbbf24"
                      strokeOpacity="0.85"
                      strokeWidth="1.6"
                    />
                  )}
                </g>
              );
            })}

            {/* Floating Directional Action Chevrons (1 per legal move direction) */}
            {isMyTurn &&
              dirHandles.map((h) => {
                const isHovered = hoverDir === h.dir;
                const isEject = h.info.ejectsEnemy;
                const isSumito = h.info.isSumito;
                const badgeFill = isEject
                  ? '#dc2626'
                  : isSumito
                  ? '#d97706'
                  : '#059669';
                const badgeStroke = isEject
                  ? '#fca5a5'
                  : isSumito
                  ? '#fde68a'
                  : '#6ee7b7';
                return (
                  <g
                    key={`dir-handle-${h.dir}`}
                    transform={`translate(${h.x.toFixed(1)}, ${h.y.toFixed(1)})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      executeMove(selected, h.dir);
                    }}
                    onMouseEnter={() => setHoverDir(h.dir)}
                    onMouseLeave={() => {
                      if (!hintMove) setHoverDir(null);
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      r={isHovered ? 14 : 11.5}
                      fill={badgeFill}
                      fillOpacity={isHovered ? 0.96 : 0.85}
                      stroke={badgeStroke}
                      strokeWidth={isHovered ? 2.2 : 1.4}
                    />
                    <path
                      d="M -4 -4.5 L 5 0 L -4 4.5 Z"
                      fill="#ffffff"
                      transform={`rotate(${h.angleDeg.toFixed(1)})`}
                    />
                  </g>
                );
              })}
          </svg>

          {/* Victory / Final Modal Overlay */}
          {state.phase === 'finished' && (
            <div className="absolute inset-2 rounded-xl bg-[#120b07]/92 backdrop-blur-sm border border-amber-400/40 flex flex-col items-center justify-center p-5 text-center z-20">
              <Trophy className="w-11 h-11 text-amber-400 mb-2 drop-shadow-[0_0_16px_rgba(245,158,11,0.5)]" />
              <h3 className="font-display text-2xl font-bold text-[#fbf2e4]">
                Abalone Şampiyonu!
              </h3>
              <p className="text-sm font-semibold text-amber-300 mt-1">
                {state.winner === 0 ? blackName : whiteName} kazandı
              </p>
              {state.winReason && (
                <p className="text-xs text-amber-200/70 mt-1 mb-4">{state.winReason}</p>
              )}

              <div className="flex items-center gap-6 px-5 py-2.5 rounded-xl bg-[#1e120b] border border-amber-200/15 mb-5 font-mono-num text-sm">
                <div>
                  <div className="text-[11px] text-amber-200/60">{blackName}</div>
                  <div className="font-extrabold text-lg text-[#fbf2e4]">
                    {state.capturedBy[0]} / {ABALONE_WIN_CAPTURES}
                  </div>
                </div>
                <span className="text-amber-400/50">—</span>
                <div>
                  <div className="text-[11px] text-amber-200/60">{whiteName}</div>
                  <div className="font-extrabold text-lg text-[#fbf2e4]">
                    {state.capturedBy[1]} / {ABALONE_WIN_CAPTURES}
                  </div>
                </div>
              </div>

              {!isSpectator && (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onRematch}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-sm transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Rövanş
                  </button>
                  {onReturnLobby && (
                    <button
                      type="button"
                      onClick={onReturnLobby}
                      className="px-4 py-2.5 rounded-xl bg-[#2a1a11] hover:bg-[#3a2417] border border-amber-200/20 text-amber-100 font-semibold text-sm transition-colors"
                    >
                      Masa Lobisi
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Feedback / Move Log Line */}
        <div className="min-h-[26px] px-3 py-1 rounded-lg bg-[#180f0a] border border-amber-200/10 flex items-center justify-between gap-2 text-[11px]">
          {errorFlash ? (
            <span className="font-semibold text-red-400">{errorFlash}</span>
          ) : activePreviewInfo ? (
            <span
              className={
                activePreviewInfo.ejectsEnemy
                  ? 'font-bold text-red-300'
                  : activePreviewInfo.isSumito
                  ? 'font-semibold text-amber-300'
                  : 'text-emerald-300'
              }
            >
              {activePreviewInfo.ejectsEnemy
                ? 'DIŞARI İT! Bu hamle rakip bilyeyi tahtadan düşürür (+1 puan)'
                : activePreviewInfo.isSumito
                ? `Sumito! ${activePreviewInfo.from.length} bilye ile ${activePreviewInfo.pushedFrom.length} rakip bilyeyi iter`
                : activePreviewInfo.isInline
                ? `Doğrusal ilerleme (${activePreviewInfo.from.length} bilye)`
                : `Yanal kaydırma (${activePreviewInfo.from.length} bilye)`}
            </span>
          ) : (
            <span className="text-amber-200/65 truncate">
              {state.log[state.log.length - 1] ?? 'Aynı hizadaki 1–3 bilyeni seç ve yön okuna tıkla.'}
            </span>
          )}
          <span className="font-mono-num text-[10px] text-amber-200/45 shrink-0">
            Hamle #{state.moveCount}
          </span>
        </div>
      </div>

      {/* Right Column: 6-Way Hex Compass + Controls + Rules */}
      <div className="w-full max-w-[560px] lg:w-[360px] flex flex-col gap-3 bg-[#1a100a] border border-amber-200/15 rounded-2xl p-4 shadow-xl">
        {/* 6-Way Hex Direction Pad */}
        <div className="flex flex-col items-center gap-2 p-3 rounded-xl bg-[#120b07] border border-amber-200/12">
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-bold text-[#fbf2e4]">Yön Pusulası</span>
            <span className="text-[11px] text-amber-200/60">
              {selected.length > 0 ? `${selected.length} bilye seçili` : 'Önce bilye seç'}
            </span>
          </div>

          <div className="relative w-44 h-40 my-1">
            {/* Center Selection Counter / Clear Button */}
            <button
              type="button"
              disabled={selected.length === 0}
              onClick={() => {
                setSelected([]);
                setHoverDir(null);
                setHintMove(null);
              }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-[#24160e] hover:bg-[#352014] disabled:opacity-45 border border-amber-200/20 flex flex-col items-center justify-center text-amber-100 transition-colors"
              title="Seçimi temizle"
            >
              {selected.length > 0 ? (
                <>
                  <X className="w-4 h-4 text-amber-300" />
                  <span className="text-[9px] text-amber-200/75 leading-none mt-0.5">Temizle</span>
                </>
              ) : (
                <span className="font-mono-num text-xs font-bold text-amber-200/50">0</span>
              )}
            </button>

            {/* 6 Hex Direction Buttons */}
            {compassDirs.map((cd) => {
              const info = legalByDir.get(cd.dir);
              const enabled = Boolean(info && isMyTurn);
              const isEject = Boolean(info?.ejectsEnemy);
              const isSumito = Boolean(info?.isSumito);
              const px = 88 + cd.nx * 58;
              const py = 80 + cd.ny * 54;

              return (
                <button
                  key={cd.dir}
                  type="button"
                  disabled={!enabled}
                  onMouseEnter={() => {
                    if (enabled) setHoverDir(cd.dir);
                  }}
                  onMouseLeave={() => {
                    if (!hintMove) setHoverDir(null);
                  }}
                  onClick={() => executeMove(selected, cd.dir)}
                  style={{ left: `${px}px`, top: `${py}px` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full border flex items-center justify-center transition-all ${
                    !enabled
                      ? 'bg-[#1a110c] border-amber-200/10 text-amber-200/20 cursor-not-allowed'
                      : isEject
                      ? 'bg-red-600 hover:bg-red-500 border-red-300 text-white shadow-[0_0_12px_rgba(239,68,68,0.55)] scale-105'
                      : isSumito
                      ? 'bg-amber-600 hover:bg-amber-500 border-amber-300 text-[#180f0a] shadow-[0_0_10px_rgba(245,158,11,0.45)]'
                      : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400 text-white'
                  }`}
                  title={enabled ? `${cd.label} yönüne hareket et` : `${cd.label} (Kapalı)`}
                  aria-label={cd.label}
                >
                  <svg viewBox="-10 -10 20 20" className="w-5 h-5">
                    <path
                      d="M -4 -5 L 6 0 L -4 5 Z"
                      fill="currentColor"
                      transform={`rotate(${cd.angleDeg.toFixed(1)})`}
                    />
                  </svg>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-[10px] text-amber-200/65">
            <span>Yeşil: Taşı</span>
            <span>·</span>
            <span className="text-amber-300">Sarı: Sumito</span>
            <span>·</span>
            <span className="text-red-300">Kırmızı: Dışarı İt!</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={requestHint}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-600/20 hover:bg-amber-600/35 disabled:opacity-40 border border-amber-400/40 text-xs font-semibold text-amber-200 transition-colors"
          >
            <Lightbulb className="w-4 h-4 text-amber-300" />
            İpucu
          </button>

          {!isSpectator && state.phase === 'playing' ? (
            <button
              type="button"
              onClick={() => onAction({ kind: 'resign' })}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#271510] hover:bg-red-950/60 border border-red-400/20 text-xs font-semibold text-red-200/85 transition-colors"
            >
              <Flag className="w-3.5 h-3.5" />
              Teslim Ol
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#20130c] border border-amber-200/10 text-xs text-amber-200/40"
            >
              <Flag className="w-3.5 h-3.5" />
              Teslim Ol
            </button>
          )}
        </div>

        {/* Quick Tactical Guide */}
        <div className="p-3 rounded-xl bg-[#130c08] border border-amber-200/10 space-y-1.5 text-[11px] text-amber-200/70 leading-relaxed">
          <div className="font-semibold text-amber-200">Abalone Kuralları</div>
          <p>
            • Aynı düz çizgideki <strong className="text-[#fbf2e4]">1, 2 veya 3</strong> bilyeni seçip 1 kare ileri ya da yana kaydırabilirsin.
          </p>
          <p>
            • <strong className="text-amber-300">Sumito (İtme):</strong> Doğrusal hizada sayıca üstünsen (<strong className="text-[#fbf2e4]">2v1, 3v1, 3v2</strong>) rakibin bilyelerini itebilir, kenardaysa tahtadan dışarı düşürebilirsin!
          </p>
          <p>
            • <strong className="text-emerald-300">İpucu:</strong> 3&apos;lü sıranın iki ucuna tıklarsan ortadaki bilye de otomatik seçilir.
          </p>
        </div>

        {/* Recent Moves History */}
        {state.log.length > 0 && (
          <div className="p-2.5 rounded-xl bg-[#130c08] border border-amber-200/10 space-y-1 max-h-[115px] overflow-y-auto cafe-scroll">
            <div className="text-[10px] font-semibold text-amber-200/55">Son Hamleler</div>
            {state.log.slice(-5).reverse().map((line, i) => (
              <div key={i} className="text-[11px] text-amber-100/75 leading-snug">
                {line}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
