import { DEFAULT_TELEPHONE_OPTIONS, type TelephoneOptions } from './types.ts';

export interface TelephoneStroke {
  id: string;
  color: string;
  size: number;
  eraser?: boolean;
  points: [number, number][];
}

export type TelephoneStepKind = 'prompt' | 'draw' | 'guess';

export interface TelephoneEntry {
  step: number;
  kind: TelephoneStepKind;
  authorSeat: number;
  text?: string;
  strokes?: TelephoneStroke[];
}

export interface TelephoneAlbum {
  ownerSeat: number;
  entries: TelephoneEntry[];
}

export type TelephonePhase = 'playing' | 'reveal';

export interface TelephoneFullState {
  activeSeats: number[];
  options: TelephoneOptions;
  phase: TelephonePhase;
  currentStep: number; // 0 .. totalSteps - 1
  totalSteps: number;
  albums: TelephoneAlbum[]; // indexed 0..activeSeats.length-1 matching activeSeats order
  submittedSeats: number[];
  draftTexts: Record<number, string>;
  draftStrokes: Record<number, TelephoneStroke[]>;
  phaseEndsAt: number | null;
  revealAlbumIndex: number;
  revealEntryIndex: number;
  maxRevealedByAlbum: Record<number, number>;
}

export interface TelephoneAssignment {
  albumOwnerSeat: number;
  stepKind: TelephoneStepKind;
  promptToDraw: string | null;
  strokesToGuess: TelephoneStroke[] | null;
  mySubmitted: boolean;
  myDraftText: string;
  myDraftStrokes: TelephoneStroke[];
}

export interface TelephoneClientState {
  activeSeats: number[];
  options: TelephoneOptions;
  phase: TelephonePhase;
  currentStep: number;
  totalSteps: number;
  stepKind: TelephoneStepKind;
  mySeat: number | null;
  submittedSeats: number[];
  assignment: TelephoneAssignment | null;
  phaseEndsAt: number | null;
  serverNow: number;
  revealAlbumIndex: number;
  revealEntryIndex: number;
  maxRevealedByAlbum: Record<number, number>;
  revealedAlbums: TelephoneAlbum[] | null;
}

export const RANDOM_TELEPHONE_PROMPTS: string[] = [
  'Çay bardağında yüzen penguen',
  'Tavla oynayan kedi',
  'Simit çalan martı',
  'Trafikte kalmış astronot',
  'Halay çeken robotlar',
  'Bisiklet süren zürafa',
  'Karpuz kesen dinozor',
  'Şemsiyeyle uçan dede',
  'Kahve falı bakan baykuş',
  'Okey oynayan korsanlar',
  'Sörf yapan ahtapot',
  'Gitar çalan ayı',
  'Uzayda mangal yapan adam',
  'Kaykay süren kaplumbağa',
  'Güneş gözlüklü kardan adam',
  'Dondurma yiyen ejderha',
  'Balonla uçan ev',
  'Piyano çalan maymun',
  'Şapkalı kaktüs',
  'Çay servisi yapan uzaylı',
  'Hamakta uyuyan fil',
  'Pizza yiyen hayalet',
  'Şnorkelli köpek',
  'Gökkuşağı boyayan ressam',
  'Bavul taşıyan karınca',
  'Kamp ateşi yakan tilki',
  'Uçurtma uçuran robot',
  'Patlamış mısır yiyen aslan',
  'Kral tacı takmış kurbağa',
  'Vapurda çay içen martı',
  'Paten kayan inek',
  'Kitap okuyan ejderha',
  'Büyüteçle iz süren kedi',
  'Sihirli halıda uçan köpek',
  'Keman çalan çekirge',
  'Paraşütle atlayan tavuk',
];

export function getTelephoneStepKind(step: number): TelephoneStepKind {
  if (step === 0) return 'prompt';
  return step % 2 === 1 ? 'draw' : 'guess';
}

