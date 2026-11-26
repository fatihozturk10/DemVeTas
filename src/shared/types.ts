export type GameType =
  | 'chess'
  | 'tavla'
  | 'okey101'
  | 'mangala'
  | 'reversi'
  | 'cards'
  | 'pictionary';

export type PictionaryCategory = 'all' | 'daily' | 'animals' | 'food' | 'places';

export const PICTIONARY_CATEGORY_LABELS: Record<PictionaryCategory, string> = {
  all: 'Karışık',
  daily: 'Eşya & Günlük',
  animals: 'Hayvanlar',
  food: 'Yiyecek & İçecek',
  places: 'Mekân & Doğa',
};

export interface PictionaryOptions {
  roundsPerPlayer: 1 | 2 | 3;
  drawSeconds: 60 | 75 | 90;
  category: PictionaryCategory;
}

export const DEFAULT_PICTIONARY_OPTIONS: PictionaryOptions = {
  roundsPerPlayer: 2,
  drawSeconds: 75,
  category: 'all',
};

export type CardGameType = 'pisti' | 'dost_kazigi'; // Future: | 'poker' | 'batak' | 'papaz_kacti'

export const CARD_GAME_LABELS: Record<CardGameType, string> = {
  pisti: 'Pişti',
  dost_kazigi: 'Dost Kazığı',
};

export interface PistiOptions {
  targetScore: 51 | 101 | 151;
  paired: boolean; // 4 kişide Eşli (2v2)
}

export const DEFAULT_PISTI_OPTIONS: PistiOptions = {
  targetScore: 51,
  paired: false,
};

export interface DostKazigiOptions {
  totalRounds: 3 | 5 | 7;
}

export const DEFAULT_DOST_KAZIGI_OPTIONS: DostKazigiOptions = {
  totalRounds: 3,
};

export interface Okey101Options {
  paired: boolean; // Eşli (2v2)
  katlamali: boolean; // Katlamalı açma
  eseKatlamasiz: boolean; // Eşli + Katlamalıda eşe katlamasız
  yandanAlmaCezali: boolean; // Yandan alma cezalı (Seri 10x, Çift 20x)
  islekAtmaCezali: boolean; // İşlek taş atma cezalı (+101)
  okeyAtmaCarpani: boolean; // Okey atarak / elden bitme 2x
}

export const DEFAULT_OKEY101_OPTIONS: Okey101Options = {
  paired: false,
  katlamali: false,
  eseKatlamasiz: true,
  yandanAlmaCezali: true,
  islekAtmaCezali: true,
  okeyAtmaCarpani: true,
};

export type DrinkType = 'none' | 'tea' | 'coffee';

export type AvatarAccessory = 'none' | 'glasses' | 'sunglasses' | 'beanie' | 'cap' | 'scarf';
export type AvatarFacialHair = 'none' | 'mustache' | 'beard';

export interface AvatarConfig {
  jacketColor: string;
  skinTone: string;
  hairColor: string;
  hairStyle: number; // 0: kısa, 1: dalgalı, 2: topuz, 3: kıvırcık, 4: uzun, 5: yok
  facialHair: AvatarFacialHair;
  accessory: AvatarAccessory;
}

export interface CafePlayer {
  id: string;
  name: string;
  x: number;
  y: number;
  facing: number; // radians
  moving: boolean;
  avatar: AvatarConfig;
  drink: DrinkType;
  seatedTableId: string | null;
  seatIndex: number | null;
  chatText: string | null;
  chatAt: number;
}

export interface SeatDef {
  index: number;
  dx: number;
  dy: number;
  facing: number; // direction character faces while seated
  label: string;
}

export interface CafeTableDef {
  id: string;
  name: string;
  subtitle: string;
  gameType: GameType;
  x: number;
  y: number;
  width: number;
  height: number;
  minPlayers: number;
  maxPlayers: number;
  seats: SeatDef[];
}

export interface ObstacleRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TableSession {
  tableId: string;
  gameType: GameType;
  seats: (string | null)[];
  readyPlayerIds: string[];
  status: 'open' | 'playing' | 'finished';
  practiceMode: boolean;
  okeyOptions?: Okey101Options;
  cardGame?: CardGameType;
  pistiOptions?: PistiOptions;
  dostKazigiOptions?: DostKazigiOptions;
  pictionaryOptions?: PictionaryOptions;
  state: unknown | null;
}

export interface RoomSnapshot {
  roomCode: string;
  players: CafePlayer[];
  tables: Record<string, TableSession>;
}

// Logical cafe world dimensions
export const WORLD_WIDTH = 1360;
export const WORLD_HEIGHT = 900;

