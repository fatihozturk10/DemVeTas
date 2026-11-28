import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Eye,
  EyeOff,
  Paintbrush,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { DrawStroke, PictionaryClientState } from '../../shared/pictionary';
import { isShapeTool, type DrawToolKind } from '../../shared/drawingTools';
import {
  PAPER_BG,
  computeCurveControlPoint,
  constrainShapePoint,
  drawCurveGuideOverlay,
  renderDrawOperation,
} from '../../game/drawingRender';
import { DrawingToolbar } from './DrawingToolbar';
import { sound } from '../../game/sound';

interface PictionaryBoardProps {
  state: PictionaryClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
}

export function PictionaryBoard({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
  onReturnToLobby,
}: PictionaryBoardProps) {
  const [brushColor, setBrushColor] = useState('#1c1917');
  const [brushSize, setBrushSize] = useState(9);
  const [tool, setTool] = useState<DrawToolKind>('freehand');
  const [shapeFilled, setShapeFilled] = useState(false);
  const [curveBending, setCurveBending] = useState(false);
  const [guessText, setGuessText] = useState('');
  const [practiceRole, setPracticeRole] = useState<'drawer' | 'guesser'>('drawer');
  const [secondsLeft, setSecondsLeft] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const curveStageRef = useRef<'idle' | 'endpoints' | 'bending'>('idle');
  const curveDraggingBendRef = useRef<boolean>(false);
  const pendingPointsRef = useRef<[number, number][]>([]);
  const shapeDirtyRef = useRef<boolean>(false);
  const flushTimerRef = useRef<number | null>(null);
  const clockOffsetRef = useRef<number>(state.serverNow - Date.now());
  const prevCorrectCountRef = useRef<number>(state.guessedSeats.length);
  const prevPhaseRef = useRef<string>(state.phase);

  const effectiveIsDrawer = practiceMode ? practiceRole === 'drawer' : state.isDrawer;
  const canDraw = state.phase === 'drawing' && effectiveIsDrawer;
  const hideStrokesForDrawer = Boolean(
    state.options.invisibleInk && state.phase === 'drawing' && effectiveIsDrawer
  );

  const guesserSeat =
    practiceMode && !effectiveIsDrawer
      ? state.activeSeats.find((s) => s !== state.drawerSeat) ?? state.mySeat
      : state.mySeat;

  const alreadyGuessed =
    guesserSeat !== null && state.guessedSeats.includes(guesserSeat);
  const canGuess =
    state.phase === 'drawing' && !effectiveIsDrawer && !alreadyGuessed;

  const seatLabel = useCallback(
    (seat: number) => {
      const name = seatNames[seat];
      if (name) return name;
      return practiceMode ? (seat === 0 ? 'Sen' : 'Pratik Arkadaşı') : `Oyuncu ${seat + 1}`;
    },
    [seatNames, practiceMode]
  );

  // Sync server clock offset whenever a fresh snapshot arrives
  useEffect(() => {
    clockOffsetRef.current = state.serverNow - Date.now();
  }, [state.serverNow]);

  // Smooth countdown timer synced to server phaseEndsAt
  useEffect(() => {
    const updateTimer = () => {
      if (!state.phaseEndsAt) {
        setSecondsLeft(0);
        return;
      }
      const approxServerNow = Date.now() + clockOffsetRef.current;
      const rem = Math.max(0, Math.ceil((state.phaseEndsAt - approxServerNow) / 1000));
      setSecondsLeft(rem);
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 250);
    return () => window.clearInterval(id);
  }, [state.phaseEndsAt]);

  // Audio feedback on correct guesses and phase transitions
  useEffect(() => {
    if (state.guessedSeats.length > prevCorrectCountRef.current) {
      sound.playTurnChime();
    }
    prevCorrectCountRef.current = state.guessedSeats.length;
  }, [state.guessedSeats.length]);

  useEffect(() => {
    if (
      state.phase !== prevPhaseRef.current &&
      (state.phase === 'turn_summary' || state.phase === 'match_finished')
    ) {
      sound.playTurnChime();
    }
    if (state.phase === 'choosing' && practiceMode) {
      setPracticeRole('drawer');
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, practiceMode]);

  // Auto-scroll guess feed to latest message
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [state.guesses.length]);

  // Redraw entire canvas from server strokes + optimistic local activeStrokeRef
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const box = canvasBoxRef.current;
    if (!canvas || !box) return;

    const rect = box.getBoundingClientRect();
    const cssW = Math.max(1, Math.floor(rect.width));
    const cssH = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Warm crisp sketchbook paper background
    ctx.fillStyle = PAPER_BG;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle sketchbook paper grain line at very top edge
    ctx.strokeStyle = 'rgba(180, 150, 110, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0.5);
    ctx.lineTo(cssW, 0.5);
    ctx.stroke();

    const active = activeStrokeRef.current;
    if (hideStrokesForDrawer) {
      // Invisible Ink: drawer cannot see strokes, only a subtle live pen-tip halo while dragging
      if (active && active.points.length > 0) {
        const tip = active.points[active.points.length - 1];
        const tipR = Math.max(6, ((active.size / 1000) * cssW) * 0.85);
        ctx.save();
        ctx.beginPath();
        ctx.arc(tip[0] * cssW, tip[1] * cssH, tipR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(124, 58, 237, 0.14)';
        ctx.fill();
        ctx.lineWidth = 1.75;
        ctx.strokeStyle = 'rgba(124, 58, 237, 0.55)';
        ctx.stroke();
        ctx.restore();
      }
    } else {
      for (const s of state.strokes) {
        if (active && s.id === active.id) continue;
        renderDrawOperation(ctx, s, cssW, cssH, { dpr });
      }
      if (active) {
        renderDrawOperation(ctx, active, cssW, cssH, { dpr });
        if (curveStageRef.current === 'bending') {
          drawCurveGuideOverlay(ctx, active, cssW, cssH);
        }
      }
    }

    ctx.restore();
  }, [state.strokes, hideStrokesForDrawer]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  useEffect(() => {
    const box = canvasBoxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => {
      redrawCanvas();
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [redrawCanvas]);

  const flushPendingUpdates = useCallback(() => {
    if (flushTimerRef.current) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const active = activeStrokeRef.current;
    if (!active) return;

    if (shapeDirtyRef.current) {
      shapeDirtyRef.current = false;
      onAction({
        kind: 'stroke_update',
        strokeId: active.id,
        points: active.points,
      });
      return;
    }

    if (pendingPointsRef.current.length === 0) return;
    const batch = pendingPointsRef.current;
    pendingPointsRef.current = [];
    onAction({
      kind: 'stroke_append',
      strokeId: active.id,
      points: batch,
    });
  }, [onAction]);

  const finalizePendingCurve = useCallback(() => {
    if (curveStageRef.current !== 'bending' || !activeStrokeRef.current) return;
    shapeDirtyRef.current = true;
    flushPendingUpdates();
    activeStrokeRef.current = null;
    curveStageRef.current = 'idle';
    curveDraggingBendRef.current = false;
    setCurveBending(false);
    redrawCanvas();
  }, [flushPendingUpdates, redrawCanvas]);

  // Clear local in-flight stroke when leaving drawing phase
  useEffect(() => {
    if (state.phase !== 'drawing') {
      activeStrokeRef.current = null;
      curveStageRef.current = 'idle';
      curveDraggingBendRef.current = false;
      setCurveBending(false);
      pendingPointsRef.current = [];
      shapeDirtyRef.current = false;
      if (flushTimerRef.current) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    }
  }, [state.phase]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
  };

  const handleSelectTool = (nextTool: DrawToolKind) => {
    if (curveStageRef.current === 'bending') {
      finalizePendingCurve();
    }
    setTool(nextTool);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = getNormalizedPoint(e);

    // Step 2 of Falsolu Çizgi (curve): user presses and drags to bend the line
    if (curveStageRef.current === 'bending' && activeStrokeRef.current) {
      curveDraggingBendRef.current = true;
      const active = activeStrokeRef.current;
      const p0 = active.points[0];
      const p2 = active.points.length >= 3 ? active.points[2] : active.points[1];
      const cp = computeCurveControlPoint(p0, p2, pt);
      active.points = [p0, cp, p2];
      shapeDirtyRef.current = true;
      redrawCanvas();
      if (!flushTimerRef.current) {
        flushTimerRef.current = window.setTimeout(() => flushPendingUpdates(), 45);
      }
      return;
    }

    const strokeId = `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    // Paint Bucket (Flood Fill): single instant tap!
    if (tool === 'fill') {
      sound.playWoodTap(520, 0.05);
      onAction({
        kind: 'stroke_start',
        strokeId,
        color: brushColor,
        size: 1,
        eraser: false,
        tool: 'fill',
        filled: true,
        points: [pt],
      });
      return;
    }

    const isEraser = tool === 'eraser';
    const size = isEraser ? Math.max(20, brushSize * 2.2) : brushSize;
    const initialPoints: [number, number][] = isShapeTool(tool) ? [pt, pt] : [pt];

    const stroke: DrawStroke = {
      id: strokeId,
      color: brushColor,
      size,
      eraser: isEraser,
      tool,
      filled: shapeFilled,
      points: initialPoints,
    };

    activeStrokeRef.current = stroke;
    pendingPointsRef.current = [];
    shapeDirtyRef.current = false;
    if (tool === 'curve') {
      curveStageRef.current = 'endpoints';
      curveDraggingBendRef.current = false;
    }
    redrawCanvas();

    onAction({
      kind: 'stroke_start',
      strokeId,
      color: stroke.color,
      size: stroke.size,
      eraser: stroke.eraser,
      tool: stroke.tool,
      filled: stroke.filled,
      points: initialPoints,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!canDraw || !active) return;

    const rawPt = getNormalizedPoint(e);
    const rect = e.currentTarget.getBoundingClientRect();
    const aspect = rect.width / Math.max(1, rect.height);

    // Bending step of Falsolu Çizgi
    if (curveStageRef.current === 'bending') {
      if (!curveDraggingBendRef.current) return;
      const p0 = active.points[0];
      const p2 = active.points.length >= 3 ? active.points[2] : active.points[1];
      const cp = computeCurveControlPoint(p0, p2, rawPt);
      active.points = [p0, cp, p2];
      shapeDirtyRef.current = true;
      redrawCanvas();
      if (!flushTimerRef.current) {
        flushTimerRef.current = window.setTimeout(() => flushPendingUpdates(), 45);
      }
      return;
    }

    const activeTool = active.tool ?? (active.eraser ? 'eraser' : 'freehand');

    // Dragging endpoints for straight line, curve step 1, rect, circle, triangle
    if (isShapeTool(activeTool)) {
      const snapped = constrainShapePoint(active.points[0], rawPt, activeTool, e.shiftKey, aspect);
      active.points = [active.points[0], snapped];
      shapeDirtyRef.current = true;
      redrawCanvas();
      if (!flushTimerRef.current) {
        flushTimerRef.current = window.setTimeout(() => flushPendingUpdates(), 45);
      }
      return;
    }

    // Freehand / Eraser
    const last = active.points[active.points.length - 1];
    if (last) {
      const dist = Math.hypot(rawPt[0] - last[0], rawPt[1] - last[1]);
      if (dist < 0.003) return;
    }

    active.points.push(rawPt);
    pendingPointsRef.current.push(rawPt);
    redrawCanvas();

    if (!flushTimerRef.current) {
      flushTimerRef.current = window.setTimeout(() => {
        flushPendingUpdates();
      }, 45);
    }
  };

  const finishStroke = () => {
    const active = activeStrokeRef.current;
    if (!active) return;

    // Step 1 -> Step 2 transition for Falsolu Çizgi
    if (curveStageRef.current === 'endpoints') {
      const p0 = active.points[0];
      const p1 = active.points[active.points.length - 1];
      const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (dist < 0.015) {
        // Tiny accidental tap: finish immediately
        flushPendingUpdates();
        activeStrokeRef.current = null;
        curveStageRef.current = 'idle';
        setCurveBending(false);
        redrawCanvas();
        return;
      }
      const mid: [number, number] = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
      active.points = [p0, mid, p1];
      shapeDirtyRef.current = true;
      flushPendingUpdates();
      curveStageRef.current = 'bending';
      curveDraggingBendRef.current = false;
      setCurveBending(true);
      redrawCanvas();
      return;
    }

    // Step 2 completion for Falsolu Çizgi
    if (curveStageRef.current === 'bending') {
      if (!curveDraggingBendRef.current) return;
      finalizePendingCurve();
      return;
    }

    flushPendingUpdates();
    activeStrokeRef.current = null;
    redrawCanvas();
  };

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = guessText.trim();
    if (!cleaned || !canGuess) return;
    sound.playWoodTap(440, 0.05);
    onAction({ kind: 'guess', text: cleaned });
    setGuessText('');
  };

  const sortedStandings = [...state.activeSeats].sort(
    (a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0)
  );

  const isUrgent = state.phase === 'drawing' && secondsLeft > 0 && secondsLeft <= 15;

  return (
    <div className="w-full max-w-5xl mland:max-w-full mland:h-full mx-auto flex flex-col gap-3 mland:gap-1.5">
      {/* Top Status & Word Strip */}
      <div className="bg-[#1e130c] border border-amber-200/15 rounded-2xl mland:rounded-xl px-3.5 py-2.5 mland:px-2.5 mland:py-1 flex flex-wrap items-center justify-between gap-2.5 mland:gap-2 shrink-0">
        <div className="flex items-center gap-3 mland:gap-2 min-w-0">
          <div className="text-xs mland:text-[11px] font-semibold text-amber-200/75 whitespace-nowrap">
            Tur <span className="font-mono-num text-[#fbf2e4]">{state.round}/{state.options.roundsPerPlayer}</span>
          </div>

          <div
            className={`flex items-center gap-1.5 font-mono-num text-sm mland:text-xs font-bold whitespace-nowrap ${
              isUrgent ? 'text-red-400 animate-pulse' : 'text-amber-300'
            }`}
          >
            <Clock className="w-4 h-4 mland:w-3.5 mland:h-3.5" />
            {secondsLeft} sn
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs mland:text-[11px] text-amber-200/75 truncate">
            <Paintbrush className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              Çizer: <strong className="text-[#fbf2e4]">{seatLabel(state.drawerSeat)}</strong>
            </span>
          </div>
        </div>

        {/* Center Word / Masked Hint Display */}
        <div className="flex items-center gap-2 mx-auto sm:mx-0">
          {state.phase === 'choosing' ? (
            <span className="text-xs sm:text-sm mland:text-xs font-semibold text-amber-300">
              {effectiveIsDrawer
                ? 'Çizeceğin kelimeyi seç'
                : `${seatLabel(state.drawerSeat)} kelime seçiyor...`}
            </span>
          ) : effectiveIsDrawer && state.secretWord ? (
            <div className="flex items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider text-amber-200/55">
                Kelimen:
              </span>
              <span className="font-display text-base sm:text-lg mland:text-sm font-bold tracking-wide text-amber-300">
                {state.secretWord}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-sm sm:text-base mland:text-xs font-bold tracking-[0.18em] text-[#fbf2e4] whitespace-pre">
                {state.maskedWord}
              </span>
              {state.wordLength > 0 && (
                <span className="text-[11px] mland:text-[10px] text-amber-200/55 font-mono-num whitespace-nowrap">
                  ({state.wordLength} harf)
                </span>
              )}
            </div>
          )}
        </div>

        {/* Practice Role Switcher (Solo Practice Only) */}
        {practiceMode && state.phase === 'drawing' && (
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#120b07] border border-amber-200/12">
            <button
              type="button"
              onClick={() => setPracticeRole('drawer')}
              className={`flex items-center gap-1 px-2.5 py-1 mland:px-2 mland:py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                practiceRole === 'drawer'
                  ? 'bg-amber-600 text-[#180f0a]'
                  : 'text-amber-100/70 hover:text-amber-100'
              }`}
            >
              <Paintbrush className="w-3 h-3" />
              Çizer
            </button>
            <button
              type="button"
              onClick={() => setPracticeRole('guesser')}
              className={`flex items-center gap-1 px-2.5 py-1 mland:px-2 mland:py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                practiceRole === 'guesser'
                  ? 'bg-amber-600 text-[#180f0a]'
                  : 'text-amber-100/70 hover:text-amber-100'
              }`}
            >
              <Eye className="w-3 h-3" />
              Tahminci
            </button>
          </div>
        )}
      </div>

      {/* Compact Player Scores Strip */}
      <div className="flex flex-wrap mland:flex-nowrap mland:overflow-x-auto cafe-scroll items-center gap-2 mland:gap-1.5 px-1 shrink-0">
        {state.activeSeats.map((seat) => {
          const isCurrentDrawer = seat === state.drawerSeat;
          const hasGuessed = state.guessedSeats.includes(seat);
          const score = state.scores[seat] ?? 0;
          return (
            <div
              key={seat}
              className={`flex items-center gap-2 mland:gap-1.5 px-3 py-1.5 mland:px-2 mland:py-0.5 rounded-xl mland:rounded-lg border text-xs mland:text-[11px] shrink-0 ${
                isCurrentDrawer
                  ? 'bg-[#2f1d11] border-amber-400/55 text-[#fbf2e4]'
                  : hasGuessed
                  ? 'bg-emerald-950/60 border-emerald-400/45 text-emerald-100'
                  : 'bg-[#1a110b] border-amber-200/12 text-amber-100/85'
              }`}
            >
              {isCurrentDrawer ? (
                <Paintbrush className="w-3.5 h-3.5 mland:w-3 mland:h-3 text-amber-400 shrink-0" />
              ) : hasGuessed ? (
                <Check className="w-3.5 h-3.5 mland:w-3 mland:h-3 text-emerald-400 shrink-0" />
              ) : null}
              <span className="font-semibold truncate max-w-[110px]">{seatLabel(seat)}</span>
              <span className="font-mono-num font-bold text-amber-300">{score}p</span>
            </div>
          );
        })}
      </div>

      {/* Main 2-Column Workspace: Sketchbook Canvas + Live Guess Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_285px] mland:grid-cols-[minmax(0,1fr)_225px] mland:flex-1 mland:min-h-0 gap-3 mland:gap-2 items-stretch">
        {/* Left: Easel-Framed Sketchbook Canvas & Drawing Tools */}
        <div className="flex flex-col gap-2.5 mland:gap-1.5 mland:min-h-0">
          <div className="p-2 sm:p-2.5 mland:p-1.5 mland:flex-1 mland:min-h-0 mland:flex mland:flex-col rounded-2xl mland:rounded-xl bg-gradient-to-b from-[#5a351d] to-[#3b2111] border border-amber-300/25 shadow-2xl">
            <div
              ref={canvasBoxRef}
              className="relative w-full aspect-[16/10] mland:aspect-auto mland:flex-1 mland:min-h-0 rounded-xl mland:rounded-lg overflow-hidden shadow-inner bg-[#fffdf8]"
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                className={`block w-full h-full touch-none select-none ${
                  canDraw
                    ? tool === 'eraser'
                      ? 'cursor-cell'
                      : tool === 'fill'
                      ? 'cursor-pointer'
                      : 'cursor-crosshair'
                    : 'cursor-default'
                }`}
              />

              {/* Step-2 Falsolu Çizgi (Curve) Bending Guide Banner */}
              {canDraw && curveBending && (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1c120c]/95 border border-amber-400/50 text-[11px] font-semibold text-amber-100 shadow-lg whitespace-nowrap">
                  <span>Falso ver: çizgiyi çekip eğ</span>
                  <button
                    type="button"
                    onClick={finalizePendingCurve}
                    className="px-2 py-0.5 rounded-md bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold"
                  >
                    Sabitle
                  </button>
                </div>
              )}

              {/* Invisible Ink Active Indicator for Drawer */}
              {hideStrokesForDrawer && (
                <>
                  <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-950/85 border border-violet-400/50 text-[11px] font-semibold text-violet-100 shadow">
                    <EyeOff className="w-3.5 h-3.5 text-violet-300" />
                    <span>Görünmez Mürekkep</span>
                    {state.strokes.length > 0 && (
                      <span className="font-mono-num text-violet-300">
                        · {state.strokes.length} çizgi
                      </span>
                    )}
                  </div>
                  {state.strokes.length === 0 && !activeStrokeRef.current && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                      <div className="px-4 py-2 rounded-xl bg-violet-950/80 border border-violet-400/40 text-violet-100 text-xs font-medium text-center shadow">
                        Görünmez Mürekkep aktif! Çizdiklerini sadece tahmin edenler görebilir.
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Choosing Word Overlay inside Canvas */}
              {state.phase === 'choosing' && (
                <div className="absolute inset-0 bg-[#18100b]/82 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center">
                  {effectiveIsDrawer ? (
                    <div className="w-full max-w-md space-y-4">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                          <Sparkles className="w-4 h-4" />
                          Sıra Sende · Bir Kelime Seç
                        </div>
                        <p className="text-xs text-amber-100/70">
                          {secondsLeft} saniye içinde seçmezsen ilk kelime otomatik başlar.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {state.wordChoices.map((word) => (
                          <button
                            key={word}
                            type="button"
                            onClick={() => {
                              sound.playWoodTap(520, 0.08);
                              onAction({ kind: 'choose_word', word });
                            }}
                            className="py-3.5 px-3 rounded-xl bg-[#2a1a10] hover:bg-amber-600 text-[#fbf2e4] hover:text-[#180f0a] border border-amber-300/35 hover:border-amber-200 font-display text-base font-bold transition-colors shadow-lg"
                          >
                            {word}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 max-w-sm">
                      <Paintbrush className="w-8 h-8 text-amber-400 mx-auto" />
                      <h4 className="font-display text-xl font-bold text-[#fbf2e4]">
                        {seatLabel(state.drawerSeat)} kelime seçiyor
                      </h4>
                      <p className="text-xs text-amber-200/70">
                        Çizim başlamak üzere. Tahminlerini sağdaki alana yazarak en hızlı puanı kap!
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Drawing Toolbar (visible to active drawer during drawing phase) */}
          {canDraw && (
            <DrawingToolbar
              tool={tool}
              color={brushColor}
              brushSize={brushSize}
              shapeFilled={shapeFilled}
              canUndo={state.strokes.length > 0 || curveBending}
              canClear={state.strokes.length > 0 || curveBending}
              onSelectTool={handleSelectTool}
              onSelectColor={setBrushColor}
              onSelectBrushSize={setBrushSize}
              onToggleShapeFilled={() => setShapeFilled((v) => !v)}
              onUndo={() => {
                if (curveStageRef.current === 'bending') {
                  activeStrokeRef.current = null;
                  curveStageRef.current = 'idle';
                  curveDraggingBendRef.current = false;
                  setCurveBending(false);
                }
                onAction({ kind: 'undo' });
              }}
              onClear={() => {
                activeStrokeRef.current = null;
                curveStageRef.current = 'idle';
                curveDraggingBendRef.current = false;
                setCurveBending(false);
                onAction({ kind: 'clear' });
              }}
            />
          )}
        </div>

        {/* Right: Live Guess Feed & Input */}
        <div className="bg-[#1b110b] border border-amber-200/15 rounded-2xl mland:rounded-xl flex flex-col h-[260px] lg:h-auto lg:min-h-[380px] mland:h-full mland:min-h-0 overflow-hidden">
          <div className="px-3.5 py-2.5 mland:px-2.5 mland:py-1.5 border-b border-amber-200/10 flex items-center justify-between shrink-0">
            <span className="text-xs font-bold text-amber-200/90">Tahminler</span>
            <span className="text-[11px] text-amber-200/50">
              {state.guessedSeats.length}/{Math.max(1, state.activeSeats.length - 1)} bildi
            </span>
          </div>

          <div className="flex-1 overflow-y-auto cafe-scroll p-3 space-y-1.5">
            {state.guesses.length === 0 ? (
              <div className="text-xs text-amber-200/45 text-center py-6">
                Henüz tahmin yok. Çizimi dikkatle izle!
              </div>
            ) : (
              state.guesses.map((entry) => {
                if (entry.kind === 'system') {
                  return (
                    <div
                      key={entry.id}
                      className="text-[11px] text-amber-300/80 text-center py-1 border-y border-amber-200/8"
                    >
                      {entry.text}
                    </div>
                  );
                }
                if (entry.kind === 'correct') {
                  return (
                    <div
                      key={entry.id}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-400/35 text-xs text-emerald-200 font-semibold"
                    >
                      {seatLabel(entry.seat)}: {entry.text}
                    </div>
                  );
                }
                if (entry.kind === 'close') {
                  return (
                    <div
                      key={entry.id}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-950/65 border border-amber-400/35 text-xs text-amber-200"
                    >
                      <span className="font-semibold text-amber-300">
                        {seatLabel(entry.seat)}:
                      </span>{' '}
                      {entry.text}
                    </div>
                  );
                }
                return (
                  <div
                    key={entry.id}
                    className="px-2.5 py-1 rounded-lg bg-[#25170f] text-xs text-[#f6e8d5]"
                  >
                    <span className="font-semibold text-amber-300/90">
                      {seatLabel(entry.seat)}:
                    </span>{' '}
                    {entry.text}
                  </div>
                );
              })
            )}
            <div ref={feedEndRef} />
          </div>

          {/* Guess Input Form */}
          <form
            onSubmit={handleGuessSubmit}
            className="p-2.5 border-t border-amber-200/10 bg-[#150d08] flex gap-1.5"
          >
            <input
              type="text"
              maxLength={48}
              value={guessText}
              disabled={!canGuess}
              onChange={(e) => setGuessText(e.target.value)}
              placeholder={
                state.phase !== 'drawing'
                  ? 'Çizim bekleniyor...'
                  : effectiveIsDrawer
                  ? 'Sen çiziyorsun...'
                  : alreadyGuessed
                  ? 'Doğru bildin!'
                  : 'Tahminini yaz...'
              }
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#22150d] border border-amber-200/15 text-xs text-[#fbf2e4] placeholder:text-amber-200/40 focus:outline-none focus:border-amber-400 disabled:opacity-55"
            />
            <button
              type="submit"
              disabled={!canGuess || !guessText.trim()}
              className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-[#180f0a] font-bold text-xs flex items-center justify-center shrink-0 transition-colors"
              aria-label="Tahmini Gönder"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Turn Summary / Match Finished Front-Layer Overlay */}
      {(state.phase === 'turn_summary' || state.phase === 'match_finished') && (
        <div className="fixed inset-x-0 bottom-0 top-[52px] mland:top-[40px] z-50 bg-[#120b07]/85 backdrop-blur-sm flex items-center justify-center p-4 mland:p-2">
          <div className="w-full max-w-md mland:max-h-full mland:overflow-y-auto cafe-scroll bg-[#1e130c] border border-amber-300/30 rounded-2xl p-5 sm:p-6 mland:p-3.5 shadow-2xl space-y-4 mland:space-y-2.5 text-center">
            <div className="space-y-1">
              {state.phase === 'match_finished' ? (
                <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 mx-auto mb-1">
                  <Trophy className="w-6 h-6" />
                </div>
              ) : null}
              <h3 className="font-display text-2xl font-bold text-[#fbf2e4]">
                {state.phase === 'match_finished' ? 'Oyun Bitti!' : 'Tur Tamamlandı'}
              </h3>
              <p className="text-xs sm:text-sm text-amber-200/80">{state.lastOutcome}</p>
            </div>

            {state.secretWord && (
              <div className="py-2.5 px-4 rounded-xl bg-[#140c08] border border-amber-300/20">
                <div className="text-[11px] uppercase tracking-wider text-amber-200/55">
                  Gizli Kelime
                </div>
                <div className="font-display text-xl font-bold text-amber-300 mt-0.5">
                  {state.secretWord}
                </div>
              </div>
            )}

            <div className="space-y-1.5 text-left">
              {sortedStandings.map((seat, idx) => {
                const isWinner =
                  state.phase === 'match_finished' && state.winnerSeats.includes(seat);
                const roundPts = state.turnPoints[seat] ?? 0;
                return (
                  <div
                    key={seat}
                    className={`flex items-center justify-between px-3.5 py-2 rounded-xl border text-xs sm:text-sm ${
                      isWinner
                        ? 'bg-amber-600/20 border-amber-400/55 text-[#fbf2e4]'
                        : 'bg-[#150d08] border-amber-200/10 text-amber-100/85'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-num text-amber-300/80 font-bold">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold truncate">{seatLabel(seat)}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono-num shrink-0">
                      {roundPts > 0 && (
                        <span className="text-emerald-400 text-xs font-semibold">
                          +{roundPts}p
                        </span>
                      )}
                      <span className="font-bold text-amber-300">
                        {state.scores[seat] ?? 0} puan
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {state.phase === 'turn_summary' ? (
              <button
                type="button"
                onClick={() => {
                  sound.playWoodTap(480, 0.08);
                  onAction({ kind: 'next_turn' });
                }}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm transition-colors"
              >
                Sıradaki Çizer
              </button>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onRematch}
                  className="flex-1 py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm transition-colors whitespace-nowrap"
                >
                  Yeni Oyun Başlat
                </button>
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="flex-1 flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl bg-[#2c1b11] hover:bg-[#3e2618] border border-amber-200/20 text-amber-100 font-semibold text-sm transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
                  Masa Menüsüne Dön
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
