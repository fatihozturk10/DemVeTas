export type EmlakTileKind =
  | 'start'
  | 'city'
  | 'station'
  | 'chance'
  | 'treasury'
  | 'tax'
  | 'jail'
  | 'parking'
  | 'goto_jail';

export type EmlakColorGroup =
  | 'brown'
  | 'sky'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'navy';

export interface EmlakTileDef {
  index: number;
  kind: EmlakTileKind;
  name: string;
  shortName: string;
  group?: EmlakColorGroup;
  color?: string;
  price?: number;
  houseCost?: number;
  rents?: [number, number, number, number, number, number]; // [base, 1h, 2h, 3h, 4h, hotel]
  taxAmount?: number;
}

export const EMLAK_GROUP_COLORS: Record<EmlakColorGroup, { hex: string; label: string }> = {
  brown: { hex: '#92400e', label: 'Doğu Anadolu' },
  sky: { hex: '#0284c7', label: 'Karadeniz' },
  pink: { hex: '#db2777', label: 'Çukurova' },
  orange: { hex: '#ea580c', label: 'İç Anadolu' },
  red: { hex: '#dc2626', label: 'Akdeniz & Marmara' },
  yellow: { hex: '#ca8a04', label: 'Ege' },
  green: { hex: '#16a34a', label: 'Başkent & Boğazlar' },
  navy: { hex: '#1d4ed8', label: 'İstanbul' },
};

export const EMLAK_BOARD: EmlakTileDef[] = [
  // Bottom edge (right -> left): 0..7
  { index: 0, kind: 'start', name: 'Başlangıç', shortName: 'BAŞLA' },
  {
    index: 1,
    kind: 'city',
    name: 'Kars',
    shortName: 'Kars',
    group: 'brown',
    color: '#92400e',
    price: 600,
    houseCost: 500,
    rents: [50, 220, 600, 1400, 2400, 3600],
  },
  { index: 2, kind: 'chance', name: 'Şans Kartı', shortName: 'ŞANS' },
  {
    index: 3,
    kind: 'city',
    name: 'Erzurum',
    shortName: 'Erzurum',
    group: 'brown',
    color: '#92400e',
    price: 700,
    houseCost: 500,
    rents: [60, 260, 700, 1600, 2700, 4000],
  },
  {
    index: 4,
    kind: 'station',
    name: 'Doğu Ekspresi',
    shortName: 'Doğu Eks.',
    price: 1500,
  },
  {
    index: 5,
    kind: 'city',
    name: 'Trabzon',
    shortName: 'Trabzon',
    group: 'sky',
    color: '#0284c7',
    price: 1000,
    houseCost: 600,
    rents: [90, 380, 950, 2100, 3400, 4800],
  },
  {
    index: 6,
    kind: 'city',
    name: 'Samsun',
    shortName: 'Samsun',
    group: 'sky',
    color: '#0284c7',
    price: 1100,
    houseCost: 600,
    rents: [100, 420, 1050, 2300, 3700, 5200],
  },
  { index: 7, kind: 'jail', name: 'Nezaret', shortName: 'NEZARET' },

  // Left edge (bottom -> top): 8..14
  {
    index: 8,
    kind: 'city',
    name: 'Gaziantep',
    shortName: 'Gaziantep',
    group: 'pink',
    color: '#db2777',
    price: 1400,
    houseCost: 800,
    rents: [130, 520, 1300, 2800, 4400, 6200],
  },
  { index: 9, kind: 'treasury', name: 'Devlet Hazinesi', shortName: 'HAZİNE' },
  {
    index: 10,
    kind: 'city',
    name: 'Adana',
    shortName: 'Adana',
    group: 'pink',
    color: '#db2777',
    price: 1500,
    houseCost: 800,
    rents: [140, 560, 1400, 3000, 4700, 6600],
  },
  {
    index: 11,
    kind: 'station',
    name: 'Haydarpaşa Garı',
    shortName: 'Haydarpaşa',
    price: 1500,
  },
  {
    index: 12,
    kind: 'city',
    name: 'Eskişehir',
    shortName: 'Eskişehir',
    group: 'orange',
    color: '#ea580c',
    price: 1800,
    houseCost: 1000,
    rents: [170, 680, 1700, 3500, 5400, 7400],
  },
  {
    index: 13,
    kind: 'city',
    name: 'Konya',
    shortName: 'Konya',
    group: 'orange',
    color: '#ea580c',
    price: 1900,
    houseCost: 1000,
    rents: [180, 720, 1800, 3700, 5700, 7800],
  },
  { index: 14, kind: 'parking', name: 'Ücretsiz Otopark', shortName: 'OTOPARK' },

  // Top edge (left -> right): 15..21
  {
    index: 15,
    kind: 'city',
    name: 'Bursa',
    shortName: 'Bursa',
    group: 'red',
    color: '#dc2626',
    price: 2200,
    houseCost: 1200,
    rents: [210, 840, 2100, 4300, 6500, 8800],
  },
  { index: 16, kind: 'chance', name: 'Şans Kartı', shortName: 'ŞANS' },
  {
    index: 17,
    kind: 'city',
    name: 'Antalya',
    shortName: 'Antalya',
    group: 'red',
    color: '#dc2626',
    price: 2400,
    houseCost: 1200,
    rents: [230, 920, 2300, 4700, 7100, 9400],
  },
  {
    index: 18,
    kind: 'station',
    name: 'İstanbul Havalimanı',
    shortName: 'Havalimanı',
    price: 1500,
  },
  {
    index: 19,
    kind: 'city',
    name: 'Bodrum',
    shortName: 'Bodrum',
    group: 'yellow',
    color: '#ca8a04',
    price: 2600,
    houseCost: 1400,
    rents: [260, 1040, 2600, 5200, 7800, 10400],
  },
  {
    index: 20,
    kind: 'city',
    name: 'İzmir',
    shortName: 'İzmir',
    group: 'yellow',
    color: '#ca8a04',
    price: 2800,
    houseCost: 1400,
    rents: [280, 1120, 2800, 5600, 8300, 11000],
  },
  { index: 21, kind: 'goto_jail', name: 'Nezarete Git', shortName: 'NEZARETE' },

  // Right edge (top -> bottom): 22..27
  {
    index: 22,
    kind: 'city',
    name: 'Çanakkale',
    shortName: 'Çanakkale',
    group: 'green',
    color: '#16a34a',
    price: 3000,
    houseCost: 1600,
    rents: [310, 1240, 3100, 6100, 9000, 12000],
  },
  {
    index: 23,
    kind: 'city',
    name: 'Ankara',
    shortName: 'Ankara',
    group: 'green',
    color: '#16a34a',
    price: 3200,
    houseCost: 1600,
    rents: [340, 1340, 3300, 6500, 9600, 12800],
  },
  {
    index: 24,
    kind: 'station',
    name: 'Yüksek Hızlı Tren',
    shortName: 'YHT Garı',
    price: 1500,
  },
  {
    index: 25,
    kind: 'tax',
    name: 'Gelir Vergisi',
    shortName: 'VERGİ',
    taxAmount: 1000,
  },
  {
    index: 26,
    kind: 'city',
    name: 'Kadıköy',
    shortName: 'Kadıköy',
    group: 'navy',
    color: '#1d4ed8',
    price: 3600,
    houseCost: 2000,
    rents: [400, 1600, 3900, 7600, 11200, 14800],
  },
  {
    index: 27,
    kind: 'city',
    name: 'İstanbul Boğaz',
    shortName: 'Boğaz',
    group: 'navy',
    color: '#1d4ed8',
    price: 4200,
    houseCost: 2000,
    rents: [500, 2000, 4800, 9200, 13400, 17500],
  },
];

