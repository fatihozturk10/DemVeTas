import {
  resolveStrokeTool,
  type DrawToolKind,
  type SharedDrawStroke,
} from '../shared/drawingTools';

export const PAPER_BG = '#fffdf8';

export const DRAW_PALETTE: { color: string; label: string }[] = [
  { color: '#1c1917', label: 'Siyah' },
  { color: '#ffffff', label: 'Beyaz' },
  { color: '#64748b', label: 'Gri' },
  { color: '#cbd5e1', label: 'Açık Gri' },
  { color: '#dc2626', label: 'Kırmızı' },
  { color: '#881337', label: 'Bordo' },
  { color: '#ea580c', label: 'Turuncu' },
  { color: '#eab308', label: 'Sarı' },
  { color: '#84cc16', label: 'Fıstık Yeşili' },
  { color: '#15803d', label: 'Koyu Yeşil' },
  { color: '#06b6d4', label: 'Turkuaz' },
  { color: '#0284c7', label: 'Mavi' },
  { color: '#1e3a8a', label: 'Lacivert' },
  { color: '#7c3aed', label: 'Mor' },
  { color: '#ec4899', label: 'Pembe' },
  { color: '#92400e', label: 'Kahverengi' },
  { color: '#f3c69f', label: 'Ten Rengi' },
];

export const DRAW_BRUSH_SIZES: { size: number; label: string; dotClass: string }[] = [
  { size: 4, label: 'İnce', dotClass: 'w-1.5 h-1.5' },
  { size: 9, label: 'Orta', dotClass: 'w-2.5 h-2.5' },
  { size: 16, label: 'Kalın', dotClass: 'w-3.5 h-3.5' },
  { size: 26, label: 'Çok Kalın', dotClass: 'w-4.5 h-4.5' },
];

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [28, 25, 23];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 28,
    Number.isFinite(g) ? g : 25,
    Number.isFinite(b) ? b : 23,
  ];
}

/**
 * Iterative scanline flood-fill directly on device pixels inside the target rect.
 * Uses a visited mask so tolerance matching is guaranteed O(W*H) with zero infinite loops.
 */
