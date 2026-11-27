import { DEFAULT_ART_AUCTION_OPTIONS, type ArtAuctionOptions } from './types.ts';

export interface AuctionStroke {
  id: string;
  color: string;
  size: number;
  eraser?: boolean;
  points: [number, number][];
}

export type ArtAuctionPhase = 'drawing' | 'bidding' | 'lot_result' | 'match_finished';

export type AppraisalTier = 'fake' | 'modest' | 'notable' | 'rare' | 'masterpiece';

export const APPRAISAL_TIER_LABELS: Record<AppraisalTier, string> = {
  fake: 'Amatör Kopya',
  modest: 'Mütevazı Eser',
  notable: 'Dikkat Çekici',
  rare: 'Nadir Koleksiyon',
  masterpiece: 'Müzelik Şaheser',
};

export interface AuctionArtworkFull {
  id: string;
  lotNumber: number; // 1-based display index in auction order
  artistSeat: number;
  prompt: string;
  title: string;
  pitch: string;
  strokes: AuctionStroke[];
  secretAppraisal: number;
  tier: AppraisalTier;
  soldToSeat: number | null; // null if unsold or not yet auctioned
  salePrice: number;
  artistRoyalty: number;
  resolved: boolean;
}

export interface AuctionArtworkPublic {
  id: string;
  lotNumber: number;
  artistSeat: number;
  prompt: string;
  title: string;
  pitch: string;
  strokes: AuctionStroke[];
  // Only revealed once lot is resolved or match is finished
  revealedAppraisal: number | null;
  revealedTier: AppraisalTier | null;
  soldToSeat: number | null;
  salePrice: number;
  artistRoyalty: number;
  resolved: boolean;
}

export interface AuctionBidEntry {
  id: string;
  seat: number;
  kind: 'bid' | 'pass' | 'hype';
  amount?: number;
  text?: string;
}

export interface InsiderTip {
  lotIndex: number;
  artworkTitle: string;
  artistSeat: number;
  tier: AppraisalTier;
  hintText: string;
}

export interface ArtAuctionDraft {
  title: string;
  pitch: string;
  strokes: AuctionStroke[];
}

export interface ArtAuctionFullState {
  activeSeats: number[];
  options: ArtAuctionOptions;
  phase: ArtAuctionPhase;
  phaseEndsAt: number | null;
  // Drawing phase
  promptsBySeat: Record<number, string>;
  draftsBySeat: Record<number, ArtAuctionDraft>;
  submittedSeats: number[];
  // Auction phase
  artworks: AuctionArtworkFull[];
  insiderTips: Record<number, InsiderTip>; // seat -> secret tip for 1 artwork
  currentLotIndex: number;
  currentBid: number;
  highestBidderSeat: number | null;
  passedSeats: number[];
  bidLog: AuctionBidEntry[];
  // Economy
  wallets: Record<number, number>;
}

export interface ArtAuctionDrawingAssignment {
  prompt: string;
  draft: ArtAuctionDraft;
  mySubmitted: boolean;
}

export interface ArtAuctionStanding {
  seat: number;
  cash: number;
  collectionCount: number;
  collectionSpent: number;
  collectionAppraisal: number;
  netWorth: number;
  netProfit: number; // netWorth - startingBudget
}

export interface ArtAuctionClientState {
  activeSeats: number[];
  options: ArtAuctionOptions;
  phase: ArtAuctionPhase;
  phaseEndsAt: number | null;
  serverNow: number;
  mySeat: number | null;
  submittedSeats: number[];
  drawingAssignment: ArtAuctionDrawingAssignment | null;
  // Auction / Result / Final
  currentLotIndex: number;
  totalLots: number;
  currentArtwork: AuctionArtworkPublic | null;
  currentBid: number;
  highestBidderSeat: number | null;
  passedSeats: number[];
  bidLog: AuctionBidEntry[];
  myInsiderTip: InsiderTip | null;
  wallets: Record<number, number>;
  // Revealed gallery (resolved lots during bidding/lot_result, all lots in match_finished)
  artworks: AuctionArtworkPublic[];
  standings: ArtAuctionStanding[];
}

