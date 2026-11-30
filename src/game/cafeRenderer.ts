import {
  CAFE_EMOTES,
  CAFE_TABLES,
  CASINO_RIGHT_X,
  DANCER_POS,
  GUARD_LOCKED_POS,
  HIDDEN_PASSAGE_Y_TOP,
  HIDDEN_ROOM_WIDTH,
  HIDDEN_WALL_W,
  HIDDEN_WALL_X,
  JUKEBOX_INTERACT_POINT,
  JUKEBOX_RECT,
  MAIN_ROOM_WIDTH,
  SECRET_DOOR_CENTER_Y,
  SECRET_DOOR_Y_BOTTOM,
  SECRET_DOOR_Y_TOP,
  SECRET_WALL_W,
  SECRET_WALL_X,
  SLOT_MACHINES,
  TEA_BAR_INTERACT_POINT,
  TEA_BAR_RECT,
  VIP_BAR_INTERACT_POINT,
  VIP_BAR_RECT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  getTitleLabel,
  type AvatarConfig,
  type CafeCatState,
  type CafePlayer,
  type CafeTableDef,
  type CatPetEvent,
  type DancerTipEvent,
  type PlayerCosmetics,
  type SlotMachineDef,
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
  cameraRoll?: number;
  drunkIntensity?: number;
  time: number;
  localPlayerId: string;
  players: RenderPlayer[];
  tables: Record<string, TableSession>;
  nearbyTableId: string | null;
  nearTeaBar: boolean;
  nearVipBar?: boolean;
  nearSlotId?: string | null;
  nearJukebox?: boolean;
  nearDancer?: boolean;
  nearCat?: boolean;
  nearGuard?: boolean;
  secretRoomUnlocked?: boolean;
  inHiddenRoom?: boolean;
  guardPosY?: number;
  guardSpeech?: { text: string; ok: boolean; at: number } | null;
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

function drawVipCocktailBar(ctx: CanvasRenderingContext2D, time: number, highlighted: boolean) {
  const { x, y, w, h } = VIP_BAR_RECT;
  ctx.save();

  // Counter drop shadow
  ctx.fillStyle = 'rgba(8, 4, 3, 0.48)';
  drawRoundedRect(ctx, x + 6, y + 10, w, h, 10);
  ctx.fill();

  // Proximity highlight glow
  if (highlighted) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x - 5, y - 5, w + 10, h + 10, 14);
    ctx.stroke();
  }

  // Deep mahogany counter body with brass trim
  const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
  bodyGrad.addColorStop(0, '#3e1e14');
  bodyGrad.addColorStop(1, '#22100a');
  ctx.fillStyle = bodyGrad;
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#c58f44';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Polished dark obsidian-marble bar surface
  ctx.fillStyle = '#1b1416';
  drawRoundedRect(ctx, x + 8, y + 8, w - 16, h - 18, 6);
  ctx.fill();

  // Glowing backlit bottle shelf along top back edge
  const shelfGlow = ctx.createLinearGradient(x + 16, y + 10, x + 16, y + 34);
  shelfGlow.addColorStop(0, 'rgba(245, 158, 11, 0.34)');
  shelfGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = shelfGlow;
  ctx.fillRect(x + 14, y + 10, w - 28, 22);

  const bottleColors = ['#d97706', '#10b981', '#e11d48', '#f59e0b', '#38bdf8', '#a855f7', '#eab308', '#ef4444'];
  for (let i = 0; i < 8; i++) {
    const bx = x + 28 + i * 24;
    const by = y + 20;
    ctx.fillStyle = bottleColors[i];
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(bx - 1.5, by - 1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Polished chrome cocktail shaker + ice bucket (left)
  const shX = x + 52;
  const shY = y + 54;
  const shGrad = ctx.createRadialGradient(shX - 3, shY - 3, 2, shX, shY, 13);
  shGrad.addColorStop(0, '#f8fafc');
  shGrad.addColorStop(0.55, '#94a3b8');
  shGrad.addColorStop(1, '#475569');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.arc(shX, shY, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(shX, shY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Brass cocktail tray in center with Martini, Whiskey & Rakı glasses
  ctx.fillStyle = '#a87932';
  ctx.beginPath();
  ctx.ellipse(x + 158, y + 54, 48, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f3d085';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Pink/Rose Martini cocktail glass with lime dot
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(x + 132, y + 54, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff5f7';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#84cc16';
  ctx.beginPath();
  ctx.arc(x + 135, y + 51, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Amber Whiskey rocks glass with ice square
  ctx.fillStyle = '#d97706';
  drawRoundedRect(ctx, x + 151, y + 46, 15, 15, 3);
  ctx.fill();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(x + 155, y + 50, 6, 6);

  // Classic milky white Rakı glass
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.arc(x + 185, y + 54, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Subtle shimmering cocktail sparkles
  const sparkAlpha = 0.35 + Math.sin(time * 3.2) * 0.25;
  ctx.fillStyle = `rgba(253, 224, 130, ${sparkAlpha.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(x + 132 + Math.cos(time * 2) * 3, y + 44, 2, 0, Math.PI * 2);
  ctx.arc(x + 258, y + 48 + Math.sin(time * 2.4) * 3, 2, 0, Math.PI * 2);
  ctx.fill();

  // Bartender brass garnish & espresso/sobering station (right)
  ctx.fillStyle = '#2d1a10';
  drawRoundedRect(ctx, x + 226, y + 36, 72, 36, 6);
  ctx.fill();
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(x + 246, y + 54, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(x + 264, y + 54, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(x + 282, y + 54, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Brass foot rail along bottom front
  ctx.strokeStyle = '#d9a44b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + 16, y + h - 3);
  ctx.lineTo(x + w - 16, y + h - 3);
  ctx.stroke();

  // Sign label below VIP counter
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('VIP Kokteyl Barı · Kokteyl, Viski & Rakı', x + w / 2, y + h + 18);

  ctx.restore();
}

function drawSlotMachine(
  ctx: CanvasRenderingContext2D,
  machine: SlotMachineDef,
  time: number,
  highlighted: boolean
) {
  const { x, y, w, h, accent, label } = machine;
  ctx.save();

  // Drop shadow
  ctx.fillStyle = 'rgba(8, 4, 3, 0.45)';
  drawRoundedRect(ctx, x + 4, y + 7, w, h, 8);
  ctx.fill();

  // Proximity highlight aura
  if (highlighted) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.95)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x - 5, y - 5, w + 16, h + 10, 12);
    ctx.stroke();
  }

  // Side mechanical pull lever arm + red bakelite ball knob (right side)
  ctx.fillStyle = '#a1a1aa';
  drawRoundedRect(ctx, x + w - 1, y + h / 2 - 4, 9, 8, 2);
  ctx.fill();
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(x + w + 5, y + 11, 3.2, h / 2 - 11);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(x + w + 6.6, y + 11, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(x + w + 5, y + 9.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Cabinet housing (vintage walnut & brushed gold)
  const cabGrad = ctx.createLinearGradient(x, y, x, y + h);
  cabGrad.addColorStop(0, '#4a2614');
  cabGrad.addColorStop(1, '#261209');
  ctx.fillStyle = cabGrad;
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#d49a42';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Glowing top marquee light bar
  const pulse = 0.72 + Math.sin(time * 4 + x * 0.02) * 0.25;
  ctx.fillStyle = accent;
  ctx.globalAlpha = pulse;
  drawRoundedRect(ctx, x + 8, y + 6, w - 16, 10, 4);
  ctx.fill();
  ctx.globalAlpha = 1;

  // 3 Miniature Ivory Reel Drums
  ctx.fillStyle = '#140c08';
  drawRoundedRect(ctx, x + 8, y + 20, w - 16, 22, 4);
  ctx.fill();

  const reelColors = ['#dc2626', '#f59e0b', '#10b981'];
  for (let i = 0; i < 3; i++) {
    const rx = x + 11 + i * 19;
    ctx.fillStyle = '#fff9ec';
    drawRoundedRect(ctx, rx, y + 22, 16, 18, 2.5);
    ctx.fill();
    ctx.fillStyle = reelColors[(i + Math.floor(x / 50)) % 3];
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(i === 1 ? '7' : '♦', rx + 8, y + 35);
  }

  // Brass coin tray at bottom
  ctx.fillStyle = '#b47b35';
  drawRoundedRect(ctx, x + 14, y + h - 10, w - 28, 6, 2);
  ctx.fill();

  // Machine nameplate below
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = highlighted ? '#fde68a' : '#e7cfa9';
  ctx.fillText(label, x + w / 2, y + h + 14);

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
  session?: TableSession,
  time = 0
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
  } else if (gameType === 'koridor') {
    const size = 86;
    const bx = x - size / 2;
    const by = y - size / 2;

    // Carved dark-walnut Quoridor frame
    ctx.fillStyle = '#26140b';
    drawRoundedRect(ctx, bx - 5, by - 5, size + 10, size + 10, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 174, 96, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Recessed grid tray
    ctx.fillStyle = '#140b06';
    ctx.fillRect(bx, by, size, size);

    // 9x9 wooden square tiles
    const cell = size / 9;
    const gap = 1.6;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#5b3a24' : '#4e311d';
        ctx.fillRect(
          bx + c * cell + gap * 0.5,
          by + r * cell + gap * 0.5,
          cell - gap,
          cell - gap
        );
      }
    }

    // Miniature honey-cedar labyrinth walls in the grooves
    ctx.fillStyle = '#e5b363';
    // Horizontal walls
    ctx.fillRect(bx + 2 * cell, by + 3 * cell - 1.2, cell * 2, 2.4);
    ctx.fillRect(bx + 5 * cell, by + 5 * cell - 1.2, cell * 2, 2.4);
    ctx.fillRect(bx + 3 * cell, by + 7 * cell - 1.2, cell * 2, 2.4);
    // Vertical walls
    ctx.fillRect(bx + 4 * cell - 1.2, by + 2 * cell, 2.4, cell * 2);
    ctx.fillRect(bx + 6 * cell - 1.2, by + 4 * cell, 2.4, cell * 2);

    // 4 colorful miniature wooden pawns
    const miniPawns: Array<[number, number, string]> = [
      [7, 4, '#f59e0b'], // South (Amber)
      [1, 4, '#ef4444'], // North (Crimson)
      [4, 7, '#10b981'], // East (Emerald)
      [4, 1, '#3b82f6'], // West (Cobalt)
    ];
    for (const [pr, pc, color] of miniPawns) {
      const px = bx + (pc + 0.5) * cell;
      const py = by + (pr + 0.5) * cell;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, cell * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff5e0';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  } else if (gameType === 'roulette') {
    const fw = width - 22;
    const fh = height - 22;
    // Deep emerald European roulette baize cloth
    ctx.fillStyle = '#0f5132';
    drawRoundedRect(ctx, x - fw / 2, y - fh / 2, fw, fh, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.72)';
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, x - fw / 2 + 5, y - fh / 2 + 5, fw - 10, fh - 10, 8);
    ctx.stroke();

    // Left: Rotating miniature mahogany & brass Roulette wheel
    const wx = x - fw / 2 + 54;
    const wy = y;
    ctx.save();
    ctx.translate(wx, wy);
    // Outer bowl
    ctx.fillStyle = '#3b1f10';
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4a259';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Rotating pocket ring
    ctx.save();
    ctx.rotate(time * 0.55);
    const pockets = 18;
    for (let i = 0; i < pockets; i++) {
      const a0 = (i / pockets) * Math.PI * 2;
      const a1 = ((i + 1) / pockets) * Math.PI * 2;
      ctx.fillStyle = i === 0 ? '#15803d' : i % 2 === 0 ? '#b91c1c' : '#18181b';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 30, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    // Inner brass turret
    ctx.fillStyle = '#241209';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(11, 0);
    ctx.moveTo(0, -11);
    ctx.lineTo(0, 11);
    ctx.stroke();
    ctx.restore();

    // Orbiting miniature ivory ball
    const ballAng = -time * 1.4;
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(Math.cos(ballAng) * 26, Math.sin(ballAng) * 26, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right: Miniature betting grid & scattered casino chips
    const gx = x - 14;
    const gy = y - 34;
    const gw = 114;
    const gh = 68;
    ctx.fillStyle = '#15803d';
    ctx.fillRect(gx, gy, 14, gh - 16);
    ctx.strokeStyle = 'rgba(245, 222, 165, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(gx, gy, gw, gh);

    const cellW = (gw - 14) / 8;
    const cellH = (gh - 16) / 3;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#b91c1c' : '#1c1917';
        ctx.fillRect(gx + 14 + c * cellW + 0.6, gy + r * cellH + 0.6, cellW - 1.2, cellH - 1.2);
      }
    }
    // Outside bet bar along bottom of miniature grid
    ctx.strokeStyle = 'rgba(245, 222, 165, 0.45)';
    ctx.strokeRect(gx + 14, gy + gh - 16, gw - 14, 16);

    // Colorful miniature chips resting on felt
    const chips: Array<[number, number, string]> = [
      [gx + 38, gy + 16, '#fbbf24'],
      [gx + 68, gy + 36, '#38bdf8'],
      [gx + 92, gy + 58, '#f43f5e'],
    ];
    for (const [cx, cy, col] of chips) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  } else if (gameType === 'blackjack') {
    const fw = width - 20;
    const fh = height - 20;
    // Deep emerald casino blackjack baize felt
    ctx.fillStyle = '#0d4a2f';
    drawRoundedRect(ctx, x - fw / 2, y - fh / 2, fw, fh, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.72)';
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, x - fw / 2 + 5, y - fh / 2 + 5, fw - 10, fh - 10, 12);
    ctx.stroke();

    // Inner curved dealer arc stripe
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 210, 125, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y - fh / 2 + 12, 68, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.restore();

    // Mahogany 6-deck card shoe on top-right of felt
    ctx.fillStyle = '#29150b';
    drawRoundedRect(ctx, x + fw / 2 - 44, y - fh / 2 + 12, 26, 16, 3);
    ctx.fill();
    ctx.strokeStyle = '#d4a259';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#faf3e4';
    ctx.fillRect(x + fw / 2 - 41, y - fh / 2 + 15, 6, 10);

    // Dealer cards (1 face-up + 1 burgundy face-down hole card) at top-center
    const dealerMiniCards: Array<{ dx: number; dy: number; rot: number; hidden?: boolean }> = [
      { dx: -10, dy: -28, rot: -0.08 },
      { dx: 8, dy: -27, rot: 0.1, hidden: true },
    ];
    for (const c of dealerMiniCards) {
      ctx.save();
      ctx.translate(x + c.dx, y + c.dy);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.hidden ? '#7c1d24' : '#fffdf7';
      drawRoundedRect(ctx, -8, -11, 16, 22, 2.5);
      ctx.fill();
      ctx.strokeStyle = c.hidden ? '#e5be75' : '#c8b698';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      if (!c.hidden) {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5 golden player betting circles along the lower arc + fanned miniature blackjack cards
    const boxOffsets: Array<[number, number]> = [
      [-68, 12],
      [-36, 32],
      [0, 38],
      [36, 32],
      [68, 12],
    ];
    for (let i = 0; i < boxOffsets.length; i++) {
      const [bx, by] = boxOffsets[i];
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(x + bx, y + by, 8.5, 0, Math.PI * 2);
      ctx.stroke();

      // Miniature chip in center & side betting boxes
      if (i === 1 || i === 2 || i === 3) {
        ctx.fillStyle = i === 2 ? '#fbbf24' : i === 1 ? '#ef4444' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(x + bx, y + by, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    // Fanned Ace + King miniature hand near center box
    const playerMiniCards: Array<{ dx: number; dy: number; rot: number; red: boolean }> = [
      { dx: -7, dy: 12, rot: -0.18, red: false },
      { dx: 7, dy: 11, rot: 0.16, red: true },
    ];
    for (const c of playerMiniCards) {
      ctx.save();
      ctx.translate(x + c.dx, y + c.dy);
      ctx.rotate(c.rot);
      ctx.fillStyle = '#fffdf7';
      drawRoundedRect(ctx, -7.5, -10, 15, 20, 2.2);
      ctx.fill();
      ctx.strokeStyle = '#c8b698';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = c.red ? '#dc2626' : '#18181b';
      ctx.beginPath();
      ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (gameType === 'emlak') {
    const size = 108;
    const bx = x - size / 2;
    const by = y - size / 2;

    // Walnut framed classic property board
    ctx.fillStyle = '#2d190e';
    drawRoundedRect(ctx, bx - 4, by - 4, size + 8, size + 8, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 185, 108, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Cream parchment perimeter + soft sage central felt
    ctx.fillStyle = '#efe5cf';
    ctx.fillRect(bx, by, size, size);
    const rim = 16;
    ctx.fillStyle = '#cfe4cf';
    ctx.fillRect(bx + rim, by + rim, size - rim * 2, size - rim * 2);
    ctx.strokeStyle = '#5c4632';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + rim, by + rim, size - rim * 2, size - rim * 2);

    // 4 Corner gold/amber landmark tiles
    const corners: Array<[number, number, string]> = [
      [bx + size - rim, by + size - rim, '#d97706'], // Başlangıç
      [bx, by + size - rim, '#78716c'], // Nezaret
      [bx, by, '#0d9488'], // Otopark
      [bx + size - rim, by, '#b91c1c'], // Nezarete Git
    ];
    for (const [cx, cy, col] of corners) {
      ctx.fillStyle = col;
      ctx.fillRect(cx + 1, cy + 1, rim - 2, rim - 2);
    }

    // Colorful Turkish city group bands around all 4 edges (6 inner tiles per edge)
    const innerSpan = size - rim * 2;
    const step = innerSpan / 6;
    const bottomColors = ['#0284c7', '#0284c7', '#1e293b', '#92400e', '#f59e0b', '#92400e'];
    const leftColors = ['#ea580c', '#ea580c', '#1e293b', '#db2777', '#0ea5e9', '#db2777'];
    const topColors = ['#dc2626', '#f59e0b', '#dc2626', '#1e293b', '#ca8a04', '#ca8a04'];
    const rightColors = ['#16a34a', '#16a34a', '#1e293b', '#1d4ed8', '#ef4444', '#1d4ed8'];

    for (let i = 0; i < 6; i++) {
      // Bottom strip
      ctx.fillStyle = bottomColors[i];
      ctx.fillRect(bx + rim + i * step + 0.8, by + size - rim + 1, step - 1.6, 4.5);
      // Top strip
      ctx.fillStyle = topColors[i];
      ctx.fillRect(bx + rim + i * step + 0.8, by + rim - 5.5, step - 1.6, 4.5);
      // Left strip
      ctx.fillStyle = leftColors[i];
      ctx.fillRect(bx + rim - 5.5, by + rim + i * step + 0.8, 4.5, step - 1.6);
      // Right strip
      ctx.fillStyle = rightColors[i];
      ctx.fillRect(bx + size - rim + 1, by + rim + i * step + 0.8, 4.5, step - 1.6);
    }

    // Center diagonal Şans & Devlet Hazinesi decks
    ctx.save();
    ctx.translate(x - 16, y - 14);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#f59e0b';
    drawRoundedRect(ctx, -10, -6.5, 20, 13, 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(x + 16, y + 14);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#0284c7';
    drawRoundedRect(ctx, -10, -6.5, 20, 13, 2);
    ctx.fill();
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    // Two tiny ivory dice in center
    for (const [dx, dy, rot] of [
      [-5, 2, -0.22],
      [6, -3, 0.25],
    ] as const) {
      ctx.save();
      ctx.translate(x + dx, y + dy);
      ctx.rotate(rot);
      ctx.fillStyle = '#fffdf7';
      drawRoundedRect(ctx, -4.5, -4.5, 9, 9, 2);
      ctx.fill();
      ctx.strokeStyle = '#a89270';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.fillStyle = '#1c140e';
      ctx.beginPath();
      ctx.arc(-1.8, -1.8, 0.9, 0, Math.PI * 2);
      ctx.arc(1.8, 1.8, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Miniature green houses & red hotel + colored player tokens
    ctx.fillStyle = '#15803d';
    ctx.fillRect(bx + rim + 3, by + rim - 12, 4.5, 4.5);
    ctx.fillRect(bx + rim + 9, by + rim - 12, 4.5, 4.5);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(bx + size - rim + 6, by + rim + innerSpan - 11, 6, 5);

    const miniTokens: Array<[number, number, string]> = [
      [bx + size - 10, by + size - 7, '#f59e0b'],
      [bx + 9, by + size - 9, '#ef4444'],
      [bx + 10, by + 9, '#10b981'],
      [bx + size - 9, by + 11, '#3b82f6'],
    ];
    for (const [tx, ty, col] of miniTokens) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  } else if (gameType === 'langirt') {
    const fw = width - 22;
    const fh = height - 22;
    const fx = x - fw / 2;
    const fy = y - fh / 2;

    // Mahogany inner frame
    ctx.fillStyle = '#3b1c0e';
    drawRoundedRect(ctx, fx - 3, fy - 3, fw + 6, fh + 6, 6);
    ctx.fill();

    // Lush emerald green foosball pitch with subtle mowed stripes
    ctx.fillStyle = '#15803d';
    drawRoundedRect(ctx, fx, fy, fw, fh, 4);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    const stripeCount = 6;
    const stripeW = fw / stripeCount;
    for (let i = 0; i < stripeCount; i += 2) {
      ctx.fillRect(fx + i * stripeW, fy, stripeW, fh);
    }

    // Crisp white pitch markings
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(fx + 3, fy + 3, fw - 6, fh - 6);
    // Center line & circle
    ctx.beginPath();
    ctx.moveTo(x, fy + 3);
    ctx.lineTo(x, fy + fh - 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.stroke();
    // Penalty boxes
    ctx.strokeRect(fx + 3, y - 18, 16, 36);
    ctx.strokeRect(fx + fw - 19, y - 18, 16, 36);

    // Recessed left & right goals
    ctx.fillStyle = '#111827';
    ctx.fillRect(fx - 4, y - 12, 6, 24);
    ctx.fillRect(fx + fw - 2, y - 12, 6, 24);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(fx - 4, y - 12, 6, 24);
    ctx.strokeRect(fx + fw - 2, y - 12, 6, 24);

    // 8 chrome steel rods + red & blue miniature figurines
    const rodDefs: Array<{ rx: number; color: string; count: number }> = [
      { rx: 0.08, color: '#dc2626', count: 1 },
      { rx: 0.2, color: '#dc2626', count: 2 },
      { rx: 0.32, color: '#2563eb', count: 3 },
      { rx: 0.44, color: '#dc2626', count: 3 },
      { rx: 0.56, color: '#2563eb', count: 3 },
      { rx: 0.68, color: '#dc2626', count: 3 },
      { rx: 0.8, color: '#2563eb', count: 2 },
      { rx: 0.92, color: '#2563eb', count: 1 },
    ];
    for (let r = 0; r < rodDefs.length; r++) {
      const rd = rodDefs[r];
      const rx = fx + rd.rx * fw;
      const slide = Math.sin(time * 2.2 + r * 0.9) * 3.5;

      // Chrome steel rod extending slightly outside cabinet with black rubber grip
      ctx.strokeStyle = '#d4d4d8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rx, fy - 7);
      ctx.lineTo(rx, fy + fh + 7);
      ctx.stroke();

      // Rubber handles alternating top/bottom by team
      ctx.fillStyle = '#18181b';
      if (rd.color === '#dc2626') {
        ctx.fillRect(rx - 2, fy + fh + 4, 4, 7);
      } else {
        ctx.fillRect(rx - 2, fy - 11, 4, 7);
      }

      // Miniature players on rod
      const span = fh - 22;
      for (let i = 0; i < rd.count; i++) {
        const fyPos =
          rd.count === 1
            ? y + slide
            : fy + 11 + (i / (rd.count - 1)) * span + slide * 0.5;
        ctx.fillStyle = rd.color;
        ctx.beginPath();
        ctx.arc(rx, fyPos, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    // Miniature white foosball rolling gently across center
    const bx = x + Math.cos(time * 1.9) * 18;
    const by = y + Math.sin(time * 2.7) * 11;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  } else if (gameType === 'airhockey') {
    const fw = width - 20;
    const fh = height - 20;
    const fx = x - fw / 2;
    const fy = y - fh / 2;

    // Dark brushed-steel inner arcade rim
    ctx.fillStyle = '#18181b';
    drawRoundedRect(ctx, fx - 3, fy - 3, fw + 6, fh + 6, 10);
    ctx.fill();

    // Bright icy air-cushion rink deck
    ctx.fillStyle = '#e6f2fa';
    drawRoundedRect(ctx, fx, fy, fw, fh, 8);
    ctx.fill();

    // Crimson center line & face-off circle + blue attack lines
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.3, fy + 2);
    ctx.lineTo(fx + fw * 0.3, fy + fh - 2);
    ctx.moveTo(fx + fw * 0.7, fy + 2);
    ctx.lineTo(fx + fw * 0.7, fy + fh - 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, fy + 2);
    ctx.lineTo(x, fy + fh - 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing recessed left (red) & right (sky) goal slots
    ctx.fillStyle = '#090d16';
    ctx.fillRect(fx - 3, y - 13, 5, 26);
    ctx.fillRect(fx + fw - 2, y - 13, 5, 26);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(fx - 3, y - 13, 5, 26);
    ctx.strokeStyle = '#38bdf8';
    ctx.strokeRect(fx + fw - 2, y - 13, 5, 26);

    // Animated miniature Red & Blue mallets gliding
    const redMx = fx + 24 + Math.sin(time * 2.1) * 5;
    const redMy = y + Math.cos(time * 2.6) * 14;
    const blueMx = fx + fw - 24 - Math.cos(time * 1.9) * 5;
    const blueMy = y + Math.sin(time * 2.4) * 14;

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(redMx, redMy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(blueMx, blueMy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Zipping amber puck
    const px = x + Math.sin(time * 3.1) * (fw * 0.28);
    const py = y + Math.cos(time * 4.3) * (fh * 0.26);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  } else if (gameType === 'blokus') {
    // Sleek recessed dark-slate Blokus board with glowing 4-color polyomino clusters
    const pad = 16;
    const size = Math.min(width, height) - pad * 2;
    const bx = x - size / 2;
    const by = y - size / 2;

    // Beveled cabinet rim
    ctx.fillStyle = '#0e131b';
    drawRoundedRect(ctx, bx - 3, by - 3, size + 6, size + 6, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 185, 92, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Inner grid surface
    ctx.fillStyle = '#18212f';
    drawRoundedRect(ctx, bx, by, size, size, 6);
    ctx.fill();

    const gridN = 10;
    const cell = size / gridN;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let i = 1; i < gridN; i++) {
      ctx.moveTo(bx + i * cell, by + 1);
      ctx.lineTo(bx + i * cell, by + size - 1);
      ctx.moveTo(bx + 1, by + i * cell);
      ctx.lineTo(bx + size - 1, by + i * cell);
    }
    ctx.stroke();

    const clusters: Array<{ fill: string; hi: string; cells: Array<[number, number]> }> = [
      // Blue (top-left)
      {
        fill: '#2563eb',
        hi: '#60a5fa',
        cells: [
          [0, 0], [0, 1], [1, 1], [1, 2],
          [2, 3], [3, 3], [3, 2],
        ],
      },
      // Yellow (top-right)
      {
        fill: '#d97706',
        hi: '#fbbf24',
        cells: [
          [0, 9], [0, 8], [1, 8], [2, 8],
          [3, 7], [3, 6], [4, 7],
        ],
      },
      // Red (bottom-right)
      {
        fill: '#dc2626',
        hi: '#f87171',
        cells: [
          [9, 9], [9, 8], [8, 8], [8, 7],
          [7, 6], [6, 6], [6, 5],
        ],
      },
      // Green (bottom-left)
      {
        fill: '#16a34a',
        hi: '#4ade80',
        cells: [
          [9, 0], [8, 0], [8, 1], [7, 1],
          [6, 2], [6, 3], [5, 2],
        ],
      },
    ];

    for (const cluster of clusters) {
      for (const [r, c] of cluster.cells) {
        const cx = bx + c * cell + 1;
        const cy = by + r * cell + 1;
        const cs = cell - 2;
        ctx.fillStyle = cluster.fill;
        ctx.fillRect(cx, cy, cs, cs);
        ctx.fillStyle = cluster.hi;
        ctx.fillRect(cx, cy, cs, Math.max(1.5, cs * 0.28));
      }
    }
  } else if (gameType === 'abalone') {
    // Sculpted hexagonal dark-slate Abalone tray with black & ivory marbles
    const hexR = Math.min(width, height) * 0.41;

    const traceHex = (rad: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i;
        const px = x + Math.cos(ang) * rad;
        const py = y + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    // Brass-edged mahogany outer hex rim
    traceHex(hexR + 3.5);
    ctx.fillStyle = '#2d190e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 185, 92, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Inner recessed slate well
    traceHex(hexR - 1.5);
    ctx.fillStyle = '#18202c';
    ctx.fill();

    // Subtle 3-axis hex guide lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) {
      const ang = (Math.PI / 3) * i;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(ang) * (hexR - 4), y - Math.sin(ang) * (hexR - 4));
      ctx.lineTo(x + Math.cos(ang) * (hexR - 4), y + Math.sin(ang) * (hexR - 4));
      ctx.stroke();
    }

    // Miniature black (bottom) & ivory (top) marble clusters
    const sp = hexR * 0.21;
    const s3 = Math.sqrt(3) / 2;
    const drawMiniMarble = (q: number, r: number, isWhite: boolean) => {
      const mx = x + sp * (q + r / 2);
      const my = y + sp * (r * s3);
      ctx.fillStyle = isWhite ? '#f5efe2' : '#0f172a';
      ctx.beginPath();
      ctx.arc(mx, my, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isWhite ? 'rgba(120, 100, 75, 0.55)' : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.fillStyle = isWhite ? '#ffffff' : 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(mx - 1, my - 1, 1.0, 0, Math.PI * 2);
      ctx.fill();
    };

    // White top rows
    for (let q = 0; q <= 3; q++) drawMiniMarble(q, -3, true);
    for (let q = -1; q <= 3; q++) drawMiniMarble(q, -2, true);
    for (let q = 0; q <= 2; q++) drawMiniMarble(q, -1, true);

    // Black bottom rows
    for (let q = -3; q <= 0; q++) drawMiniMarble(q, 3, false);
    for (let q = -3; q <= 1; q++) drawMiniMarble(q, 2, false);
    for (let q = -2; q <= 0; q++) drawMiniMarble(q, 1, false);
  }
}

function drawTable(
  ctx: CanvasRenderingContext2D,
  def: CafeTableDef,
  session: TableSession | undefined,
  highlighted: boolean,
  time: number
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
  drawTableMiniature(ctx, def, session, time);

  // Clean unboxed table title & seat count below table
  const seatedCount = session ? session.seats.filter(Boolean).length : 0;
  const spectatorCount = session?.spectatorIds?.length ?? 0;
  const baseStatusText =
    def.gameType === 'roulette' || def.gameType === 'blackjack'
      ? `${seatedCount}/${def.maxPlayers} Oyuncu · Açık Masa`
      : session?.status === 'playing'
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

  // Cosmetic Aura underneath feet
  const auraId = p.cosmetics?.aura;
  if (auraId && auraId !== 'none') {
    drawCosmeticAura(ctx, px, py + 13, auraId, time);
  }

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

  // Torso / Jacket (or Shop Cosmetic Outfit)
  drawAvatarTorso(ctx, p.avatar.jacketColor, p.cosmetics?.outfit, dirX, dirY);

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

  // Carried drink in right hand (Tea, Coffee, Cocktail, Whiskey, Rakı)
  if (p.drink !== 'none') {
    const hx = 14 + dirX * 4;
    const hy = 3 + dirY * 4;
    if (p.drink === 'cocktail') {
      // Crystal cocktail coupe with rose liquid & green olive garnish
      ctx.fillStyle = '#fff1f2';
      ctx.beginPath();
      ctx.arc(hx, hy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(hx + 2, hy - 1.5, 1.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.drink === 'whiskey') {
      // Amber whiskey rocks glass with ice cube
      ctx.fillStyle = '#fef3c7';
      drawRoundedRect(ctx, hx - 6, hy - 6, 12, 12, 2.5);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      drawRoundedRect(ctx, hx - 4.3, hy - 4.3, 8.6, 8.6, 1.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(hx - 2, hy - 2, 4, 4);
    } else if (p.drink === 'raki') {
      // Classic milky-white Rakı glass
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(hx, hy, 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(hx, hy, 4.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#f4ece1';
      ctx.beginPath();
      ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.drink === 'tea' ? '#b02412' : '#4a2511';
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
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

  // Eyewear: Shop eyewear overrides base glasses/sunglasses
  const shopEye = p.cosmetics?.eyewear;
  if (shopEye && shopEye !== 'none' && dirY > -0.85) {
    drawCosmeticEyewear(ctx, shopEye, eyeOffsetX, eyeOffsetY, time);
  } else if (p.avatar.accessory === 'glasses' && dirY > -0.85) {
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
  }

  // Headwear: Shop hat overrides base beanie/cap
  const shopHat = p.cosmetics?.hat;
  if (shopHat && shopHat !== 'none') {
    drawCosmeticHat(ctx, shopHat, dirX, time);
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

  // Playful floating golden bubbles when player is slightly tipsy
  if ((p.drunkLevel ?? 0) > 0 && (p.drunkUntil ?? 0) > nowMs) {
    const count = Math.min(3, p.drunkLevel ?? 1);
    for (let i = 0; i < count; i++) {
      const a = time * 2.4 + i * ((Math.PI * 2) / count);
      const bx = Math.cos(a) * 14;
      const by = -24 + Math.sin(a * 1.5) * 3.5;
      ctx.fillStyle = 'rgba(253, 224, 130, 0.78)';
      ctx.beginPath();
      ctx.arc(bx, by, 2.3 + (i % 2) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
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

  // Equipped Unvan (Title) right beneath nameplate
  const titleLabel = getTitleLabel(p.cosmetics?.title);
  if (titleLabel) {
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(10, 6, 4, 0.88)';
    ctx.fillText(`★ ${titleLabel}`, px + 1, nameY + 13);
    ctx.fillStyle = p.cosmetics?.title === 'title_legend' ? '#fbbf24' : '#f5c77e';
    ctx.fillText(`★ ${titleLabel}`, px, nameY + 12);
  }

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

function drawRightRoomEntrance(
  ctx: CanvasRenderingContext2D,
  time: number,
  unlocked: boolean,
  nearGuard: boolean
) {
  ctx.save();

  // 1. Crimson & antique-gold VIP runner carpet leading through the doorway
  const rugX = SECRET_WALL_X - 78;
  const rugY = SECRET_DOOR_CENTER_Y - 46;
  const rugW = 192;
  const rugH = 92;
  ctx.fillStyle = '#6b1c20';
  drawRoundedRect(ctx, rugX, rugY, rugW, rugH, 5);
  ctx.fill();
  ctx.strokeStyle = '#d4a14c';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(rugX + 7, rugY + 7, rugW - 14, rugH - 14);
  ctx.strokeStyle = 'rgba(246, 219, 165, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rugX + 13, rugY + 13, rugW - 26, rugH - 26);

  // Brass threshold plate across the doorway floor
  ctx.fillStyle = '#a37738';
  ctx.fillRect(SECRET_WALL_X + 2, SECRET_DOOR_Y_TOP + 2, SECRET_WALL_W - 4, SECRET_DOOR_Y_BOTTOM - SECRET_DOOR_Y_TOP - 4);
  ctx.fillStyle = '#d8ae63';
  ctx.fillRect(SECRET_WALL_X + 7, SECRET_DOOR_Y_TOP + 4, SECRET_WALL_W - 14, SECRET_DOOR_Y_BOTTOM - SECRET_DOOR_Y_TOP - 8);

  // 2. Carved walnut doorway jamb pillars (top & bottom of entrance)
  ctx.fillStyle = '#4e2d18';
  drawRoundedRect(ctx, SECRET_WALL_X - 6, SECRET_DOOR_Y_TOP - 12, SECRET_WALL_W + 12, 16, 4);
  ctx.fill();
  drawRoundedRect(ctx, SECRET_WALL_X - 6, SECRET_DOOR_Y_BOTTOM - 4, SECRET_WALL_W + 12, 16, 4);
  ctx.fill();
  ctx.strokeStyle = '#8d5b34';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(SECRET_WALL_X - 5, SECRET_DOOR_Y_TOP - 11, SECRET_WALL_W + 10, 14);
  ctx.strokeRect(SECRET_WALL_X - 5, SECRET_DOOR_Y_BOTTOM - 3, SECRET_WALL_W + 10, 14);

  // Warm brass wall sconces flanking the entrance on the main cafe side
  const sconceGlow = 0.72 + Math.sin(time * 2.6) * 0.12;
  for (const sy of [SECRET_DOOR_Y_TOP - 28, SECRET_DOOR_Y_BOTTOM + 28]) {
    const sx = SECRET_WALL_X - 4;
    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 24);
    glow.addColorStop(0, `rgba(255, 210, 120, ${0.42 * sconceGlow})`);
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#c48f45';
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle brass plaque above the entrance on the cafe side
  ctx.save();
  ctx.translate(SECRET_WALL_X - 18, SECRET_DOOR_Y_TOP - 54);
  ctx.fillStyle = '#2d1a0f';
  drawRoundedRect(ctx, -38, -11, 76, 22, 5);
  ctx.fill();
  ctx.strokeStyle = unlocked ? '#34d399' : '#d49e4d';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = unlocked ? '#a7f3d0' : '#f7d9a0';
  ctx.fillText('ÖZEL ODA', 0, 3.5);
  ctx.restore();

  // 3. Brass stanchion posts & crimson velvet rope across the doorway
  const postX = SECRET_WALL_X - 12;
  const topPostY = SECRET_DOOR_Y_TOP + 8;
  const botPostY = SECRET_DOOR_Y_BOTTOM - 8;

  if (!unlocked) {
    // Taut velvet rope draped gently across the entrance
    ctx.save();
    ctx.strokeStyle = 'rgba(10, 5, 3, 0.38)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(postX + 2, topPostY + 4);
    ctx.quadraticCurveTo(postX - 9, SECRET_DOOR_CENTER_Y + 4, postX + 2, botPostY + 4);
    ctx.stroke();

    ctx.strokeStyle = nearGuard ? '#dc2626' : '#991b1b';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(postX, topPostY);
    ctx.quadraticCurveTo(postX - 11, SECRET_DOOR_CENTER_Y, postX, botPostY);
    ctx.stroke();

    // Gold braided sheen on rope
    ctx.strokeStyle = 'rgba(253, 224, 130, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(postX, topPostY);
    ctx.quadraticCurveTo(postX - 11, SECRET_DOOR_CENTER_Y, postX, botPostY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else {
    // Unhooked velvet rope neatly draped back toward the upper doorframe
    ctx.save();
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(postX, topPostY);
    ctx.quadraticCurveTo(postX + 8, topPostY - 12, postX + 12, topPostY - 22);
    ctx.stroke();
    ctx.restore();
  }

  // Draw the two brass stanchion posts
  for (const py of [topPostY, botPostY]) {
    ctx.fillStyle = 'rgba(10, 6, 4, 0.4)';
    ctx.beginPath();
    ctx.ellipse(postX + 2, py + 3, 8.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8b5e24';
    ctx.beginPath();
    ctx.arc(postX, py, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ecc06b';
    ctx.beginPath();
    ctx.arc(postX, py - 1, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(postX - 1.3, py - 2.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSecurityGuard(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  time: number,
  nowMs: number,
  unlocked: boolean,
  nearGuard: boolean,
  guardSpeech: { text: string; ok: boolean; at: number } | null
) {
  ctx.save();

  const breath = Math.sin(time * 2.1) * 0.9;

  // Interactive ground ring when local player approaches the guard
  if (nearGuard) {
    const pulse = 0.55 + Math.sin(time * 4.2) * 0.25;
    ctx.strokeStyle = unlocked
      ? `rgba(52, 211, 153, ${pulse})`
      : `rgba(245, 194, 107, ${pulse})`;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py + 14, 24, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(8, 5, 3, 0.42)';
  ctx.beginPath();
  ctx.ellipse(px, py + 15, 19, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(px, py + breath);

  // Sturdy polished shoes
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(-6.5, 13.5, 5.2, 3.3, 0, 0, Math.PI * 2);
  ctx.ellipse(6.5, 13.5, 5.2, 3.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Broad-shouldered tailored dark navy/charcoal security suit jacket
  const suitGrad = ctx.createLinearGradient(-19, -4, 19, 12);
  suitGrad.addColorStop(0, '#273449');
  suitGrad.addColorStop(0.5, '#1b2535');
  suitGrad.addColorStop(1, '#111827');
  ctx.fillStyle = suitGrad;
  ctx.beginPath();
  ctx.ellipse(0, 3.5, 19, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10, 14, 22, 0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Crisp white shirt collar & dark crimson tie (facing slightly left toward main cafe)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(-6, -1);
  ctx.lineTo(1, -1);
  ctx.lineTo(-2.5, 8.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.moveTo(-3.4, -0.5);
  ctx.lineTo(-1.6, -0.5);
  ctx.lineTo(-1.2, 8);
  ctx.lineTo(-2.5, 10);
  ctx.lineTo(-3.8, 8);
  ctx.closePath();
  ctx.fill();

  // Gleaming gold security shield badge on right lapel
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(7.5, 0.5);
  ctx.lineTo(11, 1.8);
  ctx.lineTo(10.4, 5.5);
  ctx.lineTo(7.5, 7.2);
  ctx.lineTo(4.6, 5.5);
  ctx.lineTo(4, 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(7.5, 3.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Arms: folded sternly across chest when locked, or welcoming open gesture when unlocked
  if (!unlocked) {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-15, 2);
    ctx.quadraticCurveTo(-4, 10, 10, 6);
    ctx.moveTo(15, 2);
    ctx.quadraticCurveTo(4, 10, -10, 7);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    // Relaxed welcoming hand gesturing toward the open doorway
    const wave = Math.sin(time * 3.5) * 1.6;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(14, 3);
    ctx.quadraticCurveTo(21, 1, 24, -4 + wave);
    ctx.stroke();
    ctx.fillStyle = '#dca980';
    ctx.beginPath();
    ctx.arc(24, -4 + wave, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ears + coiled transparent security earpiece wire on right ear
  ctx.fillStyle = '#dca980';
  ctx.beginPath();
  ctx.arc(-12, -8, 2.7, 0, Math.PI * 2);
  ctx.arc(12, -8, 2.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(12, -6);
  ctx.bezierCurveTo(15, -3, 10, 0, 13, 3);
  ctx.stroke();

  // Head
  ctx.fillStyle = '#dca980';
  ctx.beginPath();
  ctx.arc(0, -8.5, 12.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 12, 8, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Neat security crew-cut hair & peaked security cap
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(0, -11, 12.6, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();

  // Dark security peaked cap with gold emblem
  ctx.fillStyle = '#172030';
  ctx.beginPath();
  ctx.arc(0, -13, 12.8, Math.PI * 0.98, Math.PI * 2.02);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, -14.5, -14.2, 24, 4.2, 2);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(-2, -17.2, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Classic bodyguard black sunglasses (facing slightly left toward approaching guests)
  const gx = -2.2;
  ctx.fillStyle = '#090d14';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.1;
  drawRoundedRect(ctx, gx - 8.2, -10.2, 7.6, 5.2, 1.5);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, gx + 1.2, -10.2, 7.6, 5.2, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx - 0.6, -7.8);
  ctx.lineTo(gx + 1.2, -7.8);
  ctx.stroke();

  // Subtle sunglasses reflection glint
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(gx - 6.6, -6.4);
  ctx.lineTo(gx - 3.6, -9);
  ctx.moveTo(gx + 2.8, -6.4);
  ctx.lineTo(gx + 5.8, -9);
  ctx.stroke();

  // Stern mustache + mouth (slight smile when unlocked)
  ctx.strokeStyle = '#29201b';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx - 3.6, -2.6);
  ctx.quadraticCurveTo(gx, -4, gx + 3.6, -2.6);
  ctx.stroke();

  if (unlocked) {
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(gx, -1.5, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();

  // Nameplate underneath
  const label = unlocked ? 'Güvenlik · Açık' : 'Güvenlik';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  const nameW = Math.max(64, ctx.measureText(label).width + 14);
  ctx.fillStyle = nearGuard ? 'rgba(24, 34, 52, 0.94)' : 'rgba(20, 14, 10, 0.86)';
  drawRoundedRect(ctx, px - nameW / 2, py + 20, nameW, 18, 9);
  ctx.fill();
  ctx.strokeStyle = unlocked
    ? 'rgba(52, 211, 153, 0.72)'
    : nearGuard
    ? 'rgba(251, 191, 36, 0.82)'
    : 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = unlocked ? '#a7f3d0' : nearGuard ? '#fde68a' : '#e2e8f0';
  ctx.fillText(label, px, py + 33);

  // Speech bubble above guard (active feedback or subtle prompt when nearby and locked)
  const speechAge = guardSpeech ? nowMs - guardSpeech.at : Infinity;
  const activeSpeech =
    guardSpeech && speechAge >= 0 && speechAge < 4200
      ? {
          text: guardSpeech.text,
          ok: guardSpeech.ok,
          alpha: speechAge > 3400 ? Math.max(0, 1 - (speechAge - 3400) / 800) : 1,
        }
      : nearGuard && !unlocked
      ? { text: 'Şifreyi söylemeden geçiş yok!', ok: false, alpha: 0.95 }
      : null;

  if (activeSpeech) {
    ctx.save();
    ctx.globalAlpha = activeSpeech.alpha;
    ctx.font = '700 11.5px "Plus Jakarta Sans", sans-serif';
    const bw = Math.min(230, Math.max(96, ctx.measureText(activeSpeech.text).width + 20));
    const bx = px - bw / 2 - 14;
    const by = py - 58;

    ctx.fillStyle = activeSpeech.ok ? '#ecfdf5' : '#fff9ee';
    drawRoundedRect(ctx, bx, by, bw, 25, 10);
    ctx.fill();
    ctx.strokeStyle = activeSpeech.ok ? '#10b981' : '#d97706';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(px - 6, by + 24);
    ctx.lineTo(px + 4, by + 24);
    ctx.lineTo(px - 1, by + 30);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = activeSpeech.ok ? '#065f46' : '#78350f';
    ctx.textAlign = 'center';
    ctx.fillText(activeSpeech.text, bx + bw / 2, by + 16.5, bw - 12);
    ctx.restore();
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
    cameraRoll = 0,
    drunkIntensity = 0,
    time,
    localPlayerId,
    players,
    tables,
    nearbyTableId,
    nearTeaBar,
    nearVipBar = false,
    nearSlotId = null,
    nearJukebox,
    nearDancer,
    nearCat,
    nearGuard,
    secretRoomUnlocked = false,
    inHiddenRoom = false,
    guardPosY = GUARD_LOCKED_POS.y,
    guardSpeech = null,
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
  if (Math.abs(cameraRoll) > 0.0001) {
    ctx.rotate(cameraRoll);
  }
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

  // 2. Cozy stone & wood wainscot walls (outer walls + dividing wall with doorway)
  ctx.fillStyle = '#25170f';
  ctx.fillRect(0, 0, WORLD_WIDTH, 90);
  ctx.fillRect(0, WORLD_HEIGHT - 36, WORLD_WIDTH, 36);
  ctx.fillRect(0, 0, 36, WORLD_HEIGHT);
  ctx.fillRect(WORLD_WIDTH - 36, 0, 36, WORLD_HEIGHT);
  // Dividing wall between main cafe and adjacent right room (doorway between 474..614)
  ctx.fillRect(SECRET_WALL_X, 0, SECRET_WALL_W, SECRET_DOOR_Y_TOP);
  ctx.fillRect(SECRET_WALL_X, SECRET_DOOR_Y_BOTTOM, SECRET_WALL_W, WORLD_HEIGHT - SECRET_DOOR_Y_BOTTOM);
  // Dividing wall between casino right room and secret empty room:
  // Drawn completely solid from outside so the passage is invisible; reveals exit gap once inside.
  ctx.fillRect(
    HIDDEN_WALL_X,
    0,
    HIDDEN_WALL_W,
    inHiddenRoom ? HIDDEN_PASSAGE_Y_TOP : WORLD_HEIGHT
  );

  // Wall trim molding (split neatly across all rooms)
  ctx.fillStyle = '#734729';
  ctx.fillRect(34, 86, SECRET_WALL_X - 34, 6);
  ctx.fillRect(
    SECRET_WALL_X + SECRET_WALL_W,
    86,
    HIDDEN_WALL_X - (SECRET_WALL_X + SECRET_WALL_W),
    6
  );
  ctx.fillRect(CASINO_RIGHT_X, 86, WORLD_WIDTH - CASINO_RIGHT_X - 34, 6);

  // Sunlit arched cafe windows along top wall of BOTH main cafe and right room
  const windowXs = [1010, 1200, 1390, 1830, 2110, 2390, 2670];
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

  // Board game wooden bookshelf at top center of main cafe
  ctx.fillStyle = '#4e2d18';
  drawRoundedRect(ctx, 590, 48, 220, 74, 6);
  ctx.fill();
  ctx.strokeStyle = '#7b4a29';
  ctx.lineWidth = 2;
  ctx.stroke();
  const boxColors = ['#991b1b', '#1e40af', '#166534', '#b45309', '#6d28d9', '#0f766e', '#9a3412'];
  for (let i = 0; i < 11; i++) {
    ctx.fillStyle = boxColors[i % boxColors.length];
    ctx.fillRect(600 + i * 18.5, 58, 14, 24);
    ctx.fillStyle = boxColors[(i + 3) % boxColors.length];
    ctx.fillRect(600 + i * 18.5, 88, 14, 24);
  }

  // 3. Anatolian Kilim rugs framing the spacious wings & Anadolu Emlak in main cafe
  drawKilimRug(ctx, 730, 645, 290, 560, '#6e2321', '#c78a3b');
  drawKilimRug(ctx, 1055, 570, 236, 236, '#1e463a', '#d69e47');
  drawKilimRug(ctx, 260, 630, 250, 640, '#22473c', '#c88e42');
  drawKilimRug(ctx, 1360, 650, 250, 600, '#5a2520', '#cfa052');

  // 3b. Speakeasy Casino Carpets in the right room (Roulette + Blackjack rugs & velvet doorway runner)
  drawKilimRug(ctx, 2080, 590, 410, 310, '#124634', '#d4a24c');
  drawKilimRug(ctx, 2610, 590, 390, 310, '#124634', '#d4a24c');
  ctx.save();
  ctx.fillStyle = '#5c1820';
  drawRoundedRect(ctx, SECRET_WALL_X + SECRET_WALL_W + 4, SECRET_DOOR_CENTER_Y - 38, 220, 76, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(218, 174, 96, 0.58)';
  ctx.lineWidth = 2;
  ctx.strokeRect(SECRET_WALL_X + SECRET_WALL_W + 10, SECRET_DOOR_CENTER_Y - 31, 208, 62);
  ctx.restore();

  // Entrance doormat at bottom center of main cafe
  ctx.fillStyle = '#755336';
  drawRoundedRect(ctx, MAIN_ROOM_WIDTH / 2 - 60, WORLD_HEIGHT - 64, 120, 26, 4);
  ctx.fill();
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#edd8b6';
  ctx.fillText('HOŞ GELDİNİZ', MAIN_ROOM_WIDTH / 2, WORLD_HEIGHT - 47);

  // Right-side guarded doorway, runner rug, sconces & velvet rope
  drawRightRoomEntrance(ctx, time, secretRoomUnlocked, Boolean(nearGuard));

  // 4. Tap-to-walk ground ripple marker
  if (walkTarget && nowMs - walkTarget.at < 900) {
    const p = (nowMs - walkTarget.at) / 900;
    ctx.strokeStyle = `rgba(245, 196, 110, ${(1 - p) * 0.8})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(walkTarget.x, walkTarget.y, 8 + p * 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 5. Tea bar, VIP Cocktail Bar, Slot Machines, Jukebox, Belly Dancer Stage Rug & Corner Plants
  drawTeaBar(ctx, time, nearTeaBar);
  drawVipCocktailBar(ctx, time, nearVipBar);
  for (const machine of SLOT_MACHINES) {
    drawSlotMachine(ctx, machine, time, nearSlotId === machine.id);
  }
  drawJukebox(ctx, time, Boolean(musicPlaying), Boolean(nearJukebox));
  drawDancerStageRug(ctx, time, nowMs, Boolean(musicPlaying), Boolean(nearDancer), latestTip);
  // Main cafe 4 corners
  drawPlant(ctx, 70, 126, time);
  drawPlant(ctx, MAIN_ROOM_WIDTH - 72, 126, time);
  drawPlant(ctx, 70, WORLD_HEIGHT - 76, time);
  drawPlant(ctx, MAIN_ROOM_WIDTH - 72, WORLD_HEIGHT - 76, time);
  // Right room corners (bottom-right plant is drawn in foreground after players so players slip under its leaves)
  drawPlant(ctx, MAIN_ROOM_WIDTH + 36, 126, time);
  drawPlant(ctx, CASINO_RIGHT_X - 72, 126, time);
  drawPlant(ctx, MAIN_ROOM_WIDTH + 36, WORLD_HEIGHT - 76, time);

  // Tea bar, VIP bar & Jukebox subtle floor interaction markers
  if (nearTeaBar) {
    ctx.strokeStyle = 'rgba(245, 185, 92, 0.4)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(TEA_BAR_INTERACT_POINT.x, TEA_BAR_INTERACT_POINT.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (nearVipBar) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.48)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(VIP_BAR_INTERACT_POINT.x, VIP_BAR_INTERACT_POINT.y, 28, 0, Math.PI * 2);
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

  // 6. Tables, Belly Dancer, Security Guard, Cafe Cat & Players sorted by Y for natural 2.5D depth overlap
  type DrawItem =
    | { kind: 'table'; y: number; def: CafeTableDef }
    | { kind: 'dancer'; y: number }
    | { kind: 'guard'; y: number }
    | { kind: 'cat'; y: number; cat: RenderCat }
    | { kind: 'player'; y: number; player: RenderPlayer };

  const visiblePlayers = inHiddenRoom
    ? players
    : players.filter((p) => p.renderX <= HIDDEN_WALL_X + HIDDEN_WALL_W / 2);

  const items: DrawItem[] = [
    ...CAFE_TABLES.map((def) => ({ kind: 'table' as const, y: def.y, def })),
    { kind: 'dancer' as const, y: DANCER_POS.y },
    { kind: 'guard' as const, y: guardPosY },
    ...(cat ? [{ kind: 'cat' as const, y: cat.renderY, cat }] : []),
    ...visiblePlayers.map((player) => ({ kind: 'player' as const, y: player.renderY, player })),
  ];
  items.sort((a, b) => a.y - b.y);

  for (const item of items) {
    if (item.kind === 'table') {
      drawTable(ctx, item.def, tables[item.def.id], nearbyTableId === item.def.id, time);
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
    } else if (item.kind === 'guard') {
      drawSecurityGuard(
        ctx,
        GUARD_LOCKED_POS.x,
        guardPosY,
        time,
        nowMs,
        secretRoomUnlocked,
        Boolean(nearGuard),
        guardSpeech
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
  drawHalayHandLinks(ctx, visiblePlayers, halayIds, time, Boolean(musicPlaying));

  // 6a-2. Foreground bottom-right casino plant (conceals the hidden room passage)
  drawPlant(ctx, CASINO_RIGHT_X - 72, WORLD_HEIGHT - 76, time);

  // 6b. Flying banknotes, gold coins & "+₺" celebration effects over characters
  drawMoneyThrowEffects(ctx, tipEvents, nowMs);

  // 6c. Subtle shadowed mystery veil over the adjacent right room until unlocked
  if (!secretRoomUnlocked) {
    ctx.fillStyle = 'rgba(14, 9, 6, 0.56)';
    ctx.fillRect(
      SECRET_WALL_X + SECRET_WALL_W,
      0,
      CASINO_RIGHT_X - (SECRET_WALL_X + SECRET_WALL_W),
      WORLD_HEIGHT
    );
  }

  // 7. Warm brass pendant lamp light pools over each table, tea bar, VIP bar, slots & dancer stage
  const dancerSpotlightBoost =
    latestTip && nowMs - latestTip.at < 2400 ? 0.2 : musicPlaying ? 0.16 : 0.12;
  const lampPoints = [
    ...CAFE_TABLES.map((t) => ({
      x: t.x,
      y: t.y,
      r: t.gameType === 'roulette' || t.gameType === 'blackjack' ? 220 : 175,
      a: t.gameType === 'roulette' || t.gameType === 'blackjack' ? 0.16 : 0.13,
    })),
    { x: 270, y: 155, r: 190, a: 0.13 },
    { x: DANCER_POS.x, y: DANCER_POS.y, r: 125, a: dancerSpotlightBoost },
    { x: SECRET_WALL_X - 18, y: SECRET_DOOR_CENTER_Y, r: 135, a: 0.12 },
    ...(secretRoomUnlocked
      ? [
          { x: 1950, y: 155, r: 210, a: 0.15 },
          { x: 2490, y: 145, r: 210, a: 0.15 },
          { x: 2040, y: 740, r: 195, a: 0.1 },
          { x: 2660, y: 740, r: 195, a: 0.1 },
        ]
      : []),
    ...(inHiddenRoom
      ? [
          { x: CASINO_RIGHT_X + HIDDEN_ROOM_WIDTH * 0.34, y: WORLD_HEIGHT * 0.48, r: 240, a: 0.11 },
          { x: CASINO_RIGHT_X + HIDDEN_ROOM_WIDTH * 0.7, y: WORLD_HEIGHT * 0.52, r: 240, a: 0.11 },
        ]
      : []),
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

  // 8. Completely conceal the hidden room beyond the casino wall when outside
  if (!inHiddenRoom) {
    ctx.fillStyle = '#140e0a';
    ctx.fillRect(CASINO_RIGHT_X, 0, WORLD_WIDTH - CASINO_RIGHT_X + 2, WORLD_HEIGHT);
  }

  ctx.restore();

  // 8. Gentle warm dreamy vignette overlay when tipsy from VIP bar drinks
  if (drunkIntensity > 0.02) {
    const maxR = Math.hypot(viewWidth, viewHeight) * 0.62;
    const vg = ctx.createRadialGradient(
      viewWidth / 2,
      viewHeight / 2,
      maxR * 0.38,
      viewWidth / 2,
      viewHeight / 2,
      maxR
    );
    vg.addColorStop(0, 'rgba(245, 158, 11, 0)');
    vg.addColorStop(1, `rgba(120, 42, 18, ${(0.28 * drunkIntensity).toFixed(3)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
  }
}

function drawCosmeticAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  auraId: string,
  time: number
) {
  ctx.save();
  const pulse = 0.78 + Math.sin(time * 3.8) * 0.22;

  if (auraId === 'aura_emerald') {
    const grad = ctx.createRadialGradient(x, y, 4, x, y, 30);
    grad.addColorStop(0, `rgba(16, 185, 129, ${(0.38 * pulse).toFixed(3)})`);
    grad.addColorStop(0.65, `rgba(5, 150, 105, ${(0.18 * pulse).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, 30, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(52, 211, 153, ${(0.65 * pulse).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y, 24, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (auraId === 'aura_gold') {
    const grad = ctx.createRadialGradient(x, y, 4, x, y, 32);
    grad.addColorStop(0, `rgba(251, 191, 36, ${(0.4 * pulse).toFixed(3)})`);
    grad.addColorStop(0.7, `rgba(217, 119, 6, ${(0.16 * pulse).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, 32, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 4; i++) {
      const a = time * 1.9 + (i * Math.PI) / 2;
      const sx = x + Math.cos(a) * 24;
      const sy = y + Math.sin(a) * 14 - 4;
      drawSparkleStar(ctx, sx, sy, 4.4, '#fde68a', 0.85);
    }
  } else if (auraId === 'aura_ember') {
    const grad = ctx.createRadialGradient(x, y, 4, x, y, 31);
    grad.addColorStop(0, `rgba(239, 68, 68, ${(0.42 * pulse).toFixed(3)})`);
    grad.addColorStop(0.6, `rgba(249, 115, 22, ${(0.22 * pulse).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, 31, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 5; i++) {
      const cycle = (time * 1.3 + i * 0.23) % 1;
      const ang = i * 1.35 + time * 1.4;
      const ex = x + Math.cos(ang) * (16 + cycle * 6);
      const ey = y + Math.sin(ang) * 10 - cycle * 26;
      ctx.fillStyle = i % 2 === 0 ? `rgba(251, 146, 60, ${1 - cycle})` : `rgba(254, 215, 170, ${1 - cycle})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.4 * (1 - cycle * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (auraId === 'aura_royal') {
    const grad = ctx.createRadialGradient(x, y, 4, x, y, 36);
    grad.addColorStop(0, `rgba(253, 224, 71, ${(0.46 * pulse).toFixed(3)})`);
    grad.addColorStop(0.65, `rgba(217, 119, 6, ${(0.22 * pulse).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, 36, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.86)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 15, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -time * 20;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y, 32, 18.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 6; i++) {
      const a = time * 2.2 + (i * Math.PI) / 3;
      drawSparkleStar(ctx, x + Math.cos(a) * 28, y + Math.sin(a) * 16 - 5, 4.8, '#fef08a', 0.92);
    }
  }
  ctx.restore();
}

function drawAvatarTorso(
  ctx: CanvasRenderingContext2D,
  baseJacketColor: string,
  outfitId: string | undefined,
  dirX: number,
  dirY: number
) {
  let fill = baseJacketColor;
  if (outfitId === 'outfit_gs') fill = '#dc2626';
  else if (outfitId === 'outfit_fb') fill = '#1e3a8a';
  else if (outfitId === 'outfit_bjk') fill = '#18181b';
  else if (outfitId === 'outfit_ts') fill = '#7f1d1d';
  else if (outfitId === 'outfit_jersey_red') fill = '#dc2626';
  else if (outfitId === 'outfit_jersey_blue') fill = '#1d4ed8';
  else if (outfitId === 'outfit_emerald') fill = '#047857';
  else if (outfitId === 'outfit_tuxedo') fill = '#18181b';
  else if (outfitId === 'outfit_velvet') fill = '#7f1d1d';

  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(0, 4, 16, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clip outfit patterns cleanly inside torso ellipse
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 4, 15.5, 11.5, 0, 0, Math.PI * 2);
  ctx.clip();

  if (outfitId === 'outfit_gs') {
    // Classic Galatasaray parçalı (half yellow, half crimson)
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-16, -8, 16, 24);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, -8, 16, 24);
    // Subtle collar V trim
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(0, 1);
    ctx.lineTo(4, -5);
    ctx.stroke();
  } else if (outfitId === 'outfit_fb') {
    // Classic Fenerbahçe sarı-lacivert çubuklu
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-11.5, -8, 4.6, 24);
    ctx.fillRect(-2.3, -8, 4.6, 24);
    ctx.fillRect(6.9, -8, 4.6, 24);
  } else if (outfitId === 'outfit_bjk') {
    // Classic Beşiktaş siyah-beyaz çubuklu + crimson crest dot
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-11.5, -8, 4.6, 24);
    ctx.fillRect(-2.3, -8, 4.6, 24);
    ctx.fillRect(6.9, -8, 4.6, 24);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(4.5, 2.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfitId === 'outfit_ts') {
    // Classic Trabzonspor bordo-mavi çubuklu
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-11.5, -8, 4.6, 24);
    ctx.fillRect(-2.3, -8, 4.6, 24);
    ctx.fillRect(6.9, -8, 4.6, 24);
  } else if (outfitId === 'outfit_jersey_red') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fillRect(-10, -8, 4.2, 24);
    ctx.fillRect(-1.5, -8, 3.6, 24);
    ctx.fillRect(6.5, -8, 4.2, 24);
  } else if (outfitId === 'outfit_jersey_blue') {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.88)';
    ctx.fillRect(-10, -8, 4, 24);
    ctx.fillRect(-1.5, -8, 3.4, 24);
    ctx.fillRect(6.5, -8, 4, 24);
  } else if (outfitId === 'outfit_emerald') {
    // Double-breasted brass buttons
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(-4 + dirX * 2, 5 + dirY, 1.4, 0, Math.PI * 2);
    ctx.arc(4 + dirX * 2, 5 + dirY, 1.4, 0, Math.PI * 2);
    ctx.arc(-4 + dirX * 2, 10 + dirY, 1.4, 0, Math.PI * 2);
    ctx.arc(4 + dirX * 2, 10 + dirY, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfitId === 'outfit_tuxedo') {
    // Crisp white tuxedo shirt V & crimson bow-tie
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(dirX * 2.5 - 5, -2 + dirY * 1.5);
    ctx.lineTo(dirX * 2.5 + 5, -2 + dirY * 1.5);
    ctx.lineTo(dirX * 2.5, 12 + dirY * 1.5);
    ctx.closePath();
    ctx.fill();
    // Red bowtie
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(dirX * 2.5, 4 + dirY * 1.5);
    ctx.lineTo(dirX * 2.5 - 4.8, 1.8 + dirY * 1.5);
    ctx.lineTo(dirX * 2.5 - 4.8, 6.2 + dirY * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dirX * 2.5, 4 + dirY * 1.5);
    ctx.lineTo(dirX * 2.5 + 4.8, 1.8 + dirY * 1.5);
    ctx.lineTo(dirX * 2.5 + 4.8, 6.2 + dirY * 1.5);
    ctx.closePath();
    ctx.fill();
  } else if (outfitId === 'outfit_velvet') {
    // Gold embroidered collar trim
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(dirX * 2 - 7, -3);
    ctx.lineTo(dirX * 2, 11);
    ctx.lineTo(dirX * 2 + 7, -3);
    ctx.stroke();
  }
  ctx.restore();

  // Outer jacket outline
  ctx.strokeStyle = outfitId === 'outfit_velvet' ? '#f59e0b' : 'rgba(20, 12, 8, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 4, 16, 12, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Standard collar highlight when wearing default or non-tuxedo outfit
  if (!outfitId || outfitId === 'default' || outfitId === 'outfit_emerald') {
    ctx.fillStyle = 'rgba(255, 248, 238, 0.84)';
    ctx.beginPath();
    ctx.arc(dirX * 2.8, 2 + dirY * 1.8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCosmeticEyewear(
  ctx: CanvasRenderingContext2D,
  eyeId: string,
  eyeOffsetX: number,
  eyeOffsetY: number,
  time: number
) {
  ctx.save();
  if (eyeId === 'eye_aviator') {
    ctx.fillStyle = 'rgba(28, 25, 23, 0.86)';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.25;
    // Teardrop aviator lenses
    for (const side of [-1, 1]) {
      const cx = side * 4.6 + eyeOffsetX;
      const cy = -6.8 + eyeOffsetY;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 4.1, 3.2, side * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-1 + eyeOffsetX, -8.5 + eyeOffsetY);
    ctx.lineTo(1 + eyeOffsetX, -8.5 + eyeOffsetY);
    ctx.stroke();
  } else if (eyeId === 'eye_monocle') {
    const cx = 4.4 + eyeOffsetX;
    const cy = -7 + eyeOffsetY;
    ctx.fillStyle = 'rgba(254, 243, 199, 0.34)';
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Delicate gold chain
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.82)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(cx + 3.6, cy + 1.5);
    ctx.quadraticCurveTo(cx + 5.5, cy + 7.5, cx + 1.2, cy + 11.5);
    ctx.stroke();
  } else if (eyeId === 'eye_star') {
    for (const side of [-1, 1]) {
      const cx = side * 4.8 + eyeOffsetX;
      const cy = -7 + eyeOffsetY;
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? 4.8 : 2.2;
        const sx = cx + Math.cos(a) * r;
        const sy = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (eyeId === 'eye_visor') {
    const grad = ctx.createLinearGradient(-9 + eyeOffsetX, -10 + eyeOffsetY, 9 + eyeOffsetX, -4 + eyeOffsetY);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(0.5, '#fef08a');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.1;
    drawRoundedRect(ctx, -9.2 + eyeOffsetX, -9.8 + eyeOffsetY, 18.4, 5.2, 2.4);
    ctx.fill();
    ctx.stroke();
    // Animated gleam sweep
    const gleamX = -7 + ((time * 18) % 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(gleamX + eyeOffsetX, -9.2 + eyeOffsetY, 2.4, 4);
  }
  ctx.restore();
}

function drawCosmeticHat(
  ctx: CanvasRenderingContext2D,
  hatId: string,
  dirX: number,
  time: number
) {
  ctx.save();
  if (hatId === 'hat_fez') {
    // Classic Ottoman crimson fez + swinging gold tassel
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-10, -15);
    ctx.lineTo(-7.5, -26);
    ctx.lineTo(7.5, -26);
    ctx.lineTo(10, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Top oval & tassel
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, -26, 7.5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    const sway = Math.sin(time * 3.5) * 1.4;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(9, -25, 11 + sway, -17);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(11 + sway, -16.5, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatId === 'hat_beret') {
    ctx.fillStyle = '#9f1239';
    ctx.strokeStyle = '#4c0519';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(-2, -18.5, 14, 6.2, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little beret stem
    ctx.strokeStyle = '#4c0519';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2, -24.2);
    ctx.lineTo(-3.5, -27.2);
    ctx.stroke();
  } else if (hatId === 'hat_fedora') {
    // Brim
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.ellipse(dirX * 1.5, -16, 16.5, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crown
    ctx.fillStyle = '#78350f';
    drawRoundedRect(ctx, -10.5, -26, 21, 10.5, 4);
    ctx.fill();
    // Amber ribbon
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-10.5, -18.8, 21, 2.8);
  } else if (hatId === 'hat_cowboy') {
    // Wide curved suede brim
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, -15.5, 19, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pinched crown
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.quadraticCurveTo(-8, -28, -3, -25.5);
    ctx.quadraticCurveTo(0, -24, 3, -25.5);
    ctx.quadraticCurveTo(8, -28, 10, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-9.8, -18, 19.6, 2.2);
  } else if (hatId === 'hat_tophat') {
    // Tall VIP satin silk top hat
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -16, 16, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, -10, -33, 20, 17, 2.5);
    ctx.fill();
    ctx.stroke();
    // Crimson ribbon
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-10, -19.5, 20, 3.2);
    // Subtle satin highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(-6.5, -31.5, 3, 11.5);
  } else if (hatId === 'hat_crown') {
    // Solid gold champion crown with ruby gem
    const grad = ctx.createLinearGradient(-11, -28, 11, -15);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, -15.5);
    ctx.lineTo(-12.5, -26.5);
    ctx.lineTo(-5.5, -21);
    ctx.lineTo(0, -29);
    ctx.lineTo(5.5, -21);
    ctx.lineTo(12.5, -26.5);
    ctx.lineTo(11, -15.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ruby & emerald jewels
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -19.2, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(-6.2, -18.5, 1.5, 0, Math.PI * 2);
    ctx.arc(6.2, -18.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Subtle sparkle on crown tip
    drawSparkleStar(ctx, 0, -29.5, 3.8 + Math.sin(time * 5) * 0.8, '#fef9c3', 0.9);
  }
  ctx.restore();
}

export function drawAvatarPreview(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  avatar: AvatarConfig,
  cosmetics: PlayerCosmetics | undefined,
  name: string,
  time: number
) {
  ctx.clearRect(0, 0, width, height);

  // Warm illuminated wooden pedestal backdrop
  const bg = ctx.createRadialGradient(width / 2, height * 0.45, 10, width / 2, height * 0.5, width * 0.65);
  bg.addColorStop(0, '#3a2417');
  bg.addColorStop(1, '#180f0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle floor ring
  ctx.fillStyle = 'rgba(245, 185, 92, 0.08)';
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.68, width * 0.34, height * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  const previewPlayer: RenderPlayer = {
    id: 'preview',
    name,
    x: 0,
    y: 0,
    facing: Math.PI / 2,
    moving: false,
    avatar,
    cosmetics,
    drink: 'none',
    seatedTableId: null,
    seatIndex: null,
    chatText: null,
    chatAt: 0,
    renderX: 0,
    renderY: 0,
    renderFacing: Math.PI / 2 + Math.sin(time * 1.1) * 0.35,
    walkCycle: 0,
  };

  ctx.save();
  ctx.translate(width / 2, height * 0.52);
  const scale = Math.min(width, height) / 96;
  ctx.scale(scale, scale);
  drawPlayer(ctx, previewPlayer, true, Date.now(), time, -1, false);
  ctx.restore();
}

