export type DrawToolKind =
  | 'freehand'
  | 'eraser'
  | 'fill'
  | 'line'
  | 'curve'
  | 'rect'
  | 'circle'
  | 'triangle';

export const VALID_DRAW_TOOLS: readonly DrawToolKind[] = [
  'freehand',
  'eraser',
  'fill',
  'line',
  'curve',
  'rect',
  'circle',
  'triangle',
] as const;

export interface SharedDrawStroke {
  id: string;
  color: string;
  size: number; // normalized relative to 1000px canvas width
  eraser?: boolean;
  tool?: DrawToolKind;
  filled?: boolean; // for closed shapes: rect, circle, triangle
  points: [number, number][]; // normalized [0..1, 0..1]
}

export function sanitizeDrawTool(raw: unknown, eraserFallback = false): DrawToolKind {
  if (typeof raw === 'string' && (VALID_DRAW_TOOLS as readonly string[]).includes(raw)) {
    return raw as DrawToolKind;
  }
  return eraserFallback ? 'eraser' : 'freehand';
}

export function resolveStrokeTool(stroke: Pick<SharedDrawStroke, 'tool' | 'eraser'>): DrawToolKind {
  if (stroke.tool && (VALID_DRAW_TOOLS as readonly string[]).includes(stroke.tool)) {
    return stroke.tool;
  }
  return stroke.eraser ? 'eraser' : 'freehand';
}

export function isShapeTool(tool: DrawToolKind): boolean {
  return (
    tool === 'line' ||
    tool === 'curve' ||
    tool === 'rect' ||
    tool === 'circle' ||
    tool === 'triangle'
  );
}

export function supportsFillToggle(tool: DrawToolKind): boolean {
  return tool === 'rect' || tool === 'circle' || tool === 'triangle';
}
