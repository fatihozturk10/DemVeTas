import { DEFAULT_FARKLE_OPTIONS, type FarkleOptions } from './types.ts';

export type FarklePhase = 'ready_to_roll' | 'selecting' | 'farkled' | 'finished';

export interface FarkleDie {
  id: number; // 0..5
  value: number; // 1..6
  locked: boolean; // Locked from an earlier roll in the current turn
}

export interface FarkleEvalResult {
  valid: boolean;
  points: number;
  labels: string[];
  reason?: string;
}

export interface FarkleState {
  activeSeats: number[];
  turnSeatIndex: number; // Index inside activeSeats
  turnSeat: number; // Actual seat index 0..3
  phase: FarklePhase;
  dice: FarkleDie[];
  turnScore: number; // Accumulated points locked in earlier rolls of this turn
  scores: Record<number, number>; // Banked total score per seat
  options: FarkleOptions;
  rollCount: number; // Increments on every roll for client dice animation
  hotDiceCount: number; // How many times hot dice triggered this turn
  finalRoundTriggerSeat: number | null;
  lastFarkleLost: number;
  winnerSeats: number[];
  notice: string;
}

export function evaluateFarkleValues(values: number[]): FarkleEvalResult {
  if (values.length === 0) {
    return { valid: false, points: 0, labels: [], reason: 'En az 1 puan getiren zar seçmelisin.' };
  }

  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const v of values) {
    if (!Number.isInteger(v) || v < 1 || v > 6) {
      return { valid: false, points: 0, labels: [], reason: 'Geçersiz zar değeri.' };
    }
    counts[v]++;
  }

  // Special 6-dice combinations (checked first for highest score)
  if (values.length === 6) {
    // Six of a kind
    for (let f = 1; f <= 6; f++) {
      if (counts[f] === 6) {
        return { valid: true, points: 3000, labels: [`Altılı ${f} (3000)`] };
      }
    }

    // Two triplets (2500)
    const tripletFaces = [1, 2, 3, 4, 5, 6].filter((f) => counts[f] === 3);
    if (tripletFaces.length === 2) {
      return { valid: true, points: 2500, labels: ['İki Üçlü (2500)'] };
    }

    // Straight 1-2-3-4-5-6 (1500)
    if (
      counts[1] === 1 &&
      counts[2] === 1 &&
      counts[3] === 1 &&
      counts[4] === 1 &&
      counts[5] === 1 &&
      counts[6] === 1
    ) {
      return { valid: true, points: 1500, labels: ['Büyük Seri 1–6 (1500)'] };
    }

    // Four of a kind + a Pair (1500)
    const hasFour = [1, 2, 3, 4, 5, 6].some((f) => counts[f] === 4);
    const hasTwo = [1, 2, 3, 4, 5, 6].some((f) => counts[f] === 2);
    if (hasFour && hasTwo) {
      return { valid: true, points: 1500, labels: ['Dörtlü + Çift (1500)'] };
    }

    // Three pairs (1500)
    const pairCount = [1, 2, 3, 4, 5, 6].filter((f) => counts[f] === 2).length;
    if (pairCount === 3) {
      return { valid: true, points: 1500, labels: ['Üç Çift (1500)'] };
    }
  }

  // Standard face-by-face scoring; every selected die must contribute points
  let total = 0;
  const labels: string[] = [];

  for (let f = 1; f <= 6; f++) {
    const c = counts[f];
    if (c === 0) continue;

    if (c === 5) {
      total += 2000;
      labels.push(`Beşli ${f} (2000)`);
    } else if (c === 4) {
      if (f === 1) {
        // 3×1 (1000) + 1 (100) = 1100 so four 1s strictly beats three 1s
        total += 1100;
        labels.push(`Dörtlü 1 (1100)`);
      } else {
        total += 1000;
        labels.push(`Dörtlü ${f} (1000)`);
      }
    } else if (c === 3) {
      const pts = f === 1 ? 1000 : f * 100;
      total += pts;
      labels.push(`Üçlü ${f} (${pts})`);
    } else if (f === 1) {
      const pts = c * 100;
      total += pts;
      labels.push(c === 1 ? 'Tek 1 (100)' : `${c}×1 (${pts})`);
    } else if (f === 5) {
      const pts = c * 50;
      total += pts;
      labels.push(c === 1 ? 'Tek 5 (50)' : `${c}×5 (${pts})`);
    } else {
      return {
        valid: false,
        points: 0,
        labels: [],
        reason: `${f} puan getirmiyor (en az üçlü veya özel seri gerekir).`,
      };
    }
  }

  if (total <= 0) {
    return { valid: false, points: 0, labels: [], reason: 'Seçilen zarlar puan getirmiyor.' };
  }

  return { valid: true, points: total, labels };
}

export function hasAnyScoringCombination(values: number[]): boolean {
  if (values.length === 0) return false;
  if (values.length === 6 && evaluateFarkleValues(values).valid) return true;

  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const v of values) {
    counts[v]++;
  }
  if (counts[1] > 0 || counts[5] > 0) return true;
  for (let f = 2; f <= 6; f++) {
    if (counts[f] >= 3) return true;
  }
  return false;
}

