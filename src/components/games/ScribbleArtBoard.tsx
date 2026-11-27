import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  Eraser,
  Eye,
  EyeOff,
  Layers,
  Paintbrush,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  MAX_PLAYER_SCRIBBLE_STROKES,
  type ScribbleArtClientState,
  type ScribbleStroke,
} from '../../shared/scribbleArt';
import { sound } from '../../game/sound';

interface ScribbleArtBoardProps {
  state: ScribbleArtClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
}

const PAPER_BG = '#fffdf8';
const BASE_INK = '#261b14';
const HIGHLIGHT_INK = '#e11d48';

const PALETTE: { color: string; label: string }[] = [
  { color: '#1c1917', label: 'Siyah' },
  { color: '#57534e', label: 'Gri' },
  { color: '#dc2626', label: 'Kırmızı' },
  { color: '#ea580c', label: 'Turuncu' },
  { color: '#eab308', label: 'Sarı' },
  { color: '#16a34a', label: 'Yeşil' },
  { color: '#0284c7', label: 'Mavi' },
  { color: '#7c3aed', label: 'Mor' },
  { color: '#92400e', label: 'Kahve' },
  { color: '#db2777', label: 'Pembe' },
];

const BRUSH_SIZES: { size: number; label: string; dotClass: string }[] = [
  { size: 4, label: 'İnce', dotClass: 'w-2 h-2' },
  { size: 9, label: 'Orta', dotClass: 'w-3 h-3' },
  { size: 18, label: 'Kalın', dotClass: 'w-4 h-4' },
];

type CompareViewMode = 'full' | 'highlight' | 'scribble_only';

function traceStroke(
  ctx: CanvasRenderingContext2D,
  stroke: ScribbleStroke,
  w: number,
  h: number,
  overrideColor?: string,
  extraWidth = 0
) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  const lineWidth = Math.max(1.5, (stroke.size / 1000) * w + extraWidth);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth;

  if (stroke.eraser && !overrideColor) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
  } else {
    ctx.strokeStyle = overrideColor ?? stroke.color;
    ctx.fillStyle = overrideColor ?? stroke.color;
  }

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0][0] * w, pts[0][1] * h, lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0][0] * w, pts[0][1] * h);

  if (pts.length === 2) {
    ctx.lineTo(pts[1][0] * w, pts[1][1] * h);
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const cx = pts[i][0] * w;
      const cy = pts[i][1] * h;
      const nx = pts[i + 1][0] * w;
      const ny = pts[i + 1][1] * h;
      ctx.quadraticCurveTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0] * w, last[1] * h);
  }

  ctx.stroke();
  ctx.restore();
}

function renderCompositeScene(
  canvas: HTMLCanvasElement,
  offscreen: HTMLCanvasElement,
  cssW: number,
  cssH: number,
  dpr: number,
  baseScribble: ScribbleStroke[],
  artStrokes: ScribbleStroke[],
  activeStroke: ScribbleStroke | null,
  options: {
    viewMode: CompareViewMode;
    hideOwnStrokes?: boolean;
  }
) {
  const pxW = Math.floor(cssW * dpr);
  const pxH = Math.floor(cssH * dpr);
  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }
  if (offscreen.width !== pxW || offscreen.height !== pxH) {
    offscreen.width = pxW;
    offscreen.height = pxH;
  }

  const ctx = canvas.getContext('2d');
  const offCtx = offscreen.getContext('2d');
  if (!ctx || !offCtx) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = PAPER_BG;
  ctx.fillRect(0, 0, cssW, cssH);

  // Layer 1: Artist strokes on isolated transparent layer (so eraser never touches base scribble)
  if (options.viewMode !== 'scribble_only') {
    if (options.hideOwnStrokes) {
      if (activeStroke && activeStroke.points.length > 0) {
        const tip = activeStroke.points[activeStroke.points.length - 1];
        const tipR = Math.max(6, (activeStroke.size / 1000) * cssW * 0.85);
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
      offCtx.setTransform(1, 0, 0, 1, 0, 0);
      offCtx.clearRect(0, 0, pxW, pxH);
      offCtx.save();
      offCtx.scale(dpr, dpr);
      for (const s of artStrokes) {
        traceStroke(offCtx, s, cssW, cssH);
      }
      if (activeStroke) {
        traceStroke(offCtx, activeStroke, cssW, cssH);
      }
      offCtx.restore();

      ctx.save();
      ctx.globalAlpha = options.viewMode === 'highlight' ? 0.35 : 1;
      ctx.drawImage(offscreen, 0, 0, cssW, cssH);
      ctx.restore();
    }
  }

  // Layer 2: Locked base scribble always sits crisply on top (cannot be erased or hidden)
  for (const bs of baseScribble) {
    if (options.viewMode === 'highlight') {
      traceStroke(ctx, bs, cssW, cssH, 'rgba(225, 29, 72, 0.28)', 6);
      traceStroke(ctx, bs, cssW, cssH, HIGHLIGHT_INK, 1.5);
    } else {
      traceStroke(ctx, bs, cssW, cssH, BASE_INK, 0);
    }
  }

  ctx.restore();
}

