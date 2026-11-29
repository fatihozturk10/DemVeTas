export type LangirtTeam = 'red' | 'blue';
export type LangirtRole = 'all' | 'atk' | 'def';
export type LangirtBallSpeed = 'normal' | 'turbo';

export interface LangirtOptions {
  targetScore: 5 | 7 | 10;
  ballSpeed: LangirtBallSpeed;
}

export const DEFAULT_LANGIRT_OPTIONS: LangirtOptions = {
  targetScore: 5,
  ballSpeed: 'normal',
};

// Logical field coordinates
export const LANGIRT_FIELD_W = 900;
export const LANGIRT_FIELD_H = 540;
export const LANGIRT_GOAL_HALF_H = 88;
export const LANGIRT_BALL_R = 11;
export const LANGIRT_FIGURE_HALF_W = 9;
export const LANGIRT_FIGURE_HALF_H = 17;
export const LANGIRT_WALL_PAD = 18;
export const LANGIRT_CORNER_BEVEL = 42;

export interface LangirtRodDef {
  index: number;
  team: LangirtTeam;
  role: 'def' | 'atk';
  x: number;
  count: number;
  spacing: number;
  maxOffset: number;
}

export const LANGIRT_RODS: LangirtRodDef[] = [
  // Left-to-right classic European 1-2-5-3 layout
  { index: 0, team: 'red', role: 'def', x: 64, count: 1, spacing: 0, maxOffset: 94 }, // Red GK
  { index: 1, team: 'red', role: 'def', x: 168, count: 2, spacing: 168, maxOffset: 140 }, // Red Def
  { index: 2, team: 'blue', role: 'atk', x: 280, count: 3, spacing: 124, maxOffset: 108 }, // Blue Fwd
  { index: 3, team: 'red', role: 'atk', x: 392, count: 5, spacing: 84, maxOffset: 76 }, // Red Mid
  { index: 4, team: 'blue', role: 'atk', x: 508, count: 5, spacing: 84, maxOffset: 76 }, // Blue Mid
  { index: 5, team: 'red', role: 'atk', x: 620, count: 3, spacing: 124, maxOffset: 108 }, // Red Fwd
  { index: 6, team: 'blue', role: 'def', x: 732, count: 2, spacing: 168, maxOffset: 140 }, // Blue Def
  { index: 7, team: 'blue', role: 'def', x: 836, count: 1, spacing: 0, maxOffset: 94 }, // Blue GK
];

export interface LangirtRodState {
  offsetY: number;
  vy: number;
  kickTimer: number; // > 0 during active forward whip kick
  kickCooldown: number;
}

export interface LangirtSeatAssignment {
  seatIndex: number;
  team: LangirtTeam;
  role: LangirtRole;
  isBot?: boolean;
}

export interface LangirtSeatInput {
  moveDir: -1 | 0 | 1;
  targetNormY: number | null; // -1..1 normalized pointer offset
  kickQueued: boolean;
}

export interface LangirtEvent {
  seq: number;
  kind: 'hit' | 'kick' | 'wall' | 'goal' | 'victory';
  team?: LangirtTeam;
  x?: number;
  y?: number;
  at: number;
}

export interface LangirtState {
  phase: 'countdown' | 'playing' | 'goal_pause' | 'finished';
  targetScore: 5 | 7 | 10;
  ballSpeed: LangirtBallSpeed;
  score: { red: number; blue: number };
  winner: LangirtTeam | null;
  ball: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    spin: number;
    lastTouchTeam: LangirtTeam | null;
  };
  rods: LangirtRodState[];
  assignments: LangirtSeatAssignment[];
  inputs: Record<number, LangirtSeatInput>;
  pauseUntil: number;
  lastScorerTeam: LangirtTeam | null;
  stuckTimer: number;
  serveTo: LangirtTeam;
  eventSeq: number;
  lastEvent: LangirtEvent | null;
  practiceMode: boolean;
}

