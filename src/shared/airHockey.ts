export type AirHockeySide = 'red' | 'blue';
export type AirHockeySpeed = 'normal' | 'turbo';

export interface AirHockeyOptions {
  targetScore: 5 | 7 | 10;
  puckSpeed: AirHockeySpeed;
}

export const DEFAULT_AIR_HOCKEY_OPTIONS: AirHockeyOptions = {
  targetScore: 7,
  puckSpeed: 'normal',
};

// Logical rink coordinates
export const AIR_HOCKEY_W = 900;
export const AIR_HOCKEY_H = 520;
export const AIR_HOCKEY_WALL_PAD = 18;
export const AIR_HOCKEY_GOAL_HALF_H = 94;
export const AIR_HOCKEY_CORNER_R = 46;
export const AIR_HOCKEY_PUCK_R = 20;
export const AIR_HOCKEY_MALLET_R = 33;

export interface AirHockeyMallet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hitFlash: number; // 0..1 visual impact ring decay
}

export interface AirHockeyInput {
  targetX: number | null;
  targetY: number | null;
  moveX: -1 | 0 | 1;
  moveY: -1 | 0 | 1;
}

export interface AirHockeyEvent {
  seq: number;
  kind: 'hit' | 'power_hit' | 'wall' | 'goal' | 'victory';
  side?: AirHockeySide;
  x?: number;
  y?: number;
  intensity?: number;
  at: number;
}

export interface AirHockeyState {
  phase: 'countdown' | 'playing' | 'goal_pause' | 'finished';
  targetScore: 5 | 7 | 10;
  puckSpeed: AirHockeySpeed;
  score: { red: number; blue: number };
  winner: AirHockeySide | null;
  puck: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    lastTouchSide: AirHockeySide | null;
  };
  mallets: {
    red: AirHockeyMallet;
    blue: AirHockeyMallet;
  };
  seatSides: {
    redSeat: number;
    blueSeat: number; // -1 if bot in practice mode
  };
  inputs: Record<AirHockeySide, AirHockeyInput>;
  pauseUntil: number;
  lastScorerSide: AirHockeySide | null;
  serveSide: AirHockeySide | 'center';
  stuckTimer: number;
  eventSeq: number;
  lastEvent: AirHockeyEvent | null;
  practiceMode: boolean;
}

