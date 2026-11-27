import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  EyeOff,
  Paintbrush,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Vote,
} from 'lucide-react';
import {
  FAKE_ARTIST_COLOR_NAMES,
  FAKE_ARTIST_SEAT_COLORS,
  type FakeArtistClientState,
  type FakeArtistStroke,
} from '../../shared/fakeArtist';
import { sound } from '../../game/sound';

interface FakeArtistBoardProps {
  state: FakeArtistClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
}

const PAPER_BG = '#fffdf8';

const BRUSH_SIZES: { size: number; label: string; dotClass: string }[] = [
  { size: 6, label: 'İnce', dotClass: 'w-2 h-2' },
  { size: 10, label: 'Orta', dotClass: 'w-3 h-3' },
  { size: 15, label: 'Kalın', dotClass: 'w-3.5 h-3.5' },
];

function renderStroke(
  ctx: CanvasRenderingContext2D,
  stroke: FakeArtistStroke,
  w: number,
  h: number
) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  const lineWidth = Math.max(2, (stroke.size / 1000) * w);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;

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

export function FakeArtistBoard({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
  onReturnToLobby,
}: FakeArtistBoardProps) {
  const [brushSize, setBrushSize] = useState(10);
  const [chatText, setChatText] = useState('');
  const [fakeGuessInput, setFakeGuessInput] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const activeStrokeRef = useRef<FakeArtistStroke | null>(null);
  const pendingPointsRef = useRef<[number, number][]>([]);
  const flushTimerRef = useRef<number | null>(null);
  const submittedTurnIdxRef = useRef<number | null>(null);
  const clockOffsetRef = useRef<number>(state.serverNow - Date.now());
  const prevPhaseRef = useRef<string>(state.phase);
  const prevTurnIdxRef = useRef<number>(state.currentTurnIdx);

  const seatLabel = useCallback(
    (seat: number) => {
      const name = seatNames[seat];
      if (name) return name;
      if (practiceMode) {
        if (seat === 0) return 'Sen (1)';
        return `Ressam ${seat + 1}`;
      }
      return `Oyuncu ${seat + 1}`;
    },
    [seatNames, practiceMode]
  );

  const seatColorName = useCallback(
    (seat: number) => {
      const hex = state.seatColors[seat];
      const idx = FAKE_ARTIST_SEAT_COLORS.indexOf(hex);
      return idx >= 0 ? FAKE_ARTIST_COLOR_NAMES[idx] : 'Kalem';
    },
    [state.seatColors]
  );

  const canDraw =
    state.phase === 'drawing' &&
    (practiceMode || (state.mySeat !== null && state.mySeat === state.currentDrawerSeat));

  const myMarkerColor =
    state.seatColors[state.currentDrawerSeat] ?? '#1c1917';

  // Sync server clock offset whenever a fresh snapshot arrives
  useEffect(() => {
    clockOffsetRef.current = state.serverNow - Date.now();
  }, [state.serverNow]);

  // Countdown timer synced to server phaseEndsAt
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

  // Reset turn submission lock when server advances stroke turn or round
  useEffect(() => {
    if (state.currentTurnIdx !== prevTurnIdxRef.current) {
      submittedTurnIdxRef.current = null;
      activeStrokeRef.current = null;
      pendingPointsRef.current = [];
      if (flushTimerRef.current) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      prevTurnIdxRef.current = state.currentTurnIdx;
    }
  }, [state.currentTurnIdx]);

  // Sound cues on phase transitions
  useEffect(() => {
    if (state.phase !== prevPhaseRef.current) {
      if (
        state.phase === 'voting' ||
        state.phase === 'fake_guess' ||
        state.phase === 'round_summary' ||
        state.phase === 'match_finished'
      ) {
        sound.playTurnChime();
      }
      if (state.phase === 'drawing') {
        setFakeGuessInput('');
        submittedTurnIdxRef.current = null;
      }
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase]);

  // Auto-scroll discussion feed
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [state.chat.length]);

  // Render sketchbook canvas from authoritative strokes + optimistic local stroke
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

    // Subtle sketchbook paper grain line at top edge
    ctx.strokeStyle = 'rgba(180, 150, 110, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0.5);
    ctx.lineTo(cssW, 0.5);
    ctx.stroke();

    const active = activeStrokeRef.current;
    for (const s of state.strokes) {
      if (active && s.id === active.id) continue;
      renderStroke(ctx, s, cssW, cssH);
    }
    if (active) {
      renderStroke(ctx, active, cssW, cssH);
    }

    ctx.restore();
  }, [state.strokes]);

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

  useEffect(() => {
    if (state.phase !== 'drawing') {
      activeStrokeRef.current = null;
      pendingPointsRef.current = [];
      if (flushTimerRef.current) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    }
  }, [state.phase]);

  const flushPendingPoints = useCallback(() => {
    if (flushTimerRef.current) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const active = activeStrokeRef.current;
    const pts = pendingPointsRef.current;
    if (!active || pts.length === 0) return;

    pendingPointsRef.current = [];
    onAction({
      kind: 'stroke_append',
      strokeId: active.id,
      points: pts,
    });
  }, [onAction]);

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
    if (activeStrokeRef.current || submittedTurnIdxRef.current === state.currentTurnIdx) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = getNormalizedPoint(e);
    const strokeId = `fa-${state.round}-${state.currentTurnIdx}-${Date.now().toString(36)}`;
    const newStroke: FakeArtistStroke = {
      id: strokeId,
      seat: state.currentDrawerSeat,
      color: myMarkerColor,
      size: brushSize,
      points: [pt],
    };

    activeStrokeRef.current = newStroke;
    pendingPointsRef.current = [];
    redrawCanvas();

    onAction({
      kind: 'stroke_start',
      strokeId,
      size: brushSize,
      points: [pt],
    });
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
    pendingPointsRef.current.push(pt);
    redrawCanvas();

    if (!flushTimerRef.current) {
      flushTimerRef.current = window.setTimeout(() => {
        flushPendingPoints();
      }, 45);
    }
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!active) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (flushTimerRef.current) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }

    const remaining = pendingPointsRef.current;
    pendingPointsRef.current = [];
    activeStrokeRef.current = null;
    submittedTurnIdxRef.current = state.currentTurnIdx;

    sound.playWoodTap(420, 0.06);
    onAction({
      kind: 'stroke_end',
      strokeId: active.id,
      points: remaining,
    });
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    onAction({ kind: 'chat', text: trimmed });
    setChatText('');
  };

  const handleFakeGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = fakeGuessInput.trim();
    if (!trimmed) return;
    onAction({ kind: 'fake_guess', text: trimmed });
    setFakeGuessInput('');
  };

  const handleVote = (targetSeat: number) => {
    sound.playWoodTap(480, 0.08);
    onAction({ kind: 'vote', targetSeat });
  };

  const canVoteNow =
    state.phase === 'voting' &&
    state.mySeat !== null &&
    state.myVote === null;

  const canFakeGuessNow =
    state.phase === 'fake_guess' &&
    (practiceMode || state.isFakeArtist);

  // Tally revealed votes per target for display in summary / fake_guess
  const voteCounts: Record<number, number> = {};
  if (state.revealedVotes) {
    for (const target of Object.values(state.revealedVotes)) {
      voteCounts[target] = (voteCounts[target] ?? 0) + 1;
    }
  }

  const sortedSeats = [...state.activeSeats].sort(
    (a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0)
  );

  const isUrgentClock =
    state.phaseEndsAt !== null && secondsLeft > 0 && secondsLeft <= 8;

  return (
    <div className="w-full max-w-[1160px] mx-auto flex flex-col gap-2.5 mland:gap-1.5 mland:h-full mland:min-h-0">
      {/* Top Status Strip — Fixed height to avoid vertical layout shift */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1 mland:px-2.5 rounded-xl bg-[#1d120c] border border-amber-200/15 shrink-0 min-h-[48px] mland:min-h-[34px]">
        {/* Left: Round & Stroke Counter */}
        <div className="flex items-center gap-2 text-xs mland:text-[11px] font-mono-num text-amber-200/80">
          <span className="font-bold text-[#fbf2e4]">
            Tur {state.round}/{state.options.totalRounds}
          </span>
          <span className="text-amber-200/35">·</span>
          <span>
            {state.phase === 'drawing'
              ? `Çizgi ${state.strokeRound}/${state.options.strokesPerPlayer}`
              : state.phase === 'voting'
              ? 'Oylama'
              : state.phase === 'fake_guess'
              ? 'Son Tahmin'
              : 'Tur Sonu'}
          </span>
        </div>

        {/* Center: Secret Role / Word Banner */}
        <div className="flex items-center justify-center min-w-0">
          {state.phase === 'round_summary' || state.phase === 'match_finished' ? (
            <div className="flex items-center gap-2 px-3 py-1 mland:py-0.5 rounded-lg bg-[#2a1a10] border border-amber-400/40 text-xs mland:text-[11px]">
              <span className="text-amber-200/65">{state.categoryLabel}:</span>
              <span className="font-display font-bold text-amber-300 tracking-wide">
                {state.secretWord}
              </span>
            </div>
          ) : state.isFakeArtist ? (
            <div className="flex items-center gap-2 px-3 py-1 mland:py-0.5 rounded-lg bg-red-950/75 border border-red-400/45 text-xs mland:text-[11px]">
              <EyeOff className="w-3.5 h-3.5 text-red-300 shrink-0" />
              <span className="font-bold text-red-200">SAHTE RESSAM</span>
              <span className="text-red-200/50">·</span>
              <span className="text-amber-200/90 truncate">
                Kategori: <strong className="text-[#fbf2e4]">{state.categoryLabel}</strong>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1 mland:py-0.5 rounded-lg bg-emerald-950/55 border border-emerald-400/35 text-xs mland:text-[11px]">
              <span className="text-emerald-200/75 hidden sm:inline">
                {state.categoryLabel}:
              </span>
              <span className="font-display font-bold text-emerald-200 tracking-wide text-sm mland:text-xs">
                {state.secretWord ?? '···'}
              </span>
            </div>
          )}
        </div>

        {/* Right: Authoritative Countdown Timer */}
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
          <span>{state.phaseEndsAt !== null ? `${secondsLeft} sn` : '—'}</span>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_295px] mland:grid-cols-[minmax(0,1fr)_235px] gap-2.5 mland:gap-2 mland:flex-1 mland:min-h-0">
        {/* Left Column: Sketchbook Canvas + Active Turn Bar */}
        <div className="flex flex-col gap-2 mland:gap-1.5 min-w-0 mland:min-h-0">
          {/* Active Turn & Marker Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mland:py-1 mland:px-2.5 rounded-xl bg-[#22150e] border border-amber-200/12 shrink-0 min-h-[42px] mland:min-h-[32px]">
            <div className="flex items-center gap-2 min-w-0 text-xs mland:text-[11px]">
              {state.phase === 'drawing' ? (
                <>
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-[#fbf2e4]/70 shadow"
                    style={{ backgroundColor: myMarkerColor }}
                  />
                  <span className="text-[#fbf2e4] font-semibold truncate">
                    {canDraw ? (
                      practiceMode ? (
                        <>
                          {seatLabel(state.currentDrawerSeat)} çiziyor (
                          {state.isFakeArtist ? 'Sahte Ressam' : 'Gerçek Ressam'}) · Tek çizgi!
                        </>
                      ) : (
                        <>Sıra sende! Parmağını kaldırmadan tek çizgi çiz.</>
                      )
                    ) : (
                      <>
                        {seatLabel(state.currentDrawerSeat)} ({seatColorName(state.currentDrawerSeat)}) çiziyor...
                      </>
                    )}
                  </span>
                </>
              ) : state.phase === 'voting' ? (
                <>
                  <Vote className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-amber-100 font-semibold truncate">
                    {practiceMode && state.mySeat !== null
                      ? `${seatLabel(state.mySeat)} oy veriyor: Sahte Ressam kim?`
                      : state.myVote !== null
                      ? `Oyun kullanıldı (${seatLabel(state.myVote)}). Diğerleri bekleniyor...`
                      : 'Tüm çizgiler bitti! Sağdan Sahte Ressam sandığın kişiye oy ver.'}
                  </span>
                </>
              ) : state.phase === 'fake_guess' ? (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span className="text-red-100 font-semibold truncate">
                    {state.revealedFakeArtistSeat !== null
                      ? `${seatLabel(state.revealedFakeArtistSeat)} yakalandı! Son tahmin şansı...`
                      : 'Sahte Ressam yakalandı!'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-amber-100 font-semibold truncate">
                    {state.lastOutcome || 'Tur tamamlandı.'}
                  </span>
                </>
              )}
            </div>

            {/* Brush Size Picker (only during drawing when allowed) */}
            {state.phase === 'drawing' && canDraw && (
              <div className="flex items-center gap-1 shrink-0">
                <Paintbrush className="w-3.5 h-3.5 text-amber-300/65 mr-0.5 hidden sm:block" />
                {BRUSH_SIZES.map((b) => (
                  <button
                    key={b.size}
                    type="button"
                    onClick={() => setBrushSize(b.size)}
                    title={`Kalem: ${b.label}`}
                    className={`px-2 py-1 mland:py-0.5 rounded-md border flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                      brushSize === b.size
                        ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                        : 'bg-[#160e09] border-amber-200/12 text-amber-200/60 hover:text-amber-100'
                    }`}
                  >
                    <span
                      className={`${b.dotClass} rounded-full`}
                      style={{ backgroundColor: myMarkerColor }}
                    />
                    <span className="hidden sm:inline mland:hidden">{b.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Shared Sketchbook Canvas Container */}
          <div
            ref={canvasBoxRef}
            className={`relative w-full aspect-[800/520] mland:aspect-auto mland:flex-1 mland:min-h-0 rounded-2xl overflow-hidden border-2 shadow-2xl select-none ${
              canDraw
                ? 'border-amber-400/65 ring-2 ring-amber-400/20'
                : 'border-amber-200/20'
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

            {/* Empty Canvas Gentle Guide */}
            {state.phase === 'drawing' && state.strokes.length === 0 && !activeStrokeRef.current && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div className="px-4 py-2 rounded-xl bg-[#1b120c]/75 text-[#fbf2e4] text-xs font-medium text-center shadow">
                  {canDraw
                    ? 'Kalemi değdir, tek kesintisiz çizgini çiz ve bırak.'
                    : `${seatLabel(state.currentDrawerSeat)} ilk çizgiyi atıyor...`}
                </div>
              </div>
            )}

            {/* Fake Artist Final Word Guess Overlay (bottom docked so drawing stays visible!) */}
            {state.phase === 'fake_guess' && (
              <div className="absolute inset-x-3 bottom-3 sm:inset-x-6 sm:bottom-4 mland:inset-x-2 mland:bottom-2 z-20 flex justify-center">
                <div className="w-full max-w-md bg-[#1a100a]/95 border border-red-400/45 rounded-2xl p-3.5 sm:p-4 mland:p-2.5 shadow-2xl space-y-2.5 mland:space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
                      <span className="font-display text-sm sm:text-base mland:text-xs font-bold text-[#fbf2e4] truncate">
                        {state.revealedFakeArtistSeat !== null
                          ? `${seatLabel(state.revealedFakeArtistSeat)} Yakalandı!`
                          : 'Sahte Ressam Yakalandı!'}
                      </span>
                    </div>
                    <span className="text-[11px] text-amber-300/85 font-semibold shrink-0">
                      {state.categoryLabel}
                    </span>
                  </div>

                  {canFakeGuessNow ? (
                    <form onSubmit={handleFakeGuessSubmit} className="space-y-2 mland:space-y-1.5">
                      <p className="text-xs mland:text-[11px] text-amber-100/80">
                        Çizime iyi bak! Gizli kelimeyi tek denemede doğru bilirsen +2 puanla turu kazanırsın.
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          autoFocus
                          maxLength={48}
                          value={fakeGuessInput}
                          onChange={(e) => setFakeGuessInput(e.target.value)}
                          placeholder="Gizli kelimeyi yaz..."
                          className="flex-1 min-w-0 px-3 py-2 mland:py-1 rounded-lg bg-[#110a06] border border-amber-300/30 text-sm mland:text-xs text-[#fbf2e4] focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 mland:py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-xs sm:text-sm mland:text-xs whitespace-nowrap"
                        >
                          Tahmin Et
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-xs mland:text-[11px] text-amber-100/80">
                      Sahte Ressam çizimden gizli kelimeyi tahmin etmeye çalışıyor... Süre: {secondsLeft} sn
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Round Summary / Match Finished Overlay */}
            {(state.phase === 'round_summary' || state.phase === 'match_finished') && (
              <div className="absolute inset-0 z-20 bg-[#140c08]/82 flex items-center justify-center p-3 sm:p-5 mland:p-2">
                <div className="w-full max-w-md max-h-full overflow-y-auto cafe-scroll bg-[#1e130c] border border-amber-300/30 rounded-2xl p-4 sm:p-5 mland:p-3 shadow-2xl space-y-3.5 mland:space-y-2">
                  <div className="text-center space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-amber-300 font-display text-lg sm:text-xl mland:text-base font-bold">
                      {state.phase === 'match_finished' ? (
                        <>
                          <Trophy className="w-5 h-5 mland:w-4 mland:h-4 text-amber-400" />
                          Oyun Bitti!
                        </>
                      ) : (
                        <>
                          <Search className="w-4 h-4 text-amber-400" />
                          {state.round}. Tur Sonucu
                        </>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm mland:text-[11px] text-amber-100/90 leading-snug">
                      {state.lastOutcome}
                    </p>
                  </div>

                  {/* Secret Reveal Box */}
                  <div className="grid grid-cols-2 gap-2 p-2.5 mland:p-2 rounded-xl bg-[#140c07] border border-amber-200/15 text-xs mland:text-[11px]">
                    <div>
                      <div className="text-[10px] text-amber-200/55">Gizli Kelime ({state.categoryLabel})</div>
                      <div className="font-display font-bold text-amber-300 text-sm mland:text-xs mt-0.5">
                        {state.secretWord}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-amber-200/55">Sahte Ressam</div>
                      <div className="flex items-center gap-1.5 font-bold text-red-300 text-sm mland:text-xs mt-0.5">
                        {state.revealedFakeArtistSeat !== null && (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                state.seatColors[state.revealedFakeArtistSeat] ?? '#dc2626',
                            }}
                          />
                        )}
                        <span className="truncate">
                          {state.revealedFakeArtistSeat !== null
                            ? seatLabel(state.revealedFakeArtistSeat)
                            : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Fake Artist Guess Result if attempted */}
                  {state.fakeGuessText && (
                    <div
                      className={`px-3 py-1.5 rounded-lg border text-xs mland:text-[11px] flex items-center justify-between gap-2 ${
                        state.fakeGuessCorrect
                          ? 'bg-red-950/50 border-red-400/35 text-red-200'
                          : 'bg-emerald-950/45 border-emerald-400/30 text-emerald-200'
                      }`}
                    >
                      <span>Son Tahmin: &ldquo;{state.fakeGuessText}&rdquo;</span>
                      <span className="font-bold">
                        {state.fakeGuessCorrect ? 'Doğru!' : 'Yanlış'}
                      </span>
                    </div>
                  )}

                  {/* Scoreboard */}
                  <div className="space-y-1">
                    {sortedSeats.map((s) => {
                      const isWinner =
                        state.phase === 'match_finished' && state.winnerSeats.includes(s);
                      const gained = state.roundPoints[s] ?? 0;
                      const votesReceived = voteCounts[s] ?? 0;
                      return (
                        <div
                          key={s}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 mland:py-1 rounded-lg border text-xs mland:text-[11px] ${
                            isWinner
                              ? 'bg-amber-500/20 border-amber-400/50 text-[#fbf2e4]'
                              : 'bg-[#150d08] border-amber-200/10 text-amber-100/90'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: state.seatColors[s] ?? '#fff' }}
                            />
                            <span className="font-semibold truncate">{seatLabel(s)}</span>
                            {s === state.revealedFakeArtistSeat && (
                              <span className="text-[10px] font-bold text-red-300">(Sahte)</span>
                            )}
                            {votesReceived > 0 && (
                              <span className="text-[10px] text-amber-200/55">
                                · {votesReceived} oy
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 font-mono-num shrink-0">
                            {gained > 0 && (
                              <span className="text-emerald-400 font-bold">+{gained}</span>
                            )}
                            <span className="font-bold text-amber-300">
                              {state.scores[s] ?? 0} p
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Actions */}
                  {state.phase === 'round_summary' ? (
                    <button
                      type="button"
                      onClick={() => onAction({ kind: 'next_round' })}
                      className="w-full py-2.5 mland:py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-sm mland:text-xs transition-colors"
                    >
                      Sonraki Tura Geç ({state.round + 1}/{state.options.totalRounds})
                    </button>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={onRematch}
                        className="flex-1 py-2.5 mland:py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-sm mland:text-xs transition-colors"
                      >
                        Tekrar Oyna
                      </button>
                      <button
                        type="button"
                        onClick={onReturnToLobby}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 mland:py-1.5 rounded-xl bg-[#2c1b11] hover:bg-[#3e2618] border border-amber-200/20 text-amber-100 font-semibold text-sm mland:text-xs transition-colors"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Masa Menüsüne Dön
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Color-Coded Players & Voting + Discussion Chat */}
        <div className="flex flex-col gap-2 mland:gap-1.5 min-w-0 mland:min-h-0">
          {/* Players / Marker Legend / Voting Card */}
          <div className="rounded-xl bg-[#1d120c] border border-amber-200/15 p-2.5 mland:p-2 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-200/75">
              <span>Ressamlar &amp; Kalemler</span>
              {state.phase === 'voting' && (
                <span className="text-amber-300 font-mono-num">
                  Oy: {state.votedSeats.length}/{state.activeSeats.length}
                </span>
              )}
            </div>

            <div className="space-y-1">
              {state.activeSeats.map((seat) => {
                const isDrawingNow =
                  state.phase === 'drawing' && seat === state.currentDrawerSeat;
                const hasVoted = state.votedSeats.includes(seat);
                const isSelf = state.mySeat === seat;
                const isMyVoteTarget = state.myVote === seat;
                const isRevealedFake = state.revealedFakeArtistSeat === seat;
                const showVoteBtn = canVoteNow && !isSelf;

                return (
                  <div
                    key={seat}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 mland:py-1 rounded-lg border text-xs mland:text-[11px] transition-colors ${
                      isDrawingNow
                        ? 'bg-amber-500/18 border-amber-400/55'
                        : isMyVoteTarget
                        ? 'bg-red-950/45 border-red-400/45'
                        : 'bg-[#140c08] border-amber-200/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 ring-1 ring-[#fbf2e4]/60"
                        style={{ backgroundColor: state.seatColors[seat] ?? '#fff' }}
                        title={seatColorName(seat)}
                      />
                      <span className="font-semibold text-[#fbf2e4] truncate">
                        {seatLabel(seat)}
                      </span>
                      {isSelf && !practiceMode && (
                        <span className="text-[10px] text-amber-300/75 shrink-0">(Sen)</span>
                      )}
                      {isRevealedFake && (
                        <span className="text-[10px] font-bold text-red-300 shrink-0">
                          Sahte
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {showVoteBtn ? (
                        <button
                          type="button"
                          onClick={() => handleVote(seat)}
                          className="px-2 py-0.5 rounded-md bg-red-600 hover:bg-red-500 text-white font-bold text-[10px] transition-colors"
                        >
                          Oy Ver
                        </button>
                      ) : state.phase === 'voting' && hasVoted ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-400 font-semibold">
                          <Check className="w-3 h-3" />
                        </span>
                      ) : isDrawingNow ? (
                        <span className="text-[10px] font-bold text-amber-300">Çiziyor</span>
                      ) : null}

                      <span className="font-mono-num text-[11px] font-bold text-amber-200/85 min-w-[24px] text-right">
                        {state.scores[seat] ?? 0}p
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Discussion Chat Feed */}
          <div className="flex-1 min-h-[160px] lg:min-h-0 mland:min-h-0 flex flex-col rounded-xl bg-[#1d120c] border border-amber-200/15 overflow-hidden">
            <div className="px-2.5 py-1.5 mland:py-1 bg-[#25170f] border-b border-amber-200/10 text-[11px] font-semibold text-amber-200/75 shrink-0">
              Masa Tartışması
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto cafe-scroll p-2.5 mland:p-1.5 space-y-1.5 text-xs mland:text-[11px]">
              {state.chat.map((entry) => (
                <div key={entry.id} className="leading-snug break-words">
                  {entry.kind === 'system' ? (
                    <div className="text-amber-300/85 italic text-[11px] mland:text-[10px]">
                      {entry.text}
                    </div>
                  ) : (
                    <div className="flex items-start gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                        style={{
                          backgroundColor: state.seatColors[entry.seat] ?? '#d97706',
                        }}
                      />
                      <div className="min-w-0">
                        <span className="font-semibold text-amber-200 mr-1">
                          {seatLabel(entry.seat)}:
                        </span>
                        <span className="text-[#fbf2e4]/90">{entry.text}</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              <div ref={feedEndRef} />
            </div>

            {state.phase !== 'match_finished' && (
              <form
                onSubmit={handleChatSubmit}
                className="p-2 mland:p-1.5 border-t border-amber-200/10 bg-[#150d08] flex gap-1.5 shrink-0"
              >
                <input
                  type="text"
                  maxLength={80}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Şüphelerini paylaş..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 mland:py-1 rounded-lg bg-[#23160e] border border-amber-200/15 text-xs mland:text-[11px] text-[#fbf2e4] placeholder:text-amber-200/35 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  aria-label="Gönder"
                  className="px-2.5 py-1.5 mland:py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