export function getFigureYs(rodIndex: number, offsetY: number): number[] {
  const def = LANGIRT_RODS[rodIndex];
  const centerY = LANGIRT_FIELD_H / 2 + offsetY;
  if (def.count === 1) return [centerY];
  const ys: number[] = [];
  const halfSpan = ((def.count - 1) * def.spacing) / 2;
  for (let i = 0; i < def.count; i++) {
    ys.push(centerY - halfSpan + i * def.spacing);
  }
  return ys;
}

export function buildSeatAssignments(
  activeSeats: number[],
  practiceMode: boolean
): LangirtSeatAssignment[] {
  if (practiceMode) {
    const humanSeat = activeSeats[0] ?? 0;
    return [
      { seatIndex: humanSeat, team: 'red', role: 'all', isBot: false },
      { seatIndex: -1, team: 'blue', role: 'all', isBot: true },
    ];
  }

  // Even seats (0, 2) = Red team, Odd seats (1, 3) = Blue team
  const redSeats = activeSeats.filter((s) => s % 2 === 0).sort((a, b) => a - b);
  const blueSeats = activeSeats.filter((s) => s % 2 === 1).sort((a, b) => a - b);

  // Fallback if somehow everyone sat on one color: rebalance cleanly
  if (redSeats.length === 0 && blueSeats.length >= 2) {
    const moved = blueSeats.shift()!;
    redSeats.push(moved);
  } else if (blueSeats.length === 0 && redSeats.length >= 2) {
    const moved = redSeats.pop()!;
    blueSeats.push(moved);
  }

  const out: LangirtSeatAssignment[] = [];

  if (redSeats.length === 1) {
    out.push({ seatIndex: redSeats[0], team: 'red', role: 'all' });
  } else if (redSeats.length >= 2) {
    // Seat 0 = Attack (Mid + Fwd), Seat 2 = Defense (GK + Def)
    out.push({ seatIndex: redSeats[0], team: 'red', role: 'atk' });
    out.push({ seatIndex: redSeats[1], team: 'red', role: 'def' });
  }

  if (blueSeats.length === 1) {
    out.push({ seatIndex: blueSeats[0], team: 'blue', role: 'all' });
  } else if (blueSeats.length >= 2) {
    // Seat 1 = Attack (Mid + Fwd), Seat 3 = Defense (GK + Def)
    out.push({ seatIndex: blueSeats[0], team: 'blue', role: 'atk' });
    out.push({ seatIndex: blueSeats[1], team: 'blue', role: 'def' });
  }

  return out;
}

export function getControlledRodIndices(assignment: LangirtSeatAssignment): number[] {
  return LANGIRT_RODS.filter(
    (r) => r.team === assignment.team && (assignment.role === 'all' || r.role === assignment.role)
  ).map((r) => r.index);
}

function makeServeVelocity(serveTo: LangirtTeam, ballSpeed: LangirtBallSpeed) {
  const baseSpeed = ballSpeed === 'turbo' ? 375 : 300;
  const dirX = serveTo === 'red' ? -1 : 1;
  const angle = (Math.random() - 0.5) * 0.92;
  return {
    vx: Math.cos(angle) * baseSpeed * dirX,
    vy: Math.sin(angle) * baseSpeed,
  };
}

export function createInitialLangirtState(
  activeSeats: number[],
  options?: Partial<LangirtOptions>,
  practiceMode = false
): LangirtState {
  const targetScore =
    options?.targetScore === 7 || options?.targetScore === 10 ? options.targetScore : 5;
  const ballSpeed: LangirtBallSpeed = options?.ballSpeed === 'turbo' ? 'turbo' : 'normal';
  const assignments = buildSeatAssignments(activeSeats, practiceMode);
  const inputs: Record<number, LangirtSeatInput> = {};
  for (const a of assignments) {
    if (a.seatIndex >= 0) {
      inputs[a.seatIndex] = { moveDir: 0, targetNormY: null, kickQueued: false };
    }
  }
  const serveTo: LangirtTeam = Math.random() < 0.5 ? 'red' : 'blue';
  const now = Date.now();
  return {
    phase: 'countdown',
    targetScore,
    ballSpeed,
    score: { red: 0, blue: 0 },
    winner: null,
    ball: {
      x: LANGIRT_FIELD_W / 2,
      y: LANGIRT_FIELD_H / 2,
      vx: 0,
      vy: 0,
      spin: 0,
      lastTouchTeam: null,
    },
    rods: LANGIRT_RODS.map(() => ({
      offsetY: 0,
      vy: 0,
      kickTimer: 0,
      kickCooldown: 0,
    })),
    assignments,
    inputs,
    pauseUntil: now + 1100,
    lastScorerTeam: null,
    stuckTimer: 0,
    serveTo,
    eventSeq: 0,
    lastEvent: null,
    practiceMode,
  };
}