export const ARTIST_HYPE_LINES: string[] = [
  'Bu fırça darbesi müzelik!',
  'Kaçıran ömür boyu pişman olur!',
  'Eksperler bu tabloyu arıyor!',
  'Bunun değeri en az iki katı!',
];

const AUCTION_PROMPTS: string[] = [
  'Şüpheli Bakışlı Köpek',
  'Çayını Dökmüş Padişah',
  'Varoluşsal Krizdeki Kedi',
  'Trafikte Kalan Ejderha',
  'Kırık Kalpli Robot',
  'Uçan Simitçi',
  'Güneş Gözlüklü Penguen',
  'Mona Lisa Çay İçerken',
  'Uzayda Mangala Oynayanlar',
  'Korsan Ördek Kaptan',
  'Kış Tatilinde Dinozor',
  'Zengin Olmuş Kaplumbağa',
  'Sınavı Unutan Baykuş',
  'Elektro Gitarlı Şövalye',
  'Vapur Kaçıran Martı',
  'Süper Kahraman Çaydanlık',
  'Kraliyet Tacı Takan Civciv',
  'Dedektif Kaktüs',
  'Kaykaylı Filozof',
  'Büyücü Aşçı',
  'Gece Bekçisi Hayalet',
  'Altın Avcısı Köstebek',
  'Piyano Çalan Ahtapot',
  'Fırtınadaki Kağıt Gemi',
];

const MIN_BID_STEP = 50;
const SNIPE_EXTENSION_MS = 7000;
const LOT_RESULT_MS = 9000;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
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

function sanitizeStrokes(raw: unknown): AuctionStroke[] {
  if (!Array.isArray(raw)) return [];
  const out: AuctionStroke[] = [];
  for (const item of raw.slice(0, 140)) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Partial<AuctionStroke>;
    const points = sanitizePoints(s.points);
    if (points.length === 0) continue;
    const color =
      typeof s.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.color)
        ? s.color
        : '#1c1917';
    const size = Math.max(2, Math.min(28, Number(s.size) || 8));
    out.push({
      id: typeof s.id === 'string' ? s.id.slice(0, 40) : `aa-${out.length}`,
      color,
      size,
      eraser: Boolean(s.eraser),
      points,
    });
  }
  return out;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function roundTo50(n: number): number {
  return Math.max(50, Math.round(n / 50) * 50);
}

function classifyAppraisalTier(value: number, budget: number): AppraisalTier {
  const ratio = value / budget;
  if (ratio <= 0.22) return 'fake';
  if (ratio <= 0.48) return 'modest';
  if (ratio <= 0.78) return 'notable';
  if (ratio <= 1.08) return 'rare';
  return 'masterpiece';
}

function buildAppraisalPool(count: number, budget: number): number[] {
  // Balanced, exciting curve with guaranteed low trap + high jackpot scaled to starting budget
  const curves: Record<number, number[]> = {
    2: [0.25, 1.05],
    3: [0.15, 0.65, 1.25],
    4: [0.15, 0.45, 0.85, 1.3],
    5: [0.15, 0.35, 0.65, 1.0, 1.35],
    6: [0.15, 0.3, 0.55, 0.85, 1.15, 1.45],
  };
  const chosen = curves[count] ?? curves[4];
  const values = chosen.map((mult) => {
    const jitter = (Math.random() - 0.5) * 0.12 * budget;
    return roundTo50(Math.max(100, mult * budget + jitter));
  });
  return shuffle(values);
}

function buildInsiderHintText(value: number, tier: AppraisalTier): string {
  const lowBand = Math.max(50, roundTo50(value * 0.82));
  const highBand = roundTo50(value * 1.18);
  if (tier === 'fake') {
    return `Eksper notu: Amatör kopya! Değeri en fazla ${Math.max(200, highBand)} Altın.`;
  }
  if (tier === 'masterpiece') {
    return `Eksper notu: Müzelik Şaheser! Değeri ${lowBand} Altın ve üzeri!`;
  }
  return `Eksper notu: ${APPRAISAL_TIER_LABELS[tier]} — tahmini ${lowBand}–${highBand} Altın arası.`;
}

