import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Dices,
  Eye,
  EyeOff,
  Paintbrush,
  Pencil,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  RANDOM_TELEPHONE_PROMPTS,
  type TelephoneClientState,
  type TelephoneStroke,
} from '../../shared/telephone';
import {
  PAPER_BG,
  drawCurveGuideOverlay,
  renderDrawOperation,
} from '../../game/drawingRender';
import { useLocalDrawingTools } from '../../hooks/useLocalDrawingTools';
import { DrawingSidebarTools } from './DrawingToolbar';
import { sound } from '../../game/sound';

interface TelephoneBoardProps {
  state: TelephoneClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
}

function StaticSketchCanvas({
  strokes,
  className = '',
}: {
  strokes: TelephoneStroke[];
  className?: string;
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

    for (const s of strokes) {
      renderDrawOperation(ctx, s, cssW, cssH, { dpr });
    }
    ctx.restore();
  }, [strokes]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => draw());
    observer.observe(box);
    return () => observer.disconnect();
  }, [draw]);

  return (
    <div
      ref={boxRef}
      className={`relative overflow-hidden rounded-xl border border-amber-200/20 shadow-inner ${className}`}
      style={{ backgroundColor: PAPER_BG }}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      {strokes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-stone-400 italic">
          (Boş sayfa)
        </div>
      )}
    </div>
  );
}