export function applyLangirtInput(
  state: LangirtState,
  seatIndex: number,
  action: Record<string, unknown>
): void {
  if (state.phase === 'finished') return;
  const input = state.inputs[seatIndex];
  if (!input) return;

  if (action.kind === 'input') {
    if (action.moveDir === -1 || action.moveDir === 0 || action.moveDir === 1) {
      input.moveDir = action.moveDir;
      if (action.moveDir !== 0) {
        input.targetNormY = null;
      }
    }
    if (action.targetNormY === null) {
      input.targetNormY = null;
    } else if (typeof action.targetNormY === 'number' && Number.isFinite(action.targetNormY)) {
      input.targetNormY = Math.max(-1, Math.min(1, action.targetNormY));
    }
    if (action.kick === true) {
      input.kickQueued = true;
    }
  } else if (action.kind === 'kick') {
    input.kickQueued = true;
  }
}

function updateBotInput(state: LangirtState, botTeam: LangirtTeam): {
  desiredOffsetByRod: Map<number, number>;
  kickRods: Set<number>;
} {
  const desiredOffsetByRod = new Map<number, number>();
  const kickRods = new Set<number>();
  const ball = state.ball;
  const centerY = LANGIRT_FIELD_H / 2;
  const lookAheadY = Math.max(
    LANGIRT_WALL_PAD + 20,
    Math.min(LANGIRT_FIELD_H - LANGIRT_WALL_PAD - 20, ball.y + ball.vy * 0.085)
  );

  for (const def of LANGIRT_RODS) {
    if (def.team !== botTeam) continue;
    const rod = state.rods[def.index];
    // Find the figure closest to the ball's predicted Y and align it
    const currentYs = getFigureYs(def.index, rod.offsetY);
    let bestFigOffset = 0;
    let bestDist = Infinity;
    const halfSpan = ((def.count - 1) * def.spacing) / 2;
    for (let i = 0; i < def.count; i++) {
      const figRelY = -halfSpan + i * def.spacing;
      const desiredOffset = Math.max(
        -def.maxOffset,
        Math.min(def.maxOffset, lookAheadY - (centerY + figRelY))
      );
      const dist = Math.abs(currentYs[i] - lookAheadY);
      if (dist < bestDist) {
        bestDist = dist;
        bestFigOffset = desiredOffset;
      }
    }
    desiredOffsetByRod.set(def.index, bestFigOffset);

    // Kick when ball is right in front of or reaching this rod
    const dx = ball.x - def.x;
    const inFront = botTeam === 'blue' ? dx <= 16 && dx >= -34 : dx >= -16 && dx <= 34;
    if (inFront && bestDist < 28 && rod.kickCooldown <= 0) {
      kickRods.add(def.index);
    }
  }

  return { desiredOffsetByRod, kickRods };
}

function emitEvent(
  state: LangirtState,
  kind: LangirtEvent['kind'],
  now: number,
  extra?: { team?: LangirtTeam; x?: number; y?: number }
) {
  state.eventSeq += 1;
  state.lastEvent = {
    seq: state.eventSeq,
    kind,
    team: extra?.team,
    x: extra?.x,
    y: extra?.y,
    at: now,
  };
}