function canSeatBidOnLot(
  state: Pick<ArtAuctionFullState, 'activeSeats'>,
  artwork: AuctionArtworkFull,
  seat: number
): boolean {
  if (!state.activeSeats.includes(seat)) return false;
  // In 3+ players, artists cannot bid on their own work; in 2-player duels, both can bid (artist gets no royalty if self-bought)
  if (state.activeSeats.length >= 3 && artwork.artistSeat === seat) {
    return false;
  }
  return true;
}

function toPublicArtwork(art: AuctionArtworkFull, revealAll: boolean): AuctionArtworkPublic {
  const reveal = revealAll || art.resolved;
  return {
    id: art.id,
    lotNumber: art.lotNumber,
    artistSeat: art.artistSeat,
    prompt: art.prompt,
    title: art.title,
    pitch: art.pitch,
    strokes: art.strokes,
    revealedAppraisal: reveal ? art.secretAppraisal : null,
    revealedTier: reveal ? art.tier : null,
    soldToSeat: art.soldToSeat,
    salePrice: art.salePrice,
    artistRoyalty: art.artistRoyalty,
    resolved: art.resolved,
  };
}

function computeStandings(state: ArtAuctionFullState): ArtAuctionStanding[] {
  const rows: ArtAuctionStanding[] = state.activeSeats.map((seat) => {
    const owned = state.artworks.filter((a) => a.resolved && a.soldToSeat === seat);
    const cash = state.wallets[seat] ?? 0;
    const collectionSpent = owned.reduce((acc, a) => acc + a.salePrice, 0);
    const collectionAppraisal = owned.reduce((acc, a) => acc + a.secretAppraisal, 0);
    const netWorth = cash + collectionAppraisal;
    return {
      seat,
      cash,
      collectionCount: owned.length,
      collectionSpent,
      collectionAppraisal,
      netWorth,
      netProfit: netWorth - state.options.startingBudget,
    };
  });

  rows.sort((a, b) => b.netWorth - a.netWorth || b.cash - a.cash || a.seat - b.seat);
  return rows;
}

export function createInitialArtAuctionState(
  activeSeats: number[],
  rawOptions?: Partial<ArtAuctionOptions>
): ArtAuctionFullState {
  const seats = activeSeats.length >= 2 ? [...activeSeats].sort((a, b) => a - b) : [0, 1, 2];
  const options: ArtAuctionOptions = {
    drawSeconds:
      rawOptions?.drawSeconds === 45 ||
      rawOptions?.drawSeconds === 60 ||
      rawOptions?.drawSeconds === 90
        ? rawOptions.drawSeconds
        : DEFAULT_ART_AUCTION_OPTIONS.drawSeconds,
    bidSeconds:
      rawOptions?.bidSeconds === 20 ||
      rawOptions?.bidSeconds === 30 ||
      rawOptions?.bidSeconds === 45
        ? rawOptions.bidSeconds
        : DEFAULT_ART_AUCTION_OPTIONS.bidSeconds,
    startingBudget:
      rawOptions?.startingBudget === 1000 ||
      rawOptions?.startingBudget === 1500 ||
      rawOptions?.startingBudget === 2000
        ? rawOptions.startingBudget
        : DEFAULT_ART_AUCTION_OPTIONS.startingBudget,
    invisibleInk:
      typeof rawOptions?.invisibleInk === 'boolean'
        ? rawOptions.invisibleInk
        : DEFAULT_ART_AUCTION_OPTIONS.invisibleInk,
  };

  const promptsPool = shuffle(AUCTION_PROMPTS);
  const promptsBySeat: Record<number, string> = {};
  const draftsBySeat: Record<number, ArtAuctionDraft> = {};
  const wallets: Record<number, number> = {};

  seats.forEach((seat, idx) => {
    promptsBySeat[seat] = promptsPool[idx % promptsPool.length];
    draftsBySeat[seat] = { title: '', pitch: '', strokes: [] };
    wallets[seat] = options.startingBudget;
  });

  const nowMs = Date.now();
  return {
    activeSeats: seats,
    options,
    phase: 'drawing',
    phaseEndsAt: nowMs + options.drawSeconds * 1000,
    promptsBySeat,
    draftsBySeat,
    submittedSeats: [],
    artworks: [],
    insiderTips: {},
    currentLotIndex: 0,
    currentBid: 0,
    highestBidderSeat: null,
    passedSeats: [],
    bidLog: [],
    wallets,
  };
}