export const EMLAK_STARTING_CASH = 15000;
export const EMLAK_PASS_START_BONUS = 2000;
export const EMLAK_JAIL_BAIL = 500;
export const EMLAK_BASE_PARKING_POT = 500;
export const EMLAK_STATION_RENTS = [0, 300, 600, 1200, 2400] as const;

export const EMLAK_PLAYER_COLORS = ['#d97706', '#dc2626', '#059669', '#2563eb'] as const;

export interface EmlakPropertyState {
  ownerSeat: number;
  houses: number; // 0..4 houses, 5 = Otel
  mortgaged: boolean;
}

export interface EmlakPlayerState {
  seat: number;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  bankrupt: boolean;
}

export interface EmlakEventCard {
  deck: 'chance' | 'treasury';
  title: string;
  description: string;
}

export type EmlakVisualEventKind =
  | 'rent'
  | 'buy'
  | 'build'
  | 'sell_house'
  | 'mortgage'
  | 'unmortgage'
  | 'tax'
  | 'pass_start'
  | 'parking_jackpot'
  | 'card_gain'
  | 'card_loss'
  | 'transfer'
  | 'jail'
  | 'bail'
  | 'monopoly'
  | 'bankrupt';

export interface EmlakVisualEvent {
  id: number;
  kind: EmlakVisualEventKind;
  fromSeat?: number;
  toSeat?: number;
  amount?: number;
  tileIndex?: number;
  group?: EmlakColorGroup;
  title: string;
  subtitle?: string;
}

export type EmlakTurnPhase = 'await_roll' | 'await_decision' | 'turn_end' | 'game_over';

export interface EmlakState {
  activeSeats: number[];
  players: Record<number, EmlakPlayerState>;
  properties: Record<number, EmlakPropertyState>;
  currentSeat: number;
  turnPhase: EmlakTurnPhase;
  dice: [number, number] | null;
  rolledDouble: boolean;
  consecutiveDoubles: number;
  freeParkingPot: number;
  pendingTileIndex: number | null;
  lastCard: EmlakEventCard | null;
  log: string[];
  winnerSeat: number | null;
  eventSeq: number;
  recentEvents: EmlakVisualEvent[];
}

interface InternalCard {
  title: string;
  description: string;
  kind: 'cash' | 'tax_pot' | 'move' | 'move_rel' | 'jail' | 'jail_free' | 'collect_all' | 'pay_all';
  amount?: number;
  targetIndex?: number;
  delta?: number;
}

