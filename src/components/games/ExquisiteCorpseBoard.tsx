import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Layers,
  Paintbrush,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  CORPSE_PART_LABELS,
  CORPSE_PART_ORDER,
  CORPSE_SEAM_RATIO,
  type CorpsePart,
  type CorpsePartKind,
  type CorpseStroke,
  type ExquisiteCorpseClientState,
} from '../../shared/exquisiteCorpse';
import {
  PAPER_BG,
  drawCurveGuideOverlay,
  renderDrawOperation,
} from '../../game/drawingRender';
import { useLocalDrawingTools } from '../../hooks/useLocalDrawingTools';
import { DrawingSidebarTools } from './DrawingToolbar';
import { sound } from '../../game/sound';

interface ExquisiteCorpseBoardProps {
  state: ExquisiteCorpseClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
}

const SEAM_BG = '#f5ede0';

function SeamHintStrip({ strokes }: { strokes: CorpseStroke[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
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
    ctx.fillStyle = SEAM_BG;
    ctx.fillRect(0, 0, cssW, cssH);

    for (const s of strokes) {
      renderDrawOperation(ctx, s, cssW, cssH, {
        offsetX: 0,
        offsetY: 0,
        dpr,
        eraserFill: SEAM_BG,
        skipFill: true,
      });
    }

    // Crisp folded paper crease line along bottom border
    ctx.strokeStyle = 'rgba(180, 120, 50, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, cssH - 0.75);
    ctx.lineTo(cssW, cssH - 0.75);
    ctx.stroke();

    ctx.restore();
  }, [strokes]);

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
      className="relative w-full aspect-[600/32] mland:aspect-auto mland:h-[13%] shrink-0 overflow-hidden select-none"
      style={{ backgroundColor: SEAM_BG }}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      <div className="pointer-events-none absolute top-1 right-2 px-1.5 py-0.5 rounded bg-[#1b120c]/65 text-[9px] font-semibold text-amber-200 tracking-wide">
        Katlı Kenar · Buradan Devam Et ↓
      </div>
    </div>
  );
}