function transitionToAuction(state: ArtAuctionFullState, nowMs: number): ArtAuctionFullState {
  const shuffledSeats = shuffle(state.activeSeats);
  const appraisalPool = buildAppraisalPool(shuffledSeats.length, state.options.startingBudget);

  const artworks: AuctionArtworkFull[] = shuffledSeats.map((artistSeat, idx) => {
    const draft = state.draftsBySeat[artistSeat] ?? { title: '', pitch: '', strokes: [] };
    const prompt = state.promptsBySeat[artistSeat] ?? 'Gizemli Eser';
    const secretAppraisal = appraisalPool[idx] ?? 500;
    const tier = classifyAppraisalTier(secretAppraisal, state.options.startingBudget);
    return {
      id: `lot-${idx + 1}-${artistSeat}`,
      lotNumber: idx + 1,
      artistSeat,
      prompt,
      title: draft.title || prompt,
      pitch: draft.pitch,
      strokes: draft.strokes,
      secretAppraisal,
      tier,
      soldToSeat: null,
      salePrice: 0,
      artistRoyalty: 0,
      resolved: false,
    };
  });

  // Assign each player 1 secret insider tip about a different artist's artwork
  const insiderTips: Record<number, InsiderTip> = {};
  state.activeSeats.forEach((seat) => {
    const candidates = artworks
      .map((art, lotIdx) => ({ art, lotIdx }))
      .filter(({ art }) => art.artistSeat !== seat);
    const pick =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : { art: artworks[0], lotIdx: 0 };
    if (pick?.art) {
      insiderTips[seat] = {
        lotIndex: pick.lotIdx,
        artworkTitle: pick.art.title,
        artistSeat: pick.art.artistSeat,
        tier: pick.art.tier,
        hintText: buildInsiderHintText(pick.art.secretAppraisal, pick.art.tier),
      };
    }
  });

  return {
    ...state,
    phase: 'bidding',
    phaseEndsAt: nowMs + state.options.bidSeconds * 1000,
    artworks,
    insiderTips,
    currentLotIndex: 0,
    currentBid: 0,
    highestBidderSeat: null,
    passedSeats: [],
    bidLog: [],
  };
}

function settleCurrentLot(state: ArtAuctionFullState, nowMs: number): ArtAuctionFullState {
  const lot = state.artworks[state.currentLotIndex];
  if (!lot) {
    return { ...state, phase: 'match_finished', phaseEndsAt: null };
  }

  const wallets = { ...state.wallets };
  let soldToSeat: number | null = null;
  let salePrice = 0;
  let artistRoyalty = 0;

  if (state.highestBidderSeat !== null && state.currentBid > 0) {
    soldToSeat = state.highestBidderSeat;
    salePrice = Math.min(state.currentBid, wallets[soldToSeat] ?? 0);
    wallets[soldToSeat] = Math.max(0, (wallets[soldToSeat] ?? 0) - salePrice);

    // Artist receives 50% royalty if someone else bought their painting
    if (soldToSeat !== lot.artistSeat) {
      artistRoyalty = Math.floor((salePrice * 0.5) / 50) * 50;
      if (artistRoyalty === 0 && salePrice >= 50) artistRoyalty = 50;
      wallets[lot.artistSeat] = (wallets[lot.artistSeat] ?? 0) + artistRoyalty;
    }
  }

  const nextArtworks = state.artworks.map((art, idx) =>
    idx === state.currentLotIndex
      ? {
          ...art,
          soldToSeat,
          salePrice,
          artistRoyalty,
          resolved: true,
        }
      : art
  );

  return {
    ...state,
    phase: 'lot_result',
    phaseEndsAt: nowMs + LOT_RESULT_MS,
    artworks: nextArtworks,
    wallets,
  };
}

