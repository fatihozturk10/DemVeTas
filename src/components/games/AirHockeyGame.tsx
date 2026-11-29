import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Trophy, Users } from 'lucide-react';
import type { CafePlayer, TableSession } from '../../shared/types';
import {
  AIR_HOCKEY_CORNER_R,
  AIR_HOCKEY_GOAL_HALF_H,
  AIR_HOCKEY_H,
  AIR_HOCKEY_MALLET_R,
  AIR_HOCKEY_PUCK_R,
  AIR_HOCKEY_W,
  AIR_HOCKEY_WALL_PAD,
  applyAirHockeyInput,
  clampAirHockeyMalletPos,
  createInitialAirHockeyState,
  stepAirHockeyState,
  type AirHockeyEvent,
  type AirHockeySide,
  type AirHockeyState,
} from '../../shared/airHockey';
import { sound } from '../../game/sound';

interface AirHockeyGameProps {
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

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

interface TrailDot {
  x: number;
  y: number;
  alpha: number;
}

const FRAME_PAD = 28;
const CANVAS_W = AIR_HOCKEY_W + FRAME_PAD * 2;
const CANVAS_H = AIR_HOCKEY_H + FRAME_PAD * 2;

export const AirHockeyGame: React.FC<AirHockeyGameProps> = ({
  session,
  players,
  localPlayerId,
  onAction,
  onRematch,
  onReturnLobby,
  isSpectator = false,
  onSubscribeRealtimeTick,
}) => {
  const state = session.state as AirHockeyState | null;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const localSeatIndex = useMemo(
    () => session.seats.findIndex((id) => id === localPlayerId),
    [session.seats, localPlayerId]
  );

  const localSide: AirHockeySide | null = useMemo(() => {
    if (isSpectator || localSeatIndex < 0 || !state) return null;
    if (localSeatIndex === state.seatSides.redSeat) return 'red';
    if (localSeatIndex === state.seatSides.blueSeat) return 'blue';
    return null;
  }, [isSpectator, localSeatIndex, state]);

  const isLocalPractice = Boolean(state?.practiceMode && !isSpectator && localSide);
  const practiceStateRef = useRef<AirHockeyState | null>(null);
  const [practiceHud, setPracticeHud] = useState<{
    score: { red: number; blue: number };
    phase: AirHockeyState['phase'];
    winner: AirHockeySide | null;
  } | null>(null);

  const latestStateRef = useRef<AirHockeyState | null>(state);
  const lastTickAtRef = useRef<number>(performance.now());
  const simPuckRef = useRef({ x: AIR_HOCKEY_W / 2, y: AIR_HOCKEY_H / 2, vx: 0, vy: 0 });
  const renderMalletsRef = useRef({
    red: { x: 135, y: AIR_HOCKEY_H / 2 },
    blue: { x: AIR_HOCKEY_W - 135, y: AIR_HOCKEY_H / 2 },
  });
  const prevLocalMalletRef = useRef({ x: 135, y: AIR_HOCKEY_H / 2 });
  const localPredictedMalletRef = useRef<{ x: number; y: number } | null>(null);
  const usingPointerRef = useRef<boolean>(false);
  const pendingPointerRef = useRef<{ x: number; y: number } | null>(null);
  const lastSentPointerRef = useRef<{ x: number; y: number } | null>(null);
  const localHitGraceUntilRef = useRef<number>(0);
  const lastLocalHitAtRef = useRef<number>(0);
  const trailRef = useRef<TrailDot[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const lastEventSeqRef = useRef<number>(0);
  const goalFlashRef = useRef<{ side: AirHockeySide; until: number } | null>(null);
  const shakeRef = useRef<number>(0);

  const keysHeldRef = useRef({ up: false, down: false, left: false, right: false });
  const lastKeyVecRef = useRef<{ mx: -1 | 0 | 1; my: -1 | 0 | 1 }>({ mx: 0, my: 0 });
  const pointerDownRef = useRef<boolean>(false);
  const lastPointerSentAtRef = useRef<number>(0);

  const displayPhase = isLocalPractice && practiceHud ? practiceHud.phase : state?.phase ?? 'countdown';
  const displayScore = isLocalPractice && practiceHud ? practiceHud.score : state?.score ?? { red: 0, blue: 0 };
  const displayWinner = isLocalPractice && practiceHud ? practiceHud.winner : state?.winner ?? null;

  const canControl = Boolean(localSide && !isSpectator && state && displayPhase !== 'finished');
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
      const spd = 80 + Math.random() * 270;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.32 + Math.random() * 0.34,
        maxLife: 0.66,
        color,
        size: 2.2 + Math.random() * 3.2,
      });
    }
    if (sparksRef.current.length > 150) {
      sparksRef.current = sparksRef.current.slice(-150);
    }
  }, []);

  const triggerEventEffects = useCallback(
    (evt: AirHockeyEvent, fallbackX: number, fallbackY: number, skipLocalHitDup = false) => {
      const ex = evt.x ?? fallbackX;
      const ey = evt.y ?? fallbackY;

      if (evt.kind === 'hit' || evt.kind === 'power_hit') {
        if (skipLocalHitDup) return;
        const intensity = evt.intensity ?? (evt.kind === 'power_hit' ? 0.95 : 0.55);
        sound.playAirHockeyHit(intensity);
        const col = evt.side === 'red' ? '#f87171' : '#60a5fa';
        spawnSparks(
          ex,
          ey,
          evt.kind === 'power_hit' ? '#fde047' : col,
          evt.kind === 'power_hit' ? 14 : 7
        );
        shockwavesRef.current.push({
          x: ex,
          y: ey,
          r: 14,
          maxR: evt.kind === 'power_hit' ? 76 : 48,
          alpha: 0.78,
          color: evt.kind === 'power_hit' ? '#fbbf24' : col,
        });
        if (evt.kind === 'power_hit') {
          shakeRef.current = Math.max(shakeRef.current, 6);
        }
      } else if (evt.kind === 'wall') {
        sound.playAirHockeyWall();
        spawnSparks(ex, ey, '#38bdf8', 5);
      } else if (evt.kind === 'goal') {
        sound.playGoalWhistle();
        shakeRef.current = 12;
        if (evt.side) {
          goalFlashRef.current = { side: evt.side, until: performance.now() + 1500 };
          spawnSparks(
            evt.side === 'red' ? AIR_HOCKEY_W - 14 : 14,
            AIR_HOCKEY_H / 2,
            evt.side === 'red' ? '#f87171' : '#60a5fa',
            40
          );
        }
      } else if (evt.kind === 'victory') {
        sound.playVictory();
        shakeRef.current = 14;
        if (evt.side) {
          goalFlashRef.current = { side: evt.side, until: performance.now() + 2600 };
          spawnSparks(AIR_HOCKEY_W / 2, AIR_HOCKEY_H / 2, '#fbbf24', 56);
        }
      }
    },
    [spawnSparks]
  );

  // Initialize / reset zero-latency local practice simulation
  const initLocalPractice = useCallback(
    (targetScore: 5 | 7 | 10, puckSpeed: AirHockeyState['puckSpeed'], seatIdx: number) => {
      const fresh = createInitialAirHockeyState(
        [seatIdx >= 0 ? seatIdx : 0],
        { targetScore, puckSpeed },
        true
      );
      practiceStateRef.current = fresh;
      lastEventSeqRef.current = 0;
      goalFlashRef.current = null;
      trailRef.current = [];
      sparksRef.current = [];
      shockwavesRef.current = [];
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
      practiceStateRef.current.puckSpeed !== state.puckSpeed
    ) {
      initLocalPractice(state.targetScore, state.puckSpeed, localSeatIndex);
    }
  }, [isLocalPractice, state?.targetScore, state?.puckSpeed, localSeatIndex, initLocalPractice]);

  const handleRematchClick = useCallback(() => {
    if (isLocalPractice && state) {
      initLocalPractice(state.targetScore, state.puckSpeed, localSeatIndex);
    }
    onRematch();
  }, [isLocalPractice, state, localSeatIndex, initLocalPractice, onRematch]);

  // Process authoritative server state in multiplayer / spectator mode
  const handleIncomingState = useCallback(
    (nextState: AirHockeyState | null) => {
      if (isLocalPracticeRef.current) return;
      latestStateRef.current = nextState;
      lastTickAtRef.current = performance.now();
      if (!nextState) return;

      if (nextState.eventSeq < lastEventSeqRef.current) {
        lastEventSeqRef.current = 0;
        localPredictedMalletRef.current = null;
        localHitGraceUntilRef.current = 0;
        simPuckRef.current = {
          x: nextState.puck.x,
          y: nextState.puck.y,
          vx: nextState.puck.vx,
          vy: nextState.puck.vy,
        };
      }

      const evt = nextState.lastEvent;
      if (evt && evt.seq > lastEventSeqRef.current) {
        lastEventSeqRef.current = evt.seq;
        const isOurHitEcho =
          (evt.kind === 'hit' || evt.kind === 'power_hit') &&
          evt.side === localSide &&
          performance.now() - lastLocalHitAtRef.current < 220;
        if (isOurHitEcho) {
          // Server confirmed our locally predicted strike — resume smooth authoritative sync
          localHitGraceUntilRef.current = 0;
        }
        triggerEventEffects(evt, nextState.puck.x, nextState.puck.y, isOurHitEcho);
      }
    },
    [localSide, triggerEventEffects]
  );

  useEffect(() => {
    handleIncomingState(state);
  }, [state, handleIncomingState]);

  useEffect(() => {
    if (!onSubscribeRealtimeTick) return;
    return onSubscribeRealtimeTick((tableId, rawState) => {
      if (tableId !== session.tableId || !rawState) return;
      handleIncomingState(rawState as AirHockeyState);
    });
  }, [onSubscribeRealtimeTick, session.tableId, handleIncomingState]);

  // Instant 0ms local mallet positioning + trailing-flush 60Hz network dispatch
  const sendPointerTarget = useCallback(
    (clientX: number, clientY: number, force = false) => {
      if (!canControl || !localSide || !canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const rawX = ((clientX - rect.left) / rect.width) * CANVAS_W - FRAME_PAD;
      const rawY = ((clientY - rect.top) / rect.height) * CANVAS_H - FRAME_PAD;
      const clamped = clampAirHockeyMalletPos(localSide, rawX, rawY);

      if (isLocalPracticeRef.current && practiceStateRef.current) {
        applyAirHockeyInput(practiceStateRef.current, localSeatIndexRef.current, {
          kind: 'pointer',
          x: clamped.x,
          y: clamped.y,
        });
        return;
      }

      // Zero-latency local prediction: move rendered mallet immediately on frame 0
      usingPointerRef.current = true;
      localPredictedMalletRef.current = clamped;
      renderMalletsRef.current[localSide].x = clamped.x;
      renderMalletsRef.current[localSide].y = clamped.y;

      const rx = Math.round(clamped.x);
      const ry = Math.round(clamped.y);
      pendingPointerRef.current = { x: rx, y: ry };

      const now = performance.now();
      const prev = lastSentPointerRef.current;
      if (!force && prev && prev.x === rx && prev.y === ry) return;
      if (!force && now - lastPointerSentAtRef.current < 14) return;

      lastPointerSentAtRef.current = now;
      lastSentPointerRef.current = { x: rx, y: ry };
      onAction({ kind: 'pointer', x: rx, y: ry });
    },
    [canControl, localSide, onAction]
  );

  // Keyboard 8-way fallback controls (WASD / Arrows)
  useEffect(() => {
    if (!canControl) return;

    const pushKeyVec = () => {
      const mx: -1 | 0 | 1 =
        keysHeldRef.current.left && !keysHeldRef.current.right
          ? -1
          : keysHeldRef.current.right && !keysHeldRef.current.left
          ? 1
          : 0;
      const my: -1 | 0 | 1 =
        keysHeldRef.current.up && !keysHeldRef.current.down
          ? -1
          : keysHeldRef.current.down && !keysHeldRef.current.up
          ? 1
          : 0;
      if (mx !== 0 || my !== 0) {
        usingPointerRef.current = false;
      }
      if (mx === lastKeyVecRef.current.mx && my === lastKeyVecRef.current.my) return;
      lastKeyVecRef.current = { mx, my };
      if (isLocalPracticeRef.current && practiceStateRef.current) {
        applyAirHockeyInput(practiceStateRef.current, localSeatIndexRef.current, {
          kind: 'keys',
          moveX: mx,
          moveY: my,
        });
      } else {
        onAction({ kind: 'keys', moveX: mx, moveY: my });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') {
        e.preventDefault();
        keysHeldRef.current.up = true;
        pushKeyVec();
      } else if (k === 's' || k === 'arrowdown') {
        e.preventDefault();
        keysHeldRef.current.down = true;
        pushKeyVec();
      } else if (k === 'a' || k === 'arrowleft') {
        e.preventDefault();
        keysHeldRef.current.left = true;
        pushKeyVec();
      } else if (k === 'd' || k === 'arrowright') {
        e.preventDefault();
        keysHeldRef.current.right = true;
        pushKeyVec();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') {
        keysHeldRef.current.up = false;
        pushKeyVec();
      } else if (k === 's' || k === 'arrowdown') {
        keysHeldRef.current.down = false;
        pushKeyVec();
      } else if (k === 'a' || k === 'arrowleft') {
        keysHeldRef.current.left = false;
        pushKeyVec();
      } else if (k === 'd' || k === 'arrowright') {
        keysHeldRef.current.right = false;
        pushKeyVec();
      }
    };

    const onBlur = () => {
      keysHeldRef.current = { up: false, down: false, left: false, right: false };
      pushKeyVec();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [canControl, onAction]);

  // 60FPS Render, Native Practice Physics, & Swept Local Collision Prediction Loop
  useEffect(() => {
    let rafId = 0;
    let lastFrame = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastFrame) / 1000));
      lastFrame = now;

      const canvas = canvasRef.current;
      const usePractice = isLocalPracticeRef.current && Boolean(practiceStateRef.current);
      const st = usePractice ? practiceStateRef.current : latestStateRef.current;

      if (canvas && st) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const tw = Math.round(CANVAS_W * dpr);
        const th = Math.round(CANVAS_H * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          let drawPuckX = st.puck.x;
          let drawPuckY = st.puck.y;
          let puckSpd = Math.hypot(st.puck.vx, st.puck.vy);

          if (usePractice) {
            // === 0.0ms NATIVE LOCAL ARCADE PHYSICS (Solo Practice vs Bot) ===
            const prevPhase = st.phase;
            const prevRed = st.score.red;
            const prevBlue = st.score.blue;
            const prevWinner = st.winner;

            stepAirHockeyState(st, dt, Date.now());

            if (st.lastEvent && st.lastEvent.seq > lastEventSeqRef.current) {
              lastEventSeqRef.current = st.lastEvent.seq;
              triggerEventEffects(st.lastEvent, st.puck.x, st.puck.y, false);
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

            drawPuckX = st.puck.x;
            drawPuckY = st.puck.y;
            puckSpd = Math.hypot(st.puck.vx, st.puck.vy);
            renderMalletsRef.current.red.x = st.mallets.red.x;
            renderMalletsRef.current.red.y = st.mallets.red.y;
            renderMalletsRef.current.blue.x = st.mallets.blue.x;
            renderMalletsRef.current.blue.y = st.mallets.blue.y;
          } else {
            // === ONLINE 1v1 MULTIPLAYER: Trailing Pointer Flush + Swept Local Puck Prediction ===
            if (
              canControlRef.current &&
              pendingPointerRef.current &&
              now - lastPointerSentAtRef.current >= 14
            ) {
              const p = pendingPointerRef.current;
              const last = lastSentPointerRef.current;
              if (!last || last.x !== p.x || last.y !== p.y) {
                lastPointerSentAtRef.current = now;
                lastSentPointerRef.current = { x: p.x, y: p.y };
                onActionRef.current({ kind: 'pointer', x: p.x, y: p.y });
              }
            }

            const elapsed = Math.min(0.045, Math.max(0, (now - lastTickAtRef.current) / 1000));
            const speedScale = st.puckSpeed === 'turbo' ? 1.24 : 1.0;

            // 1. Update rendered mallets (0ms local prediction, extrapolated smooth blend for opponent)
            const prevLocalX = localSide ? prevLocalMalletRef.current.x : 0;
            const prevLocalY = localSide ? prevLocalMalletRef.current.y : 0;

            const sides: AirHockeySide[] = ['red', 'blue'];
            for (const side of sides) {
              const serverM = st.mallets[side];
              const renderM = renderMalletsRef.current[side];

              if (side === localSide && canControlRef.current && st.phase !== 'finished') {
                if (usingPointerRef.current && localPredictedMalletRef.current) {
                  renderM.x = localPredictedMalletRef.current.x;
                  renderM.y = localPredictedMalletRef.current.y;
                } else {
                  const mx =
                    keysHeldRef.current.left && !keysHeldRef.current.right
                      ? -1
                      : keysHeldRef.current.right && !keysHeldRef.current.left
                      ? 1
                      : 0;
                  const my =
                    keysHeldRef.current.up && !keysHeldRef.current.down
                      ? -1
                      : keysHeldRef.current.down && !keysHeldRef.current.up
                      ? 1
                      : 0;
                  if (mx !== 0 || my !== 0) {
                    const len = Math.hypot(mx, my);
                    const keySpd = 760 * speedScale;
                    const next = clampAirHockeyMalletPos(
                      side,
                      renderM.x + (mx / len) * keySpd * dt,
                      renderM.y + (my / len) * keySpd * dt
                    );
                    renderM.x = next.x;
                    renderM.y = next.y;
                    localPredictedMalletRef.current = next;
                  } else {
                    const reconcile = 1 - Math.exp(-16 * dt);
                    renderM.x += (serverM.x - renderM.x) * reconcile;
                    renderM.y += (serverM.y - renderM.y) * reconcile;
                  }
                }
              } else {
                const oppElapsed = Math.min(0.035, elapsed);
                const target = clampAirHockeyMalletPos(
                  side,
                  serverM.x + serverM.vx * oppElapsed,
                  serverM.y + serverM.vy * oppElapsed
                );
                const mBlend = 1 - Math.exp(-36 * dt);
                renderM.x += (target.x - renderM.x) * mBlend;
                renderM.y += (target.y - renderM.y) * mBlend;
              }
            }

            // 2. Step predicted puck with swept local mallet collisions so puck NEVER passes through
            const sp = simPuckRef.current;
            const wp = AIR_HOCKEY_WALL_PAD;
            const minDist = AIR_HOCKEY_PUCK_R + AIR_HOCKEY_MALLET_R;
            const goalTop = AIR_HOCKEY_H / 2 - AIR_HOCKEY_GOAL_HALF_H;
            const goalBot = AIR_HOCKEY_H / 2 + AIR_HOCKEY_GOAL_HALF_H;
            const maxPuckSpeed = 1140 * speedScale;

            if (st.phase === 'playing') {
              const localM = localSide ? renderMalletsRef.current[localSide] : null;
              const localVx = localM ? (localM.x - prevLocalX) / dt : 0;
              const localVy = localM ? (localM.y - prevLocalY) / dt : 0;
              const substeps = 6;
              const subDt = dt / substeps;
              const friction = Math.pow(0.9962, 60 * subDt);

              for (let s = 0; s < substeps; s++) {
                sp.x += sp.vx * subDt;
                sp.y += sp.vy * subDt;
                sp.vx *= friction;
                sp.vy *= friction;

                // Wall bounces
                if (sp.y - AIR_HOCKEY_PUCK_R < wp) {
                  sp.y = wp + AIR_HOCKEY_PUCK_R;
                  sp.vy = Math.abs(sp.vy) * 0.94;
                } else if (sp.y + AIR_HOCKEY_PUCK_R > AIR_HOCKEY_H - wp) {
                  sp.y = AIR_HOCKEY_H - wp - AIR_HOCKEY_PUCK_R;
                  sp.vy = -Math.abs(sp.vy) * 0.94;
                }
                const inMouth = sp.y > goalTop + 6 && sp.y < goalBot - 6;
                if (!inMouth) {
                  if (sp.x - AIR_HOCKEY_PUCK_R < wp) {
                    sp.x = wp + AIR_HOCKEY_PUCK_R;
                    sp.vx = Math.abs(sp.vx) * 0.94;
                  } else if (sp.x + AIR_HOCKEY_PUCK_R > AIR_HOCKEY_W - wp) {
                    sp.x = AIR_HOCKEY_W - wp - AIR_HOCKEY_PUCK_R;
                    sp.vx = -Math.abs(sp.vx) * 0.94;
                  }
                }

                // Swept local mallet collision check (0ms impact response!)
                if (localSide && localM && canControlRef.current) {
                  const frac = (s + 1) / substeps;
                  const mx = prevLocalX + (localM.x - prevLocalX) * frac;
                  const my = prevLocalY + (localM.y - prevLocalY) * frac;
                  const dx = sp.x - mx;
                  const dy = sp.y - my;
                  const distSq = dx * dx + dy * dy;
                  if (distSq < minDist * minDist) {
                    const dist = Math.sqrt(distSq);
                    const nx = dist > 0.001 ? dx / dist : localSide === 'red' ? 1 : -1;
                    const ny = dist > 0.001 ? dy / dist : 0;
                    const overlap = minDist - dist + 0.8;
                    sp.x += nx * overlap;
                    sp.y += ny * overlap;

                    const rvx = sp.vx - localVx;
                    const rvy = sp.vy - localVy;
                    const relNormal = rvx * nx + rvy * ny;
                    if (relNormal < 0) {
                      sp.vx -= 1.96 * relNormal * nx;
                      sp.vy -= 1.96 * relNormal * ny;
                      sp.vx += localVx * 0.24;
                      sp.vy += localVy * 0.24;
                    } else {
                      sp.vx += nx * 130 + localVx * 0.55;
                      sp.vy += ny * 130 + localVy * 0.55;
                    }

                    const curSpd = Math.hypot(sp.vx, sp.vy);
                    if (curSpd > maxPuckSpeed) {
                      sp.vx = (sp.vx / curSpd) * maxPuckSpeed;
                      sp.vy = (sp.vy / curSpd) * maxPuckSpeed;
                    } else if (curSpd < 150) {
                      const boost = 150 / Math.max(1, curSpd);
                      sp.vx *= boost;
                      sp.vy *= boost;
                    }

                    localHitGraceUntilRef.current = now + 150;
                    if (now - lastLocalHitAtRef.current > 90) {
                      lastLocalHitAtRef.current = now;
                      const intensity = Math.min(1, curSpd / (860 * speedScale));
                      triggerEventEffects(
                        {
                          seq: 0,
                          kind: intensity > 0.72 ? 'power_hit' : 'hit',
                          side: localSide,
                          x: mx + nx * AIR_HOCKEY_MALLET_R,
                          y: my + ny * AIR_HOCKEY_MALLET_R,
                          intensity,
                          at: Date.now(),
                        },
                        sp.x,
                        sp.y,
                        false
                      );
                      // Flush strike coordinate to server immediately
                      const rx = Math.round(localM.x);
                      const ry = Math.round(localM.y);
                      lastPointerSentAtRef.current = now;
                      lastSentPointerRef.current = { x: rx, y: ry };
                      onActionRef.current({ kind: 'pointer', x: rx, y: ry });
                    }
                  }
                }
              }

              // Reconcile smoothly with authoritative server puck outside brief local-hit RTT grace
              if (now >= localHitGraceUntilRef.current) {
                const wallMin = wp + AIR_HOCKEY_PUCK_R;
                let targetX = st.puck.x + st.puck.vx * elapsed;
                let targetY = st.puck.y + st.puck.vy * elapsed;
                targetY = Math.max(wallMin, Math.min(AIR_HOCKEY_H - wallMin, targetY));
                if (Math.abs(targetY - AIR_HOCKEY_H / 2) >= AIR_HOCKEY_GOAL_HALF_H) {
                  targetX = Math.max(wallMin, Math.min(AIR_HOCKEY_W - wallMin, targetX));
                }

                const err = Math.hypot(targetX - sp.x, targetY - sp.y);
                if (err > 130) {
                  sp.x = targetX;
                  sp.y = targetY;
                  sp.vx = st.puck.vx;
                  sp.vy = st.puck.vy;
                } else {
                  const posBlend = 1 - Math.exp(-20 * dt);
                  const velBlend = 1 - Math.exp(-24 * dt);
                  sp.x += (targetX - sp.x) * posBlend;
                  sp.y += (targetY - sp.y) * posBlend;
                  sp.vx += (st.puck.vx - sp.vx) * velBlend;
                  sp.vy += (st.puck.vy - sp.vy) * velBlend;
                }
              }
            } else {
              localHitGraceUntilRef.current = 0;
              sp.vx = st.puck.vx;
              sp.vy = st.puck.vy;
              const distPuck = Math.hypot(st.puck.x - sp.x, st.puck.y - sp.y);
              if (distPuck > 90) {
                sp.x = st.puck.x;
                sp.y = st.puck.y;
              } else {
                const blend = 1 - Math.exp(-32 * dt);
                sp.x += (st.puck.x - sp.x) * blend;
                sp.y += (st.puck.y - sp.y) * blend;
              }
            }

            if (localSide) {
              prevLocalMalletRef.current.x = renderMalletsRef.current[localSide].x;
              prevLocalMalletRef.current.y = renderMalletsRef.current[localSide].y;
            }

            // Final visual anti-overlap guard so puck NEVER renders inside either mallet
            drawPuckX = sp.x;
            drawPuckY = sp.y;
            if (st.phase === 'playing') {
              for (const side of sides) {
                const rm = renderMalletsRef.current[side];
                const dx = drawPuckX - rm.x;
                const dy = drawPuckY - rm.y;
                const d = Math.hypot(dx, dy);
                if (d < minDist) {
                  const nx = d > 0.001 ? dx / d : side === 'red' ? 1 : -1;
                  const ny = d > 0.001 ? dy / d : 0;
                  drawPuckX = rm.x + nx * minDist;
                  drawPuckY = rm.y + ny * minDist;
                }
              }
            }
            puckSpd = Math.hypot(sp.vx, sp.vy);
          }

          // Puck trail on high-speed glides
          if (st.phase === 'playing' && puckSpd > 240) {
            trailRef.current.push({ x: drawPuckX, y: drawPuckY, alpha: 0.48 });
            if (trailRef.current.length > 14) trailRef.current.shift();
          }
          for (const dot of trailRef.current) {
            dot.alpha = Math.max(0, dot.alpha - dt * 2.6);
          }
          trailRef.current = trailRef.current.filter((d) => d.alpha > 0.02);

          // Update sparks
          for (const spk of sparksRef.current) {
            spk.x += spk.vx * dt;
            spk.y += spk.vy * dt;
            spk.vx *= Math.pow(0.18, dt);
            spk.vy *= Math.pow(0.18, dt);
            spk.life -= dt;
          }
          sparksRef.current = sparksRef.current.filter((spk) => spk.life > 0);

          // Update shockwaves
          for (const sw of shockwavesRef.current) {
            sw.r += (sw.maxR - sw.r) * (1 - Math.exp(-12 * dt));
            sw.alpha = Math.max(0, sw.alpha - dt * 2.8);
          }
          shockwavesRef.current = shockwavesRef.current.filter((sw) => sw.alpha > 0.02);

          shakeRef.current = Math.max(0, shakeRef.current - dt * 28);

          ctx.save();
          ctx.scale(dpr, dpr);
          if (shakeRef.current > 0.2) {
            ctx.translate(
              (Math.random() - 0.5) * shakeRef.current,
              (Math.random() - 0.5) * shakeRef.current
            );
          }

          renderAirHockeyRink(
            ctx,
            st,
            drawPuckX,
            drawPuckY,
            renderMalletsRef.current,
            localSide,
            trailRef.current,
            sparksRef.current,
            shockwavesRef.current,
            goalFlashRef.current,
            now
          );
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [localSide, triggerEventEffects]);

  if (!state) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-amber-200/70">
        Hava Hokeyi masası hazırlanıyor...
      </div>
    );
  }

  const redPid = session.seats[state.seatSides.redSeat];
  const bluePid = state.seatSides.blueSeat >= 0 ? session.seats[state.seatSides.blueSeat] : null;
  const redName = (redPid && players[redPid]?.name) || 'Kırmızı';
  const blueName = state.practiceMode
    ? 'Kafe Botu'
    : (bluePid && players[bluePid]?.name) || 'Mavi';

  return (
    <div className="flex w-full flex-col gap-3">
      {/* Top Broadcast Scoreboard */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl border border-amber-500/25 bg-gradient-to-b from-[#291910] to-[#190f09] px-4 py-2.5 shadow-lg">
        <div className="flex items-center gap-2.5">
          <span className="h-3.5 w-3.5 rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.85)]" />
          <div className="min-w-0">
            <div className="truncate text-xs font-extrabold uppercase tracking-wider text-red-300 sm:text-sm">
              {redName}
            </div>
            <div className="text-[10px] text-red-200/60">
              {localSide === 'red' ? 'Senin Kalen (Sol)' : 'Kırmızı Kale'}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div className="flex items-center gap-3 rounded-xl border border-amber-400/35 bg-[#120b07] px-4 py-1.5 shadow-inner">
            <span className="font-mono text-2xl font-black text-red-400 sm:text-3xl">
              {displayScore.red}
            </span>
            <span className="text-sm font-bold text-amber-400/50">—</span>
            <span className="font-mono text-2xl font-black text-sky-400 sm:text-3xl">
              {displayScore.blue}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-amber-200/65">
            <span>{state.practiceMode ? 'Pratik · Bot' : '1v1 Maç'}</span>
            <span>•</span>
            <span>Hedef: {state.targetScore}</span>
            {state.puckSpeed === 'turbo' && (
              <>
                <span>•</span>
                <span className="text-amber-300">Turbo</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 text-right">
          <div className="min-w-0">
            <div className="truncate text-xs font-extrabold uppercase tracking-wider text-sky-300 sm:text-sm">
              {blueName}
            </div>
            <div className="text-[10px] text-sky-200/60">
              {localSide === 'blue' ? 'Senin Kalen (Sağ)' : 'Mavi Kale'}
            </div>
          </div>
          <span className="h-3.5 w-3.5 rounded-full bg-sky-500 shadow-[0_0_10px_rgba(56,189,248,0.85)]" />
        </div>
      </div>

      {/* Main Air Hockey Rink Canvas */}
      <div className="relative mx-auto w-full max-w-[920px] select-none overflow-hidden rounded-2xl border border-amber-500/30 bg-[#120b07] shadow-2xl">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (!canControl) return;
            pointerDownRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            sendPointerTarget(e.clientX, e.clientY, true);
          }}
          onPointerMove={(e) => {
            if (!canControl) return;
            if (pointerDownRef.current || e.pointerType === 'mouse') {
              sendPointerTarget(e.clientX, e.clientY);
            }
          }}
          onPointerUp={() => {
            pointerDownRef.current = false;
          }}
          onPointerCancel={() => {
            pointerDownRef.current = false;
          }}
          className="block aspect-[956/576] w-full touch-none cursor-none"
        />

        {/* Victory Overlay */}
        {displayPhase === 'finished' && displayWinner && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
            <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-amber-400/45 bg-gradient-to-b from-[#2b1a10] to-[#1a0f09] p-6 text-center shadow-2xl">
              <div
                className={`mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border ${
                  displayWinner === 'red'
                    ? 'border-red-400/60 bg-red-500/20 text-red-300'
                    : 'border-sky-400/60 bg-sky-500/20 text-sky-300'
                }`}
              >
                <Trophy className="h-7 w-7" />
              </div>
              <h3 className="font-display text-2xl font-extrabold text-amber-100">
                {displayWinner === 'red' ? `${redName} Kazandı!` : `${blueName} Kazandı!`}
              </h3>
              <p className="mt-1 font-mono text-lg font-bold text-amber-300">
                {displayScore.red} — {displayScore.blue}
              </p>
              <p className="mt-2 text-xs text-amber-200/75">
                {state.practiceMode
                  ? 'Pratik maç tamamlandı.'
                  : 'Kazanana +200 Jeton, katılımcıya +65 Jeton ödül verildi!'}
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
                      Lobi
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-[#1c120c]/90 px-4 py-2 text-xs text-amber-200/80">
        {localSide ? (
          <span>
            <strong className="text-amber-100">Fare / Parmağını</strong> saha üzerinde gezdirerek tokmağını yönet (veya{' '}
            <strong className="text-amber-100">WASD / Ok Tuşları</strong>). Hızlı savurarak sert şut vurabilirsin!
          </span>
        ) : (
          <span>İzleyici modundasın — canlı Hava Hokeyi karşılaşmasını izliyorsun.</span>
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

function renderAirHockeyRink(
  ctx: CanvasRenderingContext2D,
  state: AirHockeyState,
  puckX: number,
  puckY: number,
  mallets: { red: { x: number; y: number }; blue: { x: number; y: number } },
  localSide: AirHockeySide | null,
  trail: TrailDot[],
  sparks: Spark[],
  shockwaves: Shockwave[],
  goalFlash: { side: AirHockeySide; until: number } | null,
  nowMs: number
) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // 1. Sleek Brushed Dark-Steel & Mahogany Arcade Cabinet Rail
  const cabGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  cabGrad.addColorStop(0, '#27272a');
  cabGrad.addColorStop(0.5, '#18181b');
  cabGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = cabGrad;
  drawRoundRect(ctx, 3, 3, CANVAS_W - 6, CANVAS_H - 6, 26);
  ctx.fill();

  // Glowing side LED accent rails (Red left half, Sky-Blue right half)
  const flashingGoal = goalFlash && nowMs < goalFlash.until ? goalFlash.side : null;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle =
    flashingGoal === 'red' ? '#ef4444' : flashingGoal === 'blue' ? '#38bdf8' : '#71717a';
  drawRoundRect(ctx, 5, 5, CANVAS_W - 10, CANVAS_H - 10, 24);
  ctx.stroke();

  // Top & Bottom LED accent strips split by half
  ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
  ctx.fillRect(FRAME_PAD + 28, 10, AIR_HOCKEY_W / 2 - 42, 4);
  ctx.fillRect(FRAME_PAD + 28, CANVAS_H - 14, AIR_HOCKEY_W / 2 - 42, 4);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
  ctx.fillRect(FRAME_PAD + AIR_HOCKEY_W / 2 + 14, 10, AIR_HOCKEY_W / 2 - 42, 4);
  ctx.fillRect(FRAME_PAD + AIR_HOCKEY_W / 2 + 14, CANVAS_H - 14, AIR_HOCKEY_W / 2 - 42, 4);

  ctx.save();
  ctx.translate(FRAME_PAD, FRAME_PAD);

  const wp = AIR_HOCKEY_WALL_PAD;
  const cy = AIR_HOCKEY_H / 2;

  // 2. Crisp Bright Air-Cushion Rink Deck
  const iceGrad = ctx.createRadialGradient(
    AIR_HOCKEY_W / 2,
    cy,
    40,
    AIR_HOCKEY_W / 2,
    cy,
    AIR_HOCKEY_W * 0.65
  );
  iceGrad.addColorStop(0, '#f8fcff');
  iceGrad.addColorStop(0.7, '#e6f2fa');
  iceGrad.addColorStop(1, '#d1e4f2');
  ctx.fillStyle = iceGrad;
  drawRoundRect(ctx, wp, wp, AIR_HOCKEY_W - wp * 2, AIR_HOCKEY_H - wp * 2, AIR_HOCKEY_CORNER_R);
  ctx.fill();

  // Clip interior markings & air-vent grid cleanly to rounded rink
  ctx.save();
  drawRoundRect(ctx, wp, wp, AIR_HOCKEY_W - wp * 2, AIR_HOCKEY_H - wp * 2, AIR_HOCKEY_CORNER_R);
  ctx.clip();

  // Subtle air-table micro vent dots
  ctx.fillStyle = 'rgba(100, 116, 139, 0.14)';
  for (let gx = wp + 26; gx < AIR_HOCKEY_W - wp - 16; gx += 32) {
    for (let gy = wp + 24; gy < AIR_HOCKEY_H - wp - 16; gy += 32) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle half-court tint for player's own side
  if (localSide === 'red') {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.035)';
    ctx.fillRect(wp, wp, AIR_HOCKEY_W / 2 - wp, AIR_HOCKEY_H - wp * 2);
  } else if (localSide === 'blue') {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.04)';
    ctx.fillRect(AIR_HOCKEY_W / 2, wp, AIR_HOCKEY_W / 2 - wp, AIR_HOCKEY_H - wp * 2);
  }

  // Classic Rink Lines: Blue Attack Lines + Red Center Line
  ctx.strokeStyle = 'rgba(37, 99, 235, 0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(AIR_HOCKEY_W * 0.31, wp);
  ctx.lineTo(AIR_HOCKEY_W * 0.31, AIR_HOCKEY_H - wp);
  ctx.moveTo(AIR_HOCKEY_W * 0.69, wp);
  ctx.lineTo(AIR_HOCKEY_W * 0.69, AIR_HOCKEY_H - wp);
  ctx.stroke();

  // Center crimson line & face-off circle
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(AIR_HOCKEY_W / 2, wp);
  ctx.lineTo(AIR_HOCKEY_W / 2, AIR_HOCKEY_H - wp);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(220, 38, 38, 0.5)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(AIR_HOCKEY_W / 2, cy, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(220, 38, 38, 0.65)';
  ctx.beginPath();
  ctx.arc(AIR_HOCKEY_W / 2, cy, 7, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right Serve Face-off Circles
  for (const fx of [AIR_HOCKEY_W * 0.31, AIR_HOCKEY_W * 0.69]) {
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(fx, cy, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(37, 99, 235, 0.45)';
    ctx.beginPath();
    ctx.arc(fx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Goal Crease Semi-Circles
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
  ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(wp, cy, AIR_HOCKEY_GOAL_HALF_H + 14, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
  ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.beginPath();
  ctx.arc(AIR_HOCKEY_W - wp, cy, AIR_HOCKEY_GOAL_HALF_H + 14, Math.PI / 2, Math.PI * 1.5);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Inner metallic rink rim border
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, wp, wp, AIR_HOCKEY_W - wp * 2, AIR_HOCKEY_H - wp * 2, AIR_HOCKEY_CORNER_R);
  ctx.stroke();

  // 3. Recessed Illuminated Goal Slots
  const goalTop = cy - AIR_HOCKEY_GOAL_HALF_H;
  const goalH = AIR_HOCKEY_GOAL_HALF_H * 2;
  drawGoalSlot(ctx, -8, goalTop, wp + 10, goalH, '#ef4444', flashingGoal === 'blue');
  drawGoalSlot(ctx, AIR_HOCKEY_W - wp - 2, goalTop, wp + 10, goalH, '#38bdf8', flashingGoal === 'red');

  // 4. Shockwaves
  for (const sw of shockwaves) {
    ctx.save();
    ctx.globalAlpha = sw.alpha;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Glowing Puck Motion Trail & Puck
  for (const dot of trail) {
    ctx.fillStyle = `rgba(245, 158, 11, ${(dot.alpha * 0.42).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, AIR_HOCKEY_PUCK_R * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Puck shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.beginPath();
  ctx.arc(puckX + 3, puckY + 4, AIR_HOCKEY_PUCK_R, 0, Math.PI * 2);
  ctx.fill();

  // High-contrast vibrant amber-crimson arcade puck
  const puckGrad = ctx.createRadialGradient(
    puckX - 5,
    puckY - 5,
    3,
    puckX,
    puckY,
    AIR_HOCKEY_PUCK_R
  );
  puckGrad.addColorStop(0, '#fef08a');
  puckGrad.addColorStop(0.55, '#f59e0b');
  puckGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = puckGrad;
  ctx.beginPath();
  ctx.arc(puckX, puckY, AIR_HOCKEY_PUCK_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Inner concentric puck ring
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(puckX, puckY, AIR_HOCKEY_PUCK_R * 0.56, 0, Math.PI * 2);
  ctx.stroke();

  // 6. 3D Shaded Striker Mallets (Red & Blue)
  drawMallet(
    ctx,
    mallets.red.x,
    mallets.red.y,
    'red',
    localSide === 'red',
    state.mallets.red.hitFlash
  );
  drawMallet(
    ctx,
    mallets.blue.x,
    mallets.blue.y,
    'blue',
    localSide === 'blue',
    state.mallets.blue.hitFlash
  );

  // 7. Impact Sparks
  for (const sp of sparks) {
    ctx.globalAlpha = Math.max(0, Math.min(1, sp.life / sp.maxLife));
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 8. Countdown / GOAL Banner
  if (state.phase === 'countdown') {
    const remain = Math.max(0, state.pauseUntil - Date.now());
    drawRinkBanner(ctx, remain > 350 ? 'HAZIRLAN...' : 'BAŞLA!', '#f59e0b', '#1c1108');
  } else if (
    state.phase === 'goal_pause' ||
    (goalFlash && nowMs < goalFlash.until && state.phase !== 'finished')
  ) {
    const scorer = state.lastScorerSide ?? goalFlash?.side ?? 'red';
    drawRinkBanner(
      ctx,
      scorer === 'red' ? 'GOOOOL! · KIRMIZI' : 'GOOOOL! · MAVİ',
      scorer === 'red' ? '#ef4444' : '#0284c7',
      '#ffffff'
    );
  }

  ctx.restore();
}

function drawGoalSlot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string,
  flashing: boolean
) {
  ctx.save();
  ctx.fillStyle = flashing ? accent : '#090d16';
  drawRoundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = flashing ? 4.5 : 3;
  ctx.stroke();
  ctx.restore();
}

function drawMallet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: AirHockeySide,
  isMine: boolean,
  hitFlash: number
) {
  ctx.save();

  // Subtle player halo ring under your mallet
  if (isMine) {
    ctx.strokeStyle =
      side === 'red' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, AIR_HOCKEY_MALLET_R + 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hit flash ring
  if (hitFlash > 0.05) {
    ctx.strokeStyle = `rgba(251, 191, 36, ${(hitFlash * 0.9).toFixed(3)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, AIR_HOCKEY_MALLET_R + (1 - hitFlash) * 14, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.arc(x + 3, y + 5, AIR_HOCKEY_MALLET_R, 0, Math.PI * 2);
  ctx.fill();

  // Outer mallet bumper disc
  const outerGrad = ctx.createRadialGradient(
    x - 9,
    y - 9,
    4,
    x,
    y,
    AIR_HOCKEY_MALLET_R
  );
  if (side === 'red') {
    outerGrad.addColorStop(0, '#fca5a5');
    outerGrad.addColorStop(0.5, '#dc2626');
    outerGrad.addColorStop(1, '#7f1d1d');
  } else {
    outerGrad.addColorStop(0, '#7dd3fc');
    outerGrad.addColorStop(0.5, '#0284c7');
    outerGrad.addColorStop(1, '#1e3a8a');
  }
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(x, y, AIR_HOCKEY_MALLET_R, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isMine ? '#fef08a' : 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = isMine ? 2.6 : 1.8;
  ctx.stroke();

  // Recessed inner tray
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.arc(x, y, AIR_HOCKEY_MALLET_R * 0.64, 0, Math.PI * 2);
  ctx.fill();

  // Raised tactile central grip knob
  const knobGrad = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, 13);
  if (side === 'red') {
    knobGrad.addColorStop(0, '#fecaca');
    knobGrad.addColorStop(0.55, '#ef4444');
    knobGrad.addColorStop(1, '#991b1b');
  } else {
    knobGrad.addColorStop(0, '#bae6fd');
    knobGrad.addColorStop(0.55, '#38bdf8');
    knobGrad.addColorStop(1, '#0369a1');
  }
  ctx.fillStyle = knobGrad;
  ctx.beginPath();
  ctx.arc(x, y, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

function drawRinkBanner(
  ctx: CanvasRenderingContext2D,
  text: string,
  bg: string,
  fg: string
) {
  ctx.save();
  const bw = 340;
  const bh = 66;
  const bx = (AIR_HOCKEY_W - bw) / 2;
  const by = (AIR_HOCKEY_H - bh) / 2;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  drawRoundRect(ctx, bx + 4, by + 6, bw, bh, 16);
  ctx.fill();

  ctx.fillStyle = bg;
  drawRoundRect(ctx, bx, by, bw, bh, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = '900 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, AIR_HOCKEY_W / 2, AIR_HOCKEY_H / 2 + 1);
  ctx.restore();
}