function getAlbumIndexForSeat(seatIndexInActive: number, step: number, count: number): number {
  return (seatIndexInActive - (step % count) + count) % count;
}

function pickRandomPrompt(used: Set<string>): string {
  const pool = RANDOM_TELEPHONE_PROMPTS.filter((p) => !used.has(p));
  const list = pool.length > 0 ? pool : RANDOM_TELEPHONE_PROMPTS;
  return list[Math.floor(Math.random() * list.length)];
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

function sanitizeStrokes(raw: unknown): TelephoneStroke[] {
  if (!Array.isArray(raw)) return [];
  const out: TelephoneStroke[] = [];
  for (const item of raw.slice(0, 120)) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Partial<TelephoneStroke>;
    const points = sanitizePoints(s.points);
    if (points.length === 0) continue;
    const color =
      typeof s.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.color)
        ? s.color
        : '#1c1917';
    const size = Math.max(2, Math.min(28, Number(s.size) || 8));
    out.push({
      id: typeof s.id === 'string' ? s.id.slice(0, 40) : `st-${out.length}`,
      color,
      size,
      eraser: Boolean(s.eraser),
      points,
    });
  }
  return out;
}

function stepDurationMs(step: number, options: TelephoneOptions): number {
  const kind = getTelephoneStepKind(step);
  return (kind === 'draw' ? options.drawSeconds : options.writeSeconds) * 1000;
}

export function createInitialTelephoneState(
  activeSeats: number[],
  rawOptions?: Partial<TelephoneOptions>
): TelephoneFullState {
  const seats = activeSeats.length >= 2 ? [...activeSeats].sort((a, b) => a - b) : [0, 1, 2];
  const options: TelephoneOptions = {
    drawSeconds:
      rawOptions?.drawSeconds === 45 ||
      rawOptions?.drawSeconds === 60 ||
      rawOptions?.drawSeconds === 90
        ? rawOptions.drawSeconds
        : DEFAULT_TELEPHONE_OPTIONS.drawSeconds,
    writeSeconds:
      rawOptions?.writeSeconds === 30 || rawOptions?.writeSeconds === 45
        ? rawOptions.writeSeconds
        : DEFAULT_TELEPHONE_OPTIONS.writeSeconds,
    invisibleInk:
      typeof rawOptions?.invisibleInk === 'boolean'
        ? rawOptions.invisibleInk
        : DEFAULT_TELEPHONE_OPTIONS.invisibleInk,
  };

  // For N >= 3: N steps so every player touches each album once (Prompt -> Draw -> Guess -> ...)
  // For N == 2: 2 steps (Prompt -> Draw) so neither player sees their own prompt back
  const totalSteps = seats.length;
  const nowMs = Date.now();

  return {
    activeSeats: seats,
    options,
    phase: 'playing',
    currentStep: 0,
    totalSteps,
    albums: seats.map((ownerSeat) => ({
      ownerSeat,
      entries: [],
    })),
    submittedSeats: [],
    draftTexts: {},
    draftStrokes: {},
    phaseEndsAt: nowMs + stepDurationMs(0, options),
    revealAlbumIndex: 0,
    revealEntryIndex: 0,
    maxRevealedByAlbum: { 0: 0 },
  };
}