function ScribbleShowcaseCanvas({
  baseScribble,
  artStrokes,
  viewMode,
}: {
  baseScribble: ScribbleStroke[];
  artStrokes: ScribbleStroke[];
  viewMode: CompareViewMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;
    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
    }
    const rect = box.getBoundingClientRect();
    const cssW = Math.max(1, Math.floor(rect.width));
    const cssH = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderCompositeScene(
      canvas,
      offscreenRef.current,
      cssW,
      cssH,
      dpr,
      baseScribble,
      artStrokes,
      null,
      { viewMode }
    );
  }, [baseScribble, artStrokes, viewMode]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const obs = new ResizeObserver(() => draw());
    obs.observe(box);
    return () => obs.disconnect();
  }, [draw]);

  return (
    <div
      ref={boxRef}
      className="relative w-full h-full overflow-hidden"
      style={{ backgroundColor: PAPER_BG }}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}

export function ScribbleArtBoard({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
  onReturnToLobby,
}: ScribbleArtBoardProps) {
  const [localStrokes, setLocalStrokes] = useState<ScribbleStroke[]>([]);
  const [titleInput, setTitleInput] = useState('');
  const [brushColor, setBrushColor] = useState('#dc2626');
  const [brushSize, setBrushSize] = useState(9);
  const [eraserMode, setEraserMode] = useState(false);
  const [highlightBase, setHighlightBase] = useState(false);
  const [galleryViewMode, setGalleryViewMode] = useState<CompareViewMode>('full');
  const [secondsLeft, setSecondsLeft] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const activeStrokeRef = useRef<ScribbleStroke | null>(null);

  const clockOffsetRef = useRef<number>(state.serverNow - Date.now());
  const prevStepKeyRef = useRef<string>('');
  const prevPhaseRef = useRef<string>(state.phase);

  const seatLabel = useCallback(
    (seat: number) => {
      const name = seatNames[seat];
      if (name) return name;
      if (practiceMode) {
        return seat === 0 ? 'Sen (1)' : `Ressam ${seat + 1}`;
      }
      return `Oyuncu ${seat + 1}`;
    },
    [seatNames, practiceMode]
  );

  useEffect(() => {
    clockOffsetRef.current = state.serverNow - Date.now();
  }, [state.serverNow]);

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
    const id = window.setInterval(updateTimer, 200);
    return () => window.clearInterval(id);
  }, [state.phaseEndsAt]);

  const stepKey = `${state.round}-${state.phase}-${state.mySeat ?? 'x'}`;
  useEffect(() => {
    if (stepKey !== prevStepKeyRef.current) {
      prevStepKeyRef.current = stepKey;
      activeStrokeRef.current = null;
      setLocalStrokes(state.assignment?.myDraftStrokes ?? []);
      setTitleInput(state.assignment?.myTitle ?? '');
      setEraserMode(false);
      setHighlightBase(false);
      setGalleryViewMode('full');
    }
  }, [stepKey, state.assignment?.myDraftStrokes, state.assignment?.myTitle]);

  useEffect(() => {
    if (state.phase !== prevPhaseRef.current) {
      if (state.phase === 'match_finished') {
        sound.playVictory();
      } else {
        sound.playTurnChime();
      }
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase]);

  const assignment = state.assignment;
  const mySubmitted = Boolean(assignment?.mySubmitted);
  const isDrawingPhase = state.phase === 'scribbling' || state.phase === 'transforming';
  const scribbleLimitReached =
    state.phase === 'scribbling' && localStrokes.length >= MAX_PLAYER_SCRIBBLE_STROKES;
  const canDraw = isDrawingPhase && !mySubmitted && !scribbleLimitReached;
  const hideOwnStrokes = Boolean(
    state.options.invisibleInk && state.phase === 'transforming'
  );

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const box = canvasBoxRef.current;
    if (!canvas || !box) return;
    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
    }

    const rect = box.getBoundingClientRect();
    const cssW = Math.max(1, Math.floor(rect.width));
    const cssH = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const baseScribble =
      state.phase === 'transforming' ? assignment?.baseScribble ?? [] : [];

    renderCompositeScene(
      canvas,
      offscreenRef.current,
      cssW,
      cssH,
      dpr,
      baseScribble,
      localStrokes,
      activeStrokeRef.current,
      {
        viewMode: highlightBase && state.phase === 'transforming' ? 'highlight' : 'full',
        hideOwnStrokes,
      }
    );
  }, [state.phase, assignment?.baseScribble, localStrokes, highlightBase, hideOwnStrokes]);

  useEffect(() => {
    if (isDrawingPhase) {
      redrawCanvas();
    }
  }, [isDrawingPhase, redrawCanvas]);

  useEffect(() => {
    const box = canvasBoxRef.current;
    if (!box || !isDrawingPhase) return;
    const obs = new ResizeObserver(() => redrawCanvas());
    obs.observe(box);
    return () => obs.disconnect();
  }, [isDrawingPhase, redrawCanvas]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const canvas = canvasRef.current;
    if (!canvas) return [0.5, 0.5];
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = getNormalizedPoint(e);
    const isScribbleStep = state.phase === 'scribbling';
    activeStrokeRef.current = {
      id: `sa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      color: isScribbleStep ? BASE_INK : brushColor,
      size: isScribbleStep ? 9 : eraserMode ? Math.max(14, brushSize * 1.8) : brushSize,
      eraser: isScribbleStep ? false : eraserMode,
      points: [pt],
    };
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!active || !isDrawingPhase || mySubmitted) return;
    e.preventDefault();

    const pt = getNormalizedPoint(e);
    const last = active.points[active.points.length - 1];
    const dx = pt[0] - last[0];
    const dy = pt[1] - last[1];
    if (dx * dx + dy * dy < 0.000008) return;

    active.points.push(pt);
    redrawCanvas();
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!active) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    activeStrokeRef.current = null;
    const cap = state.phase === 'scribbling' ? MAX_PLAYER_SCRIBBLE_STROKES : 140;
    const nextStrokes = [...localStrokes, active].slice(-cap);
    setLocalStrokes(nextStrokes);

    if (state.phase === 'scribbling') {
      onAction({ kind: 'save_scribble', strokes: nextStrokes });
    } else if (state.phase === 'transforming') {
      onAction({ kind: 'save_art', title: titleInput, strokes: nextStrokes });
    }
  };

  const handleUndo = () => {
    if (!isDrawingPhase || mySubmitted || localStrokes.length === 0) return;
    const next = localStrokes.slice(0, -1);
    setLocalStrokes(next);
    sound.playWoodTap(300, 0.06);
    if (state.phase === 'scribbling') {
      onAction({ kind: 'save_scribble', strokes: next });
    } else {
      onAction({ kind: 'save_art', title: titleInput, strokes: next });
    }
  };

  const handleClear = () => {
    if (!isDrawingPhase || mySubmitted || localStrokes.length === 0) return;
    setLocalStrokes([]);
    sound.playWoodTap(240, 0.07);
    if (state.phase === 'scribbling') {
      onAction({ kind: 'save_scribble', strokes: [] });
    } else {
      onAction({ kind: 'save_art', title: titleInput, strokes: [] });
    }
  };

  const handleSubmit = () => {
    sound.playWoodTap(520, 0.08);
    if (state.phase === 'scribbling') {
      onAction({ kind: 'submit_scribble', strokes: localStrokes });
    } else {
      onAction({ kind: 'submit_art', title: titleInput, strokes: localStrokes });
    }
  };

  const handleUnsubmit = () => {
    sound.playWoodTap(340, 0.07);
    onAction({ kind: 'unsubmit' });
  };

  const isUrgentClock =
    state.phaseEndsAt !== null && secondsLeft > 0 && secondsLeft <= 8;

  // Tally votes for gallery
  const voteCountsByArtist = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const targetArtist of Object.values(state.votes)) {
      counts[targetArtist] = (counts[targetArtist] ?? 0) + 1;
    }
    return counts;
  }, [state.votes]);

  const myVotedArtist =
    state.mySeat !== null && state.votes[state.mySeat] !== undefined
      ? state.votes[state.mySeat]
      : null;

  const standings = useMemo(() => {
    return [...state.activeSeats]
      .map((seat) => ({
        seat,
        score: state.scores[seat] ?? 0,
      }))
      .sort((a, b) => b.score - a.score || a.seat - b.seat);
  }, [state.activeSeats, state.scores]);

  return (
    <div className="w-full max-w-[1160px] mx-auto flex flex-col gap-2.5 mland:gap-1.5 mland:h-full mland:min-h-0">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1 mland:px-2.5 rounded-xl bg-[#1d120c] border border-amber-200/15 shrink-0 min-h-[48px] mland:min-h-[34px]">
        <div className="flex items-center gap-2 text-xs mland:text-[11px] text-amber-200/80 min-w-0">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-bold text-[#fbf2e4] whitespace-nowrap">
            Tur {state.round}/{state.totalRounds}
          </span>
          <span className="text-amber-200/35">·</span>
          <span className="text-amber-300 font-semibold truncate">
            {state.phase === 'scribbling'
              ? '1. Aşama: Karalama Bırak'
              : state.phase === 'transforming'
              ? state.options.scribbleSource === 'shared'
                ? 'Aynı Karalamadan Sanat Üret'
                : 'Karalamayı Sanata Dönüştür'
              : state.phase === 'gallery'
              ? 'Karalama Sergisi & Oylama'
              : 'Final Sonuçları'}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs mland:text-[11px]">
          {isDrawingPhase && practiceMode && state.mySeat !== null && (
            <span className="text-amber-200 font-semibold">{seatLabel(state.mySeat)}</span>
          )}
          {isDrawingPhase && (
            <span className="font-mono-num tabular-nums text-emerald-300 font-semibold">
              Hazır: {state.submittedSeats.length}/{state.activeSeats.length}
            </span>
          )}
          {state.phase === 'gallery' && (
            <span className="font-mono-num tabular-nums text-amber-300 font-semibold">
              Oylar: {Object.keys(state.votes).length}/{state.activeSeats.length}
            </span>
          )}
        </div>

        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 mland:py-0.5 rounded-lg border font-mono-num tabular-nums text-xs mland:text-[11px] font-bold shrink-0 ${
            state.phaseEndsAt === null
              ? 'bg-[#150d08] border-amber-200/10 text-amber-200/45'
              : isUrgentClock
              ? 'bg-red-950/85 border-red-400/55 text-red-200'
              : 'bg-[#2a1a10] border-amber-300/25 text-amber-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{state.phaseEndsAt !== null ? `${secondsLeft} sn` : 'Sergi'}</span>
        </div>
      </div>

      {/* DRAWING PHASES: SCRIBBLING OR TRANSFORMING */}
      {isDrawingPhase && (
        <div className="flex flex-col gap-2 mland:gap-1.5 mland:flex-1 mland:min-h-0">
          {/* Instruction / Title + Submit Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1 rounded-xl bg-[#26170f] border border-amber-400/25 shrink-0">
            {state.phase === 'scribbling' ? (
              <div className="flex items-center gap-2 text-xs sm:text-sm mland:text-[11px] min-w-0">
                <Paintbrush className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-[#fbf2e4] font-semibold truncate">
                  Arkadaşına rastgele 1–{MAX_PLAYER_SCRIBBLE_STROKES} çizgilik çılgın bir karalama bırak!
                </span>
                <span className="font-mono-num tabular-nums text-amber-300 font-bold shrink-0">
                  ({localStrokes.length}/{MAX_PLAYER_SCRIBBLE_STROKES})
                </span>
              </div>
            ) : (
              <div className="flex flex-1 min-w-[200px] items-center gap-2">
                <input
                  type="text"
                  maxLength={38}
                  disabled={mySubmitted}
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  onBlur={() =>
                    onAction({ kind: 'save_art', title: titleInput, strokes: localStrokes })
                  }
                  placeholder="Eserine isim ver (ör: Çay İçen Ejderha)..."
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 mland:py-1 rounded-lg bg-[#140c08] border border-amber-200/15 text-xs text-[#fbf2e4] placeholder:text-amber-200/40 focus:outline-none focus:border-amber-400"
                />
                {assignment?.scribbleAuthorSeat !== null &&
                  assignment?.scribbleAuthorSeat !== undefined && (
                    <span className="hidden sm:inline text-[11px] text-amber-200/65 whitespace-nowrap">
                      Karalama: <strong className="text-amber-200">{seatLabel(assignment.scribbleAuthorSeat)}</strong>
                    </span>
                  )}
              </div>
            )}

            {mySubmitted ? (
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                  <Check className="w-3.5 h-3.5" />
                  Gönderildi
                </span>
                {!practiceMode && (
                  <button
                    type="button"
                    onClick={handleUnsubmit}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 mland:py-1 rounded-lg bg-[#352014] hover:bg-[#482c1c] border border-amber-200/20 text-xs text-amber-100 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Düzenle
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={state.phase === 'scribbling' && localStrokes.length === 0}
                onClick={handleSubmit}
                className="flex items-center gap-1.5 px-3.5 py-1.5 mland:py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-bold text-xs transition-colors shrink-0 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                {state.phase === 'scribbling' ? 'Karalamayı Gönder' : 'Eseri Tamamla'}
              </button>
            )}
          </div>

          {/* Canvas + Sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_225px] mland:grid-cols-[minmax(0,1fr)_185px] gap-2 mland:gap-1.5 mland:flex-1 mland:min-h-0">
            <div
              ref={canvasBoxRef}
              className={`relative w-full aspect-[16/10] mland:aspect-auto mland:h-full mland:min-h-0 rounded-2xl overflow-hidden border-2 shadow-2xl select-none ${
                canDraw ? 'border-amber-400/55' : 'border-emerald-400/40'
              }`}
              style={{ backgroundColor: PAPER_BG }}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                className={`block w-full h-full touch-none ${
                  canDraw ? 'cursor-crosshair' : 'cursor-default'
                }`}
              />

              {hideOwnStrokes && !mySubmitted && (
                <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-950/85 border border-violet-400/50 text-[11px] font-semibold text-violet-100 shadow">
                  <EyeOff className="w-3.5 h-3.5 text-violet-300" />
                  <span>Görünmez Mürekkep</span>
                  {localStrokes.length > 0 && (
                    <span className="font-mono-num text-violet-300">
                      · {localStrokes.length} çizgi
                    </span>
                  )}
                </div>
              )}

              {scribbleLimitReached && !mySubmitted && (
                <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-[#1d120c]/90 border border-amber-400/45 text-[11px] font-semibold text-amber-200 shadow">
                  Çizgi limitine ulaştın — Gönder veya Geri Al
                </div>
              )}

              {mySubmitted && (
                <div className="absolute inset-0 bg-[#140c08]/45 flex items-center justify-center p-4">
                  <div className="px-4 py-2.5 rounded-xl bg-[#1d120c]/95 border border-emerald-400/40 text-center space-y-1 shadow-xl">
                    <div className="text-sm font-bold text-emerald-300">
                      {state.phase === 'scribbling' ? 'Karalaman Hazır!' : 'Eserin Sergiye Gitti!'}
                    </div>
                    <div className="text-xs text-amber-200/75">
                      Diğer oyuncular bekleniyor ({state.submittedSeats.length}/{state.activeSeats.length})
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Tools Sidebar */}
            <div className="rounded-xl bg-[#1d120c] border border-amber-200/15 p-2.5 mland:p-2 flex flex-col justify-between gap-2 mland:overflow-y-auto cafe-scroll">
              <div className="space-y-2.5 mland:space-y-1.5">
                {state.phase === 'transforming' ? (
                  <>
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-amber-200/65">Renkler</div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {PALETTE.map((p) => {
                          const active = !eraserMode && brushColor === p.color;
                          return (
                            <button
                              key={p.color}
                              type="button"
                              disabled={mySubmitted}
                              onClick={() => {
                                setBrushColor(p.color);
                                setEraserMode(false);
                              }}
                              title={p.label}
                              className={`h-7 mland:h-6 rounded-lg border transition-transform ${
                                active
                                  ? 'scale-105 ring-2 ring-amber-400 border-white'
                                  : 'border-white/20 hover:scale-105'
                              }`}
                              style={{ backgroundColor: p.color }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-amber-200/65">
                        Kalem Boyutu
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {BRUSH_SIZES.map((b) => (
                          <button
                            key={b.size}
                            type="button"
                            disabled={mySubmitted}
                            onClick={() => setBrushSize(b.size)}
                            className={`py-1.5 mland:py-1 rounded-lg border flex flex-col items-center justify-center ${
                              brushSize === b.size
                                ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                                : 'bg-[#140c08] border-amber-200/12 text-amber-200/65'
                            }`}
                          >
                            <span
                              className={`${b.dotClass} rounded-full`}
                              style={{ backgroundColor: eraserMode ? '#e7e5e4' : brushColor }}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        disabled={mySubmitted}
                        onClick={() => setEraserMode((v) => !v)}
                        title="Silgi (Karalamayı Silmez)"
                        className={`py-2 mland:py-1 rounded-lg border flex items-center justify-center ${
                          eraserMode
                            ? 'bg-amber-500 text-[#180f0a] border-amber-300'
                            : 'bg-[#140c08] border-amber-200/15 text-amber-100 hover:bg-[#2a1a10]'
                        }`}
                      >
                        <Eraser className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={mySubmitted || localStrokes.length === 0}
                        onClick={handleUndo}
                        title="Geri Al"
                        className="py-2 mland:py-1 rounded-lg border bg-[#140c08] border-amber-200/15 text-amber-100 hover:bg-[#2a1a10] disabled:opacity-40 flex items-center justify-center"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={mySubmitted || localStrokes.length === 0}
                        onClick={handleClear}
                        title="Çizimimi Temizle"
                        className="py-2 mland:py-1 rounded-lg border bg-[#140c08] border-amber-200/15 text-red-200 hover:bg-red-950/50 disabled:opacity-40 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setHighlightBase((v) => !v)}
                      className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                        highlightBase
                          ? 'bg-rose-950/65 border-rose-400/55 text-rose-200'
                          : 'bg-[#140c08] border-amber-200/15 text-amber-200/80 hover:bg-[#2a1a10]'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {highlightBase ? 'Karalama Vurgulu' : 'Karalamayı Vurgula'}
                    </button>
                  </>
                ) : (
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-xl bg-[#140c08] border border-amber-200/10 text-[11px] text-amber-200/75 leading-snug">
                      Kıvrımlı, dalgalı veya köşeli çizgiler çiz. En fazla{' '}
                      <strong className="text-[#fbf2e4]">
                        {MAX_PLAYER_SCRIBBLE_STROKES} çizgi
                      </strong>{' '}
                      hakkın var!
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={mySubmitted || localStrokes.length === 0}
                        onClick={handleUndo}
                        className="py-2 rounded-lg border bg-[#140c08] border-amber-200/15 text-amber-100 hover:bg-[#2a1a10] disabled:opacity-40 flex items-center justify-center gap-1 text-xs font-semibold"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        Geri Al
                      </button>
                      <button
                        type="button"
                        disabled={mySubmitted || localStrokes.length === 0}
                        onClick={handleClear}
                        className="py-2 rounded-lg border bg-[#140c08] border-amber-200/15 text-red-200 hover:bg-red-950/50 disabled:opacity-40 flex items-center justify-center gap-1 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Temizle
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-amber-200/10 space-y-1">
                <div className="text-[10px] font-semibold text-amber-200/55">
                  Durum ({state.submittedSeats.length}/{state.activeSeats.length})
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {state.activeSeats.map((s) => {
                    const done = state.submittedSeats.includes(s);
                    return (
                      <span
                        key={s}
                        className={`inline-flex items-center gap-0.5 ${
                          done ? 'text-emerald-300 font-semibold' : 'text-amber-200/50'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" />}
                        {seatLabel(s)}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GALLERY & VOTING PHASE */}
      {state.phase === 'gallery' && state.artworks.length > 0 && (() => {
        const activeArt = state.artworks[state.selectedArtworkIdx] ?? state.artworks[0];
        const activeVotes = voteCountsByArtist[activeArt.artistSeat] ?? 0;
        const isMine = !practiceMode && state.mySeat === activeArt.artistSeat;
        const isMyVote = myVotedArtist === activeArt.artistSeat;

        return (
          <div className="flex-1 min-h-0 flex flex-col gap-2 mland:gap-1.5">
            {/* Artwork Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto cafe-scroll pb-0.5 shrink-0">
              {state.artworks.map((art, idx) => {
                const selected = idx === state.selectedArtworkIdx;
                const vCount = voteCountsByArtist[art.artistSeat] ?? 0;
                return (
                  <button
                    key={art.artistSeat}
                    type="button"
                    onClick={() => {
                      sound.playWoodTap(420, 0.06);
                      onAction({ kind: 'select_artwork', index: idx });
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 mland:py-1 rounded-xl border text-xs mland:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      selected
                        ? 'bg-amber-500 text-[#180f0a] border-amber-300'
                        : 'bg-[#1c120c] text-amber-100/80 border-amber-200/15 hover:border-amber-300/45'
                    }`}
                  >
                    <span>
                      {seatLabel(art.artistSeat)}: {art.title}
                    </span>
                    {vCount > 0 && (
                      <span className="inline-flex items-center gap-0.5 font-mono-num tabular-nums text-[11px] font-bold">
                        <Star className="w-3 h-3 fill-current" />
                        {vCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Spotlight Canvas + Before/After & Vote Panel */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_285px] mland:grid-cols-[minmax(0,1fr)_240px] gap-2.5 mland:gap-2">
              <div className="flex flex-col gap-2 mland:gap-1 min-h-0">
                <div className="flex-1 min-h-[220px] mland:min-h-0 aspect-[16/10] mland:aspect-auto w-full rounded-2xl overflow-hidden border-2 border-amber-300/45 shadow-2xl">
                  <ScribbleShowcaseCanvas
                    baseScribble={activeArt.baseScribble}
                    artStrokes={activeArt.artStrokes}
                    viewMode={galleryViewMode}
                  />
                </div>

                {/* Before/After Compare Segmented Switcher */}
                <div className="flex items-center justify-center gap-1 p-1 rounded-xl bg-[#1d120c] border border-amber-200/15 shrink-0">
                  {(
                    [
                      { id: 'full', label: 'Tam Eser' },
                      { id: 'highlight', label: 'Karalamayı Vurgula' },
                      { id: 'scribble_only', label: 'Sadece Karalama' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setGalleryViewMode(mode.id)}
                      className={`flex-1 py-1.5 mland:py-1 px-2.5 rounded-lg text-xs mland:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        galleryViewMode === mode.id
                          ? 'bg-amber-500 text-[#180f0a]'
                          : 'text-amber-100/75 hover:text-amber-100'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Card: Credits, Vote, Scores */}
              <div className="rounded-2xl bg-[#1d120c] border border-amber-200/15 p-3.5 mland:p-2.5 flex flex-col justify-between gap-2.5 mland:gap-1.5">
                <div className="space-y-2.5 mland:space-y-1.5">
                  <div>
                    <div className="text-[11px] text-amber-200/55">Eser Adı</div>
                    <h3 className="font-display text-lg mland:text-sm font-bold text-[#fbf2e4]">
                      {activeArt.title}
                    </h3>
                    <div className="text-xs text-amber-200/70 mt-0.5">
                      Ressam: <strong className="text-[#fbf2e4]">{seatLabel(activeArt.artistSeat)}</strong>
                      {activeArt.scribbleAuthorSeat !== null && (
                        <>
                          {' '}
                          · Karalama:{' '}
                          <strong className="text-amber-300">
                            {seatLabel(activeArt.scribbleAuthorSeat)}
                          </strong>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Vote Button */}
                  <button
                    type="button"
                    disabled={isMine}
                    onClick={() => {
                      sound.playTurnChime();
                      onAction({ kind: 'vote_artwork', artistSeat: activeArt.artistSeat });
                    }}
                    className={`w-full flex items-center justify-center gap-2 py-2.5 mland:py-1.5 px-3 rounded-xl border font-bold text-xs sm:text-sm mland:text-xs transition-colors whitespace-nowrap ${
                      isMine
                        ? 'bg-[#140c08] border-amber-200/10 text-amber-200/40 cursor-not-allowed'
                        : isMyVote
                        ? 'bg-amber-500 text-[#180f0a] border-amber-300'
                        : 'bg-[#2a1a10] hover:bg-[#3d2618] border-amber-300/35 text-amber-200'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${isMyVote ? 'fill-current' : ''}`} />
                    {isMine
                      ? `Senin Eserin (${activeVotes} oy)`
                      : isMyVote
                      ? `Oyun Verildi (${activeVotes})`
                      : `En Yaratıcı Bu! (${activeVotes})`}
                  </button>

                  {/* Cumulative Standings */}
                  <div className="pt-2 border-t border-amber-200/10 space-y-1">
                    <div className="text-[11px] font-semibold text-amber-200/60">
                      Toplam Puanlar
                    </div>
                    <div className="space-y-1">
                      {standings.map((row) => {
                        const pendingVotes = voteCountsByArtist[row.seat] ?? 0;
                        return (
                          <div
                            key={row.seat}
                            className="flex items-center justify-between text-xs mland:text-[11px] px-2 py-1 rounded-lg bg-[#140c08]"
                          >
                            <span className="text-[#fbf2e4] font-medium truncate">
                              {seatLabel(row.seat)}
                            </span>
                            <span className="font-mono-num tabular-nums font-bold text-amber-300 shrink-0">
                              {row.score}
                              {pendingVotes > 0 && (
                                <span className="text-emerald-300 ml-1">+{pendingVotes}</span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sound.playWoodTap(480, 0.08);
                    onAction({ kind: 'next_round' });
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 mland:py-1.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm transition-colors whitespace-nowrap"
                >
                  {state.round < state.totalRounds ? 'Sonraki Tura Geç' : 'Final Sonuçlarını Gör'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MATCH FINISHED: FINAL PODIUM & EXHIBITION */}
      {state.phase === 'match_finished' && (
        <div className="flex-1 min-h-0 flex flex-col gap-2.5 mland:gap-1.5 overflow-y-auto cafe-scroll pr-0.5">
          <div className="rounded-2xl bg-[#1d120c] border border-amber-300/25 p-4 mland:p-2.5 space-y-3 mland:space-y-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Award className="w-6 h-6 text-amber-400 shrink-0" />
                <div>
                  <h3 className="font-display text-lg sm:text-xl mland:text-sm font-bold text-[#fbf2e4]">
                    {standings[0]
                      ? `Hayal Gücü Şampiyonu: ${seatLabel(standings[0].seat)}`
                      : 'Sergi Tamamlandı'}
                  </h3>
                  <div className="text-xs text-amber-200/65">
                    {state.totalRounds} tur sonunda en çok yaratıcılık oyu toplayan ressamlar
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRematch}
                  className="px-3.5 py-2 mland:py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors whitespace-nowrap"
                >
                  Tekrar Oyna
                </button>
                <button
                  type="button"
                  onClick={onReturnToLobby}
                  className="flex items-center gap-1.5 px-3 py-2 mland:py-1 rounded-xl bg-[#2c1b11] hover:bg-[#3e2618] border border-amber-200/20 text-amber-100 font-semibold text-xs transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Masa Menüsüne Dön
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {standings.map((row, idx) => (
                <div
                  key={row.seat}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                    idx === 0
                      ? 'bg-amber-500/15 border-amber-400/50 text-[#fbf2e4]'
                      : 'bg-[#150d08] border-amber-200/12 text-amber-100/80'
                  }`}
                >
                  <span className="font-semibold truncate">
                    #{idx + 1} {seatLabel(row.seat)}
                  </span>
                  <span className="font-mono-num tabular-nums font-bold text-amber-300 shrink-0">
                    {row.score} oy
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Last Round Artworks Grid with Global Highlight Toggle */}
          <div className="flex items-center justify-between gap-2 px-1 shrink-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200/80">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              Son Tur Eserleri
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'full', label: 'Tam' },
                  { id: 'highlight', label: 'Vurgula' },
                  { id: 'scribble_only', label: 'Karalama' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGalleryViewMode(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    galleryViewMode === m.id
                      ? 'bg-amber-500 text-[#180f0a]'
                      : 'bg-[#1d120c] text-amber-200/75 border border-amber-200/12'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pb-2">
            {state.artworks.map((art) => (
              <div
                key={art.artistSeat}
                className="rounded-xl bg-[#1d120c] border border-amber-200/15 p-2.5 flex flex-col gap-2"
              >
                <div className="aspect-[16/10] w-full rounded-lg overflow-hidden border border-amber-300/35">
                  <ScribbleShowcaseCanvas
                    baseScribble={art.baseScribble}
                    artStrokes={art.artStrokes}
                    viewMode={galleryViewMode}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-[#fbf2e4] truncate">{art.title}</div>
                    <div className="text-[11px] text-amber-200/65 truncate">
                      {seatLabel(art.artistSeat)}
                    </div>
                  </div>
                  <span className="font-mono-num tabular-nums text-amber-300 font-bold shrink-0">
                    {voteCountsByArtist[art.artistSeat] ?? 0} oy
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