const CHANCE_CARDS: InternalCard[] = [
  {
    title: 'Kapadokya Balon Turu',
    description: 'Turizm yatırımların patladı! +1.500 ₺ kazandın.',
    kind: 'cash',
    amount: 1500,
  },
  {
    title: 'Boğaz Köprüsü HGS İadesi',
    description: 'Fazla kesilen geçiş ücretleri iade edildi: +800 ₺.',
    kind: 'cash',
    amount: 800,
  },
  {
    title: 'Doğu Ekspresi Bileti',
    description: "Doğu Ekspresi'ne git! Başlangıçtan geçersen +2.000 ₺ alırsın.",
    kind: 'move',
    targetIndex: 4,
  },
  {
    title: 'Boğaz Manzarası',
    description: "Doğrudan İstanbul Boğaz'a ilerle!",
    kind: 'move',
    targetIndex: 27,
  },
  {
    title: 'Trafik Cezası',
    description: 'Emniyet şeridi ihlali! 600 ₺ otopark havuzuna öde.',
    kind: 'tax_pot',
    amount: 600,
  },
  {
    title: 'Gaziantep Baklava İkramı',
    description: 'Masadaki herkese fıstıklı baklava ısmarladın (herkese 250 ₺).',
    kind: 'pay_all',
    amount: 250,
  },
  {
    title: 'Ücretsiz Avukat Kartı',
    description: 'Nezaretten ücretsiz çıkış kartı kazandın!',
    kind: 'jail_free',
  },
  {
    title: 'Yol Çalışması',
    description: 'Trafik tıkandı, 3 kare geri git!',
    kind: 'move_rel',
    delta: -3,
  },
  {
    title: 'İzmir Fuarı Temettüsü',
    description: 'Standından iyi kâr ettin: +1.100 ₺.',
    kind: 'cash',
    amount: 1100,
  },
  {
    title: 'Nezarete Sevk',
    description: 'Doğrudan Nezarete git! Başlangıç maaşı alınmaz.',
    kind: 'jail',
  },
];

const TREASURY_CARDS: InternalCard[] = [
  {
    title: 'Belediye İmar İkramiyesi',
    description: 'Arsalarına değer artışı geldi: +1.800 ₺.',
    kind: 'cash',
    amount: 1800,
  },
  {
    title: 'Çay Hasadı Kârı',
    description: 'Rize çay ortaklığından +1.000 ₺ pay aldın.',
    kind: 'cash',
    amount: 1000,
  },
  {
    title: 'Doğum Günü Hediyesi',
    description: 'Masadaki her oyuncu sana 300 ₺ hediye verir!',
    kind: 'collect_all',
    amount: 300,
  },
  {
    title: 'Emlak Bakım Masrafı',
    description: 'Bina tadilatı için 750 ₺ otopark havuzuna öde.',
    kind: 'tax_pot',
    amount: 750,
  },
  {
    title: 'Başlangıca Dön',
    description: 'Başlangıç karesine ilerle ve +2.000 ₺ maaşını al!',
    kind: 'move',
    targetIndex: 0,
  },
  {
    title: 'Ücretsiz Avukat Kartı',
    description: 'Nezaretten ücretsiz çıkış kartı kazandın!',
    kind: 'jail_free',
  },
  {
    title: 'Antalya Yaz Sezonu',
    description: 'Tatil geliri hesabına yattı: +1.400 ₺.',
    kind: 'cash',
    amount: 1400,
  },
  {
    title: 'Noter & Tapu Harcı',
    description: '500 ₺ tapu harcını otopark havuzuna öde.',
    kind: 'tax_pot',
    amount: 500,
  },
];

export function getGroupTileIndices(group: EmlakColorGroup): number[] {
  return EMLAK_BOARD.filter((t) => t.group === group).map((t) => t.index);
}

export function ownsFullColorGroup(
  state: EmlakState,
  seat: number,
  group: EmlakColorGroup
): boolean {
  const indices = getGroupTileIndices(group);
  return indices.every((idx) => {
    const prop = state.properties[idx];
    return prop && prop.ownerSeat === seat && !prop.mortgaged;
  });
}

export function computeTileRent(state: EmlakState, tileIndex: number): number {
  const tile = EMLAK_BOARD[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || !prop || prop.mortgaged) return 0;

  if (tile.kind === 'station') {
    const stationCount = EMLAK_BOARD.filter(
      (t) =>
        t.kind === 'station' &&
        state.properties[t.index]?.ownerSeat === prop.ownerSeat &&
        !state.properties[t.index]?.mortgaged
    ).length;
    return EMLAK_STATION_RENTS[Math.min(4, stationCount)];
  }

  if (tile.kind === 'city' && tile.rents && tile.group) {
    if (prop.houses > 0) {
      return tile.rents[Math.min(5, prop.houses)];
    }
    const base = tile.rents[0];
    return ownsFullColorGroup(state, prop.ownerSeat, tile.group) ? base * 2 : base;
  }

  return 0;
}

export function getPlayerNetWorth(state: EmlakState, seat: number): number {
  const p = state.players[seat];
  if (!p) return 0;
  let total = p.cash;
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerSeat !== seat) continue;
    const tile = EMLAK_BOARD[Number(idxStr)];
    if (!tile || !tile.price) continue;
    total += prop.mortgaged ? Math.floor(tile.price * 0.5) : tile.price;
    if (tile.houseCost && prop.houses > 0) {
      total += prop.houses * tile.houseCost;
    }
  }
  return total;
}

export function canBuildHouseOnTile(state: EmlakState, seat: number, tileIndex: number): boolean {
  const p = state.players[seat];
  const tile = EMLAK_BOARD[tileIndex];
  const prop = state.properties[tileIndex];
  if (!p || p.bankrupt || !tile || tile.kind !== 'city' || !tile.group || !tile.houseCost) {
    return false;
  }
  if (!prop || prop.ownerSeat !== seat || prop.mortgaged || prop.houses >= 5) return false;
  if (p.cash < tile.houseCost) return false;
  if (!ownsFullColorGroup(state, seat, tile.group)) return false;

  // Even-build rule: cannot exceed sibling tile by more than 1 house
  const siblingIndices = getGroupTileIndices(tile.group);
  const minHouses = Math.min(...siblingIndices.map((idx) => state.properties[idx]?.houses ?? 0));
  return prop.houses <= minHouses;
}