function finalizeStepAndAdvance(state: TelephoneFullState, nowMs: number): TelephoneFullState {
  const step = state.currentStep;
  const kind = getTelephoneStepKind(step);
  const count = state.activeSeats.length;

  const usedFallbackPrompts = new Set<string>();
  const nextAlbums: TelephoneAlbum[] = state.albums.map((a) => ({
    ...a,
    entries: [...a.entries],
  }));

  for (let pIdx = 0; pIdx < count; pIdx++) {
    const seat = state.activeSeats[pIdx];
    const albumIdx = getAlbumIndexForSeat(pIdx, step, count);
    const album = nextAlbums[albumIdx];
    if (!album) continue;

    // If this step already has an entry (already submitted), keep it
    const alreadyHasEntry = album.entries.some((e) => e.step === step);
    if (alreadyHasEntry) continue;

    if (kind === 'draw') {
      const strokes = state.draftStrokes[seat] ?? [];
      album.entries.push({
        step,
        kind: 'draw',
        authorSeat: seat,
        strokes,
      });
    } else {
      const draft = (state.draftTexts[seat] ?? '').trim();
      let text = draft;
      if (!text) {
        if (kind === 'prompt') {
          text = pickRandomPrompt(usedFallbackPrompts);
          usedFallbackPrompts.add(text);
        } else {
          text = '(Süre doldu)';
        }
      }
      album.entries.push({
        step,
        kind,
        authorSeat: seat,
        text,
      });
    }
  }

  const nextStep = step + 1;
  if (nextStep >= state.totalSteps) {
    return {
      ...state,
      albums: nextAlbums,
      phase: 'reveal',
      currentStep: nextStep,
      submittedSeats: [],
      draftTexts: {},
      draftStrokes: {},
      phaseEndsAt: null,
      revealAlbumIndex: 0,
      revealEntryIndex: 0,
      maxRevealedByAlbum: { 0: 0 },
    };
  }

  return {
    ...state,
    albums: nextAlbums,
    currentStep: nextStep,
    submittedSeats: [],
    draftTexts: {},
    draftStrokes: {},
    phaseEndsAt: nowMs + stepDurationMs(nextStep, state.options),
  };
}

export function projectTelephoneState(
  full: TelephoneFullState,
  viewerSeat: number | null,
  practiceMode: boolean
): TelephoneClientState {
  let effectiveSeat = viewerSeat;
  if (practiceMode && full.phase === 'playing') {
    const nextPending = full.activeSeats.find((s) => !full.submittedSeats.includes(s));
    effectiveSeat = nextPending ?? full.activeSeats[0];
  } else if (practiceMode) {
    effectiveSeat = full.activeSeats[0];
  }

  const stepKind = getTelephoneStepKind(Math.min(full.currentStep, Math.max(0, full.totalSteps - 1)));
  let assignment: TelephoneAssignment | null = null;

  if (full.phase === 'playing' && effectiveSeat !== null) {
    const pIdx = full.activeSeats.indexOf(effectiveSeat);
    if (pIdx >= 0) {
      const albumIdx = getAlbumIndexForSeat(pIdx, full.currentStep, full.activeSeats.length);
      const album = full.albums[albumIdx];
      const prevEntry = album?.entries.find((e) => e.step === full.currentStep - 1);
      const myEntry = album?.entries.find((e) => e.step === full.currentStep);
      const mySubmitted = full.submittedSeats.includes(effectiveSeat);

      assignment = {
        albumOwnerSeat: album ? album.ownerSeat : effectiveSeat,
        stepKind,
        promptToDraw: stepKind === 'draw' ? prevEntry?.text ?? '' : null,
        strokesToGuess: stepKind === 'guess' ? prevEntry?.strokes ?? [] : null,
        mySubmitted,
        myDraftText: myEntry?.text ?? full.draftTexts[effectiveSeat] ?? '',
        myDraftStrokes: myEntry?.strokes ?? full.draftStrokes[effectiveSeat] ?? [],
      };
    }
  }

  let revealedAlbums: TelephoneAlbum[] | null = null;
  if (full.phase === 'reveal') {
    revealedAlbums = full.albums.map((album, idx) => {
      const maxIdx = full.maxRevealedByAlbum[idx];
      if (maxIdx === undefined) {
        return { ownerSeat: album.ownerSeat, entries: [] };
      }
      return {
        ownerSeat: album.ownerSeat,
        entries: album.entries.filter((e) => e.step <= maxIdx),
      };
    });
  }

  return {
    activeSeats: full.activeSeats,
    options: full.options,
    phase: full.phase,
    currentStep: full.currentStep,
    totalSteps: full.totalSteps,
    stepKind,
    mySeat: effectiveSeat,
    submittedSeats: full.submittedSeats,
    assignment,
    phaseEndsAt: full.phaseEndsAt,
    serverNow: Date.now(),
    revealAlbumIndex: full.revealAlbumIndex,
    revealEntryIndex: full.revealEntryIndex,
    maxRevealedByAlbum: full.maxRevealedByAlbum,
    revealedAlbums,
  };
}

