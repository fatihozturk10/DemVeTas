import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Shield, Swords, Trophy, Users, Zap } from 'lucide-react';
import type { CafePlayer, TableSession } from '../../shared/types';
import {
  LANGIRT_BALL_R,
  LANGIRT_CORNER_BEVEL,
  LANGIRT_FIELD_H,
  LANGIRT_FIELD_W,
  LANGIRT_FIGURE_HALF_H,
  LANGIRT_FIGURE_HALF_W,
  LANGIRT_GOAL_HALF_H,
  LANGIRT_RODS,
  LANGIRT_WALL_PAD,
  applyLangirtInput,
  createInitialLangirtState,
  getControlledRodIndices,
  getFigureYs,
  stepLangirtState,
  type LangirtEvent,
  type LangirtState,
  type LangirtTeam,
} from '../../shared/langirt';
import { sound } from '../../game/sound';

interface LangirtGameProps {
  session: TableSession;
  players: Record<string, CafePlayer>;
  localPlayerId: string;
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
  onReturnLobby?: () => void;
  isSpectator?: boolean;
  onSubscribeRealtimeTick?: (listener: (tableId: string, state: unknown) => void) => () => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface TrailDot {
  x: number;
  y: number;
  alpha: number;
}

const CABINET_PAD_X = 36;
const CABINET_PAD_Y = 38;
const CANVAS_W = LANGIRT_FIELD_W + CABINET_PAD_X * 2;
const CANVAS_H = LANGIRT_FIELD_H + CABINET_PAD_Y * 2;

export const LangirtGame: React.FC<LangirtGameProps> = ({
  session,
  players,
  localPlayerId,
  onAction,
  onRematch,
  onReturnLobby,
  isSpectator = false,
  onSubscribeRealtimeTick,
}) => {
  const state = session.state as LangirtState | null;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const localSeatIndex = useMemo(
    () => session.seats.findIndex((id) => id === localPlayerId),
    [session.seats, localPlayerId]
  );

  const localAssignment = useMemo(() => {
    if (isSpectator || localSeatIndex < 0 || !state) return null;
    return state.assignments.find((a) => a.seatIndex === localSeatIndex) ?? null;
  }, [isSpectator, localSeatIndex, state]);

  const controlledRodSet = useMemo(() => {
    if (!localAssignment) return new Set<number>();
    return new Set(getControlledRodIndices(localAssignment));
  }, [localAssignment]);

  const isLocalPractice = Boolean(state?.practiceMode && !isSpectator && localAssignment);
  const practiceStateRef = useRef<LangirtState | null>(null);
  const [practiceHud, setPracticeHud] = useState<{
    score: { red: number; blue: number };
    phase: LangirtState['phase'];
    winner: LangirtTeam | null;
  } | null>(null);

  // Interpolation & 0ms client-side prediction refs
  const latestStateRef = useRef<LangirtState | null>(state);
  const lastTickAtRef = useRef<number>(performance.now());
  const renderBallRef = useRef({ x: LANGIRT_FIELD_W / 2, y: LANGIRT_FIELD_H / 2 });
  const renderRodOffsetsRef = useRef<number[]>(LANGIRT_RODS.map(() => 0));
  const localKickTimersRef = useRef<number[]>(LANGIRT_RODS.map(() => 0));
  const localPointerNormYRef = useRef<number | null>(null);
  const pendingNormYRef = useRef<number | null>(null);
  const lastSentNormYRef = useRef<number | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const trailRef = useRef<TrailDot[]>([]);
  const lastEventSeqRef = useRef<number>(0);
  const goalFlashRef = useRef<{ team: LangirtTeam; until: number } | null>(null);
  const shakeRef = useRef<number>(0);

  // Keyboard & pointer input state
  const keysHeldRef = useRef<{ up: boolean; down: boolean }>({ up: false, down: false });
  const lastSentMoveDirRef = useRef<-1 | 0 | 1>(0);
  const pointerActiveRef = useRef<boolean>(false);
  const lastPointerSendAtRef = useRef<number>(0);

  const displayPhase = isLocalPractice && practiceHud ? practiceHud.phase : state?.phase ?? 'countdown';
  const displayScore = isLocalPractice && practiceHud ? practiceHud.score : state?.score ?? { red: 0, blue: 0 };
  const displayWinner = isLocalPractice && practiceHud ? practiceHud.winner : state?.winner ?? null;

  const canControl = Boolean(localAssignment && !isSpectator && state && displayPhase !== 'finished');
  const canControlRef = useRef<boolean>(canControl);
  canControlRef.current = canControl;
  const isLocalPracticeRef = useRef<boolean>(isLocalPractice);
  isLocalPracticeRef.current = isLocalPractice;
  const localSeatIndexRef = useRef<number>(localSeatIndex);
  localSeatIndexRef.current = localSeatIndex;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const spawnSparks = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 240;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        color,
        size: 2.2 + Math.random() * 3,
      });
    }
    if (sparksRef.current.length > 140) {
      sparksRef.current = sparksRef.current.slice(-140);
    }
  }, []);

  const triggerEventEffects = useCallback(
    (evt: LangirtEvent, fallbackX: number, fallbackY: number) => {
      const ex = evt.x ?? fallbackX;
      const ey = evt.y ?? fallbackY;
      if (evt.kind === 'hit') {
        sound.playFoosballHit(evt.team === 'red' ? 430 : 370);
        spawnSparks(ex, ey, evt.team === 'red' ? '#fca5a5' : '#93c5fd', 7);
      } else if (evt.kind === 'kick') {
        sound.playFoosballKick();
        shakeRef.current = Math.max(shakeRef.current, 4);
        spawnSparks(ex, ey, '#fde047', 12);
      } else if (evt.kind === 'wall') {
        sound.playWoodTap(260, 0.06);
        spawnSparks(ex, ey, '#e5e7eb', 5);
      } else if (evt.kind === 'goal') {
        sound.playGoalWhistle();
        shakeRef.current = 12;
        if (evt.team) {
          goalFlashRef.current = { team: evt.team, until: performance.now() + 1700 };
          spawnSparks(
            evt.team === 'red' ? LANGIRT_FIELD_W - 20 : 20,
            LANGIRT_FIELD_H / 2,
            evt.team === 'red' ? '#f87171' : '#60a5fa',
            38
          );
        }
      } else if (evt.kind === 'victory') {
        sound.playVictory();
        shakeRef.current = 14;
        if (evt.team) {
          goalFlashRef.current = { team: evt.team, until: performance.now() + 2600 };
          spawnSparks(LANGIRT_FIELD_W / 2, LANGIRT_FIELD_H / 2, '#fbbf24', 56);
        }
      }
    },
    [spawnSparks]
  );

  const initLocalPractice = useCallback(
    (targetScore: 5 | 7 | 10, ballSpeed: LangirtState['ballSpeed'], seatIdx: number) => {
      const fresh = createInitialLangirtState(
        [seatIdx >= 0 ? seatIdx : 0],
        { targetScore, ballSpeed },
        true
      );
      practiceStateRef.current = fresh;
      lastEventSeqRef.current = 0;
      goalFlashRef.current = null;
      trailRef.current = [];
      sparksRef.current = [];
      setPracticeHud({
        score: { red: 0, blue: 0 },
        phase: fresh.phase,
        winner: null,
      });
    },
    []
  );

  useEffect(() => {
    if (!isLocalPractice || !state) {
      practiceStateRef.current = null;
      setPracticeHud(null);
      return;
    }
    if (
      !practiceStateRef.current ||
      practiceStateRef.current.targetScore !== state.targetScore ||
      practiceStateRef.current.ballSpeed !== state.ballSpeed
    ) {
      initLocalPractice(state.targetScore, state.ballSpeed, localSeatIndex);
    }
  }, [isLocalPractice, state?.targetScore, state?.ballSpeed, localSeatIndex, initLocalPractice]);

  const handleRematchClick = useCallback(() => {
    if (isLocalPractice && state) {
      initLocalPractice(state.targetScore, state.ballSpeed, localSeatIndex);
    }
    onRematch();
  }, [isLocalPractice, state, localSeatIndex, initLocalPractice, onRematch]);

  // Process authoritative state (called directly from 60Hz table:tick AND React updates)
  const handleIncomingState = useCallback(
    (nextState: LangirtState | null) => {
      if (isLocalPracticeRef.current) return;
      latestStateRef.current = nextState;
      lastTickAtRef.current = performance.now();
      if (!nextState) return;

      if (nextState.eventSeq < lastEventSeqRef.current) {
        lastEventSeqRef.current = 0;
        localPointerNormYRef.current = null;
      }

      const evt = nextState.lastEvent;
      if (evt && evt.seq > lastEventSeqRef.current) {
        lastEventSeqRef.current = evt.seq;
        triggerEventEffects(evt, nextState.ball.x, nextState.ball.y);
      }
    },
    [triggerEventEffects]
  );

  useEffect(() => {
    handleIncomingState(state);
  }, [state, handleIncomingState]);

  useEffect(() => {
    if (!onSubscribeRealtimeTick) return;
    return onSubscribeRealtimeTick((tableId, rawState) => {
      if (tableId !== session.tableId || !rawState) return;
      handleIncomingState(rawState as LangirtState);
    });
  }, [onSubscribeRealtimeTick, session.tableId, handleIncomingState]);

  const triggerKick = useCallback(() => {
    if (!canControl) return;
    // Instant 0ms local visual whip feedback on all controlled rods
    for (const rIdx of controlledRodSet) {
      localKickTimersRef.current[rIdx] = 0.16;
    }
    if (isLocalPracticeRef.current && practiceStateRef.current) {
      applyLangirtInput(practiceStateRef.current, localSeatIndexRef.current, { kind: 'kick' });
    } else {
      onAction({ kind: 'kick' });
    }
  }, [canControl, controlledRodSet, onAction]);

  const sendMoveDir = useCallback(
    (dir: -1 | 0 | 1) => {
      if (!canControl) return;
      if (dir !== 0) {
        localPointerNormYRef.current = null;
        pendingNormYRef.current = null;
      }
      if (lastSentMoveDirRef.current === dir) return;
      lastSentMoveDirRef.current = dir;
      if (isLocalPracticeRef.current && practiceStateRef.current) {
        applyLangirtInput(practiceStateRef.current, localSeatIndexRef.current, {
          kind: 'input',
          moveDir: dir,
        });
      } else {
        onAction({ kind: 'input', moveDir: dir });
      }
    },
    [canControl, onAction]
  );

  // Keyboard controls (W/S, ArrowUp/ArrowDown, Space/Enter/F to shoot)
  useEffect(() => {
    if (!canControl) return;

    const syncDir = () => {
      const dir: -1 | 0 | 1 =
        keysHeldRef.current.up && !keysHeldRef.current.down
          ? -1
          : keysHeldRef.current.down && !keysHeldRef.current.up
          ? 1
          : 0;
      sendMoveDir(dir);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        keysHeldRef.current.up = true;
        syncDir();
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        keysHeldRef.current.down = true;
        syncDir();
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (!e.repeat) triggerKick();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        keysHeldRef.current.up = false;
        syncDir();
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        keysHeldRef.current.down = false;
        syncDir();
      }
    };

    const handleBlur = () => {
      keysHeldRef.current.up = false;
      keysHeldRef.current.down = false;
      sendMoveDir(0);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [canControl, sendMoveDir, triggerKick]);

  // Pointer / Touch drag on pitch with instant 0ms local prediction + trailing-flush 60Hz dispatch
  const sendPointerNormY = useCallback(
    (clientY: number, force = false) => {
      if (!canControl || !canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const relY = (clientY - rect.top) / rect.height;
      // Map field region inside cabinet padding to -1..1
      const padFrac = CABINET_PAD_Y / CANVAS_H;
      const fieldFrac = (relY - padFrac) / (1 - padFrac * 2);
      const normY = Math.max(-1, Math.min(1, (fieldFrac - 0.5) * 2.15));

      if (isLocalPracticeRef.current && practiceStateRef.current) {
        applyLangirtInput(practiceStateRef.current, localSeatIndexRef.current, {
          kind: 'input',
          moveDir: 0,
          targetNormY: normY,
        });
        return;
      }

      // Zero-latency local prediction target
      localPointerNormYRef.current = normY;
      const rounded = Math.round(normY * 1000) / 1000;
      pendingNormYRef.current = rounded;

      const now = performance.now();
      if (!force && lastSentNormYRef.current === rounded) return;
      if (!force && now - lastPointerSendAtRef.current < 14) return;

      lastPointerSendAtRef.current = now;
      lastSentNormYRef.current = rounded;
      onAction({ kind: 'input', moveDir: 0, targetNormY: rounded });
    },
    [canControl, onAction]
  );

  // 60FPS Canvas Animation, Native Practice Physics & Online Prediction Loop
  useEffect(() => {
    let rafId = 0;
    let lastFrame = performance.now();

    const drawLoop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastFrame) / 1000));
      lastFrame = now;

      const canvas = canvasRef.current;
      const usePractice = isLocalPracticeRef.current && Boolean(practiceStateRef.current);
      const st = usePractice ? practiceStateRef.current : latestStateRef.current;

      if (canvas && st) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(CANVAS_W * dpr);
        const targetH = Math.round(CANVAS_H * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          let drawBallX = st.ball.x;
          let drawBallY = st.ball.y;

          if (usePractice) {
            // === 0.0ms NATIVE LOCAL FOOSBALL PHYSICS (Solo Practice vs Bot) ===
            const prevPhase = st.phase;
            const prevRed = st.score.red;
            const prevBlue = st.score.blue;
            const prevWinner = st.winner;

            stepLangirtState(st, dt, Date.now());

            if (st.lastEvent && st.lastEvent.seq > lastEventSeqRef.current) {
              lastEventSeqRef.current = st.lastEvent.seq;
              triggerEventEffects(st.lastEvent, st.ball.x, st.ball.y);
            }

            if (
              st.phase !== prevPhase ||
              st.score.red !== prevRed ||
              st.score.blue !== prevBlue ||
              st.winner !== prevWinner
            ) {
              setPracticeHud({
                score: { red: st.score.red, blue: st.score.blue },
                phase: st.phase,
                winner: st.winner,
              });
            }

            drawBallX = st.ball.x;
            drawBallY = st.ball.y;
            for (let i = 0; i < LANGIRT_RODS.length; i++) {
              localKickTimersRef.current[i] = Math.max(0, localKickTimersRef.current[i] - dt);
              renderRodOffsetsRef.current[i] = st.rods[i]?.offsetY ?? 0;
            }
          } else {
            // Trailing pointer flush so the server never misses the final rod stop position
            if (
              canControlRef.current &&
              pendingNormYRef.current !== null &&
              pendingNormYRef.current !== lastSentNormYRef.current &&
              now - lastPointerSendAtRef.current >= 14
            ) {
              lastPointerSendAtRef.current = now;
              lastSentNormYRef.current = pendingNormYRef.current;
              onActionRef.current({
                kind: 'input',
                moveDir: 0,
                targetNormY: pendingNormYRef.current,
              });
            }

            const elapsed = Math.min(0.045, Math.max(0, (now - lastTickAtRef.current) / 1000));
            const speedScale = st.ballSpeed === 'turbo' ? 1.24 : 1.0;
            const maxRodSpeed = 560 * speedScale;

            // 1. Velocity-extrapolated dead-reckoning for ball
            const rb = renderBallRef.current;
            if (st.phase === 'playing') {
              const wallMin = LANGIRT_WALL_PAD + LANGIRT_BALL_R;
              let targetX = st.ball.x + st.ball.vx * elapsed;
              let targetY = st.ball.y + st.ball.vy * elapsed;
              targetY = Math.max(wallMin, Math.min(LANGIRT_FIELD_H - wallMin, targetY));
              const inGoalOpening = Math.abs(targetY - LANGIRT_FIELD_H / 2) < LANGIRT_GOAL_HALF_H;
              if (!inGoalOpening) {
                targetX = Math.max(wallMin, Math.min(LANGIRT_FIELD_W - wallMin, targetX));
              }

              rb.x += st.ball.vx * dt;
              rb.y += st.ball.vy * dt;
              const distBall = Math.hypot(targetX - rb.x, targetY - rb.y);
              if (distBall > 130) {
                rb.x = targetX;
                rb.y = targetY;
              } else {
                const blend = 1 - Math.exp(-26 * dt);
                rb.x += (targetX - rb.x) * blend;
                rb.y += (targetY - rb.y) * blend;
              }
            } else {
              const distBall = Math.hypot(st.ball.x - rb.x, st.ball.y - rb.y);
              if (distBall > 100) {
                rb.x = st.ball.x;
                rb.y = st.ball.y;
              } else {
                const blend = 1 - Math.exp(-30 * dt);
                rb.x += (st.ball.x - rb.x) * blend;
                rb.y += (st.ball.y - rb.y) * blend;
              }
            }
            drawBallX = rb.x;
            drawBallY = rb.y;

            // 2. Decay local kick whip timers & update rods (0ms prediction for controlled rods)
            const keyDir: -1 | 0 | 1 =
              keysHeldRef.current.up && !keysHeldRef.current.down
                ? -1
                : keysHeldRef.current.down && !keysHeldRef.current.up
                ? 1
                : 0;
            const rodBlend = 1 - Math.exp(-32 * dt);
            const idleReconcile = 1 - Math.exp(-16 * dt);

            for (let i = 0; i < LANGIRT_RODS.length; i++) {
              localKickTimersRef.current[i] = Math.max(0, localKickTimersRef.current[i] - dt);
              const def = LANGIRT_RODS[i];
              const rod = st.rods[i];
              const serverOff = rod?.offsetY ?? 0;

              if (controlledRodSet.has(i) && canControlRef.current && st.phase !== 'finished') {
                if (keyDir !== 0) {
                  const nextOff = renderRodOffsetsRef.current[i] + keyDir * maxRodSpeed * dt;
                  renderRodOffsetsRef.current[i] = Math.max(
                    -def.maxOffset,
                    Math.min(def.maxOffset, nextOff)
                  );
                } else if (localPointerNormYRef.current !== null) {
                  const desired = localPointerNormYRef.current * def.maxOffset;
                  const diff = desired - renderRodOffsetsRef.current[i];
                  const step = Math.sign(diff) * Math.min(Math.abs(diff), maxRodSpeed * 2.8 * dt);
                  renderRodOffsetsRef.current[i] = Math.max(
                    -def.maxOffset,
                    Math.min(def.maxOffset, renderRodOffsetsRef.current[i] + step)
                  );
                } else {
                  renderRodOffsetsRef.current[i] +=
                    (serverOff - renderRodOffsetsRef.current[i]) * idleReconcile;
                }
              } else {
                const targetOff = Math.max(
                  -def.maxOffset,
                  Math.min(def.maxOffset, serverOff + (rod?.vy ?? 0) * Math.min(0.03, elapsed))
                );
                renderRodOffsetsRef.current[i] +=
                  (targetOff - renderRodOffsetsRef.current[i]) * rodBlend;
              }
            }
          }

          // Update ball motion trail
          const ballSpeed = Math.hypot(st.ball.vx, st.ball.vy);
          if (st.phase === 'playing' && ballSpeed > 260) {
            trailRef.current.push({ x: drawBallX, y: drawBallY, alpha: 0.45 });
            if (trailRef.current.length > 12) trailRef.current.shift();
          }
          for (const dot of trailRef.current) {
            dot.alpha = Math.max(0, dot.alpha - dt * 2.4);
          }
          trailRef.current = trailRef.current.filter((d) => d.alpha > 0.02);

          // Update sparks
          for (const sp of sparksRef.current) {
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vx *= Math.pow(0.2, dt);
            sp.vy *= Math.pow(0.2, dt);
            sp.life -= dt;
          }
          sparksRef.current = sparksRef.current.filter((sp) => sp.life > 0);

          // Decay screen shake
          shakeRef.current = Math.max(0, shakeRef.current - dt * 28);

          ctx.save();
          ctx.scale(dpr, dpr);

          if (shakeRef.current > 0.2) {
            const sx = (Math.random() - 0.5) * shakeRef.current;
            const sy = (Math.random() - 0.5) * shakeRef.current;
            ctx.translate(sx, sy);
          }

          renderFoosballTable(
            ctx,
            st,
            drawBallX,
            drawBallY,
            renderRodOffsetsRef.current,
            localKickTimersRef.current,
            controlledRodSet,
            trailRef.current,
            sparksRef.current,
            goalFlashRef.current,
            now
          );
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(drawLoop);
    };

    rafId = requestAnimationFrame(drawLoop);
    return () => cancelAnimationFrame(rafId);
  }, [controlledRodSet, triggerEventEffects]);

  if (!state) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-amber-200/70">
        Langırt masası hazırlanıyor...
      </div>
    );
  }

  const redMembers = state.assignments.filter((a) => a.team === 'red');
  const blueMembers = state.assignments.filter((a) => a.team === 'blue');

  const getAssigneeName = (seatIdx: number, isBot?: boolean) => {
    if (isBot) return 'Kafe Botu';
    const pid = session.seats[seatIdx];
    return (pid && players[pid]?.name) || `Oyuncu ${seatIdx + 1}`;
  };

  const getRoleLabel = (role: 'all' | 'atk' | 'def') =>
    role === 'all' ? 'Tam Takım' : role === 'atk' ? 'Hücum (Orta + Forvet)' : 'Savunma (Kaleci + Defans)';

  const matchFormatLabel = state.practiceMode
    ? '1v1 Pratik (Bota Karşı)'
    : `${redMembers.length}v${blueMembers.length} Maç`;

  return (
    <div className="flex w-full flex-col gap-3">
      {/* Top Broadcast Scoreboard & Team Roster */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl border border-amber-500/25 bg-gradient-to-b from-[#2b1a10] to-[#1b100a] px-3 py-2.5 shadow-lg sm:px-5">
        {/* Red Team */}
        <div className="flex flex-col items-start gap-1">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-red-300 sm:text-sm">
              Kırmızı Takım
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {redMembers.map((m) => (
              <span
                key={`red-${m.seatIndex}`}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                  m.seatIndex === localSeatIndex
                    ? 'border-red-400/70 bg-red-500/25 text-red-100'
                    : 'border-red-500/25 bg-red-950/40 text-red-200/80'
                }`}
              >
                {m.role === 'def' ? (
                  <Shield className="h-3 w-3 text-red-300" />
                ) : m.role === 'atk' ? (
                  <Swords className="h-3 w-3 text-red-300" />
                ) : null}
                <span>{getAssigneeName(m.seatIndex, m.isBot)}</span>
                <span className="text-[10px] opacity-75">
                  · {m.role === 'all' ? 'Tam' : m.role === 'atk' ? 'Hücum' : 'Savunma'}
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* Center Score Display */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-3 rounded-xl border border-amber-400/35 bg-[#120b07] px-4 py-1.5 shadow-inner">
            <span className="font-mono text-2xl font-black text-red-400 sm:text-3xl">
              {displayScore.red}
            </span>
            <span className="text-sm font-bold text-amber-400/50">—</span>
            <span className="font-mono text-2xl font-black text-blue-400 sm:text-3xl">
              {displayScore.blue}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-amber-200/65">
            <span>{matchFormatLabel}</span>
            <span>•</span>
            <span>Hedef: {state.targetScore}</span>
            {state.ballSpeed === 'turbo' && (
              <>
                <span>•</span>
                <span className="text-amber-300">Turbo</span>
              </>
            )}
          </div>
        </div>

        {/* Blue Team */}
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-blue-300 sm:text-sm">
              Mavi Takım
            </span>
            <span className="h-3 w-3 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]" />
          </div>
          <div className="flex flex-wrap justify-end gap-1.5">
            {blueMembers.map((m) => (
              <span
                key={`blue-${m.seatIndex}`}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                  m.seatIndex === localSeatIndex
                    ? 'border-blue-400/70 bg-blue-500/25 text-blue-100'
                    : 'border-blue-500/25 bg-blue-950/40 text-blue-200/80'
                }`}
              >
                {m.role === 'def' ? (
                  <Shield className="h-3 w-3 text-blue-300" />
                ) : m.role === 'atk' ? (
                  <Swords className="h-3 w-3 text-blue-300" />
                ) : null}
                <span>{getAssigneeName(m.seatIndex, m.isBot)}</span>
                <span className="text-[10px] opacity-75">
                  · {m.role === 'all' ? 'Tam' : m.role === 'atk' ? 'Hücum' : 'Savunma'}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Main Foosball Cabinet Canvas */}
      <div className="relative mx-auto w-full max-w-[920px] select-none overflow-hidden rounded-2xl border border-amber-500/30 bg-[#140b06] shadow-2xl">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (!canControl) return;
            pointerActiveRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            sendPointerNormY(e.clientY, true);
            triggerKick();
          }}
          onPointerMove={(e) => {
            if (!canControl) return;
            // Smooth mouse tracking while hovering/dragging over pitch
            if (pointerActiveRef.current || e.pointerType === 'mouse') {
              sendPointerNormY(e.clientY);
            }
          }}
          onPointerUp={() => {
            pointerActiveRef.current = false;
          }}
          onPointerCancel={() => {
            pointerActiveRef.current = false;
          }}
          className="block aspect-[972/616] w-full touch-none cursor-ns-resize"
        />

        {/* Victory Overlay */}
        {displayPhase === 'finished' && displayWinner && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
            <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-amber-400/45 bg-gradient-to-b from-[#2b1a10] to-[#1a0f09] p-6 text-center shadow-2xl">
              <div
                className={`mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border ${
                  displayWinner === 'red'
                    ? 'border-red-400/60 bg-red-500/20 text-red-300'
                    : 'border-blue-400/60 bg-blue-500/20 text-blue-300'
                }`}
              >
                <Trophy className="h-7 w-7" />
              </div>
              <h3 className="font-display text-2xl font-extrabold text-amber-100">
                {displayWinner === 'red' ? 'Kırmızı Takım Kazandı!' : 'Mavi Takım Kazandı!'}
              </h3>
              <p className="mt-1 font-mono text-lg font-bold text-amber-300">
                {displayScore.red} — {displayScore.blue}
              </p>
              <p className="mt-2 text-xs text-amber-200/75">
                {state.practiceMode
                  ? 'Pratik maç tamamlandı.'
                  : 'Kazananlara +180 Jeton, katılımcılara +45 Jeton ödül dağıtıldı!'}
              </p>

              {!isSpectator && (
                <div className="mt-5 flex w-full gap-2">
                  <button
                    type="button"
                    onClick={handleRematchClick}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#1c1108] transition hover:bg-amber-400"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Rövanş
                  </button>
                  {onReturnLobby && (
                    <button
                      type="button"
                      onClick={onReturnLobby}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-[#2a1910] px-4 py-2.5 text-sm font-semibold text-amber-100 transition hover:bg-[#382216]"
                    >
                      <Users className="h-4 w-4" />
                      Takımlar
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-[#1c120c]/90 px-4 py-2.5 text-xs">
        {localAssignment ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-amber-100/90">
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                  localAssignment.team === 'red'
                    ? 'bg-red-500/25 text-red-200'
                    : 'bg-blue-500/25 text-blue-200'
                }`}
              >
                {localAssignment.team === 'red' ? 'Kırmızı' : 'Mavi'} · {getRoleLabel(localAssignment.role)}
              </span>
              <span className="text-amber-200/70">
                <strong className="text-amber-200">W/S</strong>, <strong className="text-amber-200">↑/↓</strong> veya{' '}
                <strong className="text-amber-200">Fare</strong> ile kaydır ·{' '}
                <strong className="text-amber-200">Boşluk / Tık</strong> ile şut çek
              </span>
            </div>

            <button
              type="button"
              onClick={triggerKick}
              disabled={!canControl}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2 text-xs font-extrabold uppercase tracking-wide text-[#1a0f08] shadow transition hover:from-amber-400 hover:to-orange-400 active:scale-95 disabled:opacity-40"
            >
              <Zap className="h-4 w-4" />
              Sert Şut!
            </button>
          </>
        ) : (
          <div className="text-amber-200/70">
            İzleyici modundasın — 2, 3 veya 4 kişilik canlı langırt karşılaşmasını izliyorsun.
          </div>
        )}
      </div>
    </div>
  );
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderFoosballTable(
  ctx: CanvasRenderingContext2D,
  state: LangirtState,
  ballX: number,
  ballY: number,
  rodOffsets: number[],
  localKickTimers: number[],
  controlledRods: Set<number>,
  trail: TrailDot[],
  sparks: Spark[],
  goalFlash: { team: LangirtTeam; until: number } | null,
  nowMs: number
) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // 1. Polished Mahogany Wood Cabinet Frame
  const cabGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  cabGrad.addColorStop(0, '#5a3019');
  cabGrad.addColorStop(0.5, '#3e2010');
  cabGrad.addColorStop(1, '#2b150a');
  ctx.fillStyle = cabGrad;
  drawRoundRect(ctx, 4, 4, CANVAS_W - 8, CANVAS_H - 8, 18);
  ctx.fill();

  ctx.strokeStyle = '#8b5732';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Brass corner bolts
  const boltCoords = [
    [20, 20],
    [CANVAS_W - 20, 20],
    [20, CANVAS_H - 20],
    [CANVAS_W - 20, CANVAS_H - 20],
  ];
  for (const [bx, by] of boltCoords) {
    ctx.fillStyle = '#d4a259';
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b441b';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(CABINET_PAD_X, CABINET_PAD_Y);

  // 2. Lush Stadium Pitch Felt with Mowed Grass Stripes
  const pitchGrad = ctx.createLinearGradient(0, 0, 0, LANGIRT_FIELD_H);
  pitchGrad.addColorStop(0, '#166534');
  pitchGrad.addColorStop(0.5, '#15803d');
  pitchGrad.addColorStop(1, '#14532d');
  ctx.fillStyle = pitchGrad;
  drawRoundRect(ctx, 0, 0, LANGIRT_FIELD_W, LANGIRT_FIELD_H, 10);
  ctx.fill();

  const stripes = 10;
  const sw = LANGIRT_FIELD_W / stripes;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let i = 0; i < stripes; i += 2) {
    ctx.fillRect(i * sw, 0, sw, LANGIRT_FIELD_H);
  }

  // Subtle inner rail bevel shadow
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 14;
  drawRoundRect(ctx, 7, 7, LANGIRT_FIELD_W - 14, LANGIRT_FIELD_H - 14, 6);
  ctx.stroke();

  // Sloped 45-degree corner ramps (visual cue matching physics bevels)
  ctx.fillStyle = '#0f4c28';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  const wp = LANGIRT_WALL_PAD;
  const cb = LANGIRT_CORNER_BEVEL;
  const cornerTris: Array<Array<[number, number]>> = [
    [
      [wp, wp],
      [wp + cb, wp],
      [wp, wp + cb],
    ],
    [
      [LANGIRT_FIELD_W - wp, wp],
      [LANGIRT_FIELD_W - wp - cb, wp],
      [LANGIRT_FIELD_W - wp, wp + cb],
    ],
    [
      [wp, LANGIRT_FIELD_H - wp],
      [wp + cb, LANGIRT_FIELD_H - wp],
      [wp, LANGIRT_FIELD_H - wp - cb],
    ],
    [
      [LANGIRT_FIELD_W - wp, LANGIRT_FIELD_H - wp],
      [LANGIRT_FIELD_W - wp - cb, LANGIRT_FIELD_H - wp],
      [LANGIRT_FIELD_W - wp, LANGIRT_FIELD_H - wp - cb],
    ],
  ];
  for (const tri of cornerTris) {
    ctx.beginPath();
    ctx.moveTo(tri[0][0], tri[0][1]);
    ctx.lineTo(tri[1][0], tri[1][1]);
    ctx.lineTo(tri[2][0], tri[2][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 3. Crisp Chalk Pitch Markings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(wp, wp, LANGIRT_FIELD_W - wp * 2, LANGIRT_FIELD_H - wp * 2);

  // Center line & circle
  ctx.beginPath();
  ctx.moveTo(LANGIRT_FIELD_W / 2, wp);
  ctx.lineTo(LANGIRT_FIELD_W / 2, LANGIRT_FIELD_H - wp);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(LANGIRT_FIELD_W / 2, LANGIRT_FIELD_H / 2, 68, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(LANGIRT_FIELD_W / 2, LANGIRT_FIELD_H / 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & goal areas
  const cy = LANGIRT_FIELD_H / 2;
  ctx.strokeRect(wp, cy - 135, 118, 270);
  ctx.strokeRect(wp, cy - 82, 48, 164);
  ctx.strokeRect(LANGIRT_FIELD_W - wp - 118, cy - 135, 118, 270);
  ctx.strokeRect(LANGIRT_FIELD_W - wp - 48, cy - 82, 48, 164);

  // 4. Recessed Left & Right Goals with Mesh Nets
  const goalTop = cy - LANGIRT_GOAL_HALF_H;
  const goalH = LANGIRT_GOAL_HALF_H * 2;
  drawGoalBox(ctx, -26, goalTop, 26 + wp, goalH, '#ef4444');
  drawGoalBox(ctx, LANGIRT_FIELD_W - wp, goalTop, 26 + wp, goalH, '#3b82f6');

  // 5. Controlled Rod Subtle Pitch Lanes (helps 2, 3, 4 players immediately read their rods)
  for (const def of LANGIRT_RODS) {
    if (!controlledRods.has(def.index)) continue;
    ctx.fillStyle =
      def.team === 'red' ? 'rgba(248, 113, 113, 0.09)' : 'rgba(96, 165, 250, 0.09)';
    ctx.fillRect(def.x - 16, wp, 32, LANGIRT_FIELD_H - wp * 2);
  }

  // 6. Ball Motion Trail & Foosball
  for (const dot of trail) {
    ctx.fillStyle = `rgba(255, 255, 255, ${(dot.alpha * 0.45).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, LANGIRT_BALL_R * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ball shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(ballX + 3, ballY + 5, LANGIRT_BALL_R, LANGIRT_BALL_R * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3D Shaded Classic White/Black Foosball
  const ballGrad = ctx.createRadialGradient(
    ballX - 3.5,
    ballY - 3.5,
    2,
    ballX,
    ballY,
    LANGIRT_BALL_R
  );
  ballGrad.addColorStop(0, '#ffffff');
  ballGrad.addColorStop(0.7, '#e2e8f0');
  ballGrad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = ballGrad;
  ctx.beginPath();
  ctx.arc(ballX, ballY, LANGIRT_BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle soccer pentagon dot spinning
  const spinAngle = (ballX + ballY) * 0.05;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(
    ballX + Math.cos(spinAngle) * 3.5,
    ballY + Math.sin(spinAngle) * 3.5,
    2.6,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // 7. Chrome Steel Rods + 3D Shaded Figurines
  for (const def of LANGIRT_RODS) {
    const rod = state.rods[def.index];
    const offsetY = rodOffsets[def.index] ?? 0;
    const isMine = controlledRods.has(def.index);
    const activeKick = Math.max(rod ? rod.kickTimer : 0, localKickTimers[def.index] ?? 0);
    const kickProgress = Math.min(1, activeKick / 0.16);
    const attackDir = def.team === 'red' ? 1 : -1;

    // Rod shadow on felt
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(def.x + 3, 2);
    ctx.lineTo(def.x + 3, LANGIRT_FIELD_H - 2);
    ctx.stroke();

    // Chrome rod shaft extending slightly into cabinet walls
    const rodGrad = ctx.createLinearGradient(def.x - 4, 0, def.x + 4, 0);
    rodGrad.addColorStop(0, '#94a3b8');
    rodGrad.addColorStop(0.45, '#f8fafc');
    rodGrad.addColorStop(1, '#64748b');
    ctx.strokeStyle = rodGrad;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(def.x, -26);
    ctx.lineTo(def.x, LANGIRT_FIELD_H + 26);
    ctx.stroke();

    // Rubber grip handle on the controlling team's rail
    const handleY = def.team === 'red' ? LANGIRT_FIELD_H + 6 : -32;
    ctx.fillStyle = isMine ? (def.team === 'red' ? '#dc2626' : '#2563eb') : '#18181b';
    drawRoundRect(ctx, def.x - 6, handleY, 12, 26, 4);
    ctx.fill();
    ctx.strokeStyle = isMine ? '#fde047' : '#52525b';
    ctx.lineWidth = isMine ? 1.8 : 1;
    ctx.stroke();

    // Bumper springs at walls
    ctx.fillStyle = '#27272a';
    ctx.fillRect(def.x - 6, wp - 2, 12, 7);
    ctx.fillRect(def.x - 6, LANGIRT_FIELD_H - wp - 5, 12, 7);

    // Figures along rod
    const ys = getFigureYs(def.index, offsetY);
    for (const fy of ys) {
      const kickShift = kickProgress > 0 ? Math.sin(kickProgress * Math.PI) * 10 * attackDir : 0;

      // Kick motion blur arc
      if (kickProgress > 0.15) {
        ctx.fillStyle =
          def.team === 'red'
            ? 'rgba(252, 165, 165, 0.35)'
            : 'rgba(147, 197, 253, 0.35)';
        ctx.beginPath();
        ctx.ellipse(
          def.x + attackDir * 11,
          fy,
          12,
          LANGIRT_FIGURE_HALF_H * 0.85,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Figure drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(
        def.x + kickShift + 3,
        fy + 4,
        LANGIRT_FIGURE_HALF_W + 2,
        LANGIRT_FIGURE_HALF_H,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Foot / striker paddle (protrudes forward when kicking)
      ctx.fillStyle = '#18181b';
      drawRoundRect(
        ctx,
        def.x + kickShift - 6 + attackDir * 5,
        fy - 9,
        12,
        18,
        3
      );
      ctx.fill();

      // Shoulders / Jersey torso
      const jerseyGrad = ctx.createLinearGradient(
        def.x - LANGIRT_FIGURE_HALF_W,
        fy - LANGIRT_FIGURE_HALF_H,
        def.x + LANGIRT_FIGURE_HALF_W,
        fy + LANGIRT_FIGURE_HALF_H
      );
      if (def.team === 'red') {
        jerseyGrad.addColorStop(0, '#f87171');
        jerseyGrad.addColorStop(0.5, '#dc2626');
        jerseyGrad.addColorStop(1, '#991b1b');
      } else {
        jerseyGrad.addColorStop(0, '#60a5fa');
        jerseyGrad.addColorStop(0.5, '#2563eb');
        jerseyGrad.addColorStop(1, '#1e40af');
      }
      ctx.fillStyle = jerseyGrad;
      drawRoundRect(
        ctx,
        def.x - LANGIRT_FIGURE_HALF_W + kickShift * 0.35,
        fy - LANGIRT_FIGURE_HALF_H,
        LANGIRT_FIGURE_HALF_W * 2,
        LANGIRT_FIGURE_HALF_H * 2,
        6
      );
      ctx.fill();
      ctx.strokeStyle = isMine ? '#fef08a' : 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = isMine ? 2 : 1.3;
      ctx.stroke();

      // Center jersey white stripe
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(def.x - 2.5 + kickShift * 0.35, fy - 12, 5, 24);

      // Player head
      ctx.fillStyle = '#f3d2b3';
      ctx.beginPath();
      ctx.arc(def.x + kickShift * 0.25, fy, 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Hair cap
      ctx.fillStyle = def.team === 'red' ? '#291711' : '#1e293b';
      ctx.beginPath();
      ctx.arc(
        def.x - attackDir * 1.4 + kickShift * 0.25,
        fy,
        5.5,
        attackDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        attackDir > 0 ? Math.PI * 1.5 : Math.PI * 0.5
      );
      ctx.fill();
    }
  }

  // 8. Impact Sparks & Goal Confetti
  for (const sp of sparks) {
    const a = Math.max(0, Math.min(1, sp.life / sp.maxLife));
    ctx.globalAlpha = a;
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 9. Countdown or GOAL! Banner
  if (state.phase === 'countdown') {
    const remainMs = Math.max(0, state.pauseUntil - Date.now());
    const label = remainMs > 400 ? 'HAZIRLAN...' : 'BAŞLA!';
    drawCenterBanner(ctx, label, '#f59e0b', '#1c1108');
  } else if (
    state.phase === 'goal_pause' ||
    (goalFlash && nowMs < goalFlash.until && state.phase !== 'finished')
  ) {
    const scorer = state.lastScorerTeam ?? goalFlash?.team ?? 'red';
    drawCenterBanner(
      ctx,
      scorer === 'red' ? 'GOOOOL! · KIRMIZI' : 'GOOOOL! · MAVİ',
      scorer === 'red' ? '#ef4444' : '#3b82f6',
      '#ffffff'
    );
  }

  ctx.restore();
}

function drawGoalBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string
) {
  ctx.save();
  ctx.fillStyle = '#0f172a';
  drawRoundRect(ctx, x, y, w, h, 4);
  ctx.fill();

  // Diagonal net mesh
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let ny = y + 10; ny < y + h; ny += 12) {
    ctx.moveTo(x + 2, ny);
    ctx.lineTo(x + w - 2, ny);
  }
  for (let nx = x + 8; nx < x + w; nx += 10) {
    ctx.moveTo(nx, y + 2);
    ctx.lineTo(nx, y + h - 2);
  }
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  drawRoundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
  ctx.restore();
}

function drawCenterBanner(
  ctx: CanvasRenderingContext2D,
  text: string,
  bg: string,
  fg: string
) {
  ctx.save();
  const bw = 340;
  const bh = 68;
  const bx = (LANGIRT_FIELD_W - bw) / 2;
  const by = (LANGIRT_FIELD_H - bh) / 2;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  drawRoundRect(ctx, bx + 4, by + 6, bw, bh, 16);
  ctx.fill();

  ctx.fillStyle = bg;
  drawRoundRect(ctx, bx, by, bw, bh, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, LANGIRT_FIELD_W / 2, LANGIRT_FIELD_H / 2 + 1);
  ctx.restore();
}