export function clampAirHockeyMalletPos(
  side: AirHockeySide,
  x: number,
  y: number
): { x: number; y: number } {
  const minY = AIR_HOCKEY_WALL_PAD + AIR_HOCKEY_MALLET_R + 2;
  const maxY = AIR_HOCKEY_H - AIR_HOCKEY_WALL_PAD - AIR_HOCKEY_MALLET_R - 2;
  const minX =
    side === 'red'
      ? AIR_HOCKEY_WALL_PAD + AIR_HOCKEY_MALLET_R + 2
      : AIR_HOCKEY_W / 2 + AIR_HOCKEY_MALLET_R + 2;
  const maxX =
    side === 'red'
      ? AIR_HOCKEY_W / 2 - AIR_HOCKEY_MALLET_R - 2
      : AIR_HOCKEY_W - AIR_HOCKEY_WALL_PAD - AIR_HOCKEY_MALLET_R - 2;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

function getServePosition(serveSide: AirHockeySide | 'center'): { x: number; y: number } {
  if (serveSide === 'red') {
    return { x: AIR_HOCKEY_W * 0.31, y: AIR_HOCKEY_H / 2 };
  }
  if (serveSide === 'blue') {
    return { x: AIR_HOCKEY_W * 0.69, y: AIR_HOCKEY_H / 2 };
  }
  return { x: AIR_HOCKEY_W / 2, y: AIR_HOCKEY_H / 2 };
}

export function createInitialAirHockeyState(
  activeSeats: number[],
  options?: Partial<AirHockeyOptions>,
  practiceMode = false
): AirHockeyState {
  const targetScore =
    options?.targetScore === 5 || options?.targetScore === 10 ? options.targetScore : 7;
  const puckSpeed: AirHockeySpeed = options?.puckSpeed === 'turbo' ? 'turbo' : 'normal';
  const sorted = [...activeSeats].sort((a, b) => a - b);
  const redSeat = sorted[0] ?? 0;
  const blueSeat = practiceMode ? -1 : sorted[1] ?? 1;
  const now = Date.now();

  return {
    phase: 'countdown',
    targetScore,
    puckSpeed,
    score: { red: 0, blue: 0 },
    winner: null,
    puck: {
      x: AIR_HOCKEY_W / 2,
      y: AIR_HOCKEY_H / 2,
      vx: 0,
      vy: 0,
      lastTouchSide: null,
    },
    mallets: {
      red: { x: 135, y: AIR_HOCKEY_H / 2, vx: 0, vy: 0, hitFlash: 0 },
      blue: { x: AIR_HOCKEY_W - 135, y: AIR_HOCKEY_H / 2, vx: 0, vy: 0, hitFlash: 0 },
    },
    seatSides: {
      redSeat,
      blueSeat,
    },
    inputs: {
      red: { targetX: null, targetY: null, moveX: 0, moveY: 0 },
      blue: { targetX: null, targetY: null, moveX: 0, moveY: 0 },
    },
    pauseUntil: now + 1000,
    lastScorerSide: null,
    serveSide: 'center',
    stuckTimer: 0,
    eventSeq: 0,
    lastEvent: null,
    practiceMode,
  };
}

export function applyAirHockeyInput(
  state: AirHockeyState,
  seatIndex: number,
  action: Record<string, unknown>
): void {
  if (state.phase === 'finished') return;
  let side: AirHockeySide | null = null;
  if (seatIndex === state.seatSides.redSeat) side = 'red';
  else if (seatIndex === state.seatSides.blueSeat) side = 'blue';
  if (!side) return;

  const input = state.inputs[side];
  if (action.kind === 'pointer') {
    if (
      typeof action.x === 'number' &&
      typeof action.y === 'number' &&
      Number.isFinite(action.x) &&
      Number.isFinite(action.y)
    ) {
      const clamped = clampAirHockeyMalletPos(side, action.x, action.y);
      input.targetX = clamped.x;
      input.targetY = clamped.y;
      input.moveX = 0;
      input.moveY = 0;
    }
  } else if (action.kind === 'keys') {
    const mx = action.moveX === -1 || action.moveX === 0 || action.moveX === 1 ? action.moveX : 0;
    const my = action.moveY === -1 || action.moveY === 0 || action.moveY === 1 ? action.moveY : 0;
    input.moveX = mx;
    input.moveY = my;
    if (mx !== 0 || my !== 0) {
      input.targetX = null;
      input.targetY = null;
    }
  }
}

function emitEvent(
  state: AirHockeyState,
  kind: AirHockeyEvent['kind'],
  now: number,
  extra?: { side?: AirHockeySide; x?: number; y?: number; intensity?: number }
) {
  state.eventSeq += 1;
  state.lastEvent = {
    seq: state.eventSeq,
    kind,
    side: extra?.side,
    x: extra?.x,
    y: extra?.y,
    intensity: extra?.intensity,
    at: now,
  };
}

function updateBotMallet(state: AirHockeyState, dt: number, speedScale: number) {
  const m = state.mallets.blue;
  const p = state.puck;
  const homeX = AIR_HOCKEY_W - 108;
  const homeY = AIR_HOCKEY_H / 2;

  let desiredX = homeX;
  let desiredY = homeY;

  if (state.phase === 'playing') {
    const puckOnBotSide = p.x > AIR_HOCKEY_W / 2 - 12;
    const puckComingRight = p.vx > 20;

    if (puckOnBotSide) {
      // Attack puck if it's in front of the bot, otherwise circle behind to avoid own-goals
      if (p.x <= m.x + 12) {
        desiredX = p.x - 10;
        desiredY = p.y + p.vy * 0.05;
      } else {
        // Puck slipped behind bot — retreat safely around it toward goal line
        desiredX = AIR_HOCKEY_W - 62;
        desiredY = p.y > AIR_HOCKEY_H / 2 ? p.y - 64 : p.y + 64;
      }
    } else if (puckComingRight) {
      // Anticipate trajectory at defense line
      const timeToReach = Math.max(0, Math.min(0.7, (homeX - p.x) / Math.max(80, p.vx)));
      let predY = p.y + p.vy * timeToReach;
      // Reflect once if predicted outside top/bottom wall
      if (predY < AIR_HOCKEY_WALL_PAD + AIR_HOCKEY_PUCK_R) {
        predY = (AIR_HOCKEY_WALL_PAD + AIR_HOCKEY_PUCK_R) * 2 - predY;
      } else if (predY > AIR_HOCKEY_H - AIR_HOCKEY_WALL_PAD - AIR_HOCKEY_PUCK_R) {
        predY = (AIR_HOCKEY_H - AIR_HOCKEY_WALL_PAD - AIR_HOCKEY_PUCK_R) * 2 - predY;
      }
      desiredX = homeX - 24;
      desiredY = Math.max(
        AIR_HOCKEY_H / 2 - AIR_HOCKEY_GOAL_HALF_H - 18,
        Math.min(AIR_HOCKEY_H / 2 + AIR_HOCKEY_GOAL_HALF_H + 18, predY)
      );
    } else {
      // Idle patrol near goal center
      desiredX = homeX;
      desiredY = AIR_HOCKEY_H / 2 + (p.y - AIR_HOCKEY_H / 2) * 0.35;
    }
  }

  const clamped = clampAirHockeyMalletPos('blue', desiredX, desiredY);
  const dx = clamped.x - m.x;
  const dy = clamped.y - m.y;
  const dist = Math.hypot(dx, dy);
  const maxBotSpeed = 520 * speedScale;
  const step = Math.min(dist, maxBotSpeed * dt);
  const prevX = m.x;
  const prevY = m.y;
  let nextX = m.x;
  let nextY = m.y;
  if (dist > 0.5) {
    nextX += (dx / dist) * step;
    nextY += (dy / dist) * step;
  }
  const safe = clampAirHockeyMalletPos('blue', nextX, nextY);
  m.x = safe.x;
  m.y = safe.y;
  m.vx = (m.x - prevX) / dt;
  m.vy = (m.y - prevY) / dt;
}

function updateHumanMallet(
  state: AirHockeyState,
  side: AirHockeySide,
  dt: number,
  speedScale: number
) {
  const m = state.mallets[side];
  const inp = state.inputs[side];
  const prevX = m.x;
  const prevY = m.y;
  const maxHumanSpeed = 2400 * speedScale;
  const keySpeed = 760 * speedScale;

  if (inp.targetX !== null && inp.targetY !== null) {
    const dx = inp.targetX - m.x;
    const dy = inp.targetY - m.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.25) {
      const step = Math.min(dist, maxHumanSpeed * dt);
      m.x += (dx / dist) * step;
      m.y += (dy / dist) * step;
    }
  } else if (inp.moveX !== 0 || inp.moveY !== 0) {
    const len = Math.hypot(inp.moveX, inp.moveY);
    m.x += (inp.moveX / len) * keySpeed * dt;
    m.y += (inp.moveY / len) * keySpeed * dt;
  }

  const clamped = clampAirHockeyMalletPos(side, m.x, m.y);
  m.x = clamped.x;
  m.y = clamped.y;
  m.vx = (m.x - prevX) / dt;
  m.vy = (m.y - prevY) / dt;
}