export function getBestScoringDiceIds(dice: FarkleDie[]): number[] {
  const unlocked = dice.filter((d) => !d.locked);
  if (unlocked.length === 0) return [];

  // Check if all unlocked dice form a valid scoring set (covers all 6-dice specials too)
  if (evaluateFarkleValues(unlocked.map((d) => d.value)).valid) {
    return unlocked.map((d) => d.id);
  }

  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const d of unlocked) counts[d.value]++;

  return unlocked
    .filter((d) => d.value === 1 || d.value === 5 || counts[d.value] >= 3)
    .map((d) => d.id);
}

function rollDie(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function makeFreshDice(): FarkleDie[] {
  return Array.from({ length: 6 }, (_, id) => ({
    id,
    value: (id % 6) + 1,
    locked: false,
  }));
}

export function createInitialFarkleState(
  activeSeats: number[],
  rawOptions?: Partial<FarkleOptions>
): FarkleState {
  const seats = activeSeats.length >= 2 ? [...activeSeats] : [0, 1];
  const options: FarkleOptions = {
    targetScore: rawOptions?.targetScore === 5000 ? 5000 : DEFAULT_FARKLE_OPTIONS.targetScore,
    entryThreshold: rawOptions?.entryThreshold === 0 ? 0 : DEFAULT_FARKLE_OPTIONS.entryThreshold,
  };

  const scores: Record<number, number> = {};
  for (const s of seats) scores[s] = 0;

  return {
    activeSeats: seats,
    turnSeatIndex: 0,
    turnSeat: seats[0],
    phase: 'ready_to_roll',
    dice: makeFreshDice(),
    turnScore: 0,
    scores,
    options,
    rollCount: 0,
    hotDiceCount: 0,
    finalRoundTriggerSeat: null,
    lastFarkleLost: 0,
    winnerSeats: [],
    notice: 'Oyun başladı! Sıradaki oyuncu 6 zarı atarak başlayabilir.',
  };
}

function advanceTurn(state: FarkleState, noticePrefix: string): FarkleState {
  const nextIdx = (state.turnSeatIndex + 1) % state.activeSeats.length;
  const nextSeat = state.activeSeats[nextIdx];

  // Check if the final round has completed (we returned to the trigger seat)
  if (state.finalRoundTriggerSeat !== null && nextSeat === state.finalRoundTriggerSeat) {
    let best = -1;
    for (const s of state.activeSeats) {
      if ((state.scores[s] ?? 0) > best) best = state.scores[s] ?? 0;
    }
    const winners = state.activeSeats.filter((s) => (state.scores[s] ?? 0) === best);
    return {
      ...state,
      turnSeatIndex: nextIdx,
      turnSeat: nextSeat,
      phase: 'finished',
      turnScore: 0,
      hotDiceCount: 0,
      lastFarkleLost: 0,
      winnerSeats: winners,
      notice:
        winners.length > 1
          ? `Maç berabere bitti! En yüksek skor: ${best} puan.`
          : `Oyun bitti! Kazanan ${best} puanla zirvede.`,
    };
  }

  return {
    ...state,
    turnSeatIndex: nextIdx,
    turnSeat: nextSeat,
    phase: 'ready_to_roll',
    dice: makeFreshDice(),
    turnScore: 0,
    hotDiceCount: 0,
    lastFarkleLost: 0,
    notice: noticePrefix,
  };
}

export function applyFarkleAction(
  state: FarkleState,
  seatIndex: number,
  action: Record<string, unknown>,
  allowAnySeat: boolean
): { state: FarkleState; error?: string } {
  if (state.phase === 'finished') {
    return { state, error: 'Oyun sona erdi. Yeni oyun başlatabilirsiniz.' };
  }

  const kind = String(action.kind ?? '');

  // After a Farkle, allow either the farkled player or the upcoming player to continue
  if (state.phase === 'farkled') {
    if (kind !== 'end_farkle') {
      return { state, error: 'Önce sıranın sonraki oyuncuya geçmesi gerekiyor.' };
    }
    const nextSeat = state.activeSeats[(state.turnSeatIndex + 1) % state.activeSeats.length];
    if (!allowAnySeat && seatIndex !== state.turnSeat && seatIndex !== nextSeat) {
      return { state, error: 'Sadece aktif oyuncu veya sıradaki oyuncu devam edebilir.' };
    }
    return {
      state: advanceTurn(state, 'Sıra geçti! Zarları atmak için hazır.'),
    };
  }

  if (!allowAnySeat && seatIndex !== state.turnSeat) {
    return { state, error: 'Şu an hamle sırası sende değil.' };
  }

  // 1. Initial roll of the turn
  if (kind === 'roll') {
    if (state.phase !== 'ready_to_roll') {
      return { state, error: 'Önce puan getiren en az bir zar seçmelisin.' };
    }
    const rolledDice: FarkleDie[] = Array.from({ length: 6 }, (_, id) => ({
      id,
      value: rollDie(),
      locked: false,
    }));
    const canScore = hasAnyScoringCombination(rolledDice.map((d) => d.value));

    if (!canScore) {
      return {
        state: {
          ...state,
          dice: rolledDice,
          rollCount: state.rollCount + 1,
          phase: 'farkled',
          lastFarkleLost: 0,
          notice: 'FARKLE! İlk atışta puan getiren zar gelmedi.',
        },
      };
    }

    return {
      state: {
        ...state,
        dice: rolledDice,
        rollCount: state.rollCount + 1,
        phase: 'selecting',
        notice: 'Puanlı zarları seçip tekrar atabilir veya kasaya ekleyebilirsin.',
      },
    };
  }

  // 2. Keep selected dice and roll remaining (or trigger Hot Dice!)
  // 3. Keep selected dice and bank turn score
  if (kind === 'keep_and_roll' || kind === 'bank') {
    if (state.phase !== 'selecting') {
      return { state, error: 'Önce zar atmalısın.' };
    }

    const rawIds = Array.isArray(action.diceIds) ? action.diceIds : [];
    const uniqueIds = Array.from(
      new Set(rawIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 5))
    );

    if (uniqueIds.length === 0) {
      return { state, error: 'Devam etmek için puan getiren en az 1 zar seç.' };
    }

    const selectedDice: FarkleDie[] = [];
    for (const id of uniqueIds) {
      const die = state.dice.find((d) => d.id === id);
      if (!die || die.locked) {
        return { state, error: 'Sadece yeni atılan zarlar seçilebilir.' };
      }
      selectedDice.push(die);
    }

    const evalRes = evaluateFarkleValues(selectedDice.map((d) => d.value));
    if (!evalRes.valid) {
      return { state, error: evalRes.reason ?? 'Geçersiz zar seçimi.' };
    }

    const newTurnScore = state.turnScore + evalRes.points;

    if (kind === 'bank') {
      const currentTotal = state.scores[state.turnSeat] ?? 0;
      if (
        currentTotal === 0 &&
        state.options.entryThreshold > 0 &&
        newTurnScore < state.options.entryThreshold
      ) {
        return {
          state,
          error: `Masaya açılmak için tek elde en az ${state.options.entryThreshold} puan toplamalısın.`,
        };
      }

      const nextScores = {
        ...state.scores,
        [state.turnSeat]: currentTotal + newTurnScore,
      };
      const updatedTotal = nextScores[state.turnSeat];
      let triggerSeat = state.finalRoundTriggerSeat;
      let bankNotice = `+${newTurnScore} puan kasaya eklendi!`;

      if (triggerSeat === null && updatedTotal >= state.options.targetScore) {
        triggerSeat = state.turnSeat;
        bankNotice = `+${newTurnScore} puanla ${state.options.targetScore} barajı geçildi! Diğer oyuncular için SON TUR!`;
      }

      const nextState = advanceTurn(
        {
          ...state,
          scores: nextScores,
          finalRoundTriggerSeat: triggerSeat,
        },
        bankNotice
      );
      return { state: nextState };
    }

    // kind === 'keep_and_roll'
    const lockedSet = new Set(uniqueIds);
    const updatedDice = state.dice.map((d) =>
      lockedSet.has(d.id) ? { ...d, locked: true } : d
    );
    const remainingCount = updatedDice.filter((d) => !d.locked).length;
    const isHotDice = remainingCount === 0;

    const nextDice: FarkleDie[] = isHotDice
      ? Array.from({ length: 6 }, (_, id) => ({
          id,
          value: rollDie(),
          locked: false,
        }))
      : updatedDice.map((d) => (d.locked ? d : { ...d, value: rollDie() }));

    const rolledValues = nextDice.filter((d) => !d.locked).map((d) => d.value);
    const canScore = hasAnyScoringCombination(rolledValues);

    if (!canScore) {
      return {
        state: {
          ...state,
          dice: nextDice,
          turnScore: 0,
          rollCount: state.rollCount + 1,
          hotDiceCount: isHotDice ? state.hotDiceCount + 1 : state.hotDiceCount,
          phase: 'farkled',
          lastFarkleLost: newTurnScore,
          notice: `FARKLE! Bu eldeki ${newTurnScore} puan yandı!`,
        },
      };
    }

    return {
      state: {
        ...state,
        dice: nextDice,
        turnScore: newTurnScore,
        rollCount: state.rollCount + 1,
        hotDiceCount: isHotDice ? state.hotDiceCount + 1 : state.hotDiceCount,
        phase: 'selecting',
        notice: isHotDice
          ? `SICAK ZARLAR! Tüm 6 zar yeniden atıldı · Eldeki puan: ${newTurnScore}`
          : `${evalRes.labels.join(' + ')} tutuldu · Eldeki puan: ${newTurnScore}`,
      },
    };
  }

  return { state, error: 'Bilinmeyen hamle.' };
}
