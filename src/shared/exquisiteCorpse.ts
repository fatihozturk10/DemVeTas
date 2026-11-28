import { DEFAULT_EXQUISITE_CORPSE_OPTIONS, type ExquisiteCorpseOptions } from './types.ts';
import {
  resolveStrokeTool,
  sanitizeDrawTool,
  type DrawToolKind,
} from './drawingTools.ts';

export interface CorpseStroke {
  id: string;
  color: string;
  size: number;
  eraser?: boolean;
  tool?: DrawToolKind;
  filled?: boolean;
  points: [number, number][];
}

export type CorpsePartKind = 'head' | 'torso' | 'legs';

export const CORPSE_PART_ORDER: CorpsePartKind[] = ['head', 'torso', 'legs'];

export const CORPSE_PART_LABELS: Record<CorpsePartKind, string> = {
  head: 'Kafa',
  torso: 'Gövde',
  legs: 'Bacak',
};

export const CORPSE_SEAM_RATIO = 0.12; // Bottom 12% of previous section is revealed as top fold seam

export interface CorpsePart {
  kind: CorpsePartKind;
  authorSeat: number;
  strokes: CorpseStroke[];
}

export interface CorpseCharacter {
  ownerSeat: number;
  theme: string | null;
  parts: Partial<Record<CorpsePartKind, CorpsePart>>;
}

export type ExquisiteCorpsePhase = 'playing' | 'reveal';

export interface ExquisiteCorpseFullState {
  activeSeats: number[];
  options: ExquisiteCorpseOptions;
  phase: ExquisiteCorpsePhase;
  currentStep: number; // 0 = head, 1 = torso, 2 = legs
  characters: CorpseCharacter[];
  submittedSeats: number[];
  draftStrokes: Record<number, CorpseStroke[]>;
  phaseEndsAt: number | null;
  revealCharIndex: number;
  revealPartIndex: number; // 0 = head, 1 = head+torso, 2 = full character
  maxRevealedByChar: Record<number, number>;
  votes: Record<number, number>; // voterSeat -> charIndex
}

export interface CorpseAssignment {
  charOwnerSeat: number;
  partKind: CorpsePartKind;
  theme: string | null;
  seamHintStrokes: CorpseStroke[]; // Server-clipped to y >= (1 - CORPSE_SEAM_RATIO)
  mySubmitted: boolean;
  myDraftStrokes: CorpseStroke[];
}

export interface ExquisiteCorpseClientState {
  activeSeats: number[];
  options: ExquisiteCorpseOptions;
  phase: ExquisiteCorpsePhase;
  currentStep: number;
  partKind: CorpsePartKind;
  mySeat: number | null;
  submittedSeats: number[];
  assignment: CorpseAssignment | null;
  phaseEndsAt: number | null;
  serverNow: number;
  revealCharIndex: number;
  revealPartIndex: number;
  maxRevealedByChar: Record<number, number>;
  revealedCharacters: CorpseCharacter[] | null;
  votes: Record<number, number>;
}

const CHARACTER_THEMES: string[] = [
  'Uzaylı Korsan',
  'Çaycı Süper Kahraman',
  'Antik Mısır Robotu',
  'Kış Tatilinde Canavar',
  'Kraliyet Kedisi',
  'Siberpunk Aşçı',
  'Orman Büyücüsü',
  'Vapur Kaptanı Uzaylı',
  'Rock Yıldızı Dinozor',
  'Dedektif Hayalet',
  'Ortaçağ Şövalyesi',
  'Denizaltı Kaşifi',
  'Sirk Akrobatı Canavar',
  'Güneş Gözlüklü Ajan',
  'Buz Devri Vikingi',
  'Tatlıcı Ejderha',
  'Balerin Robot',
  'Çöl Gezgini Tilki',
];

function getCharIndexForSeat(seatIndexInActive: number, step: number, count: number): number {
  return (seatIndexInActive - (step % count) + count * 4) % count;
}

function sanitizePoints(raw: unknown): [number, number][] {
  if (!Array.isArray(raw)) return [];
  const out: [number, number][] = [];
  for (const pt of raw.slice(0, 600)) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const x = Number(pt[0]);
      const y = Number(pt[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        out.push([
          Math.max(0, Math.min(1, Math.round(x * 10000) / 10000)),
          Math.max(0, Math.min(1, Math.round(y * 10000) / 10000)),
        ]);
      }
    }
  }
  return out;
}