function StackedCharacterCanvas({
  parts,
}: {
  parts: Partial<Record<CorpsePartKind, CorpsePart>>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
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
    ctx.fillStyle = PAPER_BG;
    ctx.fillRect(0, 0, cssW, cssH);

    const bandH = cssH / 3;

    CORPSE_PART_ORDER.forEach((kind, idx) => {
      const part = parts[kind];
      const yTop = idx * bandH;
      if (part) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, yTop, cssW, bandH);
        ctx.clip();
        for (const s of part.strokes) {
          renderDrawOperation(ctx, s, cssW, bandH, {
            offsetX: 0,
            offsetY: yTop,
            dpr,
            eraserFill: PAPER_BG,
          });
        }
        ctx.restore();
      } else {
        // Folded mystery section
        ctx.fillStyle = '#efe5d6';
        ctx.fillRect(0, yTop, cssW, bandH);
        ctx.fillStyle = 'rgba(92, 62, 34, 0.45)';
        ctx.font = `600 ${Math.max(12, Math.floor(cssW * 0.036))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`? ${CORPSE_PART_LABELS[kind]} (Katlı)`, cssW / 2, yTop + bandH / 2);
      }

      // Subtle paper fold crease between bands
      if (idx > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(180, 145, 95, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(0, yTop);
        ctx.lineTo(cssW, yTop);
        ctx.stroke();
        ctx.restore();
      }
    });

    ctx.restore();
  }, [parts]);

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
      className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-amber-300/35 shadow-2xl"
      style={{ backgroundColor: PAPER_BG }}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}

export function ExquisiteCorpseBoard({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
  onReturnToLobby,
}: ExquisiteCorpseBoardProps) {
  const [localStrokes, setLocalStrokes] = useState<CorpseStroke[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const localStrokesRef = useRef<CorpseStroke[]>([]);
  localStrokesRef.current = localStrokes;
  const redrawRef = useRef<() => void>(() => {});

  const clockOffsetRef = useRef<number>(state.serverNow - Date.now());
  const prevStepKeyRef = useRef<string>('');
  const prevPhaseRef = useRef<string>(state.phase);

  const assignment = state.assignment;
  const mySubmitted = Boolean(assignment?.mySubmitted);
  const canDraw = state.phase === 'playing' && !mySubmitted;
  const hideOwnStrokes = Boolean(state.options.invisibleInk && state.phase === 'playing');
  const hasBottomSeamGuide = state.partKind === 'head' || state.partKind === 'torso';
  const hasTopSeamHint = state.partKind === 'torso' || state.partKind === 'legs';

  const drawing = useLocalDrawingTools<CorpseStroke>({
    idPrefix: 'ec',
    canDraw,
    onCommitStroke: (stroke) => {
      const nextStrokes = [...localStrokesRef.current, stroke].slice(-120);
      localStrokesRef.current = nextStrokes;
      setLocalStrokes(nextStrokes);
      onAction({ kind: 'save_draft_drawing', strokes: nextStrokes });
    },
    onRedraw: () => redrawRef.current(),
  });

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
    const id = window.setInterval(updateTimer, 250);
    return () => window.clearInterval(id);
  }, [state.phaseEndsAt]);

  const stepKey = `${state.phase}-${state.currentStep}-${state.mySeat ?? 'x'}`;
  useEffect(() => {
    if (stepKey !== prevStepKeyRef.current) {
      prevStepKeyRef.current = stepKey;
      drawing.cancelActiveStroke();
      const initial = state.assignment?.myDraftStrokes ?? [];
      localStrokesRef.current = initial;
      setLocalStrokes(initial);
      drawing.handleSelectTool('freehand');
    }
  }, [
    stepKey,
    state.assignment?.myDraftStrokes,
    drawing.cancelActiveStroke,
    drawing.handleSelectTool,
  ]);

  useEffect(() => {
    if (state.phase !== prevPhaseRef.current) {
      sound.playTurnChime();
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase]);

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
    ctx.fillStyle = PAPER_BG;
    ctx.fillRect(0, 0, cssW, cssH);

    const active = drawing.activeStrokeRef.current;
    if (hideOwnStrokes) {
      if (active && active.points.length > 0) {
        const tip = active.points[active.points.length - 1];
        const tipR = Math.max(6, (active.size / 1000) * cssW * 0.85);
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
      for (const s of localStrokes) {
        renderDrawOperation(ctx, s, cssW, cssH, { dpr, eraserFill: PAPER_BG });
      }
      if (active) {
        renderDrawOperation(ctx, active, cssW, cssH, { dpr, eraserFill: PAPER_BG });
      }
    }

    // Subtle bottom connection band guide drawn AFTER strokes so flood fill isn't blocked by it
    if (hasBottomSeamGuide) {
      const seamY = cssH * (1 - CORPSE_SEAM_RATIO);
      ctx.fillStyle = 'rgba(217, 155, 67, 0.11)';
      ctx.fillRect(0, seamY, cssW, cssH - seamY);
      ctx.save();
      ctx.strokeStyle = 'rgba(180, 120, 50, 0.42)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, seamY);
      ctx.lineTo(cssW, seamY);
      ctx.stroke();
      ctx.restore();
    }

    if (!hideOwnStrokes && active && drawing.isCurveBendingRef.current === 'bending') {
      drawCurveGuideOverlay(ctx, active, cssW, cssH);
    }

    ctx.restore();
  }, [
    localStrokes,
    hasBottomSeamGuide,
    hideOwnStrokes,
    drawing.activeStrokeRef,
    drawing.isCurveBendingRef,
  ]);

  redrawRef.current = redrawCanvas;

  useEffect(() => {
    if (state.phase === 'playing') {
      redrawCanvas();
    }
  }, [state.phase, redrawCanvas]);

  useEffect(() => {
    const box = canvasBoxRef.current;
    if (!box || state.phase !== 'playing') return;
    const obs = new ResizeObserver(() => redrawCanvas());
    obs.observe(box);
    return () => obs.disconnect();
  }, [state.phase, redrawCanvas]);

  const handleUndo = () => {
    if (!canDraw) return;
    if (drawing.curveBending) {
      drawing.cancelActiveStroke();
      return;
    }
    if (localStrokesRef.current.length === 0) return;
    const next = localStrokesRef.current.slice(0, -1);
    localStrokesRef.current = next;
    setLocalStrokes(next);
    onAction({ kind: 'save_draft_drawing', strokes: next });
  };

  const handleClear = () => {
    if (!canDraw) return;
    drawing.cancelActiveStroke();
    if (localStrokesRef.current.length === 0) return;
    localStrokesRef.current = [];
    setLocalStrokes([]);
    onAction({ kind: 'save_draft_drawing', strokes: [] });
  };

  const handleSubmitDrawing = () => {
    drawing.finalizePendingCurve();
    sound.playWoodTap(520, 0.08);
    onAction({ kind: 'submit_drawing', strokes: localStrokesRef.current });
  };

  const handleUnsubmit = () => {
    sound.playWoodTap(340, 0.07);
    onAction({ kind: 'unsubmit' });
  };

  const partInstructions: Record<CorpsePartKind, string> = {
    head: 'Kafayı çiz ve boyun çizgilerini alttaki sarı banda kadar uzat!',
    torso: 'Üstteki katlı boyundan devam edip gövde ve kolları çiz, beli alt banda uzat!',
    legs: 'Üstteki katlı bel çizgisinden devam edip bacakları ve ayakları tamamla!',
  };

  const isUrgentClock =
    state.phaseEndsAt !== null && secondsLeft > 0 && secondsLeft <= 10;

  // Tally votes per character index
  const voteCounts: Record<number, number> = {};
  for (const idx of Object.values(state.votes)) {
    voteCounts[idx] = (voteCounts[idx] ?? 0) + 1;
  }
  const myVoteCharIdx =
    state.mySeat !== null && state.votes[state.mySeat] !== undefined
      ? state.votes[state.mySeat]
      : null;

  return (
    <div className="w-full max-w-[1160px] mx-auto flex flex-col gap-2.5 mland:gap-1.5 mland:h-full mland:min-h-0">
      {/* Top Status Strip — Fixed height for zero layout shift */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1 mland:px-2.5 rounded-xl bg-[#1d120c] border border-amber-200/15 shrink-0 min-h-[48px] mland:min-h-[34px]">
        <div className="flex items-center gap-2 text-xs mland:text-[11px] font-mono-num text-amber-200/80">
          {state.phase === 'playing' ? (
            <>
              <span className="font-bold text-[#fbf2e4]">
                Bölüm {state.currentStep + 1}/3
              </span>
              <span className="text-amber-200/35">·</span>
              <span className="text-amber-300 font-bold">
                {CORPSE_PART_LABELS[state.partKind]} Çizimi
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
              <Layers className="w-3.5 h-3.5" />
              Karakter Sergisi ({state.revealCharIndex + 1}/{state.activeSeats.length})
            </span>
          )}
        </div>

        {/* Center: Optional Theme or Practice Turn Badge */}
        <div className="flex items-center gap-2 text-xs mland:text-[11px]">
          {state.phase === 'playing' && assignment?.theme && (
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 font-semibold">
              Tema: <strong className="text-[#fbf2e4]">{assignment.theme}</strong>
            </span>
          )}
          {state.phase === 'playing' && practiceMode && state.mySeat !== null && (
            <span className="px-2 py-0.5 rounded-md bg-[#2b1a10] border border-amber-200/20 text-amber-200 font-semibold">
              {seatLabel(state.mySeat)}
            </span>
          )}
          {state.phase === 'playing' && (
            <span className="font-mono-num text-emerald-300/90 font-semibold">
              Hazır: {state.submittedSeats.length}/{state.activeSeats.length}
            </span>
          )}
        </div>

        {/* Right: Countdown Timer */}
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 mland:py-0.5 rounded-lg border font-mono-num text-xs mland:text-[11px] font-bold ${
            state.phaseEndsAt === null
              ? 'bg-[#150d08] border-amber-200/10 text-amber-200/45'
              : isUrgentClock
              ? 'bg-red-950/80 border-red-400/50 text-red-200 animate-pulse'
              : 'bg-[#2a1a10] border-amber-300/25 text-amber-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{state.phaseEndsAt !== null ? `${secondsLeft} sn` : 'Sergi'}</span>
        </div>
      </div>

      {/* SPECTATOR VIEW DURING PRIVATE FOLDED DRAWING */}
      {state.phase === 'playing' && state.mySeat === null && (
        <div className="flex-1 min-h-0 flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-[#1e130c] border border-amber-300/20 rounded-2xl p-6 text-center shadow-2xl space-y-4">
            <div className="w-11 h-11 mx-auto rounded-full bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
              <Eye className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-xl font-bold text-[#fbf2e4]">
                Seyirci Modu · {CORPSE_PART_LABELS[state.partKind]} Çizimi
              </h3>
              <p className="text-xs text-amber-200/70">
                Oyuncular katlı kağıtlara gizlice çizim yapıyor. Sergi açıldığında tüm karakterleri birlikte göreceksin!
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {state.activeSeats.map((seat) => {
                const done = state.submittedSeats.includes(seat);
                return (
                  <span
                    key={seat}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium ${
                      done
                        ? 'bg-emerald-950/50 border-emerald-400/40 text-emerald-300'
                        : 'bg-[#140c08] border-amber-200/15 text-amber-200/65'
                    }`}
                  >
                    {done && <Check className="w-3 h-3" />}
                    {seatLabel(seat)}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PLAYING PHASE: FOLDED PAPER DRAWING */}
      {state.phase === 'playing' && state.mySeat !== null && (
        <div className="flex flex-col gap-2 mland:gap-1.5 mland:flex-1 mland:min-h-0">
          {/* Instruction & Submit Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 mland:py-1 mland:px-3 rounded-xl bg-[#27180f] border border-amber-400/30 shrink-0">
            <div className="flex items-center gap-2 min-w-0 text-xs sm:text-sm mland:text-[11px]">
              <Paintbrush className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-[#fbf2e4] font-semibold truncate">
                {partInstructions[state.partKind]}
              </span>
            </div>

            {mySubmitted ? (
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                  <Check className="w-3.5 h-3.5" />
                  Kağıt Katlandı
                </span>
                {!practiceMode && (
                  <button
                    type="button"
                    onClick={handleUnsubmit}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#352014] hover:bg-[#482c1c] border border-amber-200/20 text-xs text-amber-100"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Düzenle
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSubmitDrawing}
                className="flex items-center gap-1.5 px-3.5 py-1.5 mland:py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                Katla &amp; Gönder
              </button>
            )}
          </div>

          {/* Folded Sketchbook + Palette */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_240px] mland:grid-cols-[minmax(0,1fr)_200px] gap-2 mland:gap-1.5 mland:flex-1 mland:min-h-0">
            {/* Folded Sheet Container */}
            <div
              className={`relative flex flex-col w-full mland:h-full mland:min-h-0 rounded-2xl overflow-hidden border-2 shadow-2xl select-none ${
                canDraw ? 'border-amber-400/55' : 'border-emerald-400/40'
              }`}
              style={{ backgroundColor: PAPER_BG }}
            >
              {/* Server-clipped folded seam from previous part (Torso & Legs) */}
              {hasTopSeamHint && (
                <SeamHintStrip strokes={assignment?.seamHintStrokes ?? []} />
              )}

              {/* Active Drawable Canvas */}
              <div
                ref={canvasBoxRef}
                className="relative w-full aspect-[600/280] mland:aspect-auto mland:flex-1 mland:min-h-0"
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={drawing.handlePointerDown}
                  onPointerMove={drawing.handlePointerMove}
                  onPointerUp={drawing.handlePointerUp}
                  onPointerCancel={drawing.handlePointerUp}
                  className={`block w-full h-full touch-none ${
                    !canDraw
                      ? 'cursor-default'
                      : drawing.tool === 'eraser'
                      ? 'cursor-cell'
                      : drawing.tool === 'fill'
                      ? 'cursor-pointer'
                      : 'cursor-crosshair'
                  }`}
                />

                {drawing.curveBending && canDraw && (
                  <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1 rounded-full bg-[#1a110b]/92 border border-amber-400/60 text-[11px] font-semibold text-amber-200 shadow-lg">
                    <span>Falso ver: çizgiyi çekip eğ</span>
                    <button
                      type="button"
                      onClick={() => drawing.finalizePendingCurve()}
                      className="px-2 py-0.5 rounded-full bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-[10px]"
                    >
                      Sabitle
                    </button>
                  </div>
                )}

                {hideOwnStrokes && !mySubmitted && (
                  <>
                    <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-950/85 border border-violet-400/50 text-[11px] font-semibold text-violet-100 shadow">
                      <EyeOff className="w-3.5 h-3.5 text-violet-300" />
                      <span>Görünmez Mürekkep</span>
                      {localStrokes.length > 0 && (
                        <span className="font-mono-num text-violet-300">
                          · {localStrokes.length} çizgi
                        </span>
                      )}
                    </div>
                    {localStrokes.length === 0 && !drawing.activeStrokeRef.current && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                        <div className="px-4 py-2 rounded-xl bg-violet-950/80 border border-violet-400/40 text-violet-100 text-xs font-medium text-center shadow">
                          Kör çizim aktif! Çizdiğin parça kağıt açıldığında ortaya çıkacak.
                        </div>
                      </div>
                    )}
                  </>
                )}

                {hasBottomSeamGuide && !mySubmitted && (
                  <div className="pointer-events-none absolute bottom-1 right-2 px-1.5 py-0.5 rounded bg-[#1b120c]/60 text-[9px] font-semibold text-amber-200">
                    ↓ Birleşim çizgilerini buraya uzat
                  </div>
                )}

                {mySubmitted && (
                  <div className="absolute inset-0 bg-[#140c08]/45 flex items-center justify-center p-4">
                    <div className="px-4 py-2.5 rounded-xl bg-[#1d120c]/95 border border-emerald-400/40 text-center space-y-1 shadow-xl">
                      <div className="text-sm font-bold text-emerald-300">
                        {CORPSE_PART_LABELS[state.partKind]} Tamamlandı!
                      </div>
                      <div className="text-xs text-amber-200/75">
                        Diğer ressamlar katlayınca sonraki bölüme geçilecek ({state.submittedSeats.length}/{state.activeSeats.length})
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Drawing Tools Sidebar */}
            <div className="rounded-xl bg-[#1d120c] border border-amber-200/15 p-2.5 mland:p-2 flex flex-col justify-between gap-2 mland:overflow-y-auto cafe-scroll">
              <DrawingSidebarTools
                tool={drawing.tool}
                color={drawing.brushColor}
                brushSize={drawing.brushSize}
                shapeFilled={drawing.shapeFilled}
                disabled={!canDraw}
                canUndo={localStrokes.length > 0 || drawing.curveBending}
                canClear={localStrokes.length > 0 || drawing.curveBending}
                onSelectTool={drawing.handleSelectTool}
                onSelectColor={drawing.setBrushColor}
                onSelectBrushSize={drawing.setBrushSize}
                onToggleShapeFilled={drawing.toggleShapeFilled}
                onUndo={handleUndo}
                onClear={handleClear}
              />

              {/* Players Ready Chips */}
              <div className="pt-2 border-t border-amber-200/10 space-y-1">
                <div className="text-[10px] font-semibold text-amber-200/55">
                  Durum ({state.submittedSeats.length}/{state.activeSeats.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {state.activeSeats.map((s) => {
                    const done = state.submittedSeats.includes(s);
                    return (
                      <span
                        key={s}
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] border ${
                          done
                            ? 'bg-emerald-950/50 border-emerald-400/35 text-emerald-200'
                            : 'bg-[#140c08] border-amber-200/10 text-amber-200/55'
                        }`}
                      >
                        {done && <Check className="w-2.5 h-2.5 text-emerald-400" />}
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

      {/* REVEAL PHASE: UNFOLDING CHARACTER GALLERY */}
      {state.phase === 'reveal' && state.revealedCharacters && (() => {
        const activeChar = state.revealedCharacters[state.revealCharIndex];
        const revealedPartCount = CORPSE_PART_ORDER.filter((k) => Boolean(activeChar?.parts[k])).length;
        const hasMoreParts = revealedPartCount < 3;
        const hasNextChar = state.revealCharIndex + 1 < state.revealedCharacters.length;
        const activeVotes = voteCounts[state.revealCharIndex] ?? 0;
        const isMyFav = myVoteCharIdx === state.revealCharIndex;

        return (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5 mland:gap-1.5">
            {/* Character Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto cafe-scroll pb-0.5 shrink-0">
              {state.revealedCharacters.map((ch, idx) => {
                const isSelected = idx === state.revealCharIndex;
                const vCount = voteCounts[idx] ?? 0;
                return (
                  <button
                    key={ch.ownerSeat}
                    type="button"
                    onClick={() => {
                      sound.playWoodTap(420, 0.06);
                      onAction({ kind: 'reveal_select_character', charIndex: idx });
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 mland:py-1 rounded-xl border text-xs mland:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-amber-500 text-[#180f0a] border-amber-300'
                        : 'bg-[#1c120c] text-amber-100/80 border-amber-200/15 hover:border-amber-300/45'
                    }`}
                  >
                    <span>
                      {idx + 1}. {ch.theme ?? `${seatLabel(ch.ownerSeat)} Karakteri`}
                    </span>
                    {vCount > 0 && (
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                          isSelected
                            ? 'bg-[#180f0a]/20 text-[#180f0a]'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        <Star className="w-2.5 h-2.5 fill-current" />
                        {vCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Unfolding Poster + Artist Credits Sidebar */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_280px] mland:grid-cols-[minmax(0,1fr)_250px] gap-3 mland:gap-2 items-center">
              {/* Stitched Tall Character Sheet */}
              <div className="w-full h-full min-h-[340px] mland:min-h-0 flex items-center justify-center">
                <div className="h-full max-h-[540px] mland:max-h-full aspect-[600/840] max-w-full">
                  <StackedCharacterCanvas parts={activeChar?.parts ?? {}} />
                </div>
              </div>

              {/* Credits & Favorite Vote Card */}
              <div className="rounded-2xl bg-[#1d120c] border border-amber-200/15 p-4 mland:p-2.5 space-y-3 mland:space-y-2 self-stretch flex flex-col justify-between">
                <div className="space-y-2.5 mland:space-y-1.5">
                  <div>
                    <div className="text-[11px] text-amber-200/55 uppercase tracking-wider">
                      {activeChar?.theme ? 'Karakter Teması' : 'Ortak Eser'}
                    </div>
                    <h3 className="font-display text-lg mland:text-sm font-bold text-[#fbf2e4]">
                      {activeChar?.theme ?? `${state.revealCharIndex + 1}. Gizemli Karakter`}
                    </h3>
                  </div>

                  {/* Artist Credit per Part */}
                  <div className="space-y-1.5 mland:space-y-1">
                    {CORPSE_PART_ORDER.map((k, idx) => {
                      const part = activeChar?.parts[k];
                      return (
                        <div
                          key={k}
                          className={`flex items-center justify-between gap-2 px-3 py-2 mland:py-1 rounded-xl border text-xs mland:text-[11px] ${
                            part
                              ? 'bg-[#281910] border-amber-300/25 text-[#fbf2e4]'
                              : 'bg-[#140c08] border-amber-200/10 text-amber-200/45 border-dashed'
                          }`}
                        >
                          <span className="font-semibold text-amber-300">
                            {idx + 1}. {CORPSE_PART_LABELS[k]}
                          </span>
                          <span className="truncate font-medium">
                            {part ? seatLabel(part.authorSeat) : 'Katlı'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Favorite Character Vote Button */}
                <button
                  type="button"
                  onClick={() => {
                    sound.playTurnChime();
                    onAction({ kind: 'vote_character', charIndex: state.revealCharIndex });
                  }}
                  className={`w-full flex items-center justify-center gap-2 py-2.5 mland:py-1.5 px-3 rounded-xl border font-bold text-xs sm:text-sm mland:text-xs transition-colors ${
                    isMyFav
                      ? 'bg-amber-500 text-[#180f0a] border-amber-300'
                      : 'bg-[#2a1a10] hover:bg-[#3d2618] border-amber-300/30 text-amber-200'
                  }`}
                >
                  <Star className={`w-4 h-4 ${isMyFav ? 'fill-current' : ''}`} />
                  {isMyFav ? `Favorin Seçildi (${activeVotes})` : `Favorim! (${activeVotes})`}
                </button>
              </div>
            </div>

            {/* Bottom Synchronized Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1.5 rounded-xl bg-[#1d120c] border border-amber-200/15 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                {hasMoreParts ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playTurnChime();
                        onAction({ kind: 'reveal_next' });
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 mland:py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-xs sm:text-sm mland:text-xs transition-colors"
                    >
                      <Sparkles className="w-4 h-4" />
                      {CORPSE_PART_LABELS[CORPSE_PART_ORDER[revealedPartCount]]} Bölümünü Aç
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playWoodTap(460, 0.08);
                        onAction({ kind: 'reveal_all_character' });
                      }}
                      className="px-3 py-2 mland:py-1 rounded-xl bg-[#2a1a11] hover:bg-[#3d2618] border border-amber-200/15 text-xs font-semibold text-amber-100"
                    >
                      Kağıdı Tam Aç
                    </button>
                  </>
                ) : hasNextChar ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playTurnChime();
                      onAction({ kind: 'reveal_next' });
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 mland:py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-xs sm:text-sm mland:text-xs transition-colors"
                  >
                    Sonraki Karakter
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-emerald-300">
                    Tüm karakterler açıldı!
                  </span>
                )}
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
          </div>
        );
      })()}
    </div>
  );
}