export function TelephoneBoard({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
  onReturnToLobby,
}: TelephoneBoardProps) {
  const [textInput, setTextInput] = useState('');
  const [localStrokes, setLocalStrokes] = useState<TelephoneStroke[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const revealEndRef = useRef<HTMLDivElement | null>(null);
  const localStrokesRef = useRef<TelephoneStroke[]>([]);
  localStrokesRef.current = localStrokes;
  const redrawRef = useRef<() => void>(() => {});

  const clockOffsetRef = useRef<number>(state.serverNow - Date.now());
  const prevStepKeyRef = useRef<string>('');
  const prevPhaseRef = useRef<string>(state.phase);
  const draftTimerRef = useRef<number | null>(null);

  const assignment = state.assignment;
  const mySubmitted = Boolean(assignment?.mySubmitted);
  const canDraw = state.phase === 'playing' && state.stepKind === 'draw' && !mySubmitted;
  const hideOwnStrokes = Boolean(
    state.options.invisibleInk && state.phase === 'playing' && state.stepKind === 'draw'
  );

  const drawing = useLocalDrawingTools<TelephoneStroke>({
    idPrefix: 'tp',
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

  // Sync server clock offset
  useEffect(() => {
    clockOffsetRef.current = state.serverNow - Date.now();
  }, [state.serverNow]);

  // Countdown clock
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

  // Reset local editor when advancing to a new step or switching practice seat
  const stepKey = `${state.phase}-${state.currentStep}-${state.mySeat ?? 'x'}`;
  useEffect(() => {
    if (stepKey !== prevStepKeyRef.current) {
      prevStepKeyRef.current = stepKey;
      drawing.cancelActiveStroke();
      if (draftTimerRef.current) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
      }
      setTextInput(state.assignment?.myDraftText ?? '');
      const initial = state.assignment?.myDraftStrokes ?? [];
      localStrokesRef.current = initial;
      setLocalStrokes(initial);
      drawing.handleSelectTool('freehand');
    }
  }, [
    stepKey,
    state.assignment?.myDraftText,
    state.assignment?.myDraftStrokes,
    drawing.cancelActiveStroke,
    drawing.handleSelectTool,
  ]);

  // Audio cue on reveal or step transitions
  useEffect(() => {
    if (state.phase !== prevPhaseRef.current) {
      sound.playTurnChime();
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase]);

  // Auto-scroll reveal timeline to latest revealed card
  useEffect(() => {
    if (state.phase === 'reveal') {
      revealEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [state.phase, state.revealAlbumIndex, state.revealEntryIndex]);

  // Render active drawing canvas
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
        renderDrawOperation(ctx, s, cssW, cssH, { dpr });
      }
      if (active) {
        renderDrawOperation(ctx, active, cssW, cssH, { dpr });
        if (drawing.isCurveBendingRef.current === 'bending') {
          drawCurveGuideOverlay(ctx, active, cssW, cssH);
        }
      }
    }
    ctx.restore();
  }, [localStrokes, hideOwnStrokes, drawing.activeStrokeRef, drawing.isCurveBendingRef]);

  redrawRef.current = redrawCanvas;

  useEffect(() => {
    if (state.phase === 'playing' && state.stepKind === 'draw') {
      redrawCanvas();
    }
  }, [state.phase, state.stepKind, redrawCanvas]);

  useEffect(() => {
    const box = canvasBoxRef.current;
    if (!box || state.phase !== 'playing' || state.stepKind !== 'draw') return;
    const observer = new ResizeObserver(() => redrawCanvas());
    observer.observe(box);
    return () => observer.disconnect();
  }, [state.phase, state.stepKind, redrawCanvas]);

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

  const handleTextChange = (val: string) => {
    setTextInput(val);
    if (draftTimerRef.current) window.clearTimeout(draftTimerRef.current);
    draftTimerRef.current = window.setTimeout(() => {
      onAction({ kind: 'save_draft_text', text: val });
    }, 450);
  };

  const pickRandomIdea = () => {
    const idea =
      RANDOM_TELEPHONE_PROMPTS[Math.floor(Math.random() * RANDOM_TELEPHONE_PROMPTS.length)];
    sound.playWoodTap(460, 0.06);
    setTextInput(idea);
    onAction({ kind: 'save_draft_text', text: idea });
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = textInput.trim();
    if (!clean) return;
    if (draftTimerRef.current) {
      window.clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
    sound.playWoodTap(520, 0.08);
    onAction({ kind: 'submit_text', text: clean });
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

  const isUrgentClock =
    state.phaseEndsAt !== null && secondsLeft > 0 && secondsLeft <= 10;

  const stepTitle =
    state.phase === 'reveal'
      ? 'Albüm Sunumu'
      : state.stepKind === 'prompt'
      ? 'Başlangıç Fikri Yaz'
      : state.stepKind === 'draw'
      ? 'Cümleyi Çiz'
      : 'Çizimi Tahmin Et';

  return (
    <div className="w-full max-w-[1160px] mx-auto flex flex-col gap-2.5 mland:gap-1.5 mland:h-full mland:min-h-0">
      {/* Top Status Strip — Fixed height to prevent layout shift */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1 mland:px-2.5 rounded-xl bg-[#1d120c] border border-amber-200/15 shrink-0 min-h-[48px] mland:min-h-[34px]">
        <div className="flex items-center gap-2 text-xs mland:text-[11px] font-mono-num text-amber-200/80">
          {state.phase === 'playing' ? (
            <>
              <span className="font-bold text-[#fbf2e4]">
                Adım {state.currentStep + 1}/{state.totalSteps}
              </span>
              <span className="text-amber-200/35">·</span>
              <span className="text-amber-300 font-semibold">{stepTitle}</span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
              <BookOpen className="w-3.5 h-3.5" />
              Albüm Sunumu ({state.revealAlbumIndex + 1}/{state.activeSeats.length})
            </span>
          )}
        </div>

        {/* Center: Practice Seat Indicator or Submitted Progress */}
        <div className="flex items-center gap-2 text-xs mland:text-[11px]">
          {state.phase === 'playing' && (
            <>
              {practiceMode && state.mySeat !== null && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold">
                  Sıra: {seatLabel(state.mySeat)}
                </span>
              )}
              <span className="font-mono-num text-emerald-300/90 font-semibold">
                Hazır: {state.submittedSeats.length}/{state.activeSeats.length}
              </span>
            </>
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
          <span>{state.phaseEndsAt !== null ? `${secondsLeft} sn` : 'Sunum'}</span>
        </div>
      </div>

      {/* SPECTATOR VIEW DURING PRIVATE STEPS */}
      {state.phase === 'playing' && state.mySeat === null && (
        <div className="flex-1 min-h-0 flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-[#1e130c] border border-amber-300/20 rounded-2xl p-6 text-center shadow-2xl space-y-4">
            <div className="w-11 h-11 mx-auto rounded-full bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
              <Eye className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-xl font-bold text-[#fbf2e4]">
                Seyirci Modu · Kulaktan Kulağa
              </h3>
              <p className="text-xs text-amber-200/70">
                Oyuncular gizlice {state.stepKind === 'draw' ? 'çizimlerini' : 'yazılarını'} tamamlıyor.
                Final albüm açıldığında tüm çizimleri ve tahminleri canlı izleyeceksin!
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

      {/* PHASE 1: PROMPT WRITING */}
      {state.phase === 'playing' && state.mySeat !== null && state.stepKind === 'prompt' && (
        <div className="flex-1 min-h-0 flex items-center justify-center p-2 mland:p-1">
          <div className="w-full max-w-xl bg-[#1e130c] border border-amber-200/18 rounded-2xl p-5 sm:p-6 mland:p-3.5 shadow-2xl space-y-4 mland:space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl sm:text-2xl mland:text-base font-bold text-[#fbf2e4]">
                  Komik Bir Sahne veya Cümle Yaz
                </h3>
                <p className="text-xs sm:text-sm mland:text-[11px] text-amber-200/65 mt-0.5">
                  Bir sonraki arkadaşın bunu çizmeye çalışacak!
                </p>
              </div>
              <Pencil className="w-5 h-5 text-amber-400 shrink-0 mt-1" />
            </div>

            {mySubmitted ? (
              <div className="p-4 mland:p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-400/35 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-300">
                    <Check className="w-4 h-4" />
                    Fikrin gönderildi!
                  </span>
                  {!practiceMode && (
                    <button
                      type="button"
                      onClick={handleUnsubmit}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2a1a11] hover:bg-[#3d2618] border border-amber-200/15 text-xs text-amber-100"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Düzenle
                    </button>
                  )}
                </div>
                <div className="text-sm text-[#fbf2e4] italic">
                  &ldquo;{assignment?.myDraftText}&rdquo;
                </div>
                <div className="text-xs text-amber-200/65">
                  Diğer ressamlar yazmayı bitirince çizim aşaması başlayacak...
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitText} className="space-y-3 mland:space-y-2">
                <input
                  type="text"
                  autoFocus
                  maxLength={72}
                  value={textInput}
                  onChange={(e) => handleTextChange(e.target.value)}
                  placeholder="Örn: Çay bardağında yüzen penguen..."
                  className="w-full px-4 py-3 mland:py-2 rounded-xl bg-[#130b07] border border-amber-300/25 text-sm sm:text-base mland:text-xs text-[#fbf2e4] placeholder:text-amber-200/35 focus:outline-none focus:border-amber-400"
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={pickRandomIdea}
                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 mland:py-1.5 rounded-xl bg-[#2c1b11] hover:bg-[#3f2719] border border-amber-200/20 text-xs sm:text-sm mland:text-xs font-semibold text-amber-100 transition-colors"
                  >
                    <Dices className="w-4 h-4 text-amber-400" />
                    Rastgele Fikir
                  </button>
                  <button
                    type="submit"
                    disabled={!textInput.trim()}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 mland:py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 disabled:cursor-not-allowed text-[#180f0a] font-bold text-sm mland:text-xs transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    Gönder
                  </button>
                </div>
              </form>
            )}

            {/* Ready Status Chips */}
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-amber-200/10">
              {state.activeSeats.map((s) => {
                const done = state.submittedSeats.includes(s);
                return (
                  <span
                    key={s}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs mland:text-[11px] font-medium ${
                      done
                        ? 'bg-emerald-950/50 border-emerald-400/35 text-emerald-200'
                        : 'bg-[#140c08] border-amber-200/12 text-amber-200/60'
                    }`}
                  >
                    {done && <Check className="w-3 h-3 text-emerald-400" />}
                    {seatLabel(s)}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PHASE 2: DRAWING THE PROMPT */}
      {state.phase === 'playing' && state.mySeat !== null && state.stepKind === 'draw' && (
        <div className="flex flex-col gap-2 mland:gap-1.5 mland:flex-1 mland:min-h-0">
          {/* Prompt Banner to Draw */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 mland:py-1 mland:px-3 rounded-xl bg-[#27180f] border border-amber-400/35 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Paintbrush className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs text-amber-200/70 shrink-0">Çizeceğin cümle:</span>
              <span className="font-display text-base sm:text-lg mland:text-sm font-bold text-[#fbf2e4] truncate">
                &ldquo;{assignment?.promptToDraw || '...'}&rdquo;
              </span>
            </div>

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
                    className="px-2.5 py-1 rounded-lg bg-[#352014] hover:bg-[#482c1c] border border-amber-200/20 text-xs text-amber-100"
                  >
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
                Çizimi Gönder
              </button>
            )}
          </div>

          {/* Canvas + Palette Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_240px] mland:grid-cols-[minmax(0,1fr)_200px] gap-2 mland:gap-1.5 mland:flex-1 mland:min-h-0">
            {/* Interactive Sketchbook */}
            <div
              ref={canvasBoxRef}
              className={`relative w-full aspect-[800/520] mland:aspect-auto mland:flex-1 mland:min-h-0 rounded-2xl overflow-hidden border-2 shadow-2xl select-none ${
                canDraw ? 'border-amber-400/55' : 'border-emerald-400/40'
              }`}
              style={{ backgroundColor: PAPER_BG }}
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
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1 rounded-full bg-[#1a110b]/92 border border-amber-400/60 text-[11px] font-semibold text-amber-200 shadow-lg">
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
                        Kör çizim aktif! Çizdiklerin tahmin adımında ve final defterinde görünecek.
                      </div>
                    </div>
                  )}
                </>
              )}

              {mySubmitted && (
                <div className="absolute inset-0 bg-[#140c08]/45 flex items-center justify-center p-4">
                  <div className="px-4 py-2.5 rounded-xl bg-[#1d120c]/95 border border-emerald-400/40 text-center space-y-1 shadow-xl">
                    <div className="text-sm font-bold text-emerald-300">Çizimin Gönderildi!</div>
                    <div className="text-xs text-amber-200/75">
                      Diğer ressamlar tamamlayınca sıradaki aşamaya geçilecek ({state.submittedSeats.length}/{state.activeSeats.length})
                    </div>
                  </div>
                </div>
              )}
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

      {/* PHASE 3: GUESSING THE PREVIOUS DRAWING */}
      {state.phase === 'playing' && state.mySeat !== null && state.stepKind === 'guess' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] mland:grid-cols-[minmax(0,1fr)_250px] gap-2.5 mland:gap-2 mland:flex-1 mland:min-h-0">
          <StaticSketchCanvas
            strokes={assignment?.strokesToGuess ?? []}
            className="w-full aspect-[800/520] mland:aspect-auto mland:h-full"
          />

          <div className="rounded-2xl bg-[#1e130c] border border-amber-200/18 p-4 mland:p-3 flex flex-col justify-between gap-3 mland:gap-2">
            <div className="space-y-3 mland:space-y-2">
              <div className="flex items-center gap-2 text-amber-300">
                <Eye className="w-4 h-4 shrink-0" />
                <h3 className="font-display text-lg mland:text-sm font-bold text-[#fbf2e4]">
                  Bu Çizim Ne Anlatıyor?
                </h3>
              </div>

              {mySubmitted ? (
                <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-400/35 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                      <Check className="w-3.5 h-3.5" />
                      Tahminin gönderildi!
                    </span>
                    {!practiceMode && (
                      <button
                        type="button"
                        onClick={handleUnsubmit}
                        className="px-2 py-0.5 rounded bg-[#2a1a11] border border-amber-200/15 text-[11px] text-amber-100"
                      >
                        Düzenle
                      </button>
                    )}
                  </div>
                  <div className="text-sm text-[#fbf2e4] italic">
                    &ldquo;{assignment?.myDraftText}&rdquo;
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitText} className="space-y-2.5 mland:space-y-1.5">
                  <input
                    type="text"
                    autoFocus
                    maxLength={72}
                    value={textInput}
                    onChange={(e) => handleTextChange(e.target.value)}
                    placeholder="Gördüğün sahneyi yaz..."
                    className="w-full px-3.5 py-2.5 mland:py-1.5 rounded-xl bg-[#130b07] border border-amber-300/25 text-sm mland:text-xs text-[#fbf2e4] placeholder:text-amber-200/35 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={!textInput.trim()}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 mland:py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#180f0a] font-bold text-sm mland:text-xs transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    Tahmini Gönder
                  </button>
                </form>
              )}
            </div>

            {/* Ready Status Chips */}
            <div className="pt-2 border-t border-amber-200/10 space-y-1.5">
              <div className="text-[11px] font-semibold text-amber-200/60">
                Hazır Olanlar ({state.submittedSeats.length}/{state.activeSeats.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {state.activeSeats.map((s) => {
                  const done = state.submittedSeats.includes(s);
                  return (
                    <span
                      key={s}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] ${
                        done
                          ? 'bg-emerald-950/50 border-emerald-400/35 text-emerald-200'
                          : 'bg-[#140c08] border-amber-200/10 text-amber-200/55'
                      }`}
                    >
                      {done && <Check className="w-3 h-3 text-emerald-400" />}
                      {seatLabel(s)}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 4: SYNCHRONIZED INTERACTIVE ALBUM REVEAL */}
      {state.phase === 'reveal' && state.revealedAlbums && (() => {
        const activeAlbum = state.revealedAlbums[state.revealAlbumIndex];
        const revealedCount = activeAlbum?.entries.length ?? 0;
        const hasMoreInAlbum = revealedCount < state.totalSteps;
        const hasNextAlbum = state.revealAlbumIndex + 1 < state.revealedAlbums.length;

        return (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5 mland:gap-1.5">
            {/* Album Selector Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto cafe-scroll pb-0.5 shrink-0">
              {state.revealedAlbums.map((alb, idx) => {
                const isSelected = idx === state.revealAlbumIndex;
                const visited = state.maxRevealedByAlbum[idx] !== undefined;
                return (
                  <button
                    key={alb.ownerSeat}
                    type="button"
                    onClick={() => {
                      sound.playWoodTap(420, 0.06);
                      onAction({ kind: 'reveal_select_album', albumIndex: idx });
                    }}
                    className={`px-3 py-1.5 mland:py-1 rounded-xl border text-xs mland:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-amber-500 text-[#180f0a] border-amber-300'
                        : visited
                        ? 'bg-[#2a1a10] text-amber-100 border-amber-300/25 hover:border-amber-300/50'
                        : 'bg-[#160e09] text-amber-200/60 border-amber-200/12 hover:text-amber-100'
                    }`}
                  >
                    {idx + 1}. {seatLabel(alb.ownerSeat)}&apos;in Defteri
                  </button>
                );
              })}
            </div>

            {/* Revealed Story Chain */}
            <div className="flex-1 min-h-[260px] mland:min-h-0 overflow-y-auto cafe-scroll rounded-2xl bg-[#1a110b] border border-amber-200/15 p-3.5 sm:p-5 mland:p-2.5 space-y-3 mland:space-y-2">
              {activeAlbum?.entries.map((entry) => {
                const isFirstPrompt = entry.step === 0;
                const isDraw = entry.kind === 'draw';
                return (
                  <div
                    key={entry.step}
                    className={`rounded-xl border p-3 sm:p-4 mland:p-2.5 ${
                      isDraw
                        ? 'bg-[#23160e] border-amber-200/18'
                        : isFirstPrompt
                        ? 'bg-amber-500/12 border-amber-400/40'
                        : 'bg-emerald-950/35 border-emerald-400/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mland:text-[11px] mb-2 mland:mb-1.5">
                      <span className="font-bold text-amber-300">
                        {entry.step + 1}.{' '}
                        {isFirstPrompt
                          ? `${seatLabel(entry.authorSeat)} yazdı`
                          : isDraw
                          ? `${seatLabel(entry.authorSeat)} çizdi`
                          : `${seatLabel(entry.authorSeat)} tahmin etti`}
                      </span>
                      <span className="text-[10px] text-amber-200/50 uppercase tracking-wider">
                        {isFirstPrompt ? 'Başlangıç' : isDraw ? 'Çizim' : 'Tahmin'}
                      </span>
                    </div>

                    {isDraw ? (
                      <div className="max-w-lg mx-auto">
                        <StaticSketchCanvas
                          strokes={entry.strokes ?? []}
                          className="w-full aspect-[800/520]"
                        />
                      </div>
                    ) : (
                      <div className="font-display text-lg sm:text-xl mland:text-base font-bold text-[#fbf2e4]">
                        &ldquo;{entry.text}&rdquo;
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={revealEndRef} />
            </div>

            {/* Synchronized Presentation Controls + Rematch / Lobby */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1.5 rounded-xl bg-[#1d120c] border border-amber-200/15 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                {hasMoreInAlbum ? (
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
                      Sonraki Adımı Aç ({revealedCount + 1}/{state.totalSteps})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playWoodTap(460, 0.08);
                        onAction({ kind: 'reveal_all_album' });
                      }}
                      className="px-3 py-2 mland:py-1 rounded-xl bg-[#2a1a11] hover:bg-[#3d2618] border border-amber-200/15 text-xs font-semibold text-amber-100"
                    >
                      Defteri Tam Aç
                    </button>
                  </>
                ) : hasNextAlbum ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playTurnChime();
                      onAction({ kind: 'reveal_next' });
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 mland:py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-xs sm:text-sm mland:text-xs transition-colors"
                  >
                    Sonraki Deftere Geç
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-emerald-300">
                    Tüm defterler açıldı!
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