function sanitizeStrokes(raw: unknown): CorpseStroke[] {
  if (!Array.isArray(raw)) return [];
  const out: CorpseStroke[] = [];
  for (const item of raw.slice(0, 120)) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Partial<CorpseStroke>;
    const points = sanitizePoints(s.points);
    if (points.length === 0) continue;
    const color =
      typeof s.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.color)
        ? s.color
        : '#1c1917';
    const size = Math.max(1, Math.min(64, Number(s.size) || 8));
    const tool = sanitizeDrawTool(s.tool, Boolean(s.eraser));
    out.push({
      id: typeof s.id === 'string' ? s.id.slice(0, 40) : `cp-${out.length}`,
      color,
      size,
      eraser: Boolean(s.eraser) || tool === 'eraser',
      tool,
      filled: Boolean(s.filled),
      points,
    });
  }
  return out;
}

function strokeToSeamPolyline(stroke: CorpseStroke): [number, number][] {
  const tool = resolveStrokeTool(stroke);
  const pts = stroke.points;
  if (tool === 'fill' || pts.length === 0) return [];
  if (tool === 'freehand' || tool === 'eraser' || tool === 'line') return pts;
  if (pts.length < 2) return pts;

  const p0 = pts[0];
  const pEnd = pts[pts.length - 1];

  if (tool === 'curve') {
    if (pts.length < 3) return [p0, pEnd];
    const cp = pts[1];
    const p2 = pts[2];
    const sampled: [number, number][] = [];
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      sampled.push([
        mt * mt * p0[0] + 2 * mt * t * cp[0] + t * t * p2[0],
        mt * mt * p0[1] + 2 * mt * t * cp[1] + t * t * p2[1],
      ]);
    }
    return sampled;
  }

  if (tool === 'rect') {
    const x0 = Math.min(p0[0], pEnd[0]);
    const x1 = Math.max(p0[0], pEnd[0]);
    const y0 = Math.min(p0[1], pEnd[1]);
    const y1 = Math.max(p0[1], pEnd[1]);
    return [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
      [x0, y0],
    ];
  }

  if (tool === 'triangle') {
    const topX = (p0[0] + pEnd[0]) / 2;
    return [
      [topX, p0[1]],
      [pEnd[0], pEnd[1]],
      [p0[0], pEnd[1]],
      [topX, p0[1]],
    ];
  }

  if (tool === 'circle') {
    const cx = (p0[0] + pEnd[0]) / 2;
    const cy = (p0[1] + pEnd[1]) / 2;
    const rx = Math.abs(pEnd[0] - p0[0]) / 2;
    const ry = Math.abs(pEnd[1] - p0[1]) / 2;
    const sampled: [number, number][] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      sampled.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return sampled;
  }

  return pts;
}

/**
 * SECURITY & PRIVACY: Clips strokes strictly to the bottom fold seam [thresholdY, 1.0]
 * and normalizes the seam's y coordinates to [0, 1] so ZERO pixels from the hidden upper part
 * are ever transmitted to the next artist's client!
 */
function clipStrokesToBottomSeam(
  strokes: CorpseStroke[],
  seamRatio = CORPSE_SEAM_RATIO
): CorpseStroke[] {
  const thresholdY = 1 - seamRatio;
  const result: CorpseStroke[] = [];

  const mapY = (y: number) =>
    Math.max(0, Math.min(1, Math.round(((y - thresholdY) / seamRatio) * 10000) / 10000));

  for (const stroke of strokes) {
    const pts = strokeToSeamPolyline(stroke);
    if (pts.length === 0) continue;

    if (pts.length === 1) {
      if (pts[0][1] >= thresholdY) {
        result.push({
          ...stroke,
          tool: stroke.eraser ? 'eraser' : 'freehand',
          filled: false,
          id: `${stroke.id}-seam-0`,
          points: [[pts[0][0], mapY(pts[0][1])]],
        });
      }
      continue;
    }

    let currentSegment: [number, number][] = [];
    let segIdx = 0;

    const flushSegment = () => {
      if (currentSegment.length > 0) {
        result.push({
          ...stroke,
          tool: stroke.eraser ? 'eraser' : 'freehand',
          filled: false,
          id: `${stroke.id}-seam-${segIdx++}`,
          points: currentSegment,
        });
        currentSegment = [];
      }
    };

    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const in1 = y1 >= thresholdY;
      const in2 = y2 >= thresholdY;

      if (in1 && in2) {
        if (currentSegment.length === 0) {
          currentSegment.push([x1, mapY(y1)]);
        }
        currentSegment.push([x2, mapY(y2)]);
      } else if (in1 && !in2) {
        if (currentSegment.length === 0) {
          currentSegment.push([x1, mapY(y1)]);
        }
        const t = (thresholdY - y1) / (y2 - y1 || 1e-6);
        const ix = Math.round((x1 + t * (x2 - x1)) * 10000) / 10000;
        currentSegment.push([ix, 0]);
        flushSegment();
      } else if (!in1 && in2) {
        const t = (thresholdY - y1) / (y2 - y1 || 1e-6);
        const ix = Math.round((x1 + t * (x2 - x1)) * 10000) / 10000;
        currentSegment = [
          [ix, 0],
          [x2, mapY(y2)],
        ];
      }
    }
    flushSegment();
  }

  return result;
}