export function canSellHouseOnTile(state: EmlakState, seat: number, tileIndex: number): boolean {
  const tile = EMLAK_BOARD[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || tile.kind !== 'city' || !tile.group || !prop || prop.ownerSeat !== seat) {
    return false;
  }
  if (prop.houses <= 0) return false;
  const siblingIndices = getGroupTileIndices(tile.group);
  const maxHouses = Math.max(...siblingIndices.map((idx) => state.properties[idx]?.houses ?? 0));
  return prop.houses >= maxHouses;
}

export function canMortgageTile(state: EmlakState, seat: number, tileIndex: number): boolean {
  const tile = EMLAK_BOARD[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || !prop || prop.ownerSeat !== seat || prop.mortgaged) return false;
  if (tile.kind === 'city' && tile.group) {
    // No houses on any tile in this color group
    const siblingIndices = getGroupTileIndices(tile.group);
    if (siblingIndices.some((idx) => (state.properties[idx]?.houses ?? 0) > 0)) return false;
  }
  return true;
}

export function canUnmortgageTile(state: EmlakState, seat: number, tileIndex: number): boolean {
  const p = state.players[seat];
  const tile = EMLAK_BOARD[tileIndex];
  const prop = state.properties[tileIndex];
  if (!p || !tile || !tile.price || !prop || prop.ownerSeat !== seat || !prop.mortgaged) {
    return false;
  }
  const cost = Math.round(tile.price * 0.55);
  return p.cash >= cost;
}

function hasAnyLiquidatableAssets(state: EmlakState, seat: number): boolean {
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerSeat !== seat) continue;
    if (prop.houses > 0 || !prop.mortgaged) return true;
  }
  return false;
}

export function createInitialEmlakState(activeSeats: number[]): EmlakState {
  const seats = activeSeats.length >= 2 ? [...activeSeats] : [0, 1];
  const players: Record<number, EmlakPlayerState> = {};
  for (const seat of seats) {
    players[seat] = {
      seat,
      cash: EMLAK_STARTING_CASH,
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailFreeCards: 0,
      bankrupt: false,
    };
  }
  return {
    activeSeats: seats,
    players,
    properties: {},
    currentSeat: seats[0],
    turnPhase: 'await_roll',
    dice: null,
    rolledDouble: false,
    consecutiveDoubles: 0,
    freeParkingPot: EMLAK_BASE_PARKING_POT,
    pendingTileIndex: null,
    lastCard: null,
    log: ['Anadolu Emlak başladı! Herkes 15.000 ₺ ile Başlangıç noktasında.'],
    winnerSeat: null,
    eventSeq: 0,
    recentEvents: [],
  };
}

function pushLog(state: EmlakState, msg: string) {
  state.log = [msg, ...state.log].slice(0, 18);
}

function pushEvent(state: EmlakState, ev: Omit<EmlakVisualEvent, 'id'>) {
  state.eventSeq = (state.eventSeq ?? 0) + 1;
  state.recentEvents.push({ ...ev, id: state.eventSeq });
}

function getNextActiveSeat(state: EmlakState, fromSeat: number): number {
  const idx = state.activeSeats.indexOf(fromSeat);
  const len = state.activeSeats.length;
  for (let step = 1; step <= len; step++) {
    const candidate = state.activeSeats[(idx + step) % len];
    if (!state.players[candidate]?.bankrupt) {
      return candidate;
    }
  }
  return fromSeat;
}

function checkWinner(state: EmlakState): boolean {
  const alive = state.activeSeats.filter((s) => !state.players[s]?.bankrupt);
  if (alive.length <= 1) {
    state.winnerSeat = alive[0] ?? state.currentSeat;
    state.turnPhase = 'game_over';
    pushLog(state, `Oyun bitti! ${state.winnerSeat + 1}. Oyuncu Anadolu Emlak şampiyonu oldu!`);
    return true;
  }
  return false;
}

function eliminatePlayer(state: EmlakState, seat: number, seatName: string) {
  const p = state.players[seat];
  if (!p || p.bankrupt) return;
  p.bankrupt = true;
  p.cash = 0;
  // Release all properties back to bank so remaining players can buy them
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerSeat === seat) {
      delete state.properties[Number(idxStr)];
    }
  }
  pushLog(state, `${seatName} iflas etti! Tüm tapuları bankaya devredildi.`);
  pushEvent(state, {
    kind: 'bankrupt',
    fromSeat: seat,
    tileIndex: p.position,
    title: 'İFLAS ETTİ!',
    subtitle: seatName,
  });
  if (!checkWinner(state)) {
    if (state.currentSeat === seat) {
      state.currentSeat = getNextActiveSeat(state, seat);
      state.turnPhase = 'await_roll';
      state.rolledDouble = false;
      state.consecutiveDoubles = 0;
      state.pendingTileIndex = null;
    }
  }
}

function checkAutoBankruptIfNoAssets(state: EmlakState, seat: number, seatName: string): boolean {
  const p = state.players[seat];
  if (!p || p.cash >= 0) return false;
  if (!hasAnyLiquidatableAssets(state, seat)) {
    eliminatePlayer(state, seat, seatName);
    return true;
  }
  return false;
}