function advanceAfterLotResult(state: ArtAuctionFullState, nowMs: number): ArtAuctionFullState {
  const nextIdx = state.currentLotIndex + 1;
  if (nextIdx >= state.artworks.length) {
    return {
      ...state,
      phase: 'match_finished',
      phaseEndsAt: null,
    };
  }
  return {
    ...state,
    phase: 'bidding',
    phaseEndsAt: nowMs + state.options.bidSeconds * 1000,
    currentLotIndex: nextIdx,
    currentBid: 0,
    highestBidderSeat: null,
    passedSeats: [],
    bidLog: [],
  };
}

function shouldAutoSettleLot(state: ArtAuctionFullState): boolean {
  const lot = state.artworks[state.currentLotIndex];
  if (!lot) return true;

  const eligibleSeats = state.activeSeats.filter((s) => canSeatBidOnLot(state, lot, s));
  const minNextBid = state.currentBid > 0 ? state.currentBid + MIN_BID_STEP : MIN_BID_STEP;

  // Remaining contenders who have NOT passed and can afford to raise (excluding current leader)
  const remainingContenders = eligibleSeats.filter((s) => {
    if (s === state.highestBidderSeat) return false;
    if (state.passedSeats.includes(s)) return false;
    return (state.wallets[s] ?? 0) >= minNextBid;
  });

  if (state.highestBidderSeat !== null) {
    return remainingContenders.length === 0;
  }

  // Nobody has bid yet: auto-settle unsold if every eligible seat passed or is broke
  const canAnyoneOpen = eligibleSeats.some(
    (s) => !state.passedSeats.includes(s) && (state.wallets[s] ?? 0) >= MIN_BID_STEP
  );
  return !canAnyoneOpen;
}

export function projectArtAuctionState(
  full: ArtAuctionFullState,
  viewerSeat: number | null,
  practiceMode: boolean
): ArtAuctionClientState {
  let effectiveSeat = viewerSeat;
  if (practiceMode && full.phase === 'drawing') {
    const nextPending = full.activeSeats.find((s) => !full.submittedSeats.includes(s));
    effectiveSeat = nextPending ?? full.activeSeats[0];
  } else if (practiceMode) {
    effectiveSeat = full.activeSeats[0];
  }

  let drawingAssignment: ArtAuctionDrawingAssignment | null = null;
  if (full.phase === 'drawing' && effectiveSeat !== null && full.activeSeats.includes(effectiveSeat)) {
    drawingAssignment = {
      prompt: full.promptsBySeat[effectiveSeat] ?? 'Serbest Eser',
      draft: full.draftsBySeat[effectiveSeat] ?? { title: '', pitch: '', strokes: [] },
      mySubmitted: full.submittedSeats.includes(effectiveSeat),
    };
  }

  const revealAll = full.phase === 'match_finished';
  const publicArtworks = full.artworks.map((a) => toPublicArtwork(a, revealAll));
  const currentArtwork =
    full.phase === 'bidding' || full.phase === 'lot_result'
      ? publicArtworks[full.currentLotIndex] ?? null
      : null;

  const myInsiderTip =
    effectiveSeat !== null && full.phase !== 'drawing'
      ? full.insiderTips[effectiveSeat] ?? null
      : null;

  return {
    activeSeats: full.activeSeats,
    options: full.options,
    phase: full.phase,
    phaseEndsAt: full.phaseEndsAt,
    serverNow: Date.now(),
    mySeat: effectiveSeat,
    submittedSeats: full.submittedSeats,
    drawingAssignment,
    currentLotIndex: full.currentLotIndex,
    totalLots: full.artworks.length,
    currentArtwork,
    currentBid: full.currentBid,
    highestBidderSeat: full.highestBidderSeat,
    passedSeats: full.passedSeats,
    bidLog: full.bidLog.slice(-14),
    myInsiderTip,
    wallets: full.wallets,
    artworks: publicArtworks,
    standings: computeStandings(full),
  };
}

