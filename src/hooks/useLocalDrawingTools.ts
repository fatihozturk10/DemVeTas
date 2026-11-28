import { useCallback, useRef, useState } from 'react';
import {
  isShapeTool,
  type DrawToolKind,
  type SharedDrawStroke,
} from '../shared/drawingTools';
import {
  computeCurveControlPoint,
  constrainShapePoint,
} from '../game/drawingRender';
import { sound } from '../game/sound';

interface UseLocalDrawingOptions<T extends SharedDrawStroke> {
  idPrefix: string;
  canDraw: boolean;
  initialColor?: string;
  /** When true (e.g. ScribbleArt 'scribbling' phase), locks drawing to simple dark freehand */
  simpleFreehandOnly?: boolean;
  simpleColor?: string;
  simpleSize?: number;
  onCommitStroke: (stroke: T) => void;
  onRedraw: () => void;
}

/**
 * Shared local-draft drawing controller for Telephone, ExquisiteCorpse, and ScribbleArt.
 * Supports freehand, eraser, paint bucket fill, straight line, 2-step curved/falsolu line,
 * rectangle, circle, and triangle with filled/hollow toggle and Shift-key snapping.
 */
export function useLocalDrawingTools<T extends SharedDrawStroke>({
  idPrefix,
  canDraw,
  initialColor = '#1c1917',
  simpleFreehandOnly = false,
  simpleColor = '#261b14',
  simpleSize = 9,
  onCommitStroke,
  onRedraw,
}: UseLocalDrawingOptions<T>) {
  const [brushColor, setBrushColor] = useState(initialColor);
  const [brushSize, setBrushSize] = useState(9);
  const [tool, setTool] = useState<DrawToolKind>('freehand');
  const [shapeFilled, setShapeFilled] = useState(false);
  const [curveBending, setCurveBending] = useState(false);

  const activeStrokeRef = useRef<T | null>(null);
  const curveStageRef = useRef<'idle' | 'endpoints' | 'bending'>('idle');
  const curveDraggingBendRef = useRef<boolean>(false);

  const commitRef = useRef(onCommitStroke);
  const redrawRef = useRef(onRedraw);
  commitRef.current = onCommitStroke;
  redrawRef.current = onRedraw;

  const finalizePendingCurve = useCallback((): T | null => {
    if (curveStageRef.current !== 'bending' || !activeStrokeRef.current) return null;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    curveStageRef.current = 'idle';
    curveDraggingBendRef.current = false;
    setCurveBending(false);
    commitRef.current(finished);
    return finished;
  }, []);

  const cancelActiveStroke = useCallback(() => {
    activeStrokeRef.current = null;
    curveStageRef.current = 'idle';
    curveDraggingBendRef.current = false;
    setCurveBending(false);
    redrawRef.current();
  }, []);

  const handleSelectTool = useCallback(
    (nextTool: DrawToolKind) => {
      if (curveStageRef.current === 'bending') {
        finalizePendingCurve();
      }
      setTool(nextTool);
    },
    [finalizePendingCurve]
  );

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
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

    if (!simpleFreehandOnly && curveStageRef.current === 'bending' && activeStrokeRef.current) {
      curveDraggingBendRef.current = true;
      const active = activeStrokeRef.current;
      const p0 = active.points[0];
      const p2 = active.points.length >= 3 ? active.points[2] : active.points[1];
      const cp = computeCurveControlPoint(p0, p2, pt);
      active.points = [p0, cp, p2];
      redrawRef.current();
      return;
    }

    const id = `${idPrefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

    if (!simpleFreehandOnly && tool === 'fill') {
      sound.playWoodTap(520, 0.05);
      commitRef.current({
        id,
        color: brushColor,
        size: 1,
        eraser: false,
        tool: 'fill',
        filled: true,
        points: [pt],
      } as T);
      return;
    }

    const effectiveTool: DrawToolKind = simpleFreehandOnly ? 'freehand' : tool;
    const isEraser = effectiveTool === 'eraser';
    const size = simpleFreehandOnly
      ? simpleSize
      : isEraser
      ? Math.max(16, brushSize * 2)
      : brushSize;
    const initialPoints: [number, number][] = isShapeTool(effectiveTool) ? [pt, pt] : [pt];

    activeStrokeRef.current = {
      id,
      color: simpleFreehandOnly ? simpleColor : brushColor,
      size,
      eraser: isEraser,
      tool: effectiveTool,
      filled: simpleFreehandOnly ? false : shapeFilled,
      points: initialPoints,
    } as T;

    if (effectiveTool === 'curve') {
      curveStageRef.current = 'endpoints';
      curveDraggingBendRef.current = false;
    }
    redrawRef.current();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!active || !canDraw) return;
    e.preventDefault();

    const rawPt = getNormalizedPoint(e);
    const rect = e.currentTarget.getBoundingClientRect();
    const aspect = rect.width / Math.max(1, rect.height);

    if (curveStageRef.current === 'bending') {
      if (!curveDraggingBendRef.current) return;
      const p0 = active.points[0];
      const p2 = active.points.length >= 3 ? active.points[2] : active.points[1];
      const cp = computeCurveControlPoint(p0, p2, rawPt);
      active.points = [p0, cp, p2];
      redrawRef.current();
      return;
    }

    const activeTool = active.tool ?? (active.eraser ? 'eraser' : 'freehand');
    if (isShapeTool(activeTool)) {
      const snapped = constrainShapePoint(active.points[0], rawPt, activeTool, e.shiftKey, aspect);
      active.points = [active.points[0], snapped];
      redrawRef.current();
      return;
    }

    const last = active.points[active.points.length - 1];
    const dx = rawPt[0] - last[0];
    const dy = rawPt[1] - last[1];
    if (dx * dx + dy * dy < 0.000008) return;

    active.points.push(rawPt);
    redrawRef.current();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!active) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (curveStageRef.current === 'endpoints') {
      const p0 = active.points[0];
      const p1 = active.points[active.points.length - 1];
      const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (dist < 0.015) {
        activeStrokeRef.current = null;
        curveStageRef.current = 'idle';
        setCurveBending(false);
        commitRef.current(active);
        return;
      }
      const mid: [number, number] = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
      active.points = [p0, mid, p1];
      curveStageRef.current = 'bending';
      curveDraggingBendRef.current = false;
      setCurveBending(true);
      redrawRef.current();
      return;
    }

    if (curveStageRef.current === 'bending') {
      if (!curveDraggingBendRef.current) return;
      finalizePendingCurve();
      return;
    }

    activeStrokeRef.current = null;
    commitRef.current(active);
  };

  return {
    brushColor,
    setBrushColor,
    brushSize,
    setBrushSize,
    tool,
    handleSelectTool,
    shapeFilled,
    toggleShapeFilled: () => setShapeFilled((v) => !v),
    curveBending,
    isCurveBendingRef: curveStageRef,
    activeStrokeRef,
    finalizePendingCurve,
    cancelActiveStroke,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
}