export function tickTelephoneState(
  state: TelephoneFullState,
  nowMs: number
): { state: TelephoneFullState; changed: boolean } {
  if (state.phase !== 'playing' || !state.phaseEndsAt || nowMs < state.phaseEndsAt) {
    return { state, changed: false };
  }
  return { state: finalizeStepAndAdvance(state, nowMs), changed: true };
}

export function applyTelephoneAction(
  state: TelephoneFullState,
  actorSeat: number,
  action: Record<string, unknown>,
  allowAnyTurn: boolean
): { state: TelephoneFullState; error?: string } {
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

    const stepKind = getTelephoneStepKind(state.currentStep);
    const albumIdx = getAlbumIndexForSeat(pIdx, state.currentStep, state.activeSeats.length);

    if (kind === 'save_draft_text') {
      if (stepKind === 'draw') return { state };
      const text = String(action.text ?? '').trim().replace(/\s+/g, ' ').slice(0, 72);
      return {
        state: {
          ...state,
          draftTexts: { ...state.draftTexts, [effectiveSeat]: text },
        },
      };
    }

    if (kind === 'save_draft_drawing') {
      if (stepKind !== 'draw') return { state };
      const strokes = sanitizeStrokes(action.strokes);
      return {
        state: {
          ...state,
          draftStrokes: { ...state.draftStrokes, [effectiveSeat]: strokes },
        },
      };
    }

    if (kind === 'submit_text') {
      if (stepKind === 'draw') {
        return { state, error: 'Bu adımda çizim yapmalısın.' };
      }
      const text = String(action.text ?? '').trim().replace(/\s+/g, ' ').slice(0, 72);
      if (!text) {
        return {
          state,
          error: stepKind === 'prompt' ? 'Bir fikir veya sahne yazmalısın.' : 'Tahminini yazmalısın.',
        };
      }

      const nextAlbums = state.albums.map((a, idx) => {
        if (idx !== albumIdx) return a;
        const filtered = a.entries.filter((e) => e.step !== state.currentStep);
        return {
          ...a,
          entries: [
            ...filtered,
            {
              step: state.currentStep,
              kind: stepKind,
              authorSeat: effectiveSeat,
              text,
            },
          ],
        };
      });

      const nextSubmitted = state.submittedSeats.includes(effectiveSeat)
        ? state.submittedSeats
        : [...state.submittedSeats, effectiveSeat];

      const updated: TelephoneFullState = {
        ...state,
        albums: nextAlbums,
        submittedSeats: nextSubmitted,
        draftTexts: { ...state.draftTexts, [effectiveSeat]: text },
      };

      if (nextSubmitted.length >= state.activeSeats.length) {
        return { state: finalizeStepAndAdvance(updated, nowMs) };
      }
      return { state: updated };
    }

    if (kind === 'submit_drawing') {
      if (stepKind !== 'draw') {
        return { state, error: 'Bu adımda yazı yazmalısın.' };
      }
      const strokes = sanitizeStrokes(action.strokes);

      const nextAlbums = state.albums.map((a, idx) => {
        if (idx !== albumIdx) return a;
        const filtered = a.entries.filter((e) => e.step !== state.currentStep);
        return {
          ...a,
          entries: [
            ...filtered,
            {
              step: state.currentStep,
              kind: 'draw' as const,
              authorSeat: effectiveSeat,
              strokes,
            },
          ],
        };
      });

      const nextSubmitted = state.submittedSeats.includes(effectiveSeat)
        ? state.submittedSeats
        : [...state.submittedSeats, effectiveSeat];

      const updated: TelephoneFullState = {
        ...state,
        albums: nextAlbums,
        submittedSeats: nextSubmitted,
        draftStrokes: { ...state.draftStrokes, [effectiveSeat]: strokes },
      };

      if (nextSubmitted.length >= state.activeSeats.length) {
        return { state: finalizeStepAndAdvance(updated, nowMs) };
      }
      return { state: updated };
    }

    if (kind === 'unsubmit') {
      if (!state.submittedSeats.includes(actorSeat)) return { state };
      const pActorIdx = state.activeSeats.indexOf(actorSeat);
      if (pActorIdx === -1) return { state };
      const actorAlbumIdx = getAlbumIndexForSeat(pActorIdx, state.currentStep, state.activeSeats.length);
      const nextAlbums = state.albums.map((a, idx) => {
        if (idx !== actorAlbumIdx) return a;
        return {
          ...a,
          entries: a.entries.filter((e) => e.step !== state.currentStep),
        };
      });
      return {
        state: {
          ...state,
          albums: nextAlbums,
          submittedSeats: state.submittedSeats.filter((s) => s !== actorSeat),
        },
      };
    }

    return { state, error: 'Geçersiz hamle.' };
  }

  // Reveal presentation controls (synchronized for all players at the table)
  if (state.phase === 'reveal') {
    const albumCount = state.albums.length;
    if (kind === 'reveal_next') {
      const currAlbum = state.albums[state.revealAlbumIndex];
      const maxStepInAlbum = (currAlbum?.entries.length ?? 1) - 1;
      if (state.revealEntryIndex < maxStepInAlbum) {
        const nextEntryIdx = state.revealEntryIndex + 1;
        const prevMax = state.maxRevealedByAlbum[state.revealAlbumIndex] ?? 0;
        return {
          state: {
            ...state,
            revealEntryIndex: nextEntryIdx,
            maxRevealedByAlbum: {
              ...state.maxRevealedByAlbum,
              [state.revealAlbumIndex]: Math.max(prevMax, nextEntryIdx),
            },
          },
        };
      }
      // Move to next album if available
      if (state.revealAlbumIndex + 1 < albumCount) {
        const nextAlbumIdx = state.revealAlbumIndex + 1;
        const existingMax = state.maxRevealedByAlbum[nextAlbumIdx];
        return {
          state: {
            ...state,
            revealAlbumIndex: nextAlbumIdx,
            revealEntryIndex: existingMax !== undefined ? existingMax : 0,
            maxRevealedByAlbum: {
              ...state.maxRevealedByAlbum,
              [nextAlbumIdx]: existingMax !== undefined ? existingMax : 0,
            },
          },
        };
      }
      return { state };
    }

    if (kind === 'reveal_select_album') {
      const targetIdx = Number(action.albumIndex);
      if (!Number.isInteger(targetIdx) || targetIdx < 0 || targetIdx >= albumCount) {
        return { state };
      }
      const existingMax = state.maxRevealedByAlbum[targetIdx];
      return {
        state: {
          ...state,
          revealAlbumIndex: targetIdx,
          revealEntryIndex: existingMax !== undefined ? existingMax : 0,
          maxRevealedByAlbum: {
            ...state.maxRevealedByAlbum,
            [targetIdx]: existingMax !== undefined ? existingMax : 0,
          },
        },
      };
    }

    if (kind === 'reveal_all_album') {
      const currAlbum = state.albums[state.revealAlbumIndex];
      const maxStepInAlbum = Math.max(0, (currAlbum?.entries.length ?? 1) - 1);
      return {
        state: {
          ...state,
          revealEntryIndex: maxStepInAlbum,
          maxRevealedByAlbum: {
            ...state.maxRevealedByAlbum,
            [state.revealAlbumIndex]: maxStepInAlbum,
          },
        },
      };
    }
  }

  return { state, error: 'Geçersiz hamle.' };
}