function pickUniqueThemes(count: number): string[] {
  const pool = [...CHARACTER_THEMES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return Array.from({ length: count }, (_, idx) => pool[idx % pool.length]);
}

export function createInitialCorpseState(
  activeSeats: number[],
  rawOptions?: Partial<ExquisiteCorpseOptions>
): ExquisiteCorpseFullState {
  const seats = activeSeats.length >= 2 ? [...activeSeats].sort((a, b) => a - b) : [0, 1, 2];
  const options: ExquisiteCorpseOptions = {
    drawSeconds:
      rawOptions?.drawSeconds === 45 ||
      rawOptions?.drawSeconds === 60 ||
      rawOptions?.drawSeconds === 90
        ? rawOptions.drawSeconds
        : DEFAULT_EXQUISITE_CORPSE_OPTIONS.drawSeconds,
    themeMode:
      rawOptions?.themeMode === 'free' || rawOptions?.themeMode === 'themed'
        ? rawOptions.themeMode
        : DEFAULT_EXQUISITE_CORPSE_OPTIONS.themeMode,
    invisibleInk:
      typeof rawOptions?.invisibleInk === 'boolean'
        ? rawOptions.invisibleInk
        : DEFAULT_EXQUISITE_CORPSE_OPTIONS.invisibleInk,
  };

  const themes = options.themeMode === 'themed' ? pickUniqueThemes(seats.length) : [];
  const nowMs = Date.now();

  return {
    activeSeats: seats,
    options,
    phase: 'playing',
    currentStep: 0,
    characters: seats.map((ownerSeat, idx) => ({
      ownerSeat,
      theme: options.themeMode === 'themed' ? themes[idx] : null,
      parts: {},
    })),
    submittedSeats: [],
    draftStrokes: {},
    phaseEndsAt: nowMs + options.drawSeconds * 1000,
    revealCharIndex: 0,
    revealPartIndex: 0,
    maxRevealedByChar: { 0: 0 },
    votes: {},
  };
}

function finalizePartStepAndAdvance(
  state: ExquisiteCorpseFullState,
  nowMs: number
): ExquisiteCorpseFullState {
  const step = state.currentStep;
  const partKind = CORPSE_PART_ORDER[step] ?? 'legs';
  const count = state.activeSeats.length;

  const nextChars: CorpseCharacter[] = state.characters.map((c) => ({
    ...c,
    parts: { ...c.parts },
  }));

  for (let pIdx = 0; pIdx < count; pIdx++) {
    const seat = state.activeSeats[pIdx];
    const charIdx = getCharIndexForSeat(pIdx, step, count);
    const char = nextChars[charIdx];
    if (!char || char.parts[partKind]) continue;

    char.parts[partKind] = {
      kind: partKind,
      authorSeat: seat,
      strokes: state.draftStrokes[seat] ?? [],
    };
  }

  const nextStep = step + 1;
  if (nextStep >= CORPSE_PART_ORDER.length) {
    return {
      ...state,
      characters: nextChars,
      phase: 'reveal',
      currentStep: nextStep,
      submittedSeats: [],
      draftStrokes: {},
      phaseEndsAt: null,
      revealCharIndex: 0,
      revealPartIndex: 0,
      maxRevealedByChar: { 0: 0 },
    };
  }

  return {
    ...state,
    characters: nextChars,
    currentStep: nextStep,
    submittedSeats: [],
    draftStrokes: {},
    phaseEndsAt: nowMs + state.options.drawSeconds * 1000,
  };
}

export function projectCorpseState(
  full: ExquisiteCorpseFullState,
  viewerSeat: number | null,
  practiceMode: boolean
): ExquisiteCorpseClientState {
  let effectiveSeat = viewerSeat;
  if (practiceMode && full.phase === 'playing') {
    const nextPending = full.activeSeats.find((s) => !full.submittedSeats.includes(s));
    effectiveSeat = nextPending ?? full.activeSeats[0];
  } else if (practiceMode) {
    effectiveSeat = full.activeSeats[0];
  }

  const partKind = CORPSE_PART_ORDER[Math.min(full.currentStep, 2)] ?? 'legs';
  let assignment: CorpseAssignment | null = null;

  if (full.phase === 'playing' && effectiveSeat !== null) {
    const pIdx = full.activeSeats.indexOf(effectiveSeat);
    if (pIdx >= 0) {
      const charIdx = getCharIndexForSeat(pIdx, full.currentStep, full.activeSeats.length);
      const char = full.characters[charIdx];
      const prevKind: CorpsePartKind | null =
        full.currentStep === 1 ? 'head' : full.currentStep === 2 ? 'torso' : null;
      const prevStrokes = prevKind ? char?.parts[prevKind]?.strokes ?? [] : [];
      const myPart = char?.parts[partKind];
      const mySubmitted = full.submittedSeats.includes(effectiveSeat);

      assignment = {
        charOwnerSeat: char ? char.ownerSeat : effectiveSeat,
        partKind,
        theme: char?.theme ?? null,
        seamHintStrokes: prevKind ? clipStrokesToBottomSeam(prevStrokes) : [],
        mySubmitted,
        myDraftStrokes: myPart?.strokes ?? full.draftStrokes[effectiveSeat] ?? [],
      };
    }
  }

  let revealedCharacters: CorpseCharacter[] | null = null;
  if (full.phase === 'reveal') {
    revealedCharacters = full.characters.map((char, idx) => {
      const maxPartIdx = full.maxRevealedByChar[idx];
      if (maxPartIdx === undefined) {
        return { ownerSeat: char.ownerSeat, theme: char.theme, parts: {} };
      }
      const visibleParts: Partial<Record<CorpsePartKind, CorpsePart>> = {};
      for (let i = 0; i <= maxPartIdx && i < CORPSE_PART_ORDER.length; i++) {
        const k = CORPSE_PART_ORDER[i];
        if (char.parts[k]) {
          visibleParts[k] = char.parts[k];
        }
      }
      return {
        ownerSeat: char.ownerSeat,
        theme: char.theme,
        parts: visibleParts,
      };
    });
  }

  return {
    activeSeats: full.activeSeats,
    options: full.options,
    phase: full.phase,
    currentStep: full.currentStep,
    partKind,
    mySeat: effectiveSeat,
    submittedSeats: full.submittedSeats,
    assignment,
    phaseEndsAt: full.phaseEndsAt,
    serverNow: Date.now(),
    revealCharIndex: full.revealCharIndex,
    revealPartIndex: full.revealPartIndex,
    maxRevealedByChar: full.maxRevealedByChar,
    revealedCharacters,
    votes: full.votes,
  };
}

export function tickCorpseState(
  state: ExquisiteCorpseFullState,
  nowMs: number
): { state: ExquisiteCorpseFullState; changed: boolean } {
  if (state.phase !== 'playing' || !state.phaseEndsAt || nowMs < state.phaseEndsAt) {
    return { state, changed: false };
  }
  return { state: finalizePartStepAndAdvance(state, nowMs), changed: true };
}

export function applyCorpseAction(
  state: ExquisiteCorpseFullState,
  actorSeat: number,
  action: Record<string, unknown>,
  allowAnyTurn: boolean
): { state: ExquisiteCorpseFullState; error?: string } {
  const kind = String(action.kind ?? '');
  const nowMs = Date.now();

  if (state.phase === 'playing') {
    const effectiveSeat = allowAnyTurn
      ? state.activeSeats.find((s) => !state.submittedSeats.includes(s)) ?? actorSeat
      : actorSeat;

    const pIdx = state.activeSeats.indexOf(effectiveSeat);
    if (pIdx === -1) {
      return { state, error: 'Bu masada oyuncu değilsin.' };
    }

    const partKind = CORPSE_PART_ORDER[state.currentStep] ?? 'legs';
    const charIdx = getCharIndexForSeat(pIdx, state.currentStep, state.activeSeats.length);

    if (kind === 'save_draft_drawing') {
      const strokes = sanitizeStrokes(action.strokes);
      return {
        state: {
          ...state,
          draftStrokes: { ...state.draftStrokes, [effectiveSeat]: strokes },
        },
      };
    }

    if (kind === 'submit_drawing') {
      const strokes = sanitizeStrokes(action.strokes);
      const nextChars = state.characters.map((c, idx) => {
        if (idx !== charIdx) return c;
        return {
          ...c,
          parts: {
            ...c.parts,
            [partKind]: {
              kind: partKind,
              authorSeat: effectiveSeat,
              strokes,
            },
          },
        };
      });

      const nextSubmitted = state.submittedSeats.includes(effectiveSeat)
        ? state.submittedSeats
        : [...state.submittedSeats, effectiveSeat];

      const updated: ExquisiteCorpseFullState = {
        ...state,
        characters: nextChars,
        submittedSeats: nextSubmitted,
        draftStrokes: { ...state.draftStrokes, [effectiveSeat]: strokes },
      };

      if (nextSubmitted.length >= state.activeSeats.length) {
        return { state: finalizePartStepAndAdvance(updated, nowMs) };
      }
      return { state: updated };
    }

    if (kind === 'unsubmit') {
      if (!state.submittedSeats.includes(actorSeat)) return { state };
      const pActorIdx = state.activeSeats.indexOf(actorSeat);
      if (pActorIdx === -1) return { state };
      const actorCharIdx = getCharIndexForSeat(pActorIdx, state.currentStep, state.activeSeats.length);
      const nextChars = state.characters.map((c, idx) => {
        if (idx !== actorCharIdx) return c;
        const copyParts = { ...c.parts };
        delete copyParts[partKind];
        return { ...c, parts: copyParts };
      });
      return {
        state: {
          ...state,
          characters: nextChars,
          submittedSeats: state.submittedSeats.filter((s) => s !== actorSeat),
        },
      };
    }

    return { state, error: 'Geçersiz hamle.' };
  }

  // Synchronized unfolding gallery reveal & favorite voting
  if (state.phase === 'reveal') {
    const charCount = state.characters.length;

    if (kind === 'reveal_next') {
      if (state.revealPartIndex < 2) {
        const nextPartIdx = state.revealPartIndex + 1;
        const prevMax = state.maxRevealedByChar[state.revealCharIndex] ?? 0;
        return {
          state: {
            ...state,
            revealPartIndex: nextPartIdx,
            maxRevealedByChar: {
              ...state.maxRevealedByChar,
              [state.revealCharIndex]: Math.max(prevMax, nextPartIdx),
            },
          },
        };
      }
      if (state.revealCharIndex + 1 < charCount) {
        const nextCharIdx = state.revealCharIndex + 1;
        const existingMax = state.maxRevealedByChar[nextCharIdx];
        return {
          state: {
            ...state,
            revealCharIndex: nextCharIdx,
            revealPartIndex: existingMax !== undefined ? existingMax : 0,
            maxRevealedByChar: {
              ...state.maxRevealedByChar,
              [nextCharIdx]: existingMax !== undefined ? existingMax : 0,
            },
          },
        };
      }
      return { state };
    }

    if (kind === 'reveal_all_character') {
      return {
        state: {
          ...state,
          revealPartIndex: 2,
          maxRevealedByChar: {
            ...state.maxRevealedByChar,
            [state.revealCharIndex]: 2,
          },
        },
      };
    }

    if (kind === 'reveal_select_character') {
      const targetIdx = Number(action.charIndex);
      if (!Number.isInteger(targetIdx) || targetIdx < 0 || targetIdx >= charCount) {
        return { state };
      }
      const existingMax = state.maxRevealedByChar[targetIdx];
      return {
        state: {
          ...state,
          revealCharIndex: targetIdx,
          revealPartIndex: existingMax !== undefined ? existingMax : 0,
          maxRevealedByChar: {
            ...state.maxRevealedByChar,
            [targetIdx]: existingMax !== undefined ? existingMax : 0,
          },
        },
      };
    }

    if (kind === 'vote_character') {
      const targetIdx = Number(action.charIndex);
      if (!Number.isInteger(targetIdx) || targetIdx < 0 || targetIdx >= charCount) {
        return { state };
      }
      const voterSeat = allowAnyTurn ? state.activeSeats[0] : actorSeat;
      if (!state.activeSeats.includes(voterSeat)) return { state };
      return {
        state: {
          ...state,
          votes: { ...state.votes, [voterSeat]: targetIdx },
        },
      };
    }
  }

  return { state, error: 'Geçersiz hamle.' };
}