export const TEA_BAR_RECT: ObstacleRect = {
  x: 110,
  y: 92,
  w: 320,
  h: 92,
};

export const TEA_BAR_INTERACT_POINT = {
  x: 270,
  y: 224,
  radius: 105,
};

export const CAFE_TABLES: CafeTableDef[] = [
  {
    id: 'table-chess-1',
    name: 'Satranç Masası',
    subtitle: '2 Kişilik · Klasik',
    gameType: 'chess',
    x: 280,
    y: 440,
    width: 146,
    height: 112,
    minPlayers: 2,
    maxPlayers: 2,
    seats: [
      { index: 0, dx: 0, dy: 76, facing: -Math.PI / 2, label: 'Beyaz' },
      { index: 1, dx: 0, dy: -76, facing: Math.PI / 2, label: 'Siyah' },
    ],
  },
  {
    id: 'table-tavla-1',
    name: 'Tavla Masası',
    subtitle: '2 Kişilik · Sedef İşleme',
    gameType: 'tavla',
    x: 280,
    y: 710,
    width: 158,
    height: 112,
    minPlayers: 2,
    maxPlayers: 2,
    seats: [
      { index: 0, dx: 0, dy: 76, facing: -Math.PI / 2, label: 'Beyaz Pul' },
      { index: 1, dx: 0, dy: -76, facing: Math.PI / 2, label: 'Koyu Pul' },
    ],
  },
  {
    id: 'table-okey-1',
    name: 'Okey 101 Masası',
    subtitle: '2–4 Kişilik · Çuha Masa',
    gameType: 'okey101',
    x: 710,
    y: 395,
    width: 184,
    height: 184,
    minPlayers: 2,
    maxPlayers: 4,
    seats: [
      { index: 0, dx: 0, dy: 114, facing: -Math.PI / 2, label: 'Güney' },
      { index: 1, dx: 114, dy: 0, facing: Math.PI, label: 'Doğu' },
      { index: 2, dx: 0, dy: -114, facing: Math.PI / 2, label: 'Kuzey' },
      { index: 3, dx: -114, dy: 0, facing: 0, label: 'Batı' },
    ],
  },
  {
    id: 'table-cards-1',
    name: 'Kart Masası',
    subtitle: '2–4 Kişilik · Pişti & Dost Kazığı',
    gameType: 'cards',
    x: 710,
    y: 695,
    width: 178,
    height: 116,
    minPlayers: 2,
    maxPlayers: 4,
    seats: [
      { index: 0, dx: 0, dy: 78, facing: -Math.PI / 2, label: 'Güney' },
      { index: 1, dx: 112, dy: 0, facing: Math.PI, label: 'Doğu' },
      { index: 2, dx: 0, dy: -78, facing: Math.PI / 2, label: 'Kuzey' },
      { index: 3, dx: -112, dy: 0, facing: 0, label: 'Batı' },
    ],
  },
  {
    id: 'table-pictionary-1',
    name: 'Çiz & Bil Masası',
    subtitle: '2–6 Kişilik · Resim Çiz & Tahmin Et',
    gameType: 'pictionary',
    x: 1085,
    y: 200,
    width: 184,
    height: 104,
    minPlayers: 2,
    maxPlayers: 6,
    seats: [
      { index: 0, dx: -44, dy: 72, facing: -Math.PI / 2, label: '1. Koltuk' },
      { index: 1, dx: 44, dy: 72, facing: -Math.PI / 2, label: '2. Koltuk' },
      { index: 2, dx: 118, dy: 0, facing: Math.PI, label: '3. Koltuk' },
      { index: 3, dx: 44, dy: -72, facing: Math.PI / 2, label: '4. Koltuk' },
      { index: 4, dx: -44, dy: -72, facing: Math.PI / 2, label: '5. Koltuk' },
      { index: 5, dx: -118, dy: 0, facing: 0, label: '6. Koltuk' },
    ],
  },
  {
    id: 'table-mangala-1',
    name: 'Mangala Masası',
    subtitle: '2 Kişilik · Ceviz Oyma',
    gameType: 'mangala',
    x: 1095,
    y: 460,
    width: 164,
    height: 108,
    minPlayers: 2,
    maxPlayers: 2,
    seats: [
      { index: 0, dx: 0, dy: 74, facing: -Math.PI / 2, label: '1. Oyuncu' },
      { index: 1, dx: 0, dy: -74, facing: Math.PI / 2, label: '2. Oyuncu' },
    ],
  },
  {
    id: 'table-reversi-1',
    name: 'Reversi Masası',
    subtitle: '2 Kişilik · Zümrüt Çuha',
    gameType: 'reversi',
    x: 1095,
    y: 725,
    width: 152,
    height: 112,
    minPlayers: 2,
    maxPlayers: 2,
    seats: [
      { index: 0, dx: 0, dy: 76, facing: -Math.PI / 2, label: 'Siyah Taş' },
      { index: 1, dx: 0, dy: -76, facing: Math.PI / 2, label: 'Beyaz Taş' },
    ],
  },
];

