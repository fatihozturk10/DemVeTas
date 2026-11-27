import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  Coins,
  Eraser,
  EyeOff,
  Gavel,
  Megaphone,
  Paintbrush,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  TrendingUp,
  Undo2,
  X,
} from 'lucide-react';
import {
  APPRAISAL_TIER_LABELS,
  ARTIST_HYPE_LINES,
  type AppraisalTier,
  type ArtAuctionClientState,
  type AuctionStroke,
} from '../../shared/artAuction';
import { sound } from '../../game/sound';

interface ArtAuctionBoardProps {
  state: ArtAuctionClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
}

const PAPER_BG = '#fffdf8';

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

function renderStroke(
  ctx: CanvasRenderingContext2D,
  stroke: AuctionStroke,
  w: number,
  h: number
) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  const lineWidth = Math.max(1.5, (stroke.size / 1000) * w);
  const strokeStyle = stroke.eraser ? PAPER_BG : stroke.color;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = strokeStyle;
  ctx.fillStyle = strokeStyle;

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

function ArtworkDisplayCanvas({
  strokes,
  className = '',
}: {
  strokes: AuctionStroke[];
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

    if (strokes.length === 0) {
      ctx.fillStyle = 'rgba(120, 92, 62, 0.42)';
      ctx.font = `600 ${Math.max(11, Math.floor(cssW * 0.032))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Minimalist Boş Tuval', cssW / 2, cssH / 2);
    } else {
      for (const s of strokes) {
        renderStroke(ctx, s, cssW, cssH);
      }
    }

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
      className={`relative w-full h-full overflow-hidden ${className}`}
      style={{ backgroundColor: PAPER_BG }}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}

function tierToneClass(tier: AppraisalTier | null): string {
  switch (tier) {
    case 'masterpiece':
      return 'text-amber-300';
    case 'rare':
      return 'text-emerald-300';
    case 'notable':
      return 'text-sky-300';
    case 'modest':
      return 'text-amber-100/80';
    case 'fake':
      return 'text-red-300';
    default:
      return 'text-amber-200';
  }
}

export function ArtAuctionBoard({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
  onReturnToLobby,
}: ArtAuctionBoardProps) {
  const [localStrokes, setLocalStrokes] = useState<AuctionStroke[]>([]);
  const [titleInput, setTitleInput] = useState('');
  const [pitchInput, setPitchInput] = useState('');
  const [brushColor, setBrushColor] = useState('#1c1917');
  const [brushSize, setBrushSize] = useState(9);
  const [eraserMode, setEraserMode] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [practiceBidderSeat, setPracticeBidderSeat] = useState<number>(state.activeSeats[0] ?? 0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const activeStrokeRef = useRef<AuctionStroke | null>(null);
  const bidLogRef = useRef<HTMLDivElement | null>(null);

  const clockOffsetRef = useRef<number>(state.serverNow - Date.now());
  const prevDrawKeyRef = useRef<string>('');
  const prevPhaseRef = useRef<string>(state.phase);
  const prevBidCountRef = useRef<number>(state.bidLog.length);

  const seatLabel = useCallback(
    (seat: number) => {
      const name = seatNames[seat];
      if (name) return name;
      if (practiceMode) {
        return seat === 0 ? 'Sen (1)' : `Koleksiyoncu ${seat + 1}`;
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

  // Reset local drawing draft whenever seat or phase switches
  const drawKey = `${state.phase}-${state.mySeat ?? 'x'}`;
  useEffect(() => {
    if (drawKey !== prevDrawKeyRef.current) {
      prevDrawKeyRef.current = drawKey;
      activeStrokeRef.current = null;
      const draft = state.drawingAssignment?.draft;
      setLocalStrokes(draft?.strokes ?? []);
      setTitleInput(draft?.title ?? '');
      setPitchInput(draft?.pitch ?? '');
      setEraserMode(false);
    }
  }, [drawKey, state.drawingAssignment?.draft]);

  // Keep practice bidder on an eligible seat when lot changes
  useEffect(() => {
    if (!practiceMode || state.phase !== 'bidding' || !state.currentArtwork) return;
    const lot = state.currentArtwork;
    const isEligible = (s: number) =>
      (state.activeSeats.length < 3 || s !== lot.artistSeat) &&
      !state.passedSeats.includes(s);
    if (!isEligible(practiceBidderSeat) || practiceBidderSeat === state.highestBidderSeat) {
      const next = state.activeSeats.find(
        (s) => isEligible(s) && s !== state.highestBidderSeat
      );
      if (next !== undefined) {
        setPracticeBidderSeat(next);
      }
    }
  }, [
    practiceMode,
    state.phase,
    state.currentLotIndex,
    state.currentArtwork,
    state.activeSeats,
    state.passedSeats,
    state.highestBidderSeat,
    practiceBidderSeat,
  ]);

  // Phase & bid audio cues
  useEffect(() => {
    if (state.phase !== prevPhaseRef.current) {
      if (state.phase === 'lot_result') {
        sound.playGavel();
      } else if (state.phase === 'match_finished') {
        sound.playVictory();
      } else {
        sound.playTurnChime();
      }
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase]);

  useEffect(() => {
    if (state.bidLog.length > prevBidCountRef.current) {
      const last = state.bidLog[state.bidLog.length - 1];
      if (last?.kind === 'bid') {
        sound.playBidDing();
      } else if (last?.kind === 'hype') {
        sound.playWoodTap(520, 0.08);
      }
    }
    prevBidCountRef.current = state.bidLog.length;
    if (bidLogRef.current) {
      bidLogRef.current.scrollTop = bidLogRef.current.scrollHeight;
    }
  }, [state.bidLog]);

  const assignment = state.drawingAssignment;
  const mySubmitted = Boolean(assignment?.mySubmitted);
  const canDraw = state.phase === 'drawing' && !mySubmitted;
  const hideOwnStrokes = Boolean(state.options.invisibleInk && state.phase === 'drawing');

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

    if (hideOwnStrokes) {
      const active = activeStrokeRef.current;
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
        renderStroke(ctx, s, cssW, cssH);
      }
      if (activeStrokeRef.current) {
        renderStroke(ctx, activeStrokeRef.current, cssW, cssH);
      }
    }

    ctx.restore();
  }, [localStrokes, hideOwnStrokes]);

  useEffect(() => {
    if (state.phase === 'drawing') {
      redrawCanvas();
    }
  }, [state.phase, redrawCanvas]);

  useEffect(() => {
    const box = canvasBoxRef.current;
    if (!box || state.phase !== 'drawing') return;
    const obs = new ResizeObserver(() => redrawCanvas());
    obs.observe(box);
    return () => obs.disconnect();
  }, [state.phase, redrawCanvas]);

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
    activeStrokeRef.current = {
      id: `aa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      color: brushColor,
      size: eraserMode ? Math.max(14, brushSize * 1.8) : brushSize,
      eraser: eraserMode,
      points: [pt],
    };
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!active || !canDraw) return;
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
    const nextStrokes = [...localStrokes, active].slice(-140);
    setLocalStrokes(nextStrokes);
    onAction({
      kind: 'save_draft',
      title: titleInput,
      pitch: pitchInput,
      strokes: nextStrokes,
    });
  };

  const handleUndo = () => {
    if (!canDraw || localStrokes.length === 0) return;
    const next = localStrokes.slice(0, -1);
    setLocalStrokes(next);
    sound.playWoodTap(300, 0.06);
    onAction({ kind: 'save_draft', title: titleInput, pitch: pitchInput, strokes: next });
  };

  const handleClear = () => {
    if (!canDraw || localStrokes.length === 0) return;
    setLocalStrokes([]);
    sound.playWoodTap(240, 0.07);
    onAction({ kind: 'save_draft', title: titleInput, pitch: pitchInput, strokes: [] });
  };

  const handleSubmitArtwork = () => {
    sound.playWoodTap(520, 0.08);
    onAction({
      kind: 'submit_artwork',
      title: titleInput,
      pitch: pitchInput,
      strokes: localStrokes,
    });
  };

  const handleUnsubmit = () => {
    sound.playWoodTap(340, 0.07);
    onAction({ kind: 'unsubmit' });
  };

  const actingSeat = practiceMode ? practiceBidderSeat : state.mySeat;
  const actingWallet = actingSeat !== null ? state.wallets[actingSeat] ?? 0 : 0;
  const myCash = state.mySeat !== null ? state.wallets[state.mySeat] ?? 0 : 0;

  const isUrgentClock =
    state.phaseEndsAt !== null && secondsLeft > 0 && secondsLeft <= 7;

  // Special Awards for Grand Finale
  const awards = useMemo(() => {
    if (state.phase !== 'match_finished') return null;
    const sold = state.artworks.filter(
      (a) => a.soldToSeat !== null && a.revealedAppraisal !== null
    );
    if (sold.length === 0) return null;

    const mostExpensive = [...sold].sort((a, b) => b.salePrice - a.salePrice)[0];
    const bestDeal = [...sold].sort(
      (a, b) =>
        (b.revealedAppraisal ?? 0) - b.salePrice - ((a.revealedAppraisal ?? 0) - a.salePrice)
    )[0];
    const worstOverpay = [...sold].sort(
      (a, b) =>
        (a.revealedAppraisal ?? 0) - a.salePrice - ((b.revealedAppraisal ?? 0) - b.salePrice)
    )[0];

    return {
      mostExpensive,
      bestDeal:
        bestDeal && (bestDeal.revealedAppraisal ?? 0) - bestDeal.salePrice > 0
          ? bestDeal
          : null,
      worstOverpay:
        worstOverpay && (worstOverpay.revealedAppraisal ?? 0) - worstOverpay.salePrice < 0
          ? worstOverpay
          : null,
    };
  }, [state.phase, state.artworks]);

  return (
    <div className="w-full max-w-[1180px] mx-auto flex flex-col gap-2.5 mland:gap-1.5 mland:h-full mland:min-h-0">
      {/* Top Status Strip — Clean, single-row, tabular numerals */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1 mland:px-2.5 rounded-xl bg-[#1d120c] border border-amber-200/15 shrink-0 min-h-[48px] mland:min-h-[34px]">
        <div className="flex items-center gap-2 text-xs mland:text-[11px] text-amber-200/80 min-w-0">
          <Gavel className="w-4 h-4 text-amber-400 shrink-0" />
          {state.phase === 'drawing' ? (
            <>
              <span className="font-bold text-[#fbf2e4] whitespace-nowrap">Atölye Aşaması</span>
              <span className="text-amber-200/35">·</span>
              <span className="text-amber-300 font-semibold truncate">
                Konu: {assignment?.prompt ?? 'Serbest Eser'}
              </span>
            </>
          ) : state.phase === 'bidding' || state.phase === 'lot_result' ? (
            <>
              <span className="font-bold text-[#fbf2e4] whitespace-nowrap">
                Sanat Müzayedesi
              </span>
              <span className="text-amber-200/35">·</span>
              <span className="font-mono-num tabular-nums text-amber-300 font-bold whitespace-nowrap">
                Eser {state.currentLotIndex + 1}/{state.totalLots}
              </span>
            </>
          ) : (
            <span className="font-bold text-amber-300 whitespace-nowrap">
              Büyük Galeri Finali
            </span>
          )}
        </div>

        {/* Center Info */}
        <div className="flex items-center gap-3 text-xs mland:text-[11px]">
          {state.phase === 'drawing' && (
            <>
              {practiceMode && state.mySeat !== null && (
                <span className="text-amber-200 font-semibold">
                  {seatLabel(state.mySeat)}
                </span>
              )}
              <span className="font-mono-num tabular-nums text-emerald-300 font-semibold">
                Hazır: {state.submittedSeats.length}/{state.activeSeats.length}
              </span>
            </>
          )}
          {(state.phase === 'bidding' || state.phase === 'lot_result') && (
            <span className="inline-flex items-center gap-1 font-mono-num tabular-nums font-bold text-amber-300">
              <Coins className="w-3.5 h-3.5" />
              {practiceMode && actingSeat !== null
                ? `${seatLabel(actingSeat)}: ${actingWallet.toLocaleString('tr-TR')} Altın`
                : `Bütçen: ${myCash.toLocaleString('tr-TR')} Altın`}
            </span>
          )}
        </div>

        {/* Right: Countdown Timer */}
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
          <span>{state.phaseEndsAt !== null ? `${secondsLeft} sn` : 'Final'}</span>
        </div>
      </div>

      {/* PHASE 1: DRAWING STUDIO */}
      {state.phase === 'drawing' && (
        <div className="flex flex-col gap-2 mland:gap-1.5 mland:flex-1 mland:min-h-0">
          {/* Prompt, Title & Pitch Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1 rounded-xl bg-[#26170f] border border-amber-400/25 shrink-0">
            <div className="flex flex-1 min-w-[220px] flex-wrap items-center gap-2">
              <input
                type="text"
                maxLength={36}
                disabled={!canDraw}
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                onBlur={() =>
                  onAction({
                    kind: 'save_draft',
                    title: titleInput,
                    pitch: pitchInput,
                    strokes: localStrokes,
                  })
                }
                placeholder={`Tablo adı (boşsa: ${assignment?.prompt ?? 'Eserim'})`}
                className="flex-1 min-w-[150px] px-2.5 py-1.5 mland:py-1 rounded-lg bg-[#140c08] border border-amber-200/15 text-xs text-[#fbf2e4] placeholder:text-amber-200/40 focus:outline-none focus:border-amber-400"
              />
              <input
                type="text"
                maxLength={72}
                disabled={!canDraw}
                value={pitchInput}
                onChange={(e) => setPitchInput(e.target.value)}
                onBlur={() =>
                  onAction({
                    kind: 'save_draft',
                    title: titleInput,
                    pitch: pitchInput,
                    strokes: localStrokes,
                  })
                }
                placeholder="Müzayede iddian (ör: Bu tablo 1.500 altın eder!)"
                className="flex-[1.3] min-w-[170px] px-2.5 py-1.5 mland:py-1 rounded-lg bg-[#140c08] border border-amber-200/15 text-xs text-[#fbf2e4] placeholder:text-amber-200/40 focus:outline-none focus:border-amber-400"
              />
            </div>

            {mySubmitted ? (
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                  <Check className="w-3.5 h-3.5" />
                  Çerçevelendi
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
                onClick={handleSubmitArtwork}
                className="flex items-center gap-1.5 px-3.5 py-1.5 mland:py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors shrink-0 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                Sergiye Gönder
              </button>
            )}
          </div>

          {/* Sketch Canvas + Palette */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_220px] mland:grid-cols-[minmax(0,1fr)_185px] gap-2 mland:gap-1.5 mland:flex-1 mland:min-h-0">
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
                  {localStrokes.length === 0 && !activeStrokeRef.current && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                      <div className="px-4 py-2 rounded-xl bg-violet-950/80 border border-violet-400/40 text-violet-100 text-xs font-medium text-center shadow">
                        Kör çizim aktif! Tablon müzayede salonunda ilk kez görünecek.
                      </div>
                    </div>
                  )}
                </>
              )}

              {mySubmitted && (
                <div className="absolute inset-0 bg-[#140c08]/50 flex items-center justify-center p-4">
                  <div className="px-4 py-3 rounded-xl bg-[#1d120c]/95 border border-emerald-400/40 text-center space-y-1 shadow-xl">
                    <div className="text-sm font-bold text-emerald-300">Eserin Hazır!</div>
                    <div className="text-xs text-amber-200/75">
                      Diğer ressamlar tamamlayınca müzayede başlayacak ({state.submittedSeats.length}/{state.activeSeats.length})
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Tool Sidebar */}
            <div className="rounded-xl bg-[#1d120c] border border-amber-200/15 p-2.5 mland:p-2 flex flex-col justify-between gap-2 mland:overflow-y-auto cafe-scroll">
              <div className="space-y-2.5 mland:space-y-1.5">
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-amber-200/65">Renkler</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {PALETTE.map((p) => {
                      const active = !eraserMode && brushColor === p.color;
                      return (
                        <button
                          key={p.color}
                          type="button"
                          disabled={!canDraw}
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
                  <div className="text-[11px] font-semibold text-amber-200/65">Kalem Boyutu</div>
                  <div className="grid grid-cols-3 gap-1">
                    {BRUSH_SIZES.map((b) => (
                      <button
                        key={b.size}
                        type="button"
                        disabled={!canDraw}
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
                    disabled={!canDraw}
                    onClick={() => setEraserMode((v) => !v)}
                    title="Silgi"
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
                    disabled={!canDraw || localStrokes.length === 0}
                    onClick={handleUndo}
                    title="Geri Al"
                    className="py-2 mland:py-1 rounded-lg border bg-[#140c08] border-amber-200/15 text-amber-100 hover:bg-[#2a1a10] disabled:opacity-40 flex items-center justify-center"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canDraw || localStrokes.length === 0}
                    onClick={handleClear}
                    title="Temizle"
                    className="py-2 mland:py-1 rounded-lg border bg-[#140c08] border-amber-200/15 text-red-200 hover:bg-red-950/50 disabled:opacity-40 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-amber-200/10 space-y-1">
                <div className="text-[10px] font-semibold text-amber-200/55">
                  Ressamlar ({state.submittedSeats.length}/{state.activeSeats.length})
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

      {/* PHASE 2 & 3: LIVE AUCTION HALL & LOT RESULT */}
      {(state.phase === 'bidding' || state.phase === 'lot_result') &&
        state.currentArtwork &&
        (() => {
          const lot = state.currentArtwork;
          const isArtist = actingSeat === lot.artistSeat;
          const artistLocked = state.activeSeats.length >= 3 && isArtist;
          const hasPassed = actingSeat !== null && state.passedSeats.includes(actingSeat);
          const isLeading = actingSeat !== null && state.highestBidderSeat === actingSeat;
          const canBidNow =
            state.phase === 'bidding' &&
            actingSeat !== null &&
            !artistLocked &&
            !hasPassed &&
            !isLeading;
          const canPassNow =
            state.phase === 'bidding' &&
            actingSeat !== null &&
            !artistLocked &&
            !hasPassed &&
            !isLeading;

          const tipMatchesCurrent =
            state.myInsiderTip && state.myInsiderTip.lotIndex === state.currentLotIndex;

          const netDelta =
            lot.resolved && lot.soldToSeat !== null && lot.revealedAppraisal !== null
              ? lot.revealedAppraisal - lot.salePrice
              : null;

          return (
            <div className="flex-1 min-h-0 flex flex-col gap-2 mland:gap-1.5">
              {/* Main Split: Framed Artwork Easel + Auction Podium */}
              <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] mland:grid-cols-[minmax(0,1fr)_270px] gap-2.5 mland:gap-2">
                {/* LEFT: Antique Gilded Frame & Gallery Plaque */}
                <div className="flex flex-col gap-2 mland:gap-1 min-h-0">
                  <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-gradient-to-b from-[#3b2514] to-[#23140b] p-2.5 sm:p-3.5 mland:p-2 border-2 border-amber-400/45 shadow-2xl">
                    {/* Inner Brass Bezel + Canvas */}
                    <div className="flex-1 min-h-[210px] mland:min-h-0 aspect-[16/10] mland:aspect-auto w-full rounded-xl overflow-hidden border-[3px] border-amber-300/65 shadow-inner">
                      <ArtworkDisplayCanvas strokes={lot.strokes} />
                    </div>

                    {/* Museum Brass Nameplate */}
                    <div className="mt-2 mland:mt-1.5 flex flex-wrap items-baseline justify-between gap-2 px-1">
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-[11px] font-mono-num text-amber-300/75 shrink-0">
                            Lot #{lot.lotNumber}
                          </span>
                          <h3 className="font-display text-base sm:text-lg mland:text-sm font-bold text-[#fbf2e4] truncate">
                            {lot.title}
                          </h3>
                        </div>
                        {lot.pitch && (
                          <p className="text-xs mland:text-[11px] italic text-amber-200/80 truncate mt-0.5">
                            “{lot.pitch}”
                          </p>
                        )}
                      </div>
                      <div className="text-xs mland:text-[11px] text-amber-200/70 whitespace-nowrap shrink-0">
                        Ressam: <strong className="text-[#fbf2e4]">{seatLabel(lot.artistSeat)}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Private Insider Tip Bar */}
                  {state.myInsiderTip && state.phase === 'bidding' && (
                    <div
                      className={`flex items-center gap-2 px-3 py-2 mland:py-1 rounded-xl border text-xs mland:text-[11px] shrink-0 ${
                        tipMatchesCurrent
                          ? 'bg-emerald-950/55 border-emerald-400/45 text-emerald-100'
                          : 'bg-[#1a100a] border-amber-200/12 text-amber-200/70'
                      }`}
                    >
                      <Search
                        className={`w-3.5 h-3.5 shrink-0 ${
                          tipMatchesCurrent ? 'text-emerald-300' : 'text-amber-400/70'
                        }`}
                      />
                      {tipMatchesCurrent ? (
                        <span className="font-semibold">
                          Gizli Eksper İpucun (Bu Tablo): {state.myInsiderTip.hintText}
                        </span>
                      ) : (
                        <span className="truncate">
                          Gizli Eksper Notun Lot #{state.myInsiderTip.lotIndex + 1} (“{state.myInsiderTip.artworkTitle}”) için hazır.
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* RIGHT: Bidding Podium OR Hammer Result */}
                <div className="rounded-2xl bg-[#1d120c] border border-amber-200/15 p-3.5 mland:p-2.5 flex flex-col justify-between gap-2.5 mland:gap-1.5 min-h-0">
                  {state.phase === 'bidding' ? (
                    <>
                      {/* Current Bid Display */}
                      <div className="p-3 mland:p-2 rounded-xl bg-[#140c08] border border-amber-300/20 text-center space-y-0.5 shrink-0">
                        <div className="text-[11px] text-amber-200/60">
                          {state.highestBidderSeat !== null
                            ? 'En Yüksek Teklif'
                            : 'Açılış Bekleniyor'}
                        </div>
                        <div className="font-mono-num tabular-nums text-2xl sm:text-3xl mland:text-xl font-black text-amber-300">
                          {state.currentBid > 0
                            ? `${state.currentBid.toLocaleString('tr-TR')} Altın`
                            : '0 Altın'}
                        </div>
                        <div className="text-xs mland:text-[11px] text-amber-100/80">
                          {state.highestBidderSeat !== null ? (
                            <>
                              Önde:{' '}
                              <strong className="text-emerald-300">
                                {seatLabel(state.highestBidderSeat)}
                              </strong>
                            </>
                          ) : (
                            'İlk teklif 50 Altın ile açılır'
                          )}
                        </div>
                      </div>

                      {/* Practice Seat Selector */}
                      {practiceMode && (
                        <div className="flex flex-wrap items-center gap-1 shrink-0">
                          <span className="text-[10px] text-amber-200/55 mr-1">Teklifçi:</span>
                          {state.activeSeats.map((s) => {
                            const disabled =
                              state.activeSeats.length >= 3 && s === lot.artistSeat;
                            return (
                              <button
                                key={s}
                                type="button"
                                disabled={disabled}
                                onClick={() => setPracticeBidderSeat(s)}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                  practiceBidderSeat === s
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#2a1a10] text-amber-100/75 hover:bg-[#3d2618]'
                                } disabled:opacity-35`}
                              >
                                {seatLabel(s)}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Live Bid / Hype Log */}
                      <div
                        ref={bidLogRef}
                        className="flex-1 min-h-[84px] max-h-[165px] mland:min-h-[48px] overflow-y-auto cafe-scroll space-y-1 pr-1"
                      >
                        {state.bidLog.length === 0 ? (
                          <div className="h-full flex items-center justify-center text-xs text-amber-200/45 text-center px-2">
                            Müzayede başladı! Teklif vererek eseri kapmaya çalış.
                          </div>
                        ) : (
                          state.bidLog.map((entry) => (
                            <div
                              key={entry.id}
                              className="text-xs mland:text-[11px] leading-snug px-2 py-1 rounded-lg bg-[#150d08]"
                            >
                              {entry.kind === 'bid' && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#fbf2e4] truncate">
                                    {seatLabel(entry.seat)}
                                  </span>
                                  <span className="font-mono-num tabular-nums font-bold text-amber-300 shrink-0">
                                    {entry.amount?.toLocaleString('tr-TR')} Altın
                                  </span>
                                </div>
                              )}
                              {entry.kind === 'pass' && (
                                <span className="text-amber-200/50">
                                  {seatLabel(entry.seat)} bu eserden pas geçti.
                                </span>
                              )}
                              {entry.kind === 'hype' && (
                                <div className="text-amber-200 italic">
                                  <span className="not-italic font-semibold text-amber-400">
                                    {seatLabel(entry.seat)}:
                                  </span>{' '}
                                  “{entry.text}”
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      {/* Controls: Bidder OR Artist Hype */}
                      <div className="space-y-2 mland:space-y-1.5 shrink-0">
                        {artistLocked && !practiceMode ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-amber-200/75 font-semibold">
                              <Megaphone className="w-3.5 h-3.5 text-amber-400" />
                              Bu senin eserin · Satıştan %50 pay alırsın!
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              {ARTIST_HYPE_LINES.map((line, idx) => (
                                <button
                                  key={line}
                                  type="button"
                                  onClick={() =>
                                    onAction({ kind: 'artist_hype', lineIndex: idx })
                                  }
                                  className="px-2 py-1.5 rounded-lg bg-[#2a1a10] hover:bg-[#3e2718] border border-amber-200/15 text-[11px] text-amber-100 text-left leading-tight transition-colors"
                                >
                                  “{line}”
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-3 gap-1.5">
                              {([50, 100, 200] as const).map((inc) => {
                                const nextVal = state.currentBid + inc;
                                const cantAfford = nextVal > actingWallet;
                                return (
                                  <button
                                    key={inc}
                                    type="button"
                                    disabled={!canBidNow || cantAfford}
                                    onClick={() =>
                                      onAction({
                                        kind: 'place_bid',
                                        increment: inc,
                                        ...(practiceMode ? { asSeat: actingSeat } : {}),
                                      })
                                    }
                                    className="flex flex-col items-center justify-center py-2 mland:py-1 px-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-[#2a1a10] disabled:text-amber-200/35 text-[#180f0a] font-bold transition-colors"
                                  >
                                    <span className="text-xs mland:text-[11px] leading-none">
                                      +{inc}
                                    </span>
                                    <span className="font-mono-num tabular-nums text-[11px] mland:text-[10px] opacity-85 mt-0.5">
                                      {nextVal.toLocaleString('tr-TR')}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={!canPassNow}
                                onClick={() =>
                                  onAction({
                                    kind: 'pass_lot',
                                    ...(practiceMode ? { asSeat: actingSeat } : {}),
                                  })
                                }
                                className="flex-1 flex items-center justify-center gap-1.5 py-2 mland:py-1 px-3 rounded-xl bg-[#2a1a11] hover:bg-[#3c2418] disabled:opacity-40 border border-amber-200/15 text-xs font-semibold text-amber-100 whitespace-nowrap transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                                {isLeading
                                  ? 'Öndesin!'
                                  : hasPassed
                                  ? 'Pas Geçildi'
                                  : 'Pas Geç'}
                              </button>
                              {practiceMode && (
                                <button
                                  type="button"
                                  onClick={() => onAction({ kind: 'force_hammer' })}
                                  className="px-3 py-2 mland:py-1 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs whitespace-nowrap"
                                >
                                  Çekici Vur
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </>
                  ) : (
                    /* LOT RESULT CARD */
                    <div className="flex-1 flex flex-col justify-between gap-3 mland:gap-1.5">
                      <div className="space-y-2.5 mland:space-y-1.5">
                        <div className="text-center p-3 mland:p-2 rounded-xl bg-[#140c08] border border-amber-400/35 space-y-1">
                          <div className="inline-flex items-center gap-1.5 text-amber-300 font-display text-lg mland:text-sm font-black tracking-wide">
                            <Gavel className="w-4 h-4" />
                            {lot.soldToSeat !== null ? 'SATILDI!' : 'ELDE KALDI!'}
                          </div>
                          {lot.soldToSeat !== null ? (
                            <div className="text-xs mland:text-[11px] text-[#fbf2e4]">
                              <strong>{seatLabel(lot.soldToSeat)}</strong> ·{' '}
                              <span className="font-mono-num tabular-nums font-bold text-amber-300">
                                {lot.salePrice.toLocaleString('tr-TR')} Altın
                              </span>
                            </div>
                          ) : (
                            <div className="text-xs text-amber-200/60">
                              Kimse teklif vermedi.
                            </div>
                          )}
                          {lot.artistRoyalty > 0 && (
                            <div className="text-[11px] text-emerald-300/90">
                              Ressam payı ({seatLabel(lot.artistSeat)}): +
                              {lot.artistRoyalty.toLocaleString('tr-TR')} Altın
                            </div>
                          )}
                        </div>

                        {/* Secret Appraisal Reveal */}
                        <div className="p-3 mland:p-2 rounded-xl bg-[#27180f] border border-amber-200/15 space-y-1.5 text-center">
                          <div className="text-[11px] text-amber-200/65">
                            Gerçek Eksper Değeri
                          </div>
                          <div className="font-mono-num tabular-nums text-2xl mland:text-lg font-black text-[#fbf2e4]">
                            {(lot.revealedAppraisal ?? 0).toLocaleString('tr-TR')} Altın
                          </div>
                          <div
                            className={`text-xs font-bold ${tierToneClass(lot.revealedTier)}`}
                          >
                            {lot.revealedTier
                              ? APPRAISAL_TIER_LABELS[lot.revealedTier]
                              : ''}
                          </div>

                          {netDelta !== null && (
                            <div
                              className={`inline-flex items-center gap-1 pt-1 text-xs font-bold font-mono-num tabular-nums ${
                                netDelta >= 0 ? 'text-emerald-300' : 'text-red-300'
                              }`}
                            >
                              {netDelta >= 0 ? (
                                <TrendingUp className="w-3.5 h-3.5" />
                              ) : (
                                <TrendingDown className="w-3.5 h-3.5" />
                              )}
                              {netDelta >= 0
                                ? `+${netDelta.toLocaleString('tr-TR')} Altın Kâr!`
                                : `${netDelta.toLocaleString('tr-TR')} Altın Zarar!`}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          sound.playWoodTap(460, 0.08);
                          onAction({ kind: 'next_lot' });
                        }}
                        className="w-full flex items-center justify-center gap-1.5 py-2.5 mland:py-1.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-xs sm:text-sm transition-colors whitespace-nowrap"
                      >
                        {state.currentLotIndex + 1 < state.totalLots
                          ? 'Sonraki Esere Geç'
                          : 'Final Sonuçlarını Gör'}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Wallets & Standing Strip */}
              <div className="flex items-center gap-2 overflow-x-auto cafe-scroll px-3 py-2 mland:py-1 rounded-xl bg-[#1d120c] border border-amber-200/15 shrink-0">
                {state.activeSeats.map((s) => {
                  const cash = state.wallets[s] ?? 0;
                  const ownedCount = state.artworks.filter(
                    (a) => a.resolved && a.soldToSeat === s
                  ).length;
                  const leading = state.phase === 'bidding' && state.highestBidderSeat === s;
                  const passed = state.phase === 'bidding' && state.passedSeats.includes(s);
                  const isLotArtist = lot.artistSeat === s;

                  return (
                    <div
                      key={s}
                      className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs mland:text-[11px] whitespace-nowrap shrink-0 ${
                        leading
                          ? 'bg-amber-500/20 border-amber-400/60 text-[#fbf2e4]'
                          : passed
                          ? 'bg-[#140c08] border-amber-200/8 text-amber-200/40'
                          : 'bg-[#150d08] border-amber-200/12 text-amber-100'
                      }`}
                    >
                      <span className="font-semibold">
                        {seatLabel(s)}
                        {isLotArtist ? ' (Ressam)' : ''}
                      </span>
                      <span className="text-amber-200/35">·</span>
                      <span className="font-mono-num tabular-nums font-bold text-amber-300">
                        {cash.toLocaleString('tr-TR')} Altın
                      </span>
                      <span className="text-amber-200/35">·</span>
                      <span className="font-mono-num tabular-nums text-amber-200/70">
                        {ownedCount} eser
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

      {/* PHASE 4: GRAND FINALE & GALLERY */}
      {state.phase === 'match_finished' && (
        <div className="flex-1 min-h-0 flex flex-col gap-2.5 mland:gap-1.5 overflow-y-auto cafe-scroll pr-0.5">
          {/* Winner Banner + Net Worth Table */}
          <div className="rounded-2xl bg-[#1d120c] border border-amber-300/25 p-4 mland:p-2.5 space-y-3 mland:space-y-2 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Award className="w-6 h-6 text-amber-400 shrink-0" />
                <div>
                  <h3 className="font-display text-lg sm:text-xl mland:text-sm font-bold text-[#fbf2e4]">
                    {state.standings[0]
                      ? `Baş Koleksiyoncu: ${seatLabel(state.standings[0].seat)}`
                      : 'Müzayede Tamamlandı'}
                  </h3>
                  <div className="text-xs text-amber-200/65">
                    Toplam Servet = Kalan Nakit + Koleksiyon Gerçek Değeri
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

            {/* Standings Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs mland:text-[11px]">
                <thead>
                  <tr className="border-b border-amber-200/12 text-amber-200/55">
                    <th className="py-1.5 pr-2 font-semibold">Sıra</th>
                    <th className="py-1.5 px-2 font-semibold">Koleksiyoncu</th>
                    <th className="py-1.5 px-2 font-semibold text-right">Nakit</th>
                    <th className="py-1.5 px-2 font-semibold text-right">Eser Değeri</th>
                    <th className="py-1.5 px-2 font-semibold text-right">Toplam Servet</th>
                    <th className="py-1.5 pl-2 font-semibold text-right">Kâr / Zarar</th>
                  </tr>
                </thead>
                <tbody>
                  {state.standings.map((row, idx) => (
                    <tr
                      key={row.seat}
                      className={`border-b border-amber-200/8 last:border-b-0 ${
                        idx === 0 ? 'text-[#fbf2e4] font-semibold' : 'text-amber-100/80'
                      }`}
                    >
                      <td className="py-2 mland:py-1 pr-2 font-mono-num tabular-nums text-amber-300 font-bold">
                        #{idx + 1}
                      </td>
                      <td className="py-2 mland:py-1 px-2">
                        {seatLabel(row.seat)}{' '}
                        <span className="text-amber-200/45 font-normal">
                          · {row.collectionCount} eser
                        </span>
                      </td>
                      <td className="py-2 mland:py-1 px-2 text-right font-mono-num tabular-nums">
                        {row.cash.toLocaleString('tr-TR')}
                      </td>
                      <td className="py-2 mland:py-1 px-2 text-right font-mono-num tabular-nums">
                        {row.collectionAppraisal.toLocaleString('tr-TR')}
                      </td>
                      <td className="py-2 mland:py-1 px-2 text-right font-mono-num tabular-nums font-bold text-amber-300">
                        {row.netWorth.toLocaleString('tr-TR')} Altın
                      </td>
                      <td
                        className={`py-2 mland:py-1 pl-2 text-right font-mono-num tabular-nums font-bold ${
                          row.netProfit >= 0 ? 'text-emerald-300' : 'text-red-300'
                        }`}
                      >
                        {row.netProfit >= 0
                          ? `+${row.netProfit.toLocaleString('tr-TR')}`
                          : row.netProfit.toLocaleString('tr-TR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Special Gallery Awards */}
            {awards && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-amber-200/10 text-xs">
                {awards.mostExpensive && (
                  <div className="p-2 rounded-xl bg-[#150d08] border border-amber-200/10">
                    <div className="text-[11px] text-amber-300 font-semibold">
                      En Pahalı Eser
                    </div>
                    <div className="font-bold text-[#fbf2e4] truncate">
                      {awards.mostExpensive.title}
                    </div>
                    <div className="text-[11px] text-amber-200/65 font-mono-num tabular-nums">
                      {awards.mostExpensive.salePrice.toLocaleString('tr-TR')} Altın ·{' '}
                      {seatLabel(awards.mostExpensive.artistSeat)}
                    </div>
                  </div>
                )}
                {awards.bestDeal && (
                  <div className="p-2 rounded-xl bg-[#150d08] border border-emerald-400/20">
                    <div className="text-[11px] text-emerald-300 font-semibold">
                      Yüzyılın Kelepiri
                    </div>
                    <div className="font-bold text-[#fbf2e4] truncate">
                      {awards.bestDeal.title}
                    </div>
                    <div className="text-[11px] text-emerald-200/75 font-mono-num tabular-nums">
                      +
                      {(
                        (awards.bestDeal.revealedAppraisal ?? 0) - awards.bestDeal.salePrice
                      ).toLocaleString('tr-TR')}{' '}
                      Altın kâr · {seatLabel(awards.bestDeal.soldToSeat!)}
                    </div>
                  </div>
                )}
                {awards.worstOverpay && (
                  <div className="p-2 rounded-xl bg-[#150d08] border border-red-400/20">
                    <div className="text-[11px] text-red-300 font-semibold">
                      En Büyük Kazık
                    </div>
                    <div className="font-bold text-[#fbf2e4] truncate">
                      {awards.worstOverpay.title}
                    </div>
                    <div className="text-[11px] text-red-200/75 font-mono-num tabular-nums">
                      {(
                        (awards.worstOverpay.revealedAppraisal ?? 0) -
                        awards.worstOverpay.salePrice
                      ).toLocaleString('tr-TR')}{' '}
                      Altın zarar · {seatLabel(awards.worstOverpay.soldToSeat!)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Complete Exhibition Gallery */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pb-2">
            {state.artworks.map((art) => {
              const profit =
                art.soldToSeat !== null && art.revealedAppraisal !== null
                  ? art.revealedAppraisal - art.salePrice
                  : null;
              return (
                <div
                  key={art.id}
                  className="rounded-xl bg-[#1d120c] border border-amber-200/15 p-2.5 flex flex-col gap-2"
                >
                  <div className="aspect-[16/10] w-full rounded-lg overflow-hidden border border-amber-300/40">
                    <ArtworkDisplayCanvas strokes={art.strokes} />
                  </div>
                  <div className="space-y-0.5 text-xs">
                    <div className="font-bold text-[#fbf2e4] truncate">
                      #{art.lotNumber} {art.title}
                    </div>
                    <div className="text-[11px] text-amber-200/65">
                      Ressam: {seatLabel(art.artistSeat)}
                      {art.soldToSeat !== null
                        ? ` · Alıcı: ${seatLabel(art.soldToSeat)}`
                        : ' · Satılmadı'}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 font-mono-num tabular-nums text-[11px]">
                      <span className="text-amber-300">
                        Satış: {art.salePrice.toLocaleString('tr-TR')}
                      </span>
                      <span className={tierToneClass(art.revealedTier)}>
                        Değer: {(art.revealedAppraisal ?? 0).toLocaleString('tr-TR')}
                      </span>
                      {profit !== null && (
                        <span
                          className={`font-bold ${
                            profit >= 0 ? 'text-emerald-300' : 'text-red-300'
                          }`}
                        >
                          {profit >= 0 ? `+${profit}` : profit}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