function resolveLanding(
  state: EmlakState,
  seat: number,
  seatName: string,
  depth = 0
): void {
  const p = state.players[seat];
  const tile = EMLAK_BOARD[p.position];
  if (!p || !tile) return;

  state.pendingTileIndex = null;

  if (tile.kind === 'start') {
    p.cash += 500;
    pushLog(state, `${seatName} tam Başlangıç karesine geldi! Ekstra +500 ₺ bonus.`);
    pushEvent(state, {
      kind: 'pass_start',
      toSeat: seat,
      amount: 500,
      tileIndex: 0,
      title: 'Başlangıç Bonusu!',
    });
    state.turnPhase = 'turn_end';
    return;
  }

  if (tile.kind === 'jail') {
    pushLog(state, `${seatName} Nezaret önünden ziyaretçi olarak geçti.`);
    state.turnPhase = 'turn_end';
    return;
  }

  if (tile.kind === 'goto_jail') {
    p.position = 7;
    p.inJail = true;
    p.jailTurns = 0;
    state.rolledDouble = false;
    state.consecutiveDoubles = 0;
    pushLog(state, `${seatName} Nezarete gönderildi!`);
    pushEvent(state, {
      kind: 'jail',
      fromSeat: seat,
      tileIndex: 7,
      title: 'Nezarete!',
      subtitle: seatName,
    });
    state.turnPhase = 'turn_end';
    return;
  }

  if (tile.kind === 'parking') {
    const pot = state.freeParkingPot;
    p.cash += pot;
    state.freeParkingPot = EMLAK_BASE_PARKING_POT;
    pushLog(state, `${seatName} Ücretsiz Otopark ikramiyesini kaptı: +${pot.toLocaleString('tr-TR')} ₺!`);
    pushEvent(state, {
      kind: 'parking_jackpot',
      toSeat: seat,
      amount: pot,
      tileIndex: 14,
      title: 'Otopark İkramiyesi!',
      subtitle: seatName,
    });
    state.turnPhase = 'turn_end';
    return;
  }

  if (tile.kind === 'tax') {
    const amt = tile.taxAmount ?? 1000;
    p.cash -= amt;
    state.freeParkingPot += amt;
    pushLog(state, `${seatName}, ${tile.name} olarak ${amt.toLocaleString('tr-TR')} ₺ ödedi.`);
    pushEvent(state, {
      kind: 'tax',
      fromSeat: seat,
      amount: amt,
      tileIndex: tile.index,
      title: tile.name,
      subtitle: 'Otopark Havuzuna',
    });
    if (!checkAutoBankruptIfNoAssets(state, seat, seatName)) {
      state.turnPhase = 'turn_end';
    }
    return;
  }

  if ((tile.kind === 'chance' || tile.kind === 'treasury') && depth < 2) {
    const deck = tile.kind === 'chance' ? CHANCE_CARDS : TREASURY_CARDS;
    const card = deck[Math.floor(Math.random() * deck.length)];
    state.lastCard = {
      deck: tile.kind,
      title: card.title,
      description: card.description,
    };
    pushLog(state, `${seatName} (${tile.shortName}): ${card.title} — ${card.description}`);

    if (card.kind === 'cash' && card.amount) {
      p.cash += card.amount;
      pushEvent(state, {
        kind: card.amount >= 0 ? 'card_gain' : 'card_loss',
        toSeat: card.amount >= 0 ? seat : undefined,
        fromSeat: card.amount < 0 ? seat : undefined,
        amount: Math.abs(card.amount),
        tileIndex: tile.index,
        title: card.title,
      });
      state.turnPhase = 'turn_end';
      return;
    }
    if (card.kind === 'tax_pot' && card.amount) {
      p.cash -= card.amount;
      state.freeParkingPot += card.amount;
      pushEvent(state, {
        kind: 'tax',
        fromSeat: seat,
        amount: card.amount,
        tileIndex: tile.index,
        title: card.title,
        subtitle: 'Otopark Havuzuna',
      });
      if (!checkAutoBankruptIfNoAssets(state, seat, seatName)) {
        state.turnPhase = 'turn_end';
      }
      return;
    }
    if (card.kind === 'jail_free') {
      p.jailFreeCards += 1;
      pushEvent(state, {
        kind: 'card_gain',
        toSeat: seat,
        tileIndex: tile.index,
        title: 'Avukat Kartı!',
      });
      state.turnPhase = 'turn_end';
      return;
    }
    if (card.kind === 'jail') {
      p.position = 7;
      p.inJail = true;
      p.jailTurns = 0;
      state.rolledDouble = false;
      state.consecutiveDoubles = 0;
      pushEvent(state, {
        kind: 'jail',
        fromSeat: seat,
        tileIndex: 7,
        title: 'Nezarete!',
        subtitle: card.title,
      });
      state.turnPhase = 'turn_end';
      return;
    }
    if (card.kind === 'collect_all' && card.amount) {
      let totalCollected = 0;
      for (const otherSeat of state.activeSeats) {
        if (otherSeat === seat) continue;
        const op = state.players[otherSeat];
        if (!op || op.bankrupt) continue;
        const transfer = Math.min(Math.max(0, op.cash), card.amount);
        op.cash -= transfer;
        p.cash += transfer;
        totalCollected += transfer;
        if (transfer > 0) {
          pushEvent(state, {
            kind: 'transfer',
            fromSeat: otherSeat,
            toSeat: seat,
            amount: transfer,
            tileIndex: tile.index,
            title: card.title,
          });
        }
      }
      if (totalCollected === 0) {
        pushEvent(state, {
          kind: 'card_gain',
          toSeat: seat,
          tileIndex: tile.index,
          title: card.title,
        });
      }
      state.turnPhase = 'turn_end';
      return;
    }
    if (card.kind === 'pay_all' && card.amount) {
      let totalPaid = 0;
      for (const otherSeat of state.activeSeats) {
        if (otherSeat === seat) continue;
        const op = state.players[otherSeat];
        if (!op || op.bankrupt) continue;
        op.cash += card.amount;
        totalPaid += card.amount;
        pushEvent(state, {
          kind: 'transfer',
          fromSeat: seat,
          toSeat: otherSeat,
          amount: card.amount,
          tileIndex: tile.index,
          title: card.title,
        });
      }
      p.cash -= totalPaid;
      if (!checkAutoBankruptIfNoAssets(state, seat, seatName)) {
        state.turnPhase = 'turn_end';
      }
      return;
    }
    if (card.kind === 'move' && typeof card.targetIndex === 'number') {
      const target = card.targetIndex;
      if (target < p.position || target === 0) {
        p.cash += EMLAK_PASS_START_BONUS;
        pushLog(state, `${seatName} Başlangıçtan geçti (+${EMLAK_PASS_START_BONUS.toLocaleString('tr-TR')} ₺).`);
        pushEvent(state, {
          kind: 'pass_start',
          toSeat: seat,
          amount: EMLAK_PASS_START_BONUS,
          tileIndex: 0,
          title: 'Başlangıç Maaşı!',
        });
      }
      p.position = target;
      resolveLanding(state, seat, seatName, depth + 1);
      return;
    }
    if (card.kind === 'move_rel' && typeof card.delta === 'number') {
      p.position = (p.position + card.delta + EMLAK_BOARD.length) % EMLAK_BOARD.length;
      resolveLanding(state, seat, seatName, depth + 1);
      return;
    }
    state.turnPhase = 'turn_end';
    return;
  }

  if (tile.kind === 'city' || tile.kind === 'station') {
    const prop = state.properties[tile.index];
    if (!prop) {
      state.pendingTileIndex = tile.index;
      state.turnPhase = 'await_decision';
      pushLog(
        state,
        `${seatName}, ${tile.name} karesine geldi (${(tile.price ?? 0).toLocaleString('tr-TR')} ₺).`
      );
      return;
    }

    if (prop.ownerSeat === seat) {
      pushLog(state, `${seatName} kendi mülkü ${tile.name} üzerinde dinleniyor.`);
      state.turnPhase = 'turn_end';
      return;
    }

    if (prop.mortgaged) {
      pushLog(state, `${tile.name} ipotekli olduğu için kira ödenmedi.`);
      state.turnPhase = 'turn_end';
      return;
    }

    const rent = computeTileRent(state, tile.index);
    const owner = state.players[prop.ownerSeat];
    p.cash -= rent;
    if (owner && !owner.bankrupt) {
      owner.cash += rent;
    }
    pushLog(
      state,
      `${seatName}, ${tile.name} kirası olarak ${rent.toLocaleString('tr-TR')} ₺ ödedi.`
    );
    pushEvent(state, {
      kind: 'rent',
      fromSeat: seat,
      toSeat: prop.ownerSeat,
      amount: rent,
      tileIndex: tile.index,
      title: `${tile.name} Kirası`,
      subtitle:
        prop.houses === 5
          ? 'Otel Kirası'
          : prop.houses > 0
          ? `${prop.houses} Ev Kirası`
          : tile.kind === 'station'
          ? 'Ulaşım Kirası'
          : 'Arsa Kirası',
    });
    if (!checkAutoBankruptIfNoAssets(state, seat, seatName)) {
      state.turnPhase = 'turn_end';
    }
    return;
  }

  state.turnPhase = 'turn_end';
}