export function floodFillRegion(
  ctx: CanvasRenderingContext2D,
  normX: number,
  normY: number,
  hexColor: string,
  offsetX: number,
  offsetY: number,
  w: number,
  h: number,
  dpr: number
): void {
  const canvas = ctx.canvas;
  if (canvas.width === 0 || canvas.height === 0) return;

  const rx = Math.max(0, Math.floor(offsetX * dpr));
  const ry = Math.max(0, Math.floor(offsetY * dpr));
  const rw = Math.max(1, Math.min(canvas.width - rx, Math.ceil(w * dpr)));
  const rh = Math.max(1, Math.min(canvas.height - ry, Math.ceil(h * dpr)));

  const sx = Math.max(0, Math.min(rw - 1, Math.round(normX * (rw - 1))));
  const sy = Math.max(0, Math.min(rh - 1, Math.round(normY * (rh - 1))));

  const imgData = ctx.getImageData(rx, ry, rw, rh);
  const data = imgData.data;

  const [fr, fg, fb] = parseHexRgb(hexColor);
  const startIdx = (sy * rw + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  // Skip if clicking on a region already painted with virtually the same color
  if (
    Math.abs(sr - fr) + Math.abs(sg - fg) + Math.abs(sb - fb) <= 6 &&
    sa >= 250
  ) {
    return;
  }

  const tol = 56;
  const visited = new Uint8Array(rw * rh);
  const matches = (pxIndex: number): boolean => {
    if (visited[pxIndex]) return false;
    const i = pxIndex * 4;
    const diff =
      Math.abs(data[i] - sr) +
      Math.abs(data[i + 1] - sg) +
      Math.abs(data[i + 2] - sb) +
      Math.abs(data[i + 3] - sa);
    return diff <= tol;
  };

  const stack: number[] = [sx, sy];

  while (stack.length > 0) {
    const cy = stack.pop()!;
    const cx = stack.pop()!;
    const rowOffset = cy * rw;

    let left = cx;
    while (left >= 0 && matches(rowOffset + left)) {
      left--;
    }
    left++;

    let right = cx;
    while (right < rw && matches(rowOffset + right)) {
      right++;
    }
    right--;

    let spanAbove = false;
    let spanBelow = false;

    for (let x = left; x <= right; x++) {
      const idx = rowOffset + x;
      visited[idx] = 1;
      const d = idx * 4;
      data[d] = fr;
      data[d + 1] = fg;
      data[d + 2] = fb;
      data[d + 3] = 255;

      if (cy > 0) {
        const upMatches = matches(idx - rw);
        if (!spanAbove && upMatches) {
          stack.push(x, cy - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatches) {
          spanAbove = false;
        }
      }

      if (cy < rh - 1) {
        const downMatches = matches(idx + rw);
        if (!spanBelow && downMatches) {
          stack.push(x, cy + 1);
          spanBelow = true;
        } else if (spanBelow && !downMatches) {
          spanBelow = false;
        }
      }
    }
  }

  ctx.putImageData(imgData, rx, ry);
}

export interface RenderDrawOptions {
  offsetX?: number;
  offsetY?: number;
  eraserFill?: string;
  useDestinationOut?: boolean;
  overrideColor?: string;
  extraWidth?: number;
  dpr?: number;
  skipFill?: boolean;
}

/**
 * Renders any stroke, geometric shape, curved line, or flood-fill operation onto a Canvas 2D context.
 */
export function renderDrawOperation(
  ctx: CanvasRenderingContext2D,
  stroke: SharedDrawStroke,
  w: number,
  h: number,
  options: RenderDrawOptions = {}
): void {
  const pts = stroke.points;
  if (pts.length === 0) return;

  const offsetX = options.offsetX ?? 0;
  const offsetY = options.offsetY ?? 0;
  const eraserFill = options.eraserFill ?? PAPER_BG;
  const extraWidth = options.extraWidth ?? 0;
  const dpr = options.dpr ?? 1;
  const tool = resolveStrokeTool(stroke);

  if (tool === 'fill') {
    if (options.skipFill || options.overrideColor) return;
    floodFillRegion(ctx, pts[0][0], pts[0][1], stroke.color, offsetX, offsetY, w, h, dpr);
    return;
  }

  const lineWidth = Math.max(1.5, (stroke.size / 1000) * w + extraWidth);
  const isEraser = tool === 'eraser' || Boolean(stroke.eraser);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth;

  if (isEraser && !options.overrideColor) {
    if (options.useDestinationOut) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.fillStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.strokeStyle = eraserFill;
      ctx.fillStyle = eraserFill;
    }
  } else {
    const color = options.overrideColor ?? stroke.color;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
  }

  if (tool === 'line') {
    const p0 = pts[0];
    const p1 = pts[pts.length - 1];
    ctx.beginPath();
    ctx.moveTo(offsetX + p0[0] * w, offsetY + p0[1] * h);
    ctx.lineTo(offsetX + p1[0] * w, offsetY + p1[1] * h);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (tool === 'curve') {
    const p0 = pts[0];
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(offsetX + p0[0] * w, offsetY + p0[1] * h, lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pts.length === 2) {
      const p1 = pts[1];
      ctx.beginPath();
      ctx.moveTo(offsetX + p0[0] * w, offsetY + p0[1] * h);
      ctx.lineTo(offsetX + p1[0] * w, offsetY + p1[1] * h);
      ctx.stroke();
    } else {
      const cp = pts[1];
      const p2 = pts[2];
      ctx.beginPath();
      ctx.moveTo(offsetX + p0[0] * w, offsetY + p0[1] * h);
      ctx.quadraticCurveTo(
        offsetX + cp[0] * w,
        offsetY + cp[1] * h,
        offsetX + p2[0] * w,
        offsetY + p2[1] * h
      );
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (tool === 'rect') {
    const p0 = pts[0];
    const p1 = pts[pts.length - 1];
    const x0 = offsetX + Math.min(p0[0], p1[0]) * w;
    const y0 = offsetY + Math.min(p0[1], p1[1]) * h;
    const rw = Math.abs(p1[0] - p0[0]) * w;
    const rh = Math.abs(p1[1] - p0[1]) * h;
    ctx.beginPath();
    ctx.rect(x0, y0, rw, rh);
    if (stroke.filled) {
      ctx.fill();
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (tool === 'circle') {
    const p0 = pts[0];
    const p1 = pts[pts.length - 1];
    const cx = offsetX + ((p0[0] + p1[0]) / 2) * w;
    const cy = offsetY + ((p0[1] + p1[1]) / 2) * h;
    const rx = Math.max(0.5, (Math.abs(p1[0] - p0[0]) * w) / 2);
    const ry = Math.max(0.5, (Math.abs(p1[1] - p0[1]) * h) / 2);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    if (stroke.filled) {
      ctx.fill();
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (tool === 'triangle') {
    const p0 = pts[0];
    const p1 = pts[pts.length - 1];
    const topX = offsetX + ((p0[0] + p1[0]) / 2) * w;
    const topY = offsetY + p0[1] * h;
    const rightX = offsetX + p1[0] * w;
    const baseY = offsetY + p1[1] * h;
    const leftX = offsetX + p0[0] * w;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(rightX, baseY);
    ctx.lineTo(leftX, baseY);
    ctx.closePath();
    if (stroke.filled) {
      ctx.fill();
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Default: freehand or eraser smooth quadratic curve
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(offsetX + pts[0][0] * w, offsetY + pts[0][1] * h, lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(offsetX + pts[0][0] * w, offsetY + pts[0][1] * h);

  if (pts.length === 2) {
    ctx.lineTo(offsetX + pts[1][0] * w, offsetY + pts[1][1] * h);
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const cx = offsetX + pts[i][0] * w;
      const cy = offsetY + pts[i][1] * h;
      const nx = offsetX + pts[i + 1][0] * w;
      const ny = offsetY + pts[i + 1][1] * h;
      ctx.quadraticCurveTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(offsetX + last[0] * w, offsetY + last[1] * h);
  }

  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the subtle amber bend-handle & tangent guide when the user is curving a "Falsolu Çizgi".
 */
export function drawCurveGuideOverlay(
  ctx: CanvasRenderingContext2D,
  stroke: SharedDrawStroke,
  w: number,
  h: number
): void {
  if (stroke.points.length < 2) return;
  const p0 = stroke.points[0];
  const p2 = stroke.points.length >= 3 ? stroke.points[2] : stroke.points[1];
  const cp =
    stroke.points.length >= 3
      ? stroke.points[1]
      : ([(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2] as [number, number]);

  // Point on the curve at t = 0.5 (where the user's finger/cursor actually pulls!)
  const midX = (0.25 * p0[0] + 0.5 * cp[0] + 0.25 * p2[0]) * w;
  const midY = (0.25 * p0[1] + 0.5 * cp[1] + 0.25 * p2[1]) * h;

  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p0[0] * w, p0[1] * h);
  ctx.lineTo(midX, midY);
  ctx.lineTo(p2[0] * w, p2[1] * h);
  ctx.stroke();
  ctx.setLineDash([]);

  // Endpoints
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.8;
  for (const pt of [p0, p2]) {
    ctx.beginPath();
    ctx.arc(pt[0] * w, pt[1] * h, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Glowing center bend handle
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(midX, midY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Computes the quadratic Bezier control point so the curve's midpoint (t=0.5)
 * passes directly through the user's pointer for intuitive "falsolu çizgi" bending.
 */
export function computeCurveControlPoint(
  p0: [number, number],
  p2: [number, number],
  through: [number, number]
): [number, number] {
  const cx = 2 * through[0] - 0.5 * (p0[0] + p2[0]);
  const cy = 2 * through[1] - 0.5 * (p0[1] + p2[1]);
  return [
    Math.max(0, Math.min(1, Math.round(cx * 10000) / 10000)),
    Math.max(0, Math.min(1, Math.round(cy * 10000) / 10000)),
  ];
}

/**
 * Optional Shift-key constraint for straight lines (45° snap) and shapes (equal aspect ratio).
 */
export function constrainShapePoint(
  start: [number, number],
  end: [number, number],
  tool: DrawToolKind,
  shiftKey: boolean,
  aspectRatio: number // cssW / cssH
): [number, number] {
  if (!shiftKey) return end;
  const dxPx = (end[0] - start[0]) * aspectRatio;
  const dyPx = end[1] - start[1];

  if (tool === 'line' || tool === 'curve') {
    const dist = Math.hypot(dxPx, dyPx);
    if (dist < 0.001) return end;
    const snappedAngle = Math.round(Math.atan2(dyPx, dxPx) / (Math.PI / 4)) * (Math.PI / 4);
    const nx = start[0] + (Math.cos(snappedAngle) * dist) / aspectRatio;
    const ny = start[1] + Math.sin(snappedAngle) * dist;
    return [
      Math.max(0, Math.min(1, Math.round(nx * 10000) / 10000)),
      Math.max(0, Math.min(1, Math.round(ny * 10000) / 10000)),
    ];
  }

  if (tool === 'rect' || tool === 'circle' || tool === 'triangle') {
    const side = Math.max(Math.abs(dxPx), Math.abs(dyPx));
    const nx = start[0] + (Math.sign(dxPx || 1) * side) / aspectRatio;
    const ny = start[1] + Math.sign(dyPx || 1) * side;
    return [
      Math.max(0, Math.min(1, Math.round(nx * 10000) / 10000)),
      Math.max(0, Math.min(1, Math.round(ny * 10000) / 10000)),
    ];
  }

  return end;
}
