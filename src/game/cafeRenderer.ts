import {
  CAFE_EMOTES,
  CAFE_TABLES,
  DANCER_POS,
  JUKEBOX_INTERACT_POINT,
  JUKEBOX_RECT,
  TEA_BAR_INTERACT_POINT,
  TEA_BAR_RECT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type CafeCatState,
  type CafePlayer,
  type CafeTableDef,
  type CatPetEvent,
  type DancerTipEvent,
  type TableSession,
} from '../shared/types';

export interface RenderPlayer extends CafePlayer {
  renderX: number;
  renderY: number;
  renderFacing: number;
  walkCycle: number;
}

export interface RenderCat extends CafeCatState {
  renderX: number;
  renderY: number;
  renderFacing: number;
  walkCycle: number;
}

export interface CafeRenderInput {
  ctx: CanvasRenderingContext2D;
  viewWidth: number;
  viewHeight: number;
  cameraX: number;
  cameraY: number;
  zoom: number;
  time: number;
  localPlayerId: string;
  players: RenderPlayer[];
  tables: Record<string, TableSession>;
  nearbyTableId: string | null;
  nearTeaBar: boolean;
  nearJukebox?: boolean;
  nearDancer?: boolean;
  nearCat?: boolean;
  musicPlaying?: boolean;
  dancerTips?: number;
  tipEvents?: DancerTipEvent[];
  cat?: RenderCat | null;
  catPetEvents?: CatPetEvent[];
  halayIds?: string[];
  walkTarget: { x: number; y: number; at: number } | null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawKilimRug(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  primary: string,
  accent: string
) {
  ctx.save();
  const x = cx - w / 2;
  const y = cy - h / 2;

  // Rug fringe
  ctx.strokeStyle = '#d9c5a3';
  ctx.lineWidth = 2;
  for (let fy = y + 8; fy < y + h - 4; fy += 8) {
    ctx.beginPath();
    ctx.moveTo(x - 7, fy);
    ctx.lineTo(x, fy);
    ctx.moveTo(x + w, fy);
    ctx.lineTo(x + w + 7, fy);
    ctx.stroke();
  }

  // Outer rug body
  ctx.fillStyle = primary;
  drawRoundedRect(ctx, x, y, w, h, 6);
  ctx.fill();

  // Inner border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 12, y + 12, w - 24, h - 24);

  ctx.strokeStyle = 'rgba(245, 231, 206, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 20, y + 20, w - 40, h - 40);

  // Anatolian diamond motifs
  ctx.fillStyle = accent;
  const cols = 3;
  const stepX = (w - 80) / cols;
  for (let i = 0; i < cols; i++) {
    const dx = x + 40 + stepX * (i + 0.5);
    ctx.beginPath();
    ctx.moveTo(dx, cy - 22);
    ctx.lineTo(dx + 22, cy);
    ctx.lineTo(dx, cy + 22);
    ctx.lineTo(dx - 22, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e7d2ad';
    ctx.beginPath();
    ctx.moveTo(dx, cy - 10);
    ctx.lineTo(dx + 10, cy);
    ctx.lineTo(dx, cy + 10);
    ctx.lineTo(dx - 10, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
  }

  ctx.restore();
}

function drawPlant(ctx: CanvasRenderingContext2D, cx: number, cy: number, time: number) {
  ctx.save();
  // Shadow
  ctx.fillStyle = 'rgba(12, 8, 5, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + 4, cy + 8, 26, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Terracotta pot
  ctx.fillStyle = '#9a4629';
  ctx.beginPath();
  ctx.arc(cx, cy, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c56b47';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Soil
  ctx.fillStyle = '#3b2416';
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();

  // Swaying olive leaves
  const sway = Math.sin(time * 1.4 + cx * 0.01) * 0.06;
  const leafCount = 7;
  for (let i = 0; i < leafCount; i++) {
    const ang = (i / leafCount) * Math.PI * 2 + sway;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = i % 2 === 0 ? '#3f6a45' : '#528255';
    ctx.beginPath();
    ctx.ellipse(14, 0, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Center foliage
  ctx.fillStyle = '#629463';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTeaBar(ctx: CanvasRenderingContext2D, time: number, highlighted: boolean) {
  const { x, y, w, h } = TEA_BAR_RECT;
  ctx.save();

  // Counter shadow
  ctx.fillStyle = 'rgba(10, 6, 4, 0.42)';
  drawRoundedRect(ctx, x + 6, y + 10, w, h, 10);
  ctx.fill();

  // Highlight ring when player is near
  if (highlighted) {
    ctx.strokeStyle = 'rgba(245, 185, 92, 0.85)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x - 5, y - 5, w + 10, h + 10, 14);
    ctx.stroke();
  }

  // Marble & walnut counter top
  ctx.fillStyle = '#472c1b';
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.fill();

  ctx.fillStyle = '#dfd0b8';
  drawRoundedRect(ctx, x + 8, y + 8, w - 16, h - 18, 6);
  ctx.fill();

  // Copper Semaver (Turkish tea urn)
  const sx = x + 62;
  const sy = y + 42;
  ctx.fillStyle = '#6e3418';
  ctx.beginPath();
  ctx.arc(sx, sy, 23, 0, Math.PI * 2);
  ctx.fill();
  const copGrad = ctx.createRadialGradient(sx - 6, sy - 6, 3, sx, sy, 22);
  copGrad.addColorStop(0, '#f3b778');
  copGrad.addColorStop(0.55, '#c67332');
  copGrad.addColorStop(1, '#7a3c16');
  ctx.fillStyle = copGrad;
  ctx.beginPath();
  ctx.arc(sx, sy, 20, 0, Math.PI * 2);
  ctx.fill();
  // Lid knob
  ctx.fillStyle = '#f8d5a3';
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.fill();

  // Animated rising steam wisps from semaver
  for (let i = 0; i < 3; i++) {
    const p = (time * 0.6 + i * 0.33) % 1;
    const alpha = Math.sin(p * Math.PI) * 0.42;
    ctx.fillStyle = `rgba(255, 248, 235, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx + Math.sin(time * 2 + i * 2) * 5, sy - 10 - p * 28, 4 + p * 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass tea tray with glowing tulip tea glasses
  ctx.fillStyle = '#b98b44';
  ctx.beginPath();
  ctx.ellipse(x + 165, y + 46, 38, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e5be75';
  ctx.lineWidth = 2;
  ctx.stroke();

  const glassPositions = [
    [x + 148, y + 42],
    [x + 170, y + 36],
    [x + 181, y + 52],
    [x + 156, y + 56],
  ];
  for (const [gx, gy] of glassPositions) {
    ctx.fillStyle = '#f3ece1';
    ctx.beginPath();
    ctx.arc(gx, gy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9f2314';
    ctx.beginPath();
    ctx.arc(gx, gy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Turkish coffee cezve & cups
  ctx.fillStyle = '#3c2518';
  drawRoundedRect(ctx, x + 228, y + 24, 68, 44, 6);
  ctx.fill();
  ctx.fillStyle = '#f5ede0';
  ctx.beginPath();
  ctx.arc(x + 248, y + 46, 8, 0, Math.PI * 2);
  ctx.arc(x + 276, y + 46, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4e2a17';
  ctx.beginPath();
  ctx.arc(x + 248, y + 46, 5, 0, Math.PI * 2);
  ctx.arc(x + 276, y + 46, 5, 0, Math.PI * 2);
  ctx.fill();

  // Sign label below counter
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3d9b1';
  ctx.fillText('Çay Ocağı · İnce Belli & Kahve', x + w / 2, y + h + 18);

  ctx.restore();
}

function drawJukebox(
  ctx: CanvasRenderingContext2D,
  time: number,
  playing: boolean,
  highlighted: boolean
) {
  const { x, y, w, h } = JUKEBOX_RECT;
  ctx.save();

  // Drop shadow
  ctx.fillStyle = 'rgba(10, 6, 4, 0.42)';
  drawRoundedRect(ctx, x + 4, y + 7, w, h, 8);
  ctx.fill();

  // Proximity highlight aura
  if (highlighted) {
    ctx.strokeStyle = 'rgba(245, 185, 92, 0.9)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x - 4, y - 4, w + 8, h + 8, 12);
    ctx.stroke();
  }

  // Walnut turntable credenza body
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#6a3e22');
  grad.addColorStop(1, '#3c2112');
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#996438';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Turntable deck inset (left)
  const platterX = x + 28;
  const platterY = y + h / 2;
  ctx.fillStyle = '#1e130c';
  drawRoundedRect(ctx, x + 6, y + 5, 44, h - 10, 5);
  ctx.fill();

  // Vinyl record platter
  ctx.save();
  ctx.translate(platterX, platterY);
  if (playing) {
    ctx.rotate(time * 2.6);
  }
  ctx.fillStyle = '#111010';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();

  // Grooves & shine highlight
  ctx.strokeStyle = 'rgba(255, 232, 195, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, -0.4, 0.9);
  ctx.stroke();

  // Amber record center label
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Brass tonearm
  ctx.strokeStyle = '#e5be75';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 46, y + 10);
  if (playing) {
    ctx.lineTo(platterX + 9, platterY + 3);
  } else {
    ctx.lineTo(x + 47, y + 32);
  }
  ctx.stroke();
  ctx.fillStyle = '#f5d08a';
  ctx.beginPath();
  ctx.arc(x + 46, y + 10, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Woven speaker grille (right)
  ctx.fillStyle = '#24140b';
  drawRoundedRect(ctx, x + 56, y + 7, 33, 24, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(229, 190, 117, 0.32)';
  ctx.lineWidth = 1;
  for (let gy = y + 11; gy <= y + 27; gy += 4) {
    ctx.beginPath();
    ctx.moveTo(x + 59, gy);
    ctx.lineTo(x + 86, gy);
    ctx.stroke();
  }

  // Status LED + Brass Knobs
  ctx.fillStyle = playing ? '#34d399' : '#78350f';
  ctx.beginPath();
  ctx.arc(x + 61, y + 38, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d9a45b';
  ctx.beginPath();
  ctx.arc(x + 73, y + 38, 3, 0, Math.PI * 2);
  ctx.arc(x + 83, y + 38, 3, 0, Math.PI * 2);
  ctx.fill();

  // Rising golden musical notes when playing
  if (playing) {
    const notes = ['♪', '♫', '♪'];
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < notes.length; i++) {
      const p = (time * 0.45 + i * 0.33) % 1;
      const alpha = Math.sin(p * Math.PI) * 0.9;
      const nx = x + 36 + i * 16 + Math.sin(time * 2.5 + i * 2) * 5;
      const ny = y - 2 - p * 30;
      ctx.fillStyle = `rgba(253, 224, 130, ${alpha.toFixed(3)})`;
      ctx.fillText(notes[i], nx, ny);
    }
  }

  // Label below jukebox
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = playing ? '#fde68a' : '#e6cfb0';
  ctx.fillText(playing ? 'Kafe Pikabı ♪' : 'Kafe Pikabı', x + w / 2, y + h + 14);

  ctx.restore();
}

function drawChair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  occupied: boolean,
  highlighted: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing + Math.PI / 2);

  // Subtle floor highlight if open & table highlighted
  if (highlighted && !occupied) {
    ctx.strokeStyle = 'rgba(245, 194, 107, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shadow
  ctx.fillStyle = 'rgba(10, 6, 4, 0.35)';
  drawRoundedRect(ctx, -15, -12, 32, 30, 8);
  ctx.fill();

  // Seat cushion
  ctx.fillStyle = occupied ? '#7f3b26' : '#5e2c1d';
  drawRoundedRect(ctx, -16, -14, 32, 28, 7);
  ctx.fill();
  ctx.strokeStyle = '#3c1e12';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Wooden chair back (at bottom because character faces -Y in local coords)
  ctx.fillStyle = '#6f4225';
  drawRoundedRect(ctx, -18, 9, 36, 9, 4);
  ctx.fill();

  ctx.restore();
}

function drawTableMiniature(
  ctx: CanvasRenderingContext2D,
  def: CafeTableDef,
  session?: TableSession
) {
  const { x, y, width, height, gameType } = def;

  if (gameType === 'chess') {
    if (session?.boardGame === 'battleship') {
      const bw = 104;
      const bh = 70;
      const bx = x - bw / 2;
      const by = y - bh / 2;
      // Brass-trimmed twin sea radar miniature
      ctx.fillStyle = '#2d1a0f';
      drawRoundedRect(ctx, bx - 4, by - 4, bw + 8, bh + 8, 6);
      ctx.fill();
      ctx.fillStyle = '#0e2434';
      drawRoundedRect(ctx, bx, by, bw, bh, 4);
      ctx.fill();
      // Center divider wall
      ctx.fillStyle = '#8b5a34';
      ctx.fillRect(x - 2, by, 4, bh);
      // Subtle grid lines
      ctx.strokeStyle = 'rgba(125, 195, 240, 0.22)';
      ctx.lineWidth = 0.7;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(bx + i * (bw / 6), by);
        ctx.lineTo(bx + i * (bw / 6), by + bh);
        ctx.stroke();
      }
      for (let j = 1; j < 4; j++) {
        ctx.beginPath();
        ctx.moveTo(bx, by + j * (bh / 4));
        ctx.lineTo(bx + bw, by + j * (bh / 4));
        ctx.stroke();
      }
      // Miniature ships on left sea + radar hit/miss pegs on right sea
      ctx.fillStyle = '#94a8bb';
      drawRoundedRect(ctx, bx + 8, by + 12, 24, 6, 3);
      ctx.fill();
      drawRoundedRect(ctx, bx + 14, by + 32, 6, 22, 3);
      ctx.fill();
      drawRoundedRect(ctx, bx + 28, by + 44, 14, 6, 3);
      ctx.fill();
      // Hit & miss pegs
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(x + 18, by + 22, 3, 0, Math.PI * 2);
      ctx.arc(x + 26, by + 22, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(x + 36, by + 46, 2.4, 0, Math.PI * 2);
      ctx.arc(x + 14, by + 50, 2.4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const size = 76;
    const bx = x - size / 2;
    const by = y - size / 2;
    ctx.fillStyle = '#2d1a0f';
    drawRoundedRect(ctx, bx - 4, by - 4, size + 8, size + 8, 4);
    ctx.fill();
    const cell = size / 8;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ead7b7' : '#7b4c2d';
        ctx.fillRect(bx + c * cell, by + r * cell, cell, cell);
      }
    }
    const isDama = session?.boardGame === 'turkish_checkers';
    // Miniature chess pieces (rows 0-1 & 6-7) or Turkish Draughts men (rows 1-2 & 5-6)
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = '#1b1411';
      ctx.beginPath();
      ctx.arc(bx + (c + 0.5) * cell, by + (isDama ? 1.5 : 0.5) * cell, 2.7, 0, Math.PI * 2);
      ctx.arc(bx + (c + 0.5) * cell, by + (isDama ? 2.5 : 1.5) * cell, isDama ? 2.7 : 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbf4e7';
      ctx.beginPath();
      ctx.arc(bx + (c + 0.5) * cell, by + (isDama ? 5.5 : 6.5) * cell, isDama ? 2.7 : 2.2, 0, Math.PI * 2);
      ctx.arc(bx + (c + 0.5) * cell, by + (isDama ? 6.5 : 7.5) * cell, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (gameType === 'tavla') {
    const bw = 112;
    const bh = 74;
    const bx = x - bw / 2;
    const by = y - bh / 2;
    ctx.fillStyle = '#3a2011';
    drawRoundedRect(ctx, bx - 4, by - 4, bw + 8, bh + 8, 5);
    ctx.fill();
    ctx.fillStyle = '#e4cda5';
    ctx.fillRect(bx, by, bw, bh);
    // Center hinge bar
    ctx.fillStyle = '#4f2c17';
    ctx.fillRect(x - 4, by, 8, bh);
    // Triangles
    for (let half = 0; half < 2; half++) {
      const startX = half === 0 ? bx + 2 : x + 6;
      const triW = (bw / 2 - 8) / 6;
      for (let i = 0; i < 6; i++) {
        const tx = startX + i * triW;
        ctx.fillStyle = i % 2 === 0 ? '#7a2c1e' : '#3a261a';
        // Top triangles
        ctx.beginPath();
        ctx.moveTo(tx, by);
        ctx.lineTo(tx + triW, by);
        ctx.lineTo(tx + triW / 2, by + bh * 0.42);
        ctx.closePath();
        ctx.fill();
        // Bottom triangles
        ctx.fillStyle = i % 2 === 1 ? '#7a2c1e' : '#3a261a';
        ctx.beginPath();
        ctx.moveTo(tx, by + bh);
        ctx.lineTo(tx + triW, by + bh);
        ctx.lineTo(tx + triW / 2, by + bh * 0.58);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Pair of miniature dice
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 16, y - 4, 8, 8);
    ctx.fillRect(x + 9, y - 2, 8, 8);
  } else if (gameType === 'okey101') {
    const fw = width - 22;
    const fh = height - 22;
    ctx.fillStyle = '#145338';
    drawRoundedRect(ctx, x - fw / 2, y - fh / 2, fw, fh, 10);
    ctx.fill();
    ctx.strokeStyle = '#1e6e4b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4 Wooden Istaka racks along each edge
    ctx.fillStyle = '#8b572a';
    drawRoundedRect(ctx, x - 52, y + fh / 2 - 18, 104, 13, 3);
    ctx.fill();
    drawRoundedRect(ctx, x - 52, y - fh / 2 + 5, 104, 13, 3);
    ctx.fill();
    drawRoundedRect(ctx, x - fw / 2 + 5, y - 52, 13, 104, 3);
    ctx.fill();
    drawRoundedRect(ctx, x + fw / 2 - 18, y - 52, 13, 104, 3);
    ctx.fill();

    // Center indicator tile & draw stacks
    ctx.fillStyle = '#f8f0df';
    drawRoundedRect(ctx, x - 18, y - 12, 16, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(x - 10, y - 1, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e5d4b7';
    drawRoundedRect(ctx, x + 4, y - 12, 16, 22, 3);
    ctx.fill();
  } else if (gameType === 'mangala') {
    const bw = 122;
    const bh = 62;
    const bx = x - bw / 2;
    const by = y - bh / 2;
    ctx.fillStyle = '#63381c';
    drawRoundedRect(ctx, bx, by, bw, bh, 12);
    ctx.fill();
    ctx.strokeStyle = '#8e552c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left & Right Hazine stores
    ctx.fillStyle = '#3c1f0e';
    drawRoundedRect(ctx, bx + 6, by + 8, 14, bh - 16, 7);
    ctx.fill();
    drawRoundedRect(ctx, bx + bw - 20, by + 8, 14, bh - 16, 7);
    ctx.fill();

    // 12 pits
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 6; c++) {
        const px = bx + 29 + c * 12.8;
        const py = by + 18 + r * 26;
        ctx.fillStyle = '#3c1f0e';
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d4c3a3';
        ctx.beginPath();
        ctx.arc(px - 1.2, py - 1, 1.6, 0, Math.PI * 2);
        ctx.arc(px + 1.5, py + 1.2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (gameType === 'reversi') {
    const size = 76;
    const bx = x - size / 2;
    const by = y - size / 2;
    ctx.fillStyle = '#2d1a0f';
    drawRoundedRect(ctx, bx - 4, by - 4, size + 8, size + 8, 5);
    ctx.fill();

    // Emerald felt board
    ctx.fillStyle = '#156b42';
    ctx.fillRect(bx, by, size, size);

    // 8x8 grid lines
    const cell = size / 8;
    ctx.strokeStyle = 'rgba(7, 36, 22, 0.55)';
    ctx.lineWidth = 0.8;
    for (let i = 1; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + i * cell, by);
      ctx.lineTo(bx + i * cell, by + size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx, by + i * cell);
      ctx.lineTo(bx + size, by + i * cell);
      ctx.stroke();
    }

    // Iconic Reversi discs (center 4 + a couple flanking discs)
    const discs: [number, number, 'b' | 'w'][] = [
      [3, 3, 'w'],
      [4, 4, 'w'],
      [3, 4, 'b'],
      [4, 3, 'b'],
      [2, 3, 'b'],
      [5, 4, 'w'],
    ];
    for (const [r, c, color] of discs) {
      const cx = bx + (c + 0.5) * cell;
      const cy = by + (r + 0.5) * cell;
      ctx.fillStyle = color === 'b' ? '#161413' : '#f7f1e3';
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color === 'b' ? '#403934' : '#c5b79c';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  } else if (gameType === 'cards') {
    const fw = width - 24;
    const fh = height - 22;
    // Deep emerald/teal card baize felt with gold trim
    ctx.fillStyle = '#134e37';
    drawRoundedRect(ctx, x - fw / 2, y - fh / 2, fw, fh, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 174, 96, 0.55)';
    ctx.lineWidth = 1.6;
    drawRoundedRect(ctx, x - fw / 2 + 5, y - fh / 2 + 5, fw - 10, fh - 10, 8);
    ctx.stroke();

    // Miniature crimson card deck on left of center
    ctx.fillStyle = '#7c1d24';
    drawRoundedRect(ctx, x - 34, y - 13, 18, 25, 3);
    ctx.fill();
    ctx.strokeStyle = '#e5be75';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Center played playing cards slightly fanned
    const cards: { dx: number; dy: number; rot: number; red: boolean }[] = [
      { dx: 4, dy: -2, rot: -0.22, red: false },
      { dx: 12, dy: 0, rot: 0.14, red: true },
    ];
    for (const c of cards) {
      ctx.save();
      ctx.translate(x + c.dx, y + c.dy);
      ctx.rotate(c.rot);
      ctx.fillStyle = '#fbf5e8';
      drawRoundedRect(ctx, -9, -12, 18, 24, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#c8b698';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // Tiny suit diamond/spade dot
      ctx.fillStyle = c.red ? '#c41e3a' : '#1c1917';
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Miniature card hands near south & north edges
    for (const dir of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.save();
        ctx.translate(x + i * 7, y + dir * (fh / 2 - 12));
        ctx.rotate(i * 0.14);
        ctx.fillStyle = '#6b1920';
        drawRoundedRect(ctx, -5, -7, 10, 14, 2);
        ctx.fill();
        ctx.strokeStyle = '#e3c07b';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (gameType === 'pictionary') {
    // Tilted sketchbook pad in center
    ctx.save();
    ctx.translate(x - 10, y);
    ctx.rotate(-0.06);
    ctx.fillStyle = '#fdf8ee';
    drawRoundedRect(ctx, -40, -28, 80, 56, 4);
    ctx.fill();
    ctx.strokeStyle = '#cbb99e';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Spiral binding dots on top of pad
    ctx.fillStyle = '#5c4b3c';
    for (let i = -30; i <= 30; i += 10) {
      ctx.beginPath();
      ctx.arc(i, -24, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Playful miniature doodle on the sketchbook (sun + little house)
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(-20, -8, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.lineTo(14, -10);
    ctx.lineTo(26, 2);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(5, 2, 18, 14);
    ctx.restore();

    // Wooden painter's palette on the right
    ctx.save();
    ctx.translate(x + 54, y + 8);
    ctx.fillStyle = '#d4a36a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 13, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4b25';
    ctx.lineWidth = 1;
    ctx.stroke();

    const dabs: [number, number, string][] = [
      [-7, -4, '#dc2626'],
      [0, -6, '#eab308'],
      [7, -3, '#16a34a'],
      [5, 4, '#0284c7'],
    ];
    for (const [dx, dy, c] of dabs) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(dx, dy, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Two colored pencils resting near top-right
    const pencils: { dx: number; dy: number; rot: number; color: string }[] = [
      { dx: 48, dy: -22, rot: 0.35, color: '#ea580c' },
      { dx: 58, dy: -18, rot: 0.55, color: '#7c3aed' },
    ];
    for (const p of pencils) {
      ctx.save();
      ctx.translate(x + p.dx, y + p.dy);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-13, -2, 24, 4);
      ctx.fillStyle = '#f5d7b0';
      ctx.beginPath();
      ctx.moveTo(11, -2);
      ctx.lineTo(16, 0);
      ctx.lineTo(11, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (gameType === 'dice') {
    const fw = width - 22;
    const fh = height - 20;
    // Crimson-burgundy felt rolling tray with antique brass trim
    ctx.fillStyle = '#3b151a';
    drawRoundedRect(ctx, x - fw / 2, y - fh / 2, fw, fh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 174, 96, 0.65)';
    ctx.lineWidth = 1.6;
    drawRoundedRect(ctx, x - fw / 2 + 5, y - fh / 2 + 5, fw - 10, fh - 10, 7);
    ctx.stroke();

    // Leather dice shaker cup resting on the right edge
    ctx.save();
    ctx.translate(x + fw / 2 - 22, y - 4);
    ctx.fillStyle = '#381e12';
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c58b43';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#1b0d07';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6 miniature ivory dice scattered inside the velvet tray
    const diceSpots: { dx: number; dy: number; rot: number; redDot?: boolean }[] = [
      { dx: -32, dy: -13, rot: -0.22, redDot: true },
      { dx: -14, dy: -16, rot: 0.18 },
      { dx: -26, dy: 9, rot: 0.35 },
      { dx: -6, dy: 4, rot: -0.14 },
      { dx: 12, dy: -11, rot: 0.28 },
      { dx: 10, dy: 14, rot: -0.3 },
    ];
    for (const d of diceSpots) {
      ctx.save();
      ctx.translate(x + d.dx, y + d.dy);
      ctx.rotate(d.rot);
      ctx.fillStyle = 'rgba(10, 4, 5, 0.42)';
      drawRoundedRect(ctx, -5, -4, 12, 12, 2.4);
      ctx.fill();
      ctx.fillStyle = '#faf3e4';
      drawRoundedRect(ctx, -6, -6, 12, 12, 2.4);
      ctx.fill();
      ctx.strokeStyle = '#cab798';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = d.redDot ? '#b91c1c' : '#1f1611';
      if (d.redDot) {
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(-2.5, -2.5, 1.15, 0, Math.PI * 2);
        ctx.arc(2.5, 2.5, 1.15, 0, Math.PI * 2);
        ctx.arc(0, 0, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function drawTable(
  ctx: CanvasRenderingContext2D,
  def: CafeTableDef,
  session: TableSession | undefined,
  highlighted: boolean
) {
  ctx.save();

  // Draw chairs first so table slightly overlaps edge cleanly
  for (const seat of def.seats) {
    const occupied = Boolean(session?.seats[seat.index]);
    drawChair(ctx, def.x + seat.dx, def.y + seat.dy, seat.facing, occupied, highlighted);
  }

  const tx = def.x - def.width / 2;
  const ty = def.y - def.height / 2;

  // Drop shadow
  ctx.fillStyle = 'rgba(8, 5, 3, 0.44)';
  drawRoundedRect(ctx, tx + 7, ty + 11, def.width, def.height, 14);
  ctx.fill();

  // Proximity highlight aura
  if (highlighted) {
    ctx.strokeStyle = 'rgba(245, 185, 92, 0.9)';
    ctx.lineWidth = 3.5;
    drawRoundedRect(ctx, tx - 5, ty - 5, def.width + 10, def.height + 10, 18);
    ctx.stroke();
  }

  // Walnut tabletop
  const woodGrad = ctx.createLinearGradient(tx, ty, tx + def.width, ty + def.height);
  woodGrad.addColorStop(0, '#6a4024');
  woodGrad.addColorStop(0.5, '#58331b');
  woodGrad.addColorStop(1, '#462714');
  ctx.fillStyle = woodGrad;
  drawRoundedRect(ctx, tx, ty, def.width, def.height, 14);
  ctx.fill();

  ctx.strokeStyle = '#8b5a34';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Board miniature on tabletop
  drawTableMiniature(ctx, def, session);

  // Clean unboxed table title & seat count below table
  const seatedCount = session ? session.seats.filter(Boolean).length : 0;
  const spectatorCount = session?.spectatorIds?.length ?? 0;
  const baseStatusText =
    session?.status === 'playing'
      ? session.practiceMode
        ? 'Pratik'
        : 'Oyun Sürüyor'
      : `${seatedCount}/${def.maxPlayers} Kişi`;
  const statusText =
    spectatorCount > 0 ? `${baseStatusText} · ${spectatorCount} İzleyici` : baseStatusText;

  ctx.textAlign = 'center';
  const labelY = def.y + def.height / 2 + 48;
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(15, 10, 7, 0.72)';
  ctx.fillText(def.name, def.x + 1, labelY + 1);
  ctx.fillStyle = '#f6e7d0';
  ctx.fillText(def.name, def.x, labelY);

  ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = session?.status === 'playing' ? '#f5b95c' : '#cbb69a';
  ctx.fillText(statusText, def.x, labelY + 15);

  ctx.restore();
}

function getHalayMotion(time: number, musicPlaying: boolean) {
  const speed = musicPlaying ? 7.4 : 5.6;
  const phase = time * speed;
  return {
    bounce: -Math.abs(Math.sin(phase)) * 6.2,
    sway: Math.sin(phase * 0.5) * 3.2,
    handLift: Math.sin(phase) * 4.2,
    stepPhase: phase,
  };
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  p: RenderPlayer,
  isLocal: boolean,
  nowMs: number,
  time: number,
  halayIndex: number,
  musicPlaying: boolean
) {
  ctx.save();
  const inHalay = halayIndex >= 0 && !p.seatedTableId;
  const halay = inHalay ? getHalayMotion(time, musicPlaying) : null;
  const bob = halay
    ? halay.bounce
    : p.moving && !p.seatedTableId
    ? Math.sin(p.walkCycle * 10) * 2.5
    : 0;
  const swayX = halay ? halay.sway : 0;
  const px = p.renderX;
  const py = p.renderY;

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 6, 4, 0.38)';
  ctx.beginPath();
  ctx.ellipse(px, py + 15, inHalay ? 18 : 17, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Festive crimson-gold ring under Halaybaşı or brass selection ring under local player
  if (inHalay && halayIndex === 0) {
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(px, py + 14, 22, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (isLocal && !p.seatedTableId) {
    ctx.strokeStyle = 'rgba(245, 185, 92, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py + 14, 21, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(px + swayX, py + bob);

  // Slight rotation toward facing for shoulders
  const dirX = Math.cos(p.renderFacing);
  const dirY = Math.sin(p.renderFacing);

  // Feet animation while walking or dancing Halay
  if (inHalay && halay) {
    const kick = Math.sin(halay.stepPhase) * 4.5;
    ctx.fillStyle = '#241812';
    ctx.beginPath();
    ctx.ellipse(-6 + kick * 0.6, 13 - Math.max(0, kick) * 0.6, 5.2, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(6 + kick * 0.6, 13 - Math.max(0, -kick) * 0.6, 5.2, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.moving && !p.seatedTableId) {
    const stride = Math.sin(p.walkCycle * 10) * 5;
    ctx.fillStyle = '#241812';
    ctx.beginPath();
    ctx.ellipse(-6 + dirX * stride, 13 + dirY * stride * 0.5, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(6 - dirX * stride, 13 - dirY * stride * 0.5, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Halaybaşı raised arm & fluttering crimson-gold mendil (handkerchief)
  if (inHalay && halayIndex === 0 && halay) {
    const waveX = Math.sin(halay.stepPhase * 1.1) * 5.5;
    const waveY = Math.cos(halay.stepPhase * 1.1) * 4;
    const hx = -19 + waveX * 0.6;
    const hy = -18 + waveY * 0.6;

    // Raised sleeve + arm
    ctx.strokeStyle = p.avatar.jacketColor;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, 1);
    ctx.quadraticCurveTo(-20, -6, hx, hy);
    ctx.stroke();
    ctx.fillStyle = p.avatar.skinTone;
    ctx.beginPath();
    ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Fluttering red & gold embroidered Mendil
    ctx.save();
    ctx.translate(hx, hy);
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-10 + waveX * 0.5, -9 - waveY * 0.4, -15 + waveX, -2 + waveY * 0.5);
    ctx.quadraticCurveTo(-9 + waveX * 0.4, 8 + waveY * 0.4, -2 + waveX * 0.3, 11);
    ctx.quadraticCurveTo(3, 5, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Torso / Jacket
  ctx.fillStyle = p.avatar.jacketColor;
  ctx.beginPath();
  ctx.ellipse(0, 4, 16, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 12, 8, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle jacket lapel / collar detail
  ctx.fillStyle = 'rgba(255, 248, 238, 0.84)';
  ctx.beginPath();
  ctx.arc(dirX * 2.8, 2 + dirY * 1.8, 5, 0, Math.PI * 2);
  ctx.fill();

  // Cozy knitted scarf around collar
  if (p.avatar.accessory === 'scarf') {
    ctx.fillStyle = '#9f1d22';
    ctx.beginPath();
    ctx.ellipse(0, 2, 11.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5d48f';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Hanging scarf tail
    ctx.fillStyle = '#85161b';
    drawRoundedRect(ctx, 3 + dirX * 2, 3 + dirY * 1.5, 4.8, 10, 2);
    ctx.fill();
  }

  // Carried Turkish tea or coffee cup in right hand
  if (p.drink !== 'none') {
    const hx = 14 + dirX * 4;
    const hy = 3 + dirY * 4;
    ctx.fillStyle = '#f4ece1';
    ctx.beginPath();
    ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.drink === 'tea' ? '#b02412' : '#4a2511';
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Back layer for long flowing hair (hairStyle 4)
  if (p.avatar.hairStyle === 4) {
    ctx.fillStyle = p.avatar.hairColor;
    ctx.beginPath();
    ctx.ellipse(0, -1, 14.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle ears
  ctx.fillStyle = p.avatar.skinTone;
  ctx.beginPath();
  ctx.arc(-12, -8, 2.8, 0, Math.PI * 2);
  ctx.arc(12, -8, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = p.avatar.skinTone;
  ctx.beginPath();
  ctx.arc(0, -8, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 12, 8, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Hair styles (0: kısa, 1: dalgalı, 2: topuz, 3: kıvırcık, 4: uzun, 5: yok)
  ctx.fillStyle = p.avatar.hairColor;
  if (p.avatar.hairStyle === 0) {
    // Classic short
    ctx.beginPath();
    ctx.arc(0, -10.5, 12.5, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
  } else if (p.avatar.hairStyle === 1) {
    // Wavy side sweep
    ctx.beginPath();
    ctx.arc(0, -10, 13, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-9.5, -5.5, 5, 0, Math.PI * 2);
    ctx.arc(9.5, -5.5, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.avatar.hairStyle === 2) {
    // Top bun
    ctx.beginPath();
    ctx.arc(0, -10, 12.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -22, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.avatar.hairStyle === 3) {
    // Curly crown
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(i * 4.5, -17 + Math.abs(i) * 1.6, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.avatar.hairStyle === 4) {
    // Long parted bangs
    ctx.beginPath();
    ctx.arc(0, -10.5, 13, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-10.5, -3, 3.6, 8, 0.12, 0, Math.PI * 2);
    ctx.ellipse(10.5, -3, 3.6, 8, -0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes & facial hair oriented toward facing direction
  const eyeOffsetX = dirX * 3.5;
  const eyeOffsetY = dirY * 2.2;
  if (dirY > -0.85) {
    // Beard (under mouth)
    if (p.avatar.facialHair === 'beard') {
      ctx.fillStyle = p.avatar.hairColor;
      ctx.beginPath();
      ctx.arc(eyeOffsetX * 0.65, -4 + eyeOffsetY * 0.6, 8.8, 0.18, Math.PI - 0.18);
      ctx.fill();
    } else if (p.avatar.facialHair === 'mustache') {
      ctx.strokeStyle = p.avatar.hairColor;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4 + eyeOffsetX * 0.8, -2.5 + eyeOffsetY * 0.8);
      ctx.quadraticCurveTo(eyeOffsetX * 0.8, -4.4 + eyeOffsetY * 0.8, 4 + eyeOffsetX * 0.8, -2.5 + eyeOffsetY * 0.8);
      ctx.stroke();
    }

    // Eyes with subtle catchlight
    ctx.fillStyle = '#1b1411';
    ctx.beginPath();
    ctx.arc(-4 + eyeOffsetX, -7 + eyeOffsetY, 1.6, 0, Math.PI * 2);
    ctx.arc(4 + eyeOffsetX, -7 + eyeOffsetY, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(-4.5 + eyeOffsetX, -7.5 + eyeOffsetY, 0.55, 0, Math.PI * 2);
    ctx.arc(3.5 + eyeOffsetX, -7.5 + eyeOffsetY, 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Accessories
  if (p.avatar.accessory === 'glasses' && dirY > -0.85) {
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-4.2 + eyeOffsetX, -7 + eyeOffsetY, 3.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4.2 + eyeOffsetX, -7 + eyeOffsetY, 3.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.6 + eyeOffsetX, -7 + eyeOffsetY);
    ctx.lineTo(0.6 + eyeOffsetX, -7 + eyeOffsetY);
    ctx.stroke();
  } else if (p.avatar.accessory === 'sunglasses' && dirY > -0.85) {
    ctx.fillStyle = '#141210';
    ctx.strokeStyle = '#d49c54';
    ctx.lineWidth = 1.1;
    drawRoundedRect(ctx, -8.5 + eyeOffsetX, -9.8 + eyeOffsetY, 7.6, 5.2, 1.6);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 0.9 + eyeOffsetX, -9.8 + eyeOffsetY, 7.6, 5.2, 1.6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.9 + eyeOffsetX, -7.5 + eyeOffsetY);
    ctx.lineTo(0.9 + eyeOffsetX, -7.5 + eyeOffsetY);
    ctx.stroke();
  } else if (p.avatar.accessory === 'beanie') {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(0, -13, 12.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5ece1';
    ctx.fillRect(-12, -14, 24, 3.5);
  } else if (p.avatar.accessory === 'cap') {
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.arc(0, -13, 12.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-11 + dirX * 5, -13.5, 22, 4);
  }

  ctx.restore();

  // Nameplate (clean typography over soft dark text shadow — no pill clutter)
  ctx.font = isLocal
    ? '700 12px "Plus Jakarta Sans", sans-serif'
    : '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  const nameY = py + 31;
  ctx.fillStyle = 'rgba(10, 6, 4, 0.85)';
  ctx.fillText(p.name, px + 1, nameY + 1);
  ctx.fillStyle = isLocal ? '#fde68a' : '#f5ece1';
  ctx.fillText(p.name, px, nameY);

  // Floating chat bubble (visible for 5.5 seconds)
  if (p.chatText && nowMs - p.chatAt < 5500) {
    const age = nowMs - p.chatAt;
    const alpha = age > 4500 ? Math.max(0, 1 - (age - 4500) / 1000) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    const textW = Math.min(200, ctx.measureText(p.chatText).width + 20);
    const bx = px - textW / 2;
    const by = py - 54;
    ctx.fillStyle = '#fbf4e7';
    drawRoundedRect(ctx, bx, by, textW, 26, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 54, 26, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Pointer triangle
    ctx.fillStyle = '#fbf4e7';
    ctx.beginPath();
    ctx.moveTo(px - 5, by + 26);
    ctx.lineTo(px + 5, by + 26);
    ctx.lineTo(px, by + 32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#291910';
    ctx.textAlign = 'center';
    ctx.fillText(p.chatText, px, by + 17, textW - 12);
    ctx.restore();
  }

  // Floating animated live emote burst (visible for 2.6 seconds)
  if (p.emoteId && p.emoteAt && nowMs - p.emoteAt < 2600) {
    const emoteDef = CAFE_EMOTES.find((e) => e.id === p.emoteId);
    if (emoteDef) {
      const age = nowMs - p.emoteAt;
      const t = Math.min(1, age / 2600);
      const hasChat = Boolean(p.chatText && nowMs - p.chatAt < 5500);
      const popScale = t < 0.14 ? 0.65 + (t / 0.14) * 0.45 : t < 0.25 ? 1.1 - ((t - 0.14) / 0.11) * 0.1 : 1;
      const alpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
      const swayX = Math.sin(t * Math.PI * 3) * 4;
      const baseOffset = hasChat ? 76 : 46;
      const ey = py - baseOffset - t * 24;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px + swayX, ey);
      ctx.scale(popScale, popScale);

      // Soft warm emblem behind emoji
      ctx.fillStyle = 'rgba(28, 18, 12, 0.92)';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 194, 107, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.font = '20px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoteDef.emoji, 0, 1);
      ctx.restore();
    }
  }

  ctx.restore();
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number, idx: number): number {
  let x = (seed ^ Math.imul(idx + 1, 2654435761)) >>> 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return (x >>> 0) / 4294967296;
}

function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.3), Math.sin(a + Math.PI / 4) * (r * 0.3));
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDancerStageRug(
  ctx: CanvasRenderingContext2D,
  time: number,
  nowMs: number,
  musicPlaying: boolean,
  nearDancer: boolean,
  latestTip: DancerTipEvent | null
) {
  const cx = DANCER_POS.x;
  const cy = DANCER_POS.y + 9;
  const rx = 48;
  const ry = 32;

  ctx.save();

  // Golden tassel fringe around the oval performance rug
  ctx.strokeStyle = 'rgba(232, 187, 94, 0.72)';
  ctx.lineWidth = 1.6;
  const tasselCount = 28;
  for (let i = 0; i < tasselCount; i++) {
    const a = (i / tasselCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    ctx.lineTo(cx + Math.cos(a) * (rx + 5), cy + Math.sin(a) * (ry + 3.5));
    ctx.stroke();
  }

  // Deep crimson velvet stage rug base
  const rugGrad = ctx.createRadialGradient(cx, cy - 3, 6, cx, cy, rx);
  rugGrad.addColorStop(0, '#9f1239');
  rugGrad.addColorStop(0.62, '#6b1426');
  rugGrad.addColorStop(1, '#440c18');
  ctx.fillStyle = rugGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Double gold embroidered border
  ctx.strokeStyle = '#e5b04d';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(248, 214, 134, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 7, ry - 5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Ornate 8-point Anatolian star medallion in center
  ctx.fillStyle = 'rgba(244, 193, 98, 0.25)';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + (musicPlaying ? time * 0.2 : 0);
    const radScale = i % 2 === 0 ? 1 : 0.48;
    const px = cx + Math.cos(a) * (20 * radScale);
    const py = cy + Math.sin(a) * (13 * radScale);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Expanding festive ripple wave when someone throws money
  if (latestTip) {
    const age = nowMs - latestTip.at;
    if (age >= 0 && age < 1600) {
      const p = age / 1600;
      ctx.strokeStyle = `rgba(251, 211, 114, ${(1 - p) * 0.78})`;
      ctx.lineWidth = 2.6 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * (0.65 + p * 0.75), ry * (0.65 + p * 0.75), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Interactive proximity highlight ring
  if (nearDancer) {
    const pulse = 0.55 + Math.sin(time * 4.5) * 0.25;
    ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + 8, ry + 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawBellyDancer(
  ctx: CanvasRenderingContext2D,
  time: number,
  nowMs: number,
  musicPlaying: boolean,
  nearDancer: boolean,
  latestTip: DancerTipEvent | null,
  totalTips: number
) {
  const px = DANCER_POS.x;
  const py = DANCER_POS.y;

  const tipAge = latestTip ? nowMs - latestTip.at : Infinity;
  const tipBoost = tipAge >= 0 && tipAge < 2600 ? Math.max(0, 1 - tipAge / 2600) : 0;

  // Rhythm & choreography motion (subtle sway when paused, lively dance when music plays or tipped)
  const energy = (musicPlaying ? 1 : 0.42) + tipBoost * 0.75;
  const beatSpeed = musicPlaying ? 5.4 : 2.35;
  const phase = time * beatSpeed;
  const hipSway = Math.sin(phase) * (4.6 * energy);
  const shoulderSway = Math.sin(phase + 0.85) * (2.6 * energy);
  const bounce = Math.abs(Math.sin(phase * 2)) * (2.6 * energy);
  const twirlShift = tipBoost > 0 ? Math.sin(tipAge * 0.011) * 3.5 * tipBoost : 0;
  const bodyX = px + twirlShift * 0.4;
  const bodyY = py - bounce;

  ctx.save();

  // Golden celebratory aura behind her when tipped
  if (tipBoost > 0.02) {
    const aura = ctx.createRadialGradient(bodyX, bodyY - 8, 4, bodyX, bodyY - 8, 44);
    aura.addColorStop(0, `rgba(253, 224, 130, ${0.34 * tipBoost})`);
    aura.addColorStop(0.6, `rgba(244, 114, 182, ${0.14 * tipBoost})`);
    aura.addColorStop(1, 'rgba(253, 224, 130, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(bodyX, bodyY - 8, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(px, py + 15, 16, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing translucent silk veil (tül şal) billowing behind raised hands
  const leftHandX = bodyX - 18 - Math.cos(phase * 0.9) * (6.5 * energy);
  const leftHandY = bodyY - 12 - Math.sin(phase * 1.15) * (7.5 * energy) - tipBoost * 6;
  const rightHandX = bodyX + 18 + Math.cos(phase * 0.9 + 0.8) * (6.5 * energy);
  const rightHandY = bodyY - 12 + Math.sin(phase * 1.15 + 0.7) * (7.5 * energy) - tipBoost * 6;

  ctx.save();
  const veilGrad = ctx.createLinearGradient(leftHandX, leftHandY, rightHandX, rightHandY + 18);
  veilGrad.addColorStop(0, 'rgba(251, 113, 133, 0.48)');
  veilGrad.addColorStop(0.5, 'rgba(253, 186, 116, 0.34)');
  veilGrad.addColorStop(1, 'rgba(244, 63, 94, 0.48)');
  ctx.fillStyle = veilGrad;
  ctx.beginPath();
  ctx.moveTo(leftHandX, leftHandY);
  ctx.bezierCurveTo(
    leftHandX - 12,
    leftHandY - 14 - Math.sin(phase) * 5,
    rightHandX + 12,
    rightHandY - 14 + Math.cos(phase) * 5,
    rightHandX,
    rightHandY
  );
  ctx.bezierCurveTo(
    rightHandX + 14,
    rightHandY + 14 + Math.sin(phase * 1.2) * 4,
    leftHandX - 14,
    leftHandY + 14 - Math.cos(phase * 1.2) * 4,
    leftHandX,
    leftHandY
  );
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 128, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();

  // Long dark flowing hair back layer (sways gracefully behind shoulders)
  ctx.fillStyle = '#1b100d';
  ctx.beginPath();
  ctx.moveTo(bodyX - 11 + shoulderSway * 0.4, bodyY - 22);
  ctx.quadraticCurveTo(bodyX - 17 - hipSway * 0.35, bodyY - 6, bodyX - 13 - hipSway * 0.5, bodyY + 4);
  ctx.quadraticCurveTo(bodyX, bodyY + 9, bodyX + 13 - hipSway * 0.5, bodyY + 4);
  ctx.quadraticCurveTo(bodyX + 17 - hipSway * 0.35, bodyY - 6, bodyX + 11 + shoulderSway * 0.4, bodyY - 22);
  ctx.closePath();
  ctx.fill();

  // Bare dainty feet / gold anklets peeking below skirt
  ctx.fillStyle = '#e5b28a';
  ctx.beginPath();
  ctx.ellipse(bodyX - 5 + hipSway * 0.25, py + 12, 3.5, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(bodyX + 5 + hipSway * 0.25, py + 12, 3.5, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing layered crimson-rose chiffon skirt
  const skirtTopX = bodyX + hipSway * 0.7;
  const skirtTopY = bodyY + 1;
  const skirtBotX = bodyX + hipSway * 1.05;
  const skirtBotY = bodyY + 15;
  const skirtFlare = 16 + Math.abs(hipSway) * 0.45 + tipBoost * 3.5;

  const skirtGrad = ctx.createLinearGradient(skirtBotX, skirtTopY, skirtBotX, skirtBotY);
  skirtGrad.addColorStop(0, '#be123c');
  skirtGrad.addColorStop(0.58, '#e11d48');
  skirtGrad.addColorStop(1, '#9f1239');
  ctx.fillStyle = skirtGrad;
  ctx.beginPath();
  ctx.moveTo(skirtTopX - 9, skirtTopY);
  ctx.quadraticCurveTo(skirtBotX - skirtFlare - 2, skirtTopY + 8, skirtBotX - skirtFlare, skirtBotY);
  ctx.quadraticCurveTo(skirtBotX, skirtBotY + 4.5, skirtBotX + skirtFlare, skirtBotY);
  ctx.quadraticCurveTo(skirtBotX + skirtFlare + 2, skirtTopY + 8, skirtTopX + 9, skirtTopY);
  ctx.closePath();
  ctx.fill();

  // Gold embroidered skirt hem & pleats
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(skirtBotX - skirtFlare, skirtBotY);
  ctx.quadraticCurveTo(skirtBotX, skirtBotY + 4.5, skirtBotX + skirtFlare, skirtBotY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 226, 150, 0.32)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(skirtTopX + i * 3.4, skirtTopY + 2);
    ctx.lineTo(skirtBotX + i * (skirtFlare * 0.38), skirtBotY + 1.5);
    ctx.stroke();
  }

  // Warm midriff
  ctx.fillStyle = '#e7b38b';
  ctx.beginPath();
  ctx.ellipse(bodyX + hipSway * 0.45, bodyY - 3, 7.2, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Golden coin hip belt (şakşak kemeri) with shimmering coins
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(skirtTopX - 10, skirtTopY + 0.5);
  ctx.quadraticCurveTo(skirtTopX, skirtTopY + 4.2, skirtTopX + 10, skirtTopY + 0.5);
  ctx.stroke();

  for (let i = -3; i <= 3; i++) {
    const t = i / 3;
    const coinX = skirtTopX + t * 9.5;
    const coinY = skirtTopY + 3.4 + (1 - t * t) * 2.2 + Math.sin(phase * 2.5 + i * 1.4) * 0.9;
    const glint = 0.72 + Math.sin(time * 9 + i * 2.1) * 0.28;
    ctx.fillStyle = glint > 0.88 ? '#fef08a' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(coinX, coinY, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Graceful undulating arms
  ctx.strokeStyle = '#e7b38b';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  // Left arm
  ctx.beginPath();
  ctx.moveTo(bodyX - 8 + shoulderSway * 0.5, bodyY - 9);
  ctx.quadraticCurveTo(
    bodyX - 16,
    bodyY - 6 + Math.sin(phase) * 3,
    leftHandX,
    leftHandY
  );
  ctx.stroke();
  // Right arm
  ctx.beginPath();
  ctx.moveTo(bodyX + 8 + shoulderSway * 0.5, bodyY - 9);
  ctx.quadraticCurveTo(
    bodyX + 16,
    bodyY - 6 - Math.sin(phase) * 3,
    rightHandX,
    rightHandY
  );
  ctx.stroke();

  // Golden wrist bangles & finger cymbals (zil)
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 0.9;
  for (const [hx, hy] of [
    [leftHandX, leftHandY],
    [rightHandX, rightHandY],
  ]) {
    ctx.beginPath();
    ctx.arc(hx, hy, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Sequined crimson & gold bodice top
  const torsoX = bodyX + shoulderSway * 0.5;
  const torsoY = bodyY - 9.5;
  ctx.fillStyle = '#be123c';
  ctx.beginPath();
  ctx.ellipse(torsoX - 4, torsoY, 5.2, 4.2, -0.15, 0, Math.PI * 2);
  ctx.ellipse(torsoX + 4, torsoY, 5.2, 4.2, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Golden necklace / center jewel
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(torsoX, torsoY + 1, 2, 0, Math.PI * 2);
  ctx.fill();

  // Head
  const headX = bodyX + shoulderSway * 0.65;
  const headY = bodyY - 21;
  ctx.fillStyle = '#ebc09b';
  ctx.beginPath();
  ctx.arc(headX, headY, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Dark hair crown framing face
  ctx.fillStyle = '#1c110d';
  ctx.beginPath();
  ctx.arc(headX, headY - 2.2, 10.7, Math.PI * 1.04, Math.PI * 1.96);
  ctx.quadraticCurveTo(headX + 4, headY - 7.5, headX, headY - 6.5);
  ctx.quadraticCurveTo(headX - 4, headY - 7.5, headX - 10.5, headY - 3.5);
  ctx.closePath();
  ctx.fill();

  // Golden jeweled headpiece / tiara with ruby center stone
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(headX, headY - 1.5, 9.6, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.moveTo(headX, headY - 10.2);
  ctx.lineTo(headX + 2.4, headY - 7.4);
  ctx.lineTo(headX, headY - 4.8);
  ctx.lineTo(headX - 2.4, headY - 7.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Expressive kohl-lined eyes, rosy cheeks & joyful smile
  ctx.fillStyle = '#1b110d';
  ctx.beginPath();
  ctx.ellipse(headX - 3.6, headY - 0.5, 1.8, 1.5, 0, 0, Math.PI * 2);
  ctx.ellipse(headX + 3.6, headY - 0.5, 1.8, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eye sparkle
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(headX - 3.1, headY - 1, 0.55, 0, Math.PI * 2);
  ctx.arc(headX + 4.1, headY - 1, 0.55, 0, Math.PI * 2);
  ctx.fill();
  // Rosy cheeks
  ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
  ctx.beginPath();
  ctx.ellipse(headX - 6, headY + 2, 2.2, 1.3, 0, 0, Math.PI * 2);
  ctx.ellipse(headX + 6, headY + 2, 2.2, 1.3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Smile
  ctx.strokeStyle = '#9f1239';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(headX, headY + 2.4, tipBoost > 0.1 ? 3.2 : 2.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Twinkling sparkles around her when dancing to music or tipped
  if (musicPlaying || tipBoost > 0.05) {
    const sparkCount = tipBoost > 0.05 ? 6 : 3;
    for (let i = 0; i < sparkCount; i++) {
      const a = time * (1.8 + i * 0.2) + (i * Math.PI * 2) / sparkCount;
      const dist = 24 + Math.sin(time * 3 + i) * 7 + tipBoost * 8;
      const sx = bodyX + Math.cos(a) * dist;
      const sy = bodyY - 10 + Math.sin(a * 1.2) * 14;
      const sAlpha = (0.45 + 0.55 * Math.sin(time * 7 + i * 2)) * (tipBoost > 0 ? 1 : 0.65);
      drawSparkleStar(ctx, sx, sy, 3.2 + tipBoost * 1.8, '#fde047', sAlpha);
    }
  }

  // Nameplate & accumulated tips counter
  const labelText = totalTips > 0 ? `Dansöz · ₺${totalTips}` : 'Dansöz';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  const nameW = Math.max(54, ctx.measureText(labelText).width + 14);
  ctx.fillStyle = nearDancer ? 'rgba(66, 19, 34, 0.92)' : 'rgba(24, 15, 10, 0.84)';
  drawRoundedRect(ctx, px - nameW / 2, py + 20, nameW, 18, 9);
  ctx.fill();
  ctx.strokeStyle = nearDancer ? 'rgba(251, 191, 36, 0.78)' : 'rgba(245, 194, 107, 0.38)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = nearDancer ? '#fde68a' : '#f8d89c';
  ctx.fillText(labelText, px, py + 33);

  // Festive thank-you speech bubble when recently tipped (3.2 seconds)
  if (latestTip && tipAge >= 0 && tipAge < 3200) {
    const alpha = tipAge > 2600 ? Math.max(0, 1 - (tipAge - 2600) / 600) : 1;
    const pop = tipAge < 180 ? 0.75 + (tipAge / 180) * 0.25 : 1;
    const bubbleText = `${latestTip.phrase}`;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(headX, headY - 22);
    ctx.scale(pop, pop);
    ctx.font = '700 11.5px "Plus Jakarta Sans", sans-serif';
    const bw = Math.max(66, ctx.measureText(bubbleText).width + 20);
    const bx = -bw / 2;
    const by = -28;

    ctx.fillStyle = '#fff9ee';
    drawRoundedRect(ctx, bx, by, bw, 24, 11);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(-4, by + 23);
    ctx.lineTo(4, by + 23);
    ctx.lineTo(0, by + 29);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#7c1d2e';
    ctx.textAlign = 'center';
    ctx.fillText(bubbleText, 0, by + 16);
    ctx.restore();
  }

  ctx.restore();
}

const BILL_PALETTES = [
  { bg: '#2d8a68', border: '#a7f3d0', text: '#ecfdf5' }, // ₺100 teal-green
  { bg: '#c77d24', border: '#fde68a', text: '#fffbeb' }, // ₺200 warm gold
  { bg: '#8b4677', border: '#f5d0fe', text: '#fdf4ff' }, // ₺50 plum-rose
];

function drawMoneyThrowEffects(
  ctx: CanvasRenderingContext2D,
  tipEvents: DancerTipEvent[],
  nowMs: number
) {
  if (!tipEvents || tipEvents.length === 0) return;

  for (const tip of tipEvents) {
    const age = nowMs - tip.at;
    if (age < 0 || age > 3000) continue;

    const seed = hashSeed(tip.id);

    // 1. 7 Fluttering Banknotes arcing from thrower -> around dancer's rug
    const billCount = 7;
    for (let i = 0; i < billCount; i++) {
      const delay = i * 48;
      const bAge = age - delay;
      if (bAge < 0) continue;

      const flightDur = 920 + seededRand(seed, i * 11 + 1) * 340;
      const restDur = 1100;
      const totalDur = flightDur + restDur;
      if (bAge > totalDur) continue;

      const targetAngle = seededRand(seed, i * 11 + 2) * Math.PI * 2;
      const targetRadius = 16 + seededRand(seed, i * 11 + 3) * 38;
      const destX = DANCER_POS.x + Math.cos(targetAngle) * targetRadius;
      const destY = DANCER_POS.y + 8 + Math.sin(targetAngle) * (targetRadius * 0.65);

      const startX = tip.fromX;
      const startY = tip.fromY - 12;
      const arcPeak = 64 + seededRand(seed, i * 11 + 4) * 36;
      const palette = BILL_PALETTES[(seed + i) % BILL_PALETTES.length];
      const baseRot = seededRand(seed, i * 11 + 5) * Math.PI * 2;
      const spinDir = i % 2 === 0 ? 1 : -1;

      let x = destX;
      let y = destY;
      let rot = baseRot;
      let flipScale = 1;
      let alpha = 1;

      if (bAge < flightDur) {
        const t = bAge / flightDur;
        // Ease-out horizontal travel + soft sinusoidal leaf flutter near landing
        const ease = 1 - Math.pow(1 - t, 2.1);
        const flutter = Math.sin(t * Math.PI * 4.5 + i * 1.7) * (13 * Math.sin(t * Math.PI));
        const arcLift = Math.sin(t * Math.PI) * arcPeak;
        x = startX + (destX - startX) * ease + flutter;
        y = startY + (destY - startY) * ease - arcLift;
        rot = baseRot + t * Math.PI * 2.4 * spinDir;
        flipScale = 0.35 + Math.abs(Math.cos(t * Math.PI * 3.8 + i)) * 0.65;
        alpha = t < 0.08 ? t / 0.08 : 1;
      } else {
        const restT = (bAge - flightDur) / restDur;
        rot = baseRot + Math.PI * 2.4 * spinDir;
        flipScale = 0.85;
        alpha = restT > 0.55 ? Math.max(0, 1 - (restT - 0.55) / 0.45) : 0.92;
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1, flipScale);

      // Banknote rectangle
      ctx.fillStyle = palette.bg;
      drawRoundedRect(ctx, -9, -4.8, 18, 9.6, 1.8);
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Inner decorative band & ₺ symbol
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(-3.5, -4.2, 7, 8.4);
      ctx.fillStyle = palette.text;
      ctx.font = '700 7px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('₺', 0, 0.4);
      ctx.restore();
    }

    // 2. 9 Glinting Gold Coins with quick arc & soft ground bounce
    const coinCount = 9;
    for (let i = 0; i < coinCount; i++) {
      const delay = i * 32;
      const cAge = age - delay;
      if (cAge < 0) continue;

      const flightDur = 580 + seededRand(seed, 200 + i * 7 + 1) * 240;
      const restDur = 760;
      if (cAge > flightDur + restDur) continue;

      const angle = seededRand(seed, 200 + i * 7 + 2) * Math.PI * 2;
      const dist = 12 + seededRand(seed, 200 + i * 7 + 3) * 34;
      const destX = DANCER_POS.x + Math.cos(angle) * dist;
      const destY = DANCER_POS.y + 10 + Math.sin(angle) * (dist * 0.62);
      const peak = 52 + seededRand(seed, 200 + i * 7 + 4) * 34;

      let x = destX;
      let y = destY;
      let scaleX = 1;
      let alpha = 1;

      if (cAge < flightDur) {
        const t = cAge / flightDur;
        x = tip.fromX + (destX - tip.fromX) * t;
        y = tip.fromY - 12 + (destY - (tip.fromY - 12)) * t - Math.sin(t * Math.PI) * peak;
        scaleX = 0.4 + Math.abs(Math.cos(t * Math.PI * 6 + i)) * 0.6;
      } else {
        const rt = (cAge - flightDur) / restDur;
        const bounceH = rt < 0.28 ? Math.sin((rt / 0.28) * Math.PI) * 8 : 0;
        y = destY - bounceH;
        alpha = rt > 0.5 ? Math.max(0, 1 - (rt - 0.5) / 0.5) : 1;
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.scale(scaleX, 1);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(-1, -1, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Celebratory rising "+₺{amount}" gold text above dancer
    if (age >= 120 && age < 1450) {
      const t = (age - 120) / 1330;
      const alpha = t < 0.15 ? t / 0.15 : t > 0.68 ? Math.max(0, 1 - (t - 0.68) / 0.32) : 1;
      const driftX = (seededRand(seed, 999) - 0.5) * 28;
      const tx = DANCER_POS.x + driftX;
      const ty = DANCER_POS.y - 34 - t * 30;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(28, 14, 10, 0.9)';
      ctx.strokeText(`+₺${tip.amount}`, tx, ty);
      ctx.fillStyle = '#fde047';
      ctx.fillText(`+₺${tip.amount}`, tx, ty);
      ctx.restore();
    }
  }
}

function drawHeartShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size, -size * 0.4, -size * 0.55, -size * 1.1, 0, -size * 0.38);
  ctx.bezierCurveTo(size * 0.55, -size * 1.1, size, -size * 0.4, 0, size * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCafeCat(
  ctx: CanvasRenderingContext2D,
  cat: RenderCat,
  time: number,
  nowMs: number,
  nearCat: boolean,
  petEvents: CatPetEvent[]
) {
  const px = cat.renderX;
  const py = cat.renderY;
  const latestPet = petEvents.length > 0 ? petEvents[petEvents.length - 1] : null;
  const petAge = latestPet ? nowMs - latestPet.at : Infinity;
  const isHappy = petAge >= 0 && petAge < 2800;

  ctx.save();

  // Warm interactive ring when player stands near Tarçın
  if (nearCat) {
    const pulse = 0.55 + Math.sin(time * 4.5) * 0.25;
    ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(px, py + 7, 22, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Soft ground shadow
  ctx.fillStyle = 'rgba(10, 6, 4, 0.32)';
  ctx.beginPath();
  ctx.ellipse(px, py + 8, cat.mode === 'sleeping' ? 15 : 13, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const purrJitter = isHappy ? Math.sin(time * 36) * 0.65 : 0;

  if (cat.mode === 'sleeping') {
    // Curled-up warm ginger tabby cinnamon-roll ball
    const breath = 1 + Math.sin(time * 2.4) * 0.035;
    ctx.save();
    ctx.translate(px, py + 2);
    ctx.scale(breath, 2 - breath);

    // Curled body
    ctx.fillStyle = '#de7a35';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 26, 10, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Tabby stripes across curled back
    ctx.strokeStyle = '#9c4316';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const sx of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(sx - 1.5, -7.5);
      ctx.quadraticCurveTo(sx, -2, sx + 1.5, 2.5);
      ctx.stroke();
    }

    // Curled tail tucked around front
    ctx.strokeStyle = '#c86424';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(0, 1, 10.5, 0.15 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();

    // Tucked head
    ctx.fillStyle = '#e58842';
    ctx.beginPath();
    ctx.arc(-6.5, 1.5, 6.8, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    ctx.fillStyle = '#de7a35';
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.lineTo(-10.5, -8.5);
    ctx.lineTo(-6.5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-5, -4.5);
    ctx.lineTo(-2, -8.2);
    ctx.lineTo(-1, -2);
    ctx.closePath();
    ctx.fill();

    // Closed peaceful sleeping eyes
    ctx.strokeStyle = '#3b1d0d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-9, 2, 1.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-4.8, 2, 1.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();

    // Floating cozy "z Z" sleep letters
    for (let i = 0; i < 3; i++) {
      const cycle = (time * 0.42 + i * 0.33) % 1;
      const zx = px + 6 + Math.sin(cycle * Math.PI * 2) * 4 + i * 3;
      const zy = py - 8 - cycle * 22;
      const zAlpha = cycle < 0.2 ? cycle / 0.2 : Math.max(0, 1 - (cycle - 0.55) / 0.45);
      ctx.save();
      ctx.globalAlpha = zAlpha * 0.8;
      ctx.font = `700 ${9 + i * 1.5}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#fde68a';
      ctx.fillText(i === 2 ? 'Z' : 'z', zx, zy);
      ctx.restore();
    }
  } else if (cat.mode === 'walking') {
    const faceLeft = Math.cos(cat.renderFacing) < -0.1;
    const step = Math.sin(cat.walkCycle * 11);
    const bounce = Math.abs(step) * 1.8;

    ctx.save();
    ctx.translate(px, py - bounce);
    if (faceLeft) ctx.scale(-1, 1);

    // Swishing upright tail
    ctx.strokeStyle = '#c86424';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, -1);
    ctx.quadraticCurveTo(-18, -10 + Math.sin(time * 6) * 3, -13, -17);
    ctx.stroke();

    // Tiny walking paws
    ctx.fillStyle = '#fde8cf';
    ctx.beginPath();
    ctx.ellipse(-6 + step * 3.5, 6.5, 2.8, 2, 0, 0, Math.PI * 2);
    ctx.ellipse(-1 - step * 3.5, 6.5, 2.8, 2, 0, 0, Math.PI * 2);
    ctx.ellipse(5 - step * 3.5, 6.5, 2.8, 2, 0, 0, Math.PI * 2);
    ctx.ellipse(9 + step * 3.5, 6.5, 2.8, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elongated body
    ctx.fillStyle = '#de7a35';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 26, 10, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Tabby back stripes
    ctx.strokeStyle = '#9c4316';
    ctx.lineWidth = 1.8;
    for (const sx of [-5, -1, 3]) {
      ctx.beginPath();
      ctx.moveTo(sx, -6);
      ctx.lineTo(sx - 1, -0.5);
      ctx.stroke();
    }

    // Emerald collar & gold bell
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(7, -4);
    ctx.lineTo(8, 3);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(9.5, 3, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#e58842';
    ctx.beginPath();
    ctx.arc(11, -5.5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 26, 10, 0.4)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Perky pointed ears
    ctx.fillStyle = '#de7a35';
    ctx.beginPath();
    ctx.moveTo(6.5, -10.5);
    ctx.lineTo(8, -16.5);
    ctx.lineTo(11.5, -11.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11.5, -11.5);
    ctx.lineTo(15, -16.5);
    ctx.lineTo(16, -9.5);
    ctx.closePath();
    ctx.fill();

    // Bright green eye + tiny pink nose
    ctx.fillStyle = '#1b1411';
    ctx.beginPath();
    ctx.arc(13.8, -6, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(17.2, -4.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Sitting pose (facing forward, blinking or happy ^ ^ when petted)
    const tailWag = Math.sin(time * (isHappy ? 9 : 3.2)) * (isHappy ? 5 : 2.8);
    ctx.save();
    ctx.translate(px + purrJitter, py);

    // Curled swishing tail behind body
    ctx.strokeStyle = '#c86424';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7, 4);
    ctx.quadraticCurveTo(16 + tailWag, 2, 14 + tailWag, -7);
    ctx.stroke();

    // Seated body
    ctx.fillStyle = '#de7a35';
    ctx.beginPath();
    ctx.ellipse(0, 1, 9.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 26, 10, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Cream chest & tucked front paws
    ctx.fillStyle = '#fde8cf';
    ctx.beginPath();
    ctx.ellipse(0, 3, 5.2, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-4.2, 7.5, 3, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(4.2, 7.5, 3, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Emerald collar & gold bell
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, -3.5);
    ctx.quadraticCurveTo(0, -1, 6, -3.5);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -1.2, 2, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#e58842';
    ctx.beginPath();
    ctx.arc(0, -9.5, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 26, 10, 0.4)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Pointed ears with pink inner triangles
    ctx.fillStyle = '#de7a35';
    ctx.beginPath();
    ctx.moveTo(-7.2, -13);
    ctx.lineTo(-6.2, -20.5);
    ctx.lineTo(-1.5, -16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(7.2, -13);
    ctx.lineTo(6.2, -20.5);
    ctx.lineTo(1.5, -16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.moveTo(-6, -14.2);
    ctx.lineTo(-5.5, -18.2);
    ctx.lineTo(-2.8, -15.8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, -14.2);
    ctx.lineTo(5.5, -18.2);
    ctx.lineTo(2.8, -15.8);
    ctx.closePath();
    ctx.fill();

    // Forehead tabby M stripes
    ctx.strokeStyle = '#9c4316';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2.2, -16);
    ctx.lineTo(-1.8, -13.2);
    ctx.moveTo(0, -16.5);
    ctx.lineTo(0, -13);
    ctx.moveTo(2.2, -16);
    ctx.lineTo(1.8, -13.2);
    ctx.stroke();

    // Eyes (happy ^ ^ when petted, occasional cute blink otherwise)
    const blink = !isHappy && Math.sin(time * 1.4) > 0.96;
    if (isHappy) {
      ctx.strokeStyle = '#2d160b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-3.2, -8.5, 2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(3.2, -8.5, 2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      // Rosy blush
      ctx.fillStyle = 'rgba(244, 63, 94, 0.3)';
      ctx.beginPath();
      ctx.ellipse(-5.4, -7, 1.8, 1.1, 0, 0, Math.PI * 2);
      ctx.ellipse(5.4, -7, 1.8, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (blink) {
      ctx.strokeStyle = '#2d160b';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-4.8, -9.2);
      ctx.lineTo(-1.6, -9.2);
      ctx.moveTo(1.6, -9.2);
      ctx.lineTo(4.8, -9.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#1b1411';
      ctx.beginPath();
      ctx.arc(-3.2, -9.5, 1.5, 0, Math.PI * 2);
      ctx.arc(3.2, -9.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-2.7, -10, 0.55, 0, Math.PI * 2);
      ctx.arc(3.7, -10, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pink nose & whiskers
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(-1.4, -7);
    ctx.lineTo(1.4, -7);
    ctx.lineTo(0, -5.6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 245, 232, 0.65)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-5.5, -7);
    ctx.lineTo(-10.5, -7.8);
    ctx.moveTo(-5.5, -5.8);
    ctx.lineTo(-10.2, -5.2);
    ctx.moveTo(5.5, -7);
    ctx.lineTo(10.5, -7.8);
    ctx.moveTo(5.5, -5.8);
    ctx.lineTo(10.2, -5.2);
    ctx.stroke();

    ctx.restore();
  }

  // Subtle nameplate under Tarçın
  ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 6, 4, 0.82)';
  ctx.fillText(cat.name, px + 1, py + 21);
  ctx.fillStyle = nearCat ? '#fde68a' : '#f7d9b0';
  ctx.fillText(cat.name, px, py + 20);

  // Floating hearts & sweet purr bubble when petted!
  for (const evt of petEvents) {
    const age = nowMs - evt.at;
    if (age < 0 || age > 2500) continue;
    const seed = hashSeed(evt.id);
    for (let i = 0; i < 5; i++) {
      const delay = i * 95;
      const hAge = age - delay;
      if (hAge < 0 || hAge > 1650) continue;
      const t = hAge / 1650;
      const hx =
        px + (seededRand(seed, i * 3 + 1) - 0.5) * 26 + Math.sin(t * Math.PI * 3 + i) * 5;
      const hy = py - 20 - t * 34;
      const hAlpha = t < 0.15 ? t / 0.15 : t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
      const col = i % 2 === 0 ? '#fb7185' : '#f43f5e';
      drawHeartShape(ctx, hx, hy, 5.2 + (i % 2) * 1.4, col, hAlpha);
    }
  }

  if (latestPet && petAge >= 0 && petAge < 2400) {
    const alpha = petAge > 1900 ? Math.max(0, 1 - (petAge - 1900) / 500) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    const bw = Math.max(58, ctx.measureText(latestPet.reaction).width + 16);
    const bx = px - bw / 2;
    const by = py - 48;
    ctx.fillStyle = '#fff9f2';
    drawRoundedRect(ctx, bx, by, bw, 22, 10);
    ctx.fill();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#9f1239';
    ctx.textAlign = 'center';
    ctx.fillText(latestPet.reaction, px, by + 15);
    ctx.restore();
  }

  ctx.restore();
}

function drawHalayHandLinks(
  ctx: CanvasRenderingContext2D,
  players: RenderPlayer[],
  halayIds: string[],
  time: number,
  musicPlaying: boolean
) {
  if (!halayIds || halayIds.length < 2) return;
  const byId = new Map<string, RenderPlayer>();
  for (const p of players) byId.set(p.id, p);

  const halay = getHalayMotion(time, musicPlaying);
  ctx.save();
  ctx.lineCap = 'round';

  for (let i = 0; i < halayIds.length - 1; i++) {
    const a = byId.get(halayIds[i]);
    const b = byId.get(halayIds[i + 1]);
    if (!a || !b || a.seatedTableId || b.seatedTableId) continue;

    const ax = a.renderX + halay.sway;
    const ay = a.renderY + halay.bounce;
    const bx = b.renderX + halay.sway;
    const by = b.renderY + halay.bounce;
    const dist = Math.hypot(bx - ax, by - ay);
    if (dist > 140) continue;

    const ux = dist > 0.01 ? (bx - ax) / dist : 1;
    const uy = dist > 0.01 ? (by - ay) / dist : 0;

    // Shoulder anchors
    const sAx = ax + ux * 12;
    const sAy = ay + 1 + uy * 8;
    const sBx = bx - ux * 12;
    const sBy = by + 1 - uy * 8;

    // Raised clasped hands bouncing together at midpoint
    const midX = (ax + bx) / 2;
    const midY = (ay + by) / 2 - 14 - halay.handLift * 0.7;

    // Arm A (jacket color sleeve -> clasped hand)
    ctx.strokeStyle = a.avatar.jacketColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sAx, sAy);
    ctx.quadraticCurveTo((sAx + midX) / 2, (sAy + midY) / 2 + 4, midX, midY);
    ctx.stroke();

    // Arm B (jacket color sleeve -> clasped hand)
    ctx.strokeStyle = b.avatar.jacketColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sBx, sBy);
    ctx.quadraticCurveTo((sBx + midX) / 2, (sBy + midY) / 2 + 4, midX, midY);
    ctx.stroke();

    // Clasped hands highlight
    ctx.fillStyle = a.avatar.skinTone;
    ctx.beginPath();
    ctx.arc(midX - 1.5, midY, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.avatar.skinTone;
    ctx.beginPath();
    ctx.arc(midX + 1.5, midY, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 12, 8, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(midX, midY, 3.8, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderCafeWorld(input: CafeRenderInput) {
  const {
    ctx,
    viewWidth,
    viewHeight,
    cameraX,
    cameraY,
    zoom,
    time,
    localPlayerId,
    players,
    tables,
    nearbyTableId,
    nearTeaBar,
    nearJukebox,
    nearDancer,
    nearCat,
    musicPlaying,
    dancerTips = 0,
    tipEvents = [],
    cat,
    catPetEvents = [],
    halayIds = [],
    walkTarget,
  } = input;

  const nowMs = Date.now();
  const latestTip = tipEvents.length > 0 ? tipEvents[tipEvents.length - 1] : null;

  // Exterior cafe void
  ctx.fillStyle = '#140e0a';
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  ctx.save();
  ctx.translate(viewWidth / 2, viewHeight / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cameraX, -cameraY);

  // 1. Warm walnut plank parquet floor
  ctx.fillStyle = '#3b2517';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const plankH = 32;
  const plankW = 110;
  for (let row = 0; row < Math.ceil(WORLD_HEIGHT / plankH); row++) {
    const y = row * plankH;
    const offset = (row % 2) * (plankW / 2);
    for (let col = -1; col < Math.ceil(WORLD_WIDTH / plankW) + 1; col++) {
      const x = col * plankW + offset;
      const shade = ((row * 7 + col * 13) & 3) * 4;
      ctx.fillStyle = `rgb(${64 + shade}, ${40 + Math.floor(shade * 0.7)}, ${25 + Math.floor(shade * 0.5)})`;
      ctx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);
    }
  }

  // 2. Cozy stone & wood wainscot walls
  ctx.fillStyle = '#25170f';
  ctx.fillRect(0, 0, WORLD_WIDTH, 90);
  ctx.fillRect(0, WORLD_HEIGHT - 36, WORLD_WIDTH, 36);
  ctx.fillRect(0, 0, 36, WORLD_HEIGHT);
  ctx.fillRect(WORLD_WIDTH - 36, 0, 36, WORLD_HEIGHT);

  // Wall trim molding
  ctx.fillStyle = '#734729';
  ctx.fillRect(34, 86, WORLD_WIDTH - 68, 6);

  // Sunlit arched cafe windows along top right wall
  const windowXs = [810, 995, 1170];
  for (const wx of windowXs) {
    // Window frame
    ctx.fillStyle = '#5d3820';
    drawRoundedRect(ctx, wx - 4, 16, 128, 68, 8);
    ctx.fill();
    // Warm Golden Istanbul sunset view outside
    const skyGrad = ctx.createLinearGradient(wx, 20, wx, 80);
    skyGrad.addColorStop(0, '#f5c072');
    skyGrad.addColorStop(0.65, '#e89b52');
    skyGrad.addColorStop(1, '#4f6d82');
    ctx.fillStyle = skyGrad;
    drawRoundedRect(ctx, wx + 2, 22, 116, 56, 4);
    ctx.fill();
    // Window mullions
    ctx.fillStyle = '#5d3820';
    ctx.fillRect(wx + 58, 22, 4, 56);
    ctx.fillRect(wx + 2, 48, 116, 4);

    // Diagonal sunbeam across wooden floor
    const beam = ctx.createLinearGradient(wx + 60, 90, wx - 35, 360);
    beam.addColorStop(0, 'rgba(255, 214, 145, 0.14)');
    beam.addColorStop(1, 'rgba(255, 214, 145, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(wx + 4, 90);
    ctx.lineTo(wx + 120, 90);
    ctx.lineTo(wx + 32, 340);
    ctx.lineTo(wx - 84, 340);
    ctx.closePath();
    ctx.fill();
  }

  // Board game wooden bookshelf at top center
  ctx.fillStyle = '#4e2d18';
  drawRoundedRect(ctx, 520, 48, 220, 74, 6);
  ctx.fill();
  ctx.strokeStyle = '#7b4a29';
  ctx.lineWidth = 2;
  ctx.stroke();
  const boxColors = ['#991b1b', '#1e40af', '#166534', '#b45309', '#6d28d9', '#0f766e', '#9a3412'];
  for (let i = 0; i < 11; i++) {
    ctx.fillStyle = boxColors[i % boxColors.length];
    ctx.fillRect(530 + i * 18.5, 58, 14, 24);
    ctx.fillStyle = boxColors[(i + 3) % boxColors.length];
    ctx.fillRect(530 + i * 18.5, 88, 14, 24);
  }

  // 3. Anatolian Kilim rugs
  drawKilimRug(ctx, 710, 545, 290, 470, '#6e2321', '#c78a3b');
  drawKilimRug(ctx, 280, 575, 240, 430, '#22473c', '#c88e42');
  drawKilimRug(ctx, 1095, 555, 240, 430, '#5a2520', '#cfa052');

  // Entrance doormat at bottom center
  ctx.fillStyle = '#755336';
  drawRoundedRect(ctx, 620, WORLD_HEIGHT - 64, 120, 26, 4);
  ctx.fill();
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#edd8b6';
  ctx.fillText('HOŞ GELDİNİZ', 680, WORLD_HEIGHT - 47);

  // 4. Tap-to-walk ground ripple marker
  if (walkTarget && nowMs - walkTarget.at < 900) {
    const p = (nowMs - walkTarget.at) / 900;
    ctx.strokeStyle = `rgba(245, 196, 110, ${(1 - p) * 0.8})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(walkTarget.x, walkTarget.y, 8 + p * 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 5. Tea bar, Jukebox, Belly Dancer Stage Rug & Plants
  drawTeaBar(ctx, time, nearTeaBar);
  drawJukebox(ctx, time, Boolean(musicPlaying), Boolean(nearJukebox));
  drawDancerStageRug(ctx, time, nowMs, Boolean(musicPlaying), Boolean(nearDancer), latestTip);
  drawPlant(ctx, 70, 126, time);
  drawPlant(ctx, 1288, 126, time);
  drawPlant(ctx, 70, 824, time);
  drawPlant(ctx, 1288, 824, time);

  // Tea bar & Jukebox subtle floor interaction markers
  if (nearTeaBar) {
    ctx.strokeStyle = 'rgba(245, 185, 92, 0.4)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(TEA_BAR_INTERACT_POINT.x, TEA_BAR_INTERACT_POINT.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (nearJukebox && !nearDancer) {
    ctx.strokeStyle = 'rgba(245, 185, 92, 0.45)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(JUKEBOX_INTERACT_POINT.x, JUKEBOX_INTERACT_POINT.y, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 6. Tables, Belly Dancer, Cafe Cat & Players sorted by Y for natural 2.5D depth overlap
  type DrawItem =
    | { kind: 'table'; y: number; def: CafeTableDef }
    | { kind: 'dancer'; y: number }
    | { kind: 'cat'; y: number; cat: RenderCat }
    | { kind: 'player'; y: number; player: RenderPlayer };

  const items: DrawItem[] = [
    ...CAFE_TABLES.map((def) => ({ kind: 'table' as const, y: def.y, def })),
    { kind: 'dancer' as const, y: DANCER_POS.y },
    ...(cat ? [{ kind: 'cat' as const, y: cat.renderY, cat }] : []),
    ...players.map((player) => ({ kind: 'player' as const, y: player.renderY, player })),
  ];
  items.sort((a, b) => a.y - b.y);

  for (const item of items) {
    if (item.kind === 'table') {
      drawTable(ctx, item.def, tables[item.def.id], nearbyTableId === item.def.id);
    } else if (item.kind === 'dancer') {
      drawBellyDancer(
        ctx,
        time,
        nowMs,
        Boolean(musicPlaying),
        Boolean(nearDancer),
        latestTip,
        dancerTips
      );
    } else if (item.kind === 'cat') {
      drawCafeCat(ctx, item.cat, time, nowMs, Boolean(nearCat), catPetEvents);
    } else {
      const halayIdx = halayIds.indexOf(item.player.id);
      drawPlayer(
        ctx,
        item.player,
        item.player.id === localPlayerId,
        nowMs,
        time,
        halayIdx,
        Boolean(musicPlaying)
      );
    }
  }

  // 6a. Hand-holding Halay raised arms connecting adjacent dancers
  drawHalayHandLinks(ctx, players, halayIds, time, Boolean(musicPlaying));

  // 6b. Flying banknotes, gold coins & "+₺" celebration effects over characters
  drawMoneyThrowEffects(ctx, tipEvents, nowMs);

  // 7. Warm brass pendant lamp light pools over each table, tea bar & dancer stage
  const dancerSpotlightBoost =
    latestTip && nowMs - latestTip.at < 2400 ? 0.2 : musicPlaying ? 0.16 : 0.12;
  const lampPoints = [
    ...CAFE_TABLES.map((t) => ({ x: t.x, y: t.y, r: 175, a: 0.13 })),
    { x: 270, y: 155, r: 190, a: 0.13 },
    { x: DANCER_POS.x, y: DANCER_POS.y, r: 125, a: dancerSpotlightBoost },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const lp of lampPoints) {
    const g = ctx.createRadialGradient(lp.x, lp.y, 10, lp.x, lp.y, lp.r);
    g.addColorStop(0, `rgba(255, 198, 108, ${lp.a})`);
    g.addColorStop(0.55, `rgba(255, 178, 86, ${lp.a * 0.35})`);
    g.addColorStop(1, 'rgba(255, 178, 86, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lp.x, lp.y, lp.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}