export function stepAirHockeyState(
  state: AirHockeyState,
  dtSec: number,
  now: number
): { finishedNow: boolean } {
  if (state.phase === 'finished') {
    return { finishedNow: false };
  }

  const dt = Math.min(0.05, Math.max(0.004, dtSec));
  const speedScale = state.puckSpeed === 'turbo' ? 1.24 : 1.0;

  // Decay mallet impact flashes
  state.mallets.red.hitFlash = Math.max(0, state.mallets.red.hitFlash - dt * 4.5);
  state.mallets.blue.hitFlash = Math.max(0, state.mallets.blue.hitFlash - dt * 4.5);

  // Record mallet start positions before advancing so we can sweep them continuously across substeps
  const redStartX = state.mallets.red.x;
  const redStartY = state.mallets.red.y;
  const blueStartX = state.mallets.blue.x;
  const blueStartY = state.mallets.blue.y;

  // 1. Compute target mallet positions for end of frame
  updateHumanMallet(state, 'red', dt, speedScale);
  if (state.practiceMode || state.seatSides.blueSeat < 0) {
    updateBotMallet(state, dt, speedScale);
  } else {
    updateHumanMallet(state, 'blue', dt, speedScale);
  }

  const redEndX = state.mallets.red.x;
  const redEndY = state.mallets.red.y;
  const blueEndX = state.mallets.blue.x;
  const blueEndY = state.mallets.blue.y;

  // 2. Countdown / Goal Pause release
  if (state.phase === 'countdown' || state.phase === 'goal_pause') {
    if (now >= state.pauseUntil) {
      const pos = getServePosition(state.serveSide);
      state.puck.x = pos.x;
      state.puck.y = pos.y;
      if (state.serveSide === 'center') {
        const angle = (Math.random() - 0.5) * 0.7;
        const dir = Math.random() < 0.5 ? 1 : -1;
        state.puck.vx = Math.cos(angle) * 210 * dir;
        state.puck.vy = Math.sin(angle) * 210;
      } else {
        // Gentle drop on the conceded player's face-off spot
        state.puck.vx = 0;
        state.puck.vy = (Math.random() - 0.5) * 24;
      }
      state.stuckTimer = 0;
      state.phase = 'playing';
    }
    return { finishedNow: false };
  }

  // 3. Swept Sub-stepped Air-Cushion Puck & Mallet Physics (10 substeps eliminate all tunneling)
  const substeps = 10;
  const subDt = dt / substeps;
  const maxPuckSpeed = 1140 * speedScale;
  const friction = Math.pow(0.9962, 60 * subDt); // Low-friction air table glide!
  const goalTop = AIR_HOCKEY_H / 2 - AIR_HOCKEY_GOAL_HALF_H;
  const goalBot = AIR_HOCKEY_H / 2 + AIR_HOCKEY_GOAL_HALF_H;
  const minDist = AIR_HOCKEY_PUCK_R + AIR_HOCKEY_MALLET_R;
  const wp = AIR_HOCKEY_WALL_PAD;

  for (let step = 0; step < substeps; step++) {
    // Interpolate mallets smoothly across the frame so fast flicks NEVER jump over the puck
    const frac = (step + 1) / substeps;
    state.mallets.red.x = redStartX + (redEndX - redStartX) * frac;
    state.mallets.red.y = redStartY + (redEndY - redStartY) * frac;
    state.mallets.blue.x = blueStartX + (blueEndX - blueStartX) * frac;
    state.mallets.blue.y = blueStartY + (blueEndY - blueStartY) * frac;

    const p = state.puck;
    p.x += p.vx * subDt;
    p.y += p.vy * subDt;
    p.vx *= friction;
    p.vy *= friction;

    // Top & Bottom rail bounce
    if (p.y - AIR_HOCKEY_PUCK_R < wp) {
      p.y = wp + AIR_HOCKEY_PUCK_R;
      p.vy = Math.abs(p.vy) * 0.94;
      emitEvent(state, 'wall', now, { x: p.x, y: p.y });
    } else if (p.y + AIR_HOCKEY_PUCK_R > AIR_HOCKEY_H - wp) {
      p.y = AIR_HOCKEY_H - wp - AIR_HOCKEY_PUCK_R;
      p.vy = -Math.abs(p.vy) * 0.94;
      emitEvent(state, 'wall', now, { x: p.x, y: p.y });
    }

    // Rounded 4-corner bevels so the puck flows cleanly out of corners
    const bevel = AIR_HOCKEY_CORNER_R * 0.55;
    const corners: Array<[number, number, number, number]> = [
      [wp, wp, Math.SQRT1_2, Math.SQRT1_2],
      [AIR_HOCKEY_W - wp, wp, -Math.SQRT1_2, Math.SQRT1_2],
      [wp, AIR_HOCKEY_H - wp, Math.SQRT1_2, -Math.SQRT1_2],
      [AIR_HOCKEY_W - wp, AIR_HOCKEY_H - wp, -Math.SQRT1_2, -Math.SQRT1_2],
    ];
    for (const [cx, cy, nx, ny] of corners) {
      const distAlong = (p.x - cx) * nx + (p.y - cy) * ny;
      const limit = bevel + AIR_HOCKEY_PUCK_R;
      if (distAlong < limit) {
        const push = limit - distAlong;
        p.x += nx * push;
        p.y += ny * push;
        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) {
          p.vx -= 1.9 * vn * nx;
          p.vy -= 1.9 * vn * ny;
        }
      }
    }

    // Left & Right End-Walls + Goal Detection
    const inGoalMouth = p.y > goalTop + 6 && p.y < goalBot - 6;
    if (p.x - AIR_HOCKEY_PUCK_R < wp) {
      if (inGoalMouth) {
        if (p.x < wp - 6) {
          // BLUE SCORES into Red's left goal!
          state.score.blue += 1;
          state.lastScorerSide = 'blue';
          state.serveSide = 'red';
          p.vx = 0;
          p.vy = 0;
          if (state.score.blue >= state.targetScore) {
            state.phase = 'finished';
            state.winner = 'blue';
            emitEvent(state, 'victory', now, { side: 'blue', x: p.x, y: p.y });
            return { finishedNow: true };
          }
          state.phase = 'goal_pause';
          state.pauseUntil = now + 1550;
          emitEvent(state, 'goal', now, { side: 'blue', x: p.x, y: p.y });
          return { finishedNow: false };
        }
      } else {
        p.x = wp + AIR_HOCKEY_PUCK_R;
        p.vx = Math.abs(p.vx) * 0.94;
        emitEvent(state, 'wall', now, { x: p.x, y: p.y });
      }
    } else if (p.x + AIR_HOCKEY_PUCK_R > AIR_HOCKEY_W - wp) {
      if (inGoalMouth) {
        if (p.x > AIR_HOCKEY_W - wp + 6) {
          // RED SCORES into Blue's right goal!
          state.score.red += 1;
          state.lastScorerSide = 'red';
          state.serveSide = 'blue';
          p.vx = 0;
          p.vy = 0;
          if (state.score.red >= state.targetScore) {
            state.phase = 'finished';
            state.winner = 'red';
            emitEvent(state, 'victory', now, { side: 'red', x: p.x, y: p.y });
            return { finishedNow: true };
          }
          state.phase = 'goal_pause';
          state.pauseUntil = now + 1550;
          emitEvent(state, 'goal', now, { side: 'red', x: p.x, y: p.y });
          return { finishedNow: false };
        }
      } else {
        p.x = AIR_HOCKEY_W - wp - AIR_HOCKEY_PUCK_R;
        p.vx = -Math.abs(p.vx) * 0.94;
        emitEvent(state, 'wall', now, { x: p.x, y: p.y });
      }
    }

    // Mallet-Puck Elastic Collisions (with Mallet Strike Velocity Transfer)
    const sides: AirHockeySide[] = ['red', 'blue'];
    for (const side of sides) {
      const m = state.mallets[side];
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const nx = dist > 0.001 ? dx / dist : side === 'red' ? 1 : -1;
        const ny = dist > 0.001 ? dy / dist : 0;

        // Separate puck cleanly outside mallet radius
        const overlap = minDist - dist + 0.8;
        p.x += nx * overlap;
        p.y += ny * overlap;

        // Relative velocity along contact normal
        const rvx = p.vx - m.vx;
        const rvy = p.vy - m.vy;
        const relNormal = rvx * nx + rvy * ny;

        if (relNormal < 0) {
          const restitution = 0.96;
          p.vx -= (1 + restitution) * relNormal * nx;
          p.vy -= (1 + restitution) * relNormal * ny;
          // Crisp striker pop + slight mallet tangential spin transfer
          p.vx += m.vx * 0.24;
          p.vy += m.vy * 0.24;
        } else {
          // Mallet gently nudging stationary puck
          p.vx += nx * 130 + m.vx * 0.55;
          p.vy += ny * 130 + m.vy * 0.55;
        }

        // Keep puck safely inside side walls if pinched between mallet and rail
        if (p.y - AIR_HOCKEY_PUCK_R < wp) {
          p.y = wp + AIR_HOCKEY_PUCK_R;
          if (p.vy < 0) p.vy = Math.abs(p.vy) * 0.85;
        } else if (p.y + AIR_HOCKEY_PUCK_R > AIR_HOCKEY_H - wp) {
          p.y = AIR_HOCKEY_H - wp - AIR_HOCKEY_PUCK_R;
          if (p.vy > 0) p.vy = -Math.abs(p.vy) * 0.85;
        }

        // Clamp puck speed
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > maxPuckSpeed) {
          p.vx = (p.vx / spd) * maxPuckSpeed;
          p.vy = (p.vy / spd) * maxPuckSpeed;
        } else if (spd < 150) {
          const boost = 150 / Math.max(1, spd);
          p.vx *= boost;
          p.vy *= boost;
        }

        p.lastTouchSide = side;
        m.hitFlash = 1;
        const intensity = Math.min(1, spd / (860 * speedScale));
        emitEvent(state, intensity > 0.72 ? 'power_hit' : 'hit', now, {
          side,
          x: m.x + nx * AIR_HOCKEY_MALLET_R,
          y: m.y + ny * AIR_HOCKEY_MALLET_R,
          intensity,
        });
      }
    }
  }

  // Ensure mallets finish cleanly at end-of-frame target coordinates
  state.mallets.red.x = redEndX;
  state.mallets.red.y = redEndY;
  state.mallets.blue.x = blueEndX;
  state.mallets.blue.y = blueEndY;

  // 4. Center-line anti-stall safeguard (only if puck is stranded right on center line with ~0 speed)
  const spdNow = Math.hypot(state.puck.vx, state.puck.vy);
  const nearCenterLine = Math.abs(state.puck.x - AIR_HOCKEY_W / 2) < 28;
  if (spdNow < 22 && nearCenterLine) {
    state.stuckTimer += dt;
    if (state.stuckTimer > 1.8) {
      const nudgeSide = Math.random() < 0.5 ? -1 : 1;
      state.puck.vx = nudgeSide * 190 * speedScale;
      state.puck.vy = (Math.random() - 0.5) * 140;
      state.stuckTimer = 0;
    }
  } else {
    state.stuckTimer = 0;
  }

  return { finishedNow: false };
}