export function applyEmlakAction(
  prevState: EmlakState,
  actorSeat: number,
  action: Record<string, unknown>,
  seatNames: (string | null)[]
): { ok: boolean; state: EmlakState; error?: string } {
  if (prevState.turnPhase === 'game_over') {
    return { ok: false, state: prevState, error: 'Oyun sona erdi.' };
  }
  if (actorSeat !== prevState.currentSeat) {
    return { ok: false, state: prevState, error: 'Şu an sıra sende değil.' };
  }

  // Deep clone mutable state cleanly
  const state: EmlakState = {
    ...prevState,
    players: Object.fromEntries(
      Object.entries(prevState.players).map(([k, v]) => [Number(k), { ...v }])
    ),
    properties: Object.fromEntries(
      Object.entries(prevState.properties).map(([k, v]) => [Number(k), { ...v }])
    ),
    log: [...prevState.log],
    eventSeq: prevState.eventSeq ?? 0,
    recentEvents: [],
  };

  const p = state.players[actorSeat];
  if (!p || p.bankrupt) {
    return { ok: false, state: prevState };
  }
  const seatName = seatNames[actorSeat] ?? `${actorSeat + 1}. Oyuncu`;
  const kind = String(action.kind ?? '');

  if (kind === 'pay_jail') {
    if (state.turnPhase !== 'await_roll' || !p.inJail) {
      return { ok: false, state: prevState };
    }
    if (p.cash < EMLAK_JAIL_BAIL) {
      return { ok: false, state: prevState, error: 'Kefalet için yeterli nakit yok.' };
    }
    p.cash -= EMLAK_JAIL_BAIL;
    state.freeParkingPot += EMLAK_JAIL_BAIL;
    p.inJail = false;
    p.jailTurns = 0;
    pushLog(state, `${seatName} 500 ₺ kefalet ödeyerek Nezaretten çıktı!`);
    pushEvent(state, {
      kind: 'bail',
      fromSeat: actorSeat,
      amount: EMLAK_JAIL_BAIL,
      tileIndex: 7,
      title: 'Kefalet Ödendi',
      subtitle: 'Otopark Havuzuna',
    });
    return { ok: true, state };
  }

  if (kind === 'use_jail_card') {
    if (state.turnPhase !== 'await_roll' || !p.inJail || p.jailFreeCards <= 0) {
      return { ok: false, state: prevState };
    }
    p.jailFreeCards -= 1;
    p.inJail = false;
    p.jailTurns = 0;
    pushLog(state, `${seatName} Avukat Kartını kullanarak Nezaretten çıktı!`);
    pushEvent(state, {
      kind: 'card_gain',
      toSeat: actorSeat,
      tileIndex: 7,
      title: 'Serbest Kaldı!',
    });
    return { ok: true, state };
  }

  if (kind === 'roll') {
    if (state.turnPhase !== 'await_roll') {
      return { ok: false, state: prevState };
    }
    if (p.cash < 0) {
      return {
        ok: false,
        state: prevState,
        error: 'Önce borcunu kapatmalısın (ipotek/ev sat veya iflas et).',
      };
    }

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const total = d1 + d2;
    const isDouble = d1 === d2;
    state.dice = [d1, d2];
    state.lastCard = null;

    if (p.inJail) {
      if (isDouble) {
        p.inJail = false;
        p.jailTurns = 0;
        state.rolledDouble = false; // Standard rule: double out of jail doesn't grant extra roll
        pushLog(state, `${seatName} çift (${d1}-${d2}) attı ve Nezaretten kurtuldu!`);
      } else {
        p.jailTurns += 1;
        if (p.jailTurns >= 3) {
          p.inJail = false;
          p.jailTurns = 0;
          p.cash -= EMLAK_JAIL_BAIL;
          state.freeParkingPot += EMLAK_JAIL_BAIL;
          pushLog(state, `${seatName} 3. elde kefalet (500 ₺) ödeyip çıktı (${d1}-${d2}).`);
          pushEvent(state, {
            kind: 'bail',
            fromSeat: actorSeat,
            amount: EMLAK_JAIL_BAIL,
            tileIndex: 7,
            title: 'Kefalet Ödendi',
            subtitle: 'Otopark Havuzuna',
          });
          if (checkAutoBankruptIfNoAssets(state, actorSeat, seatName)) {
            return { ok: true, state };
          }
        } else {
          pushLog(state, `${seatName} (${d1}-${d2}) attı, Nezarette bekliyor (${p.jailTurns}/3).`);
          state.rolledDouble = false;
          state.turnPhase = 'turn_end';
          return { ok: true, state };
        }
      }
    } else {
      if (isDouble) {
        state.consecutiveDoubles += 1;
        if (state.consecutiveDoubles >= 3) {
          p.position = 7;
          p.inJail = true;
          p.jailTurns = 0;
          state.rolledDouble = false;
          state.consecutiveDoubles = 0;
          pushLog(state, `${seatName} üst üste 3 kez çift attı ve Nezarete gitti!`);
          pushEvent(state, {
            kind: 'jail',
            fromSeat: actorSeat,
            tileIndex: 7,
            title: '3× Çift · Nezaret!',
          });
          state.turnPhase = 'turn_end';
          return { ok: true, state };
        }
        state.rolledDouble = true;
      } else {
        state.rolledDouble = false;
        state.consecutiveDoubles = 0;
      }
    }

    const prevPos = p.position;
    const nextPos = (prevPos + total) % EMLAK_BOARD.length;
    if (prevPos + total >= EMLAK_BOARD.length) {
      p.cash += EMLAK_PASS_START_BONUS;
      pushLog(
        state,
        `${seatName} Başlangıçtan geçti (+${EMLAK_PASS_START_BONUS.toLocaleString('tr-TR')} ₺).`
      );
      pushEvent(state, {
        kind: 'pass_start',
        toSeat: actorSeat,
        amount: EMLAK_PASS_START_BONUS,
        tileIndex: 0,
        title: 'Başlangıç Maaşı!',
      });
    }
    p.position = nextPos;
    resolveLanding(state, actorSeat, seatName);
    return { ok: true, state };
  }

  if (kind === 'buy') {
    if (state.turnPhase !== 'await_decision' || state.pendingTileIndex === null) {
      return { ok: false, state: prevState };
    }
    const tile = EMLAK_BOARD[state.pendingTileIndex];
    if (!tile || !tile.price || state.properties[tile.index]) {
      return { ok: false, state: prevState };
    }
    if (p.cash < tile.price) {
      return { ok: false, state: prevState, error: 'Bu tapuyu almak için yeterli nakit yok.' };
    }
    p.cash -= tile.price;
    state.properties[tile.index] = {
      ownerSeat: actorSeat,
      houses: 0,
      mortgaged: false,
    };
    state.pendingTileIndex = null;
    state.turnPhase = 'turn_end';
    pushLog(
      state,
      `${seatName}, ${tile.name} tapusunu ${tile.price.toLocaleString('tr-TR')} ₺ karşılığında satın aldı!`
    );
    pushEvent(state, {
      kind: 'buy',
      fromSeat: actorSeat,
      amount: tile.price,
      tileIndex: tile.index,
      title: 'Tapu Alındı!',
      subtitle: tile.name,
    });
    if (tile.kind === 'city' && tile.group && ownsFullColorGroup(state, actorSeat, tile.group)) {
      const grpLabel = EMLAK_GROUP_COLORS[tile.group].label;
      pushLog(
        state,
        `${seatName}, ${grpLabel} grubunda TEKEL tamamladı! (2× Kira & Ev İnşaatı Açıldı)`
      );
      pushEvent(state, {
        kind: 'monopoly',
        toSeat: actorSeat,
        tileIndex: tile.index,
        group: tile.group,
        title: `${grpLabel} Tekeli!`,
        subtitle: '2× Kira & Ev İnşaatı Açıldı',
      });
    }
    return { ok: true, state };
  }

  if (kind === 'skip_buy') {
    if (state.turnPhase !== 'await_decision' || state.pendingTileIndex === null) {
      return { ok: false, state: prevState };
    }
    const tile = EMLAK_BOARD[state.pendingTileIndex];
    state.pendingTileIndex = null;
    state.turnPhase = 'turn_end';
    if (tile) {
      pushLog(state, `${seatName}, ${tile.name} tapusunu almadan geçti.`);
    }
    return { ok: true, state };
  }

  if (kind === 'build_house') {
    const tileIndex = Number(action.tileIndex);
    if (!canBuildHouseOnTile(state, actorSeat, tileIndex)) {
      return { ok: false, state: prevState, error: 'Bu şehre şu an inşaat yapılamıyor.' };
    }
    const tile = EMLAK_BOARD[tileIndex];
    const prop = state.properties[tileIndex];
    p.cash -= tile.houseCost!;
    prop.houses += 1;
    const label = prop.houses === 5 ? 'Otel' : `${prop.houses}. Ev`;
    pushLog(state, `${seatName}, ${tile.name} şehrine ${label} inşa etti!`);
    pushEvent(state, {
      kind: 'build',
      fromSeat: actorSeat,
      amount: tile.houseCost!,
      tileIndex: tile.index,
      title: prop.houses === 5 ? 'OTEL İNŞA EDİLDİ!' : `${prop.houses}. Ev Yapıldı!`,
      subtitle: tile.name,
    });
    return { ok: true, state };
  }

  if (kind === 'sell_house') {
    const tileIndex = Number(action.tileIndex);
    if (!canSellHouseOnTile(state, actorSeat, tileIndex)) {
      return { ok: false, state: prevState };
    }
    const tile = EMLAK_BOARD[tileIndex];
    const prop = state.properties[tileIndex];
    const refund = Math.floor((tile.houseCost ?? 0) * 0.5);
    prop.houses -= 1;
    p.cash += refund;
    pushLog(
      state,
      `${seatName}, ${tile.name} şehrindeki yapıyı satarak +${refund.toLocaleString('tr-TR')} ₺ aldı.`
    );
    pushEvent(state, {
      kind: 'sell_house',
      toSeat: actorSeat,
      amount: refund,
      tileIndex: tile.index,
      title: 'Yapı Satıldı',
      subtitle: tile.name,
    });
    return { ok: true, state };
  }

  if (kind === 'mortgage') {
    const tileIndex = Number(action.tileIndex);
    if (!canMortgageTile(state, actorSeat, tileIndex)) {
      return { ok: false, state: prevState, error: 'Önce bu renk grubundaki evleri satmalısın.' };
    }
    const tile = EMLAK_BOARD[tileIndex];
    const prop = state.properties[tileIndex];
    const gain = Math.floor((tile.price ?? 0) * 0.5);
    prop.mortgaged = true;
    p.cash += gain;
    pushLog(
      state,
      `${seatName}, ${tile.name} tapusunu ipotek etti (+${gain.toLocaleString('tr-TR')} ₺).`
    );
    pushEvent(state, {
      kind: 'mortgage',
      toSeat: actorSeat,
      amount: gain,
      tileIndex: tile.index,
      title: 'İpotek Edildi',
      subtitle: tile.name,
    });
    return { ok: true, state };
  }

  if (kind === 'unmortgage') {
    const tileIndex = Number(action.tileIndex);
    if (!canUnmortgageTile(state, actorSeat, tileIndex)) {
      return { ok: false, state: prevState, error: 'İpoteği kaldırmak için yeterli nakit yok.' };
    }
    const tile = EMLAK_BOARD[tileIndex];
    const prop = state.properties[tileIndex];
    const cost = Math.round((tile.price ?? 0) * 0.55);
    p.cash -= cost;
    prop.mortgaged = false;
    pushLog(
      state,
      `${seatName}, ${tile.name} ipoteğini kaldırdı (-${cost.toLocaleString('tr-TR')} ₺).`
    );
    pushEvent(state, {
      kind: 'unmortgage',
      fromSeat: actorSeat,
      amount: cost,
      tileIndex: tile.index,
      title: 'İpotek Kaldırıldı',
      subtitle: tile.name,
    });
    return { ok: true, state };
  }

  if (kind === 'declare_bankrupt') {
    eliminatePlayer(state, actorSeat, seatName);
    return { ok: true, state };
  }

  if (kind === 'end_turn') {
    if (state.turnPhase !== 'turn_end') {
      return { ok: false, state: prevState };
    }
    if (p.cash < 0) {
      return {
        ok: false,
        state: prevState,
        error: 'Eksi bakiyeyle sırayı bitiremezsin. Ev sat, ipotek et veya iflas et.',
      };
    }

    if (state.rolledDouble && !p.inJail) {
      state.rolledDouble = false;
      state.turnPhase = 'await_roll';
      pushLog(state, `${seatName} çift attığı için bir kez daha zar atıyor!`);
      return { ok: true, state };
    }

    state.rolledDouble = false;
    state.consecutiveDoubles = 0;
    state.currentSeat = getNextActiveSeat(state, actorSeat);
    state.turnPhase = 'await_roll';
    return { ok: true, state };
  }

  return { ok: false, state: prevState };
}