export function tickArtAuctionState(
  state: ArtAuctionFullState,
  nowMs: number
): { state: ArtAuctionFullState; changed: boolean } {
  if (!state.phaseEndsAt || nowMs < state.phaseEndsAt) {
    return { state, changed: false };
  }

  if (state.phase === 'drawing') {
    return { state: transitionToAuction(state, nowMs), changed: true };
  }

  if (state.phase === 'bidding') {
    return { state: settleCurrentLot(state, nowMs), changed: true };
  }

  if (state.phase === 'lot_result') {
    return { state: advanceAfterLotResult(state, nowMs), changed: true };
  }

  return { state, changed: false };
}

export function applyArtAuctionAction(
  state: ArtAuctionFullState,
  actorSeat: number,
  action: Record<string, unknown>,
  allowAnyTurn: boolean
): { state: ArtAuctionFullState; error?: string } {
  const kind = String(action.kind ?? '');
  const nowMs = Date.now();

  if (state.phase === 'drawing') {
    const effectiveSeat = allowAnyTurn
      ? state.activeSeats.find((s) => !state.submittedSeats.includes(s)) ?? actorSeat
      : actorSeat;

    if (!state.activeSeats.includes(effectiveSeat)) {
      return { state, error: 'Bu masada oyuncu değilsin.' };
    }

    if (kind === 'save_draft') {
      const prev = state.draftsBySeat[effectiveSeat] ?? { title: '', pitch: '', strokes: [] };
      const nextDraft: ArtAuctionDraft = {
        title: action.title !== undefined ? sanitizeText(action.title, 36) : prev.title,
        pitch: action.pitch !== undefined ? sanitizeText(action.pitch, 72) : prev.pitch,
        strokes: action.strokes !== undefined ? sanitizeStrokes(action.strokes) : prev.strokes,
      };
      return {
        state: {
          ...state,
          draftsBySeat: { ...state.draftsBySeat, [effectiveSeat]: nextDraft },
        },
      };
    }

    if (kind === 'submit_artwork') {
      const prev = state.draftsBySeat[effectiveSeat] ?? { title: '', pitch: '', strokes: [] };
      const nextDraft: ArtAuctionDraft = {
        title: action.title !== undefined ? sanitizeText(action.title, 36) : prev.title,
        pitch: action.pitch !== undefined ? sanitizeText(action.pitch, 72) : prev.pitch,
        strokes: action.strokes !== undefined ? sanitizeStrokes(action.strokes) : prev.strokes,
      };
      const nextSubmitted = state.submittedSeats.includes(effectiveSeat)
        ? state.submittedSeats
        : [...state.submittedSeats, effectiveSeat];
      const updated: ArtAuctionFullState = {
        ...state,
        draftsBySeat: { ...state.draftsBySeat, [effectiveSeat]: nextDraft },
        submittedSeats: nextSubmitted,
      };

      if (nextSubmitted.length >= state.activeSeats.length) {
        return { state: transitionToAuction(updated, nowMs) };
      }
      return { state: updated };
    }

    if (kind === 'unsubmit') {
      if (!state.submittedSeats.includes(actorSeat)) return { state };
      return {
        state: {
          ...state,
          submittedSeats: state.submittedSeats.filter((s) => s !== actorSeat),
        },
      };
    }

    return { state, error: 'Geçersiz hamle.' };
  }

  if (state.phase === 'bidding') {
    const lot = state.artworks[state.currentLotIndex];
    if (!lot) return { state, error: 'Aktif eser bulunamadı.' };

    // In practice mode, caller can pass targetSeat to simulate bids from different seats
    const requestedSeat =
      allowAnyTurn && typeof action.asSeat === 'number' && state.activeSeats.includes(action.asSeat)
        ? action.asSeat
        : actorSeat;

    if (kind === 'place_bid') {
      if (!canSeatBidOnLot(state, lot, requestedSeat)) {
        return { state, error: 'Kendi eserine teklif veremezsin!' };
      }
      if (state.passedSeats.includes(requestedSeat)) {
        return { state, error: 'Bu eserden pas geçtin.' };
      }
      if (state.highestBidderSeat === requestedSeat) {
        return { state, error: 'En yüksek teklif zaten sende!' };
      }

      const increment = Number(action.increment);
      const safeInc =
        increment === 50 || increment === 100 || increment === 200 ? increment : MIN_BID_STEP;
      const targetBid = state.currentBid > 0 ? state.currentBid + safeInc : safeInc;
      const wallet = state.wallets[requestedSeat] ?? 0;

      if (targetBid > wallet) {
        return { state, error: `Bütçen yetersiz! (Kalan: ${wallet} Altın)` };
      }

      const nextEndsAt =
        state.phaseEndsAt !== null
          ? Math.max(state.phaseEndsAt, nowMs + SNIPE_EXTENSION_MS)
          : nowMs + state.options.bidSeconds * 1000;

      const entry: AuctionBidEntry = {
        id: `bid-${nowMs.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        seat: requestedSeat,
        kind: 'bid',
        amount: targetBid,
      };

      const nextState: ArtAuctionFullState = {
        ...state,
        currentBid: targetBid,
        highestBidderSeat: requestedSeat,
        phaseEndsAt: nextEndsAt,
        bidLog: [...state.bidLog.slice(-19), entry],
      };

      if (shouldAutoSettleLot(nextState)) {
        return { state: settleCurrentLot(nextState, nowMs) };
      }
      return { state: nextState };
    }

    if (kind === 'pass_lot') {
      if (!canSeatBidOnLot(state, lot, requestedSeat)) {
        return { state };
      }
      if (state.highestBidderSeat === requestedSeat) {
        return { state, error: 'En yüksek teklif sendeyken pas geçemezsin.' };
      }
      if (state.passedSeats.includes(requestedSeat)) {
        return { state };
      }

      const entry: AuctionBidEntry = {
        id: `pass-${nowMs.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        seat: requestedSeat,
        kind: 'pass',
      };

      const nextState: ArtAuctionFullState = {
        ...state,
        passedSeats: [...state.passedSeats, requestedSeat],
        bidLog: [...state.bidLog.slice(-19), entry],
      };

      if (shouldAutoSettleLot(nextState)) {
        return { state: settleCurrentLot(nextState, nowMs) };
      }
      return { state: nextState };
    }

    if (kind === 'artist_hype') {
      if (!allowAnyTurn && requestedSeat !== lot.artistSeat) {
        return { state, error: 'Sadece eserin ressamı sunum yapabilir.' };
      }
      const lineIdx = Number(action.lineIndex);
      const text =
        Number.isInteger(lineIdx) && lineIdx >= 0 && lineIdx < ARTIST_HYPE_LINES.length
          ? ARTIST_HYPE_LINES[lineIdx]
          : sanitizeText(action.text, 64);
      if (!text) return { state };

      const entry: AuctionBidEntry = {
        id: `hype-${nowMs.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        seat: lot.artistSeat,
        kind: 'hype',
        text,
      };
      return {
        state: {
          ...state,
          bidLog: [...state.bidLog.slice(-19), entry],
        },
      };
    }

    // Practice convenience: let solo tester strike the gavel immediately
    if (kind === 'force_hammer' && allowAnyTurn) {
      return { state: settleCurrentLot(state, nowMs) };
    }

    return { state, error: 'Geçersiz hamle.' };
  }

  if (state.phase === 'lot_result') {
    if (kind === 'next_lot') {
      return { state: advanceAfterLotResult(state, nowMs) };
    }
    return { state };
  }

  return { state, error: 'Geçersiz hamle.' };
}