export const CAFE_OBSTACLES: ObstacleRect[] = [
  // Top wall & windows
  { x: 0, y: 0, w: WORLD_WIDTH, h: 90 },
  // Bottom wall
  { x: 0, y: WORLD_HEIGHT - 36, w: WORLD_WIDTH, h: 36 },
  // Left wall
  { x: 0, y: 0, w: 36, h: WORLD_HEIGHT },
  // Right wall
  { x: WORLD_WIDTH - 36, y: 0, w: 36, h: WORLD_HEIGHT },
  // Tea bar counter
  TEA_BAR_RECT,
  // Bookshelf along top-center
  { x: 520, y: 86, w: 220, h: 42 },
  // Potted plants
  { x: 46, y: 102, w: 48, h: 48 },
  { x: 1264, y: 102, w: 48, h: 48 },
  { x: 46, y: 800, w: 48, h: 48 },
  { x: 1264, y: 800, w: 48, h: 48 },
  // Table footprints
  ...CAFE_TABLES.map((t) => ({
    x: t.x - t.width / 2,
    y: t.y - t.height / 2,
    w: t.width,
    h: t.height,
  })),
];

export const GAME_LABELS: Record<GameType, string> = {
  chess: 'Satranç',
  tavla: 'Tavla',
  okey101: 'Okey 101',
  mangala: 'Mangala',
  reversi: 'Reversi',
  cards: 'Kart Oyunları',
  pictionary: 'Çiz & Bil',
};

export const JACKET_COLORS = [
  '#b45309', // Amber suede
  '#15803d', // Pine emerald
  '#991b1b', // Crimson velvet
  '#1d4ed8', // Cobalt wool
  '#6d28d9', // Plum cardigan
  '#0f766e', // Aegean teal
  '#374151', // Charcoal coat
  '#be185d', // Berry knit
];

export const SKIN_TONES = ['#f6d5b8', '#eac09b', '#d49e72', '#a87148', '#73482b'];
export const HAIR_COLORS = ['#1c1613', '#4b2e1d', '#8c5a2b', '#c68d3f', '#8b2f24', '#d1d5db'];

export const QUICK_CHAT_PHRASES = [
  'Selamlar!',
  'Çaylar benden!',
  'Masaya buyur!',
  'Zar tutma!',
  'Şah çektim!',
  'Eline sağlık!',
  '101 açıyorum!',
  'Hadi bir el daha!',
];

// Client -> Server WebSocket Messages
export type ClientMessage =
  | {
      type: 'room:create';
      name: string;
      avatar: AvatarConfig;
    }
  | {
      type: 'room:join';
      roomCode: string;
      name: string;
      avatar: AvatarConfig;
    }
  | {
      type: 'player:move';
      x: number;
      y: number;
      facing: number;
      moving: boolean;
    }
  | {
      type: 'player:chat';
      text: string;
    }
  | {
      type: 'player:drink';
      drink: DrinkType;
    }
  | {
      type: 'table:sit';
      tableId: string;
      seatIndex?: number;
    }
  | {
      type: 'table:leave';
    }
  | {
      type: 'table:ready';
    }
  | {
      type: 'table:start_practice';
    }
  | {
      type: 'table:action';
      action: Record<string, unknown>;
    }
  | {
      type: 'table:update_options';
      options?: Partial<Okey101Options>;
      cardGame?: CardGameType;
      pistiOptions?: Partial<PistiOptions>;
      dostKazigiOptions?: Partial<DostKazigiOptions>;
      pictionaryOptions?: Partial<PictionaryOptions>;
    }
  | {
      type: 'table:rematch';
    }
  | {
      type: 'table:return_lobby';
    };

// Server -> Client WebSocket Messages
export type ServerMessage =
  | {
      type: 'room:joined';
      playerId: string;
      snapshot: RoomSnapshot;
    }
  | {
      type: 'room:error';
      message: string;
    }
  | {
      type: 'player:joined';
      player: CafePlayer;
    }
  | {
      type: 'player:left';
      playerId: string;
    }
  | {
      type: 'player:moved';
      playerId: string;
      x: number;
      y: number;
      facing: number;
      moving: boolean;
    }
  | {
      type: 'player:updated';
      player: CafePlayer;
    }
  | {
      type: 'table:updated';
      table: TableSession;
    }
  | {
      type: 'toast';
      message: string;
    };