export function stepLangirtState(state: LangirtState, dtSec: number, now: number): {
  finishedNow: boolean;
} {
  if (state.phase === 'finished') {
    return { finishedNow: false };
  }

  const dt = Math.min(0.05, Math.max(0.008, dtSec));
  const speedScale = state.ballSpeed === 'turbo' ? 1.24 : 1.0;

  // 1. Update Rods (players can position rods even during countdown/goal pause!)
  const botInfo = state.practiceMode ? updateBotInput(state, 'blue') : null;
  const maxRodSpeed = 560 * speedScale;
  const botRodSpeed = 320 * speedScale;

  for (const assignment of state.assignments) {
    const rodIndices = getControlledRodIndices(assignment);

    if (assignment.isBot && botInfo) {
      for (const rIdx of rodIndices) {
        const def = LANGIRT_RODS[rIdx];
        const rod = state.rods[rIdx];
        const target = botInfo.desiredOffsetByRod.get(rIdx) ?? 0;
        const diff = target - rod.offsetY;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), botRodSpeed * dt);
        rod.vy = step / dt;
        rod.offsetY = Math.max(-def.maxOffset, Math.min(def.maxOffset, rod.offsetY + step));

        rod.kickTimer = Math.max(0, rod.kickTimer - dt);
        rod.kickCooldown = Math.max(0, rod.kickCooldown - dt);
        if (botInfo.kickRods.has(rIdx) && rod.kickCooldown <= 0) {
          rod.kickTimer = 0.16;
          rod.kickCooldown = 0.34;
          emitEvent(state, 'kick', now, { team: def.team, x: def.x, y: LANGIRT_FIELD_H / 2 + rod.offsetY });
        }
      }
      continue;
    }

    const input = state.inputs[assignment.seatIndex];
    if (!input) continue;

    for (const rIdx of rodIndices) {
      const def = LANGIRT_RODS[rIdx];
      const rod = state.rods[rIdx];
      const prevY = rod.offsetY;

      if (input.moveDir !== 0) {
        rod.offsetY += input.moveDir * maxRodSpeed * dt;
      } else if (input.targetNormY !== null) {
        const desired = input.targetNormY * def.maxOffset;
        const diff = desired - rod.offsetY;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), maxRodSpeed * 2.8 * dt);
        rod.offsetY += step;
      }

      rod.offsetY = Math.max(-def.maxOffset, Math.min(def.maxOffset, rod.offsetY));
      rod.vy = (rod.offsetY - prevY) / dt;

      rod.kickTimer = Math.max(0, rod.kickTimer - dt);
      rod.kickCooldown = Math.max(0, rod.kickCooldown - dt);
      if (input.kickQueued && rod.kickCooldown <= 0) {
        rod.kickTimer = 0.16;
        rod.kickCooldown = 0.28;
        emitEvent(state, 'kick', now, { team: def.team, x: def.x, y: LANGIRT_FIELD_H / 2 + rod.offsetY });
      }
    }
    input.kickQueued = false;
  }

  // 2. Countdown / Goal Pause release
  if (state.phase === 'countdown' || state.phase === 'goal_pause') {
    if (now >= state.pauseUntil) {
      const vel = makeServeVelocity(state.serveTo, state.ballSpeed);
      state.ball.x = LANGIRT_FIELD_W / 2;
      state.ball.y = LANGIRT_FIELD_H / 2;
      state.ball.vx = vel.vx;
      state.ball.vy = vel.vy;
      state.ball.spin = 0;
      state.stuckTimer = 0;
      state.phase = 'playing';
    }
    return { finishedNow: false };
  }

  // 3. Sub-stepped Ball Physics (4 substeps prevent tunneling through rods/walls)
  const substeps = 4;
  const subDt = dt / substeps;
  const maxBallSpeed = 860 * speedScale;
  const minCruiseSpeed = 135 * speedScale;
  const goalTop = LANGIRT_FIELD_H / 2 - LANGIRT_GOAL_HALF_H;
  const goalBot = LANGIRT_FIELD_H / 2 + LANGIRT_GOAL_HALF_H;
  const friction = Math.pow(0.992, 60 * subDt);

  for (let step = 0; step < substeps; step++) {
    const b = state.ball;
    b.x += b.vx * subDt;
    b.y += b.vy * subDt;
    b.vx *= friction;
    b.vy *= friction;

    // Top & bottom wall collisions
    if (b.y - LANGIRT_BALL_R < LANGIRT_WALL_PAD) {
      b.y = LANGIRT_WALL_PAD + LANGIRT_BALL_R;
      b.vy = Math.abs(b.vy) * 0.94;
      emitEvent(state, 'wall', now, { x: b.x, y: b.y });
    } else if (b.y + LANGIRT_BALL_R > LANGIRT_FIELD_H - LANGIRT_WALL_PAD) {
      b.y = LANGIRT_FIELD_H - LANGIRT_WALL_PAD - LANGIRT_BALL_R;
      b.vy = -Math.abs(b.vy) * 0.94;
      emitEvent(state, 'wall', now, { x: b.x, y: b.y });
    }

    // Sloped corner bevels so the ball never gets trapped in the 4 corners
    const corners: Array<[number, number, number, number]> = [
      // [cornerX, cornerY, normalX, normalY]
      [LANGIRT_WALL_PAD, LANGIRT_WALL_PAD, Math.SQRT1_2, Math.SQRT1_2],
      [LANGIRT_FIELD_W - LANGIRT_WALL_PAD, LANGIRT_WALL_PAD, -Math.SQRT1_2, Math.SQRT1_2],
      [LANGIRT_WALL_PAD, LANGIRT_FIELD_H - LANGIRT_WALL_PAD, Math.SQRT1_2, -Math.SQRT1_2],
      [
        LANGIRT_FIELD_W - LANGIRT_WALL_PAD,
        LANGIRT_FIELD_H - LANGIRT_WALL_PAD,
        -Math.SQRT1_2,
        -Math.SQRT1_2,
      ],
    ];
    for (const [cx, cy, nx, ny] of corners) {
      const distAlongNormal = (b.x - cx) * nx + (b.y - cy) * ny;
      const minDist = LANGIRT_CORNER_BEVEL * Math.SQRT1_2 + LANGIRT_BALL_R;
      if (distAlongNormal < minDist) {
        const push = minDist - distAlongNormal;
        b.x += nx * push;
        b.y += ny * push;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.92 * vn * nx;
          b.vy -= 1.92 * vn * ny;
        }
      }
    }

    // Left & right end-walls + GOAL detection
    const inGoalMouth = b.y > goalTop + 5 && b.y < goalBot - 5;
    if (b.x - LANGIRT_BALL_R < LANGIRT_WALL_PAD) {
      if (inGoalMouth) {
        if (b.x < LANGIRT_WALL_PAD - 8) {
          // BLUE SCORES in Red's left goal!
          state.score.blue += 1;
          state.lastScorerTeam = 'blue';
          state.serveTo = 'red';
          if (state.score.blue >= state.targetScore) {
            state.phase = 'finished';
            state.winner = 'blue';
            emitEvent(state, 'victory', now, { team: 'blue', x: b.x, y: b.y });
            return { finishedNow: true };
          }
          state.phase = 'goal_pause';
          state.pauseUntil = now + 1800;
          b.vx = 0;
          b.vy = 0;
          emitEvent(state, 'goal', now, { team: 'blue', x: b.x, y: b.y });
          return { finishedNow: false };
        }
      } else {
        b.x = LANGIRT_WALL_PAD + LANGIRT_BALL_R;
        b.vx = Math.abs(b.vx) * 0.94;
        emitEvent(state, 'wall', now, { x: b.x, y: b.y });
      }
    } else if (b.x + LANGIRT_BALL_R > LANGIRT_FIELD_W - LANGIRT_WALL_PAD) {
      if (inGoalMouth) {
        if (b.x > LANGIRT_FIELD_W - LANGIRT_WALL_PAD + 8) {
          // RED SCORES in Blue's right goal!
          state.score.red += 1;
          state.lastScorerTeam = 'red';
          state.serveTo = 'blue';
          if (state.score.red >= state.targetScore) {
            state.phase = 'finished';
            state.winner = 'red';
            emitEvent(state, 'victory', now, { team: 'red', x: b.x, y: b.y });
            return { finishedNow: true };
          }
          state.phase = 'goal_pause';
          state.pauseUntil = now + 1800;
          b.vx = 0;
          b.vy = 0;
          emitEvent(state, 'goal', now, { team: 'red', x: b.x, y: b.y });
          return { finishedNow: false };
        }
      } else {
        b.x = LANGIRT_FIELD_W - LANGIRT_WALL_PAD - LANGIRT_BALL_R;
        b.vx = -Math.abs(b.vx) * 0.94;
        emitEvent(state, 'wall', now, { x: b.x, y: b.y });
      }
    }

    // Rod figure collisions
    for (const def of LANGIRT_RODS) {
      const rod = state.rods[def.index];
      const attackDir = def.team === 'red' ? 1 : -1;
      const kicking = rod.kickTimer > 0;
      // Forward kick extends figure hit zone slightly toward opponent goal
      const figCenterX = def.x + (kicking ? attackDir * 7 : 0);
      const figHalfW = LANGIRT_FIGURE_HALF_W + (kicking ? 5 : 0);
      const figHalfH = LANGIRT_FIGURE_HALF_H;

      // Quick X reject
      if (Math.abs(b.x - figCenterX) > figHalfW + LANGIRT_BALL_R + 2) continue;

      const ys = getFigureYs(def.index, rod.offsetY);
      for (const fy of ys) {
        const closestX = Math.max(figCenterX - figHalfW, Math.min(b.x, figCenterX + figHalfW));
        const closestY = Math.max(fy - figHalfH, Math.min(b.y, fy + figHalfH));
        const dx = b.x - closestX;
        const dy = b.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < LANGIRT_BALL_R * LANGIRT_BALL_R) {
          const dist = Math.sqrt(distSq);
          let nx = dist > 0.001 ? dx / dist : attackDir;
          let ny = dist > 0.001 ? dy / dist : 0;

          // Resolve penetration
          const overlap = LANGIRT_BALL_R - dist + 0.8;
          b.x += nx * overlap;
          b.y += ny * overlap;

          // Compute angled rebound + rod lateral English + kick whip impulse
          const hitOffsetY = Math.max(-1, Math.min(1, (b.y - fy) / figHalfH));
          if (kicking) {
            const shotSpeed = (620 + Math.random() * 65) * speedScale;
            b.vx = attackDir * shotSpeed;
            b.vy = hitOffsetY * 290 * speedScale + rod.vy * 0.42;
            b.spin = rod.vy * 0.015;
            emitEvent(state, 'kick', now, { team: def.team, x: b.x, y: b.y });
          } else {
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= 1.92 * vn * nx;
              b.vy -= 1.92 * vn * ny;
            }
            // Add slight forward pop and rod sliding transfer
            b.vx += attackDir * 55 * speedScale;
            b.vy += rod.vy * 0.36 + hitOffsetY * 85;
            emitEvent(state, 'hit', now, { team: def.team, x: b.x, y: b.y });
          }
          b.lastTouchTeam = def.team;

          // Clamp speed cleanly
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > maxBallSpeed) {
            b.vx = (b.vx / spd) * maxBallSpeed;
            b.vy = (b.vy / spd) * maxBallSpeed;
          } else if (spd < minCruiseSpeed) {
            const boost = minCruiseSpeed / Math.max(1, spd);
            b.vx *= boost;
            b.vy *= boost;
          }
          break;
        }
      }
    }
  }

  // 4. Anti-stuck safeguard (dead zone between rods)
  const spdNow = Math.hypot(state.ball.vx, state.ball.vy);
  if (spdNow < 42) {
    state.stuckTimer += dt;
    if (state.stuckTimer > 1.1) {
      const nudgeDir = state.ball.x < LANGIRT_FIELD_W / 2 ? 1 : -1;
      state.ball.vx = nudgeDir * 240 * speedScale;
      state.ball.vy = (Math.random() - 0.5) * 190 * speedScale;
      state.stuckTimer = 0;
    }
  } else {
    state.stuckTimer = 0;
  }

  return { finishedNow: false };
}
