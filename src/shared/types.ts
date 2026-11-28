export type GameType =
  | 'chess'
  | 'tavla'
  | 'okey101'
  | 'mangala'
  | 'reversi'
  | 'cards'
  | 'pictionary'
  | 'dice';

export type BoardGameType = 'chess' | 'turkish_checkers' | 'battleship';

export const BOARD_GAME_LABELS: Record<BoardGameType, string> = {
  chess: 'Satranç',
  turkish_checkers: 'Türk Daması',
  battleship: 'Amiral Battı',
};

export interface BattleshipOptions {
  extraTurnOnHit: boolean; // İsabet edince tekrar atış hakkı
  noTouch: boolean; // Gemiler birbirine köşeden/kenardan değemesin
}

export const DEFAULT_BATTLESHIP_OPTIONS: BattleshipOptions = {
  extraTurnOnHit: true,
  noTouch: false,
};

export type PictionaryCategory = 'all' | 'daily' | 'animals' | 'food' | 'places';

export const PICTIONARY_CATEGORY_LABELS: Record<PictionaryCategory, string> = {
  all: 'Karışık',
  daily: 'Eşya & Günlük',
  animals: 'Hayvanlar',
  food: 'Yiyecek & İçecek',
  places: 'Mekân & Doğa',
};

export type DrawingGameType =
  | 'pictionary'
  | 'fake_artist'
  | 'telephone'
  | 'exquisite_corpse'
  | 'scribble_art';

export const DRAWING_GAME_LABELS: Record<DrawingGameType, string> = {
  pictionary: 'Çiz & Bil',
  fake_artist: 'Sahte Ressam',
  telephone: 'Kulaktan Kulağa',
  exquisite_corpse: 'Karakter Tamamla',
  scribble_art: 'Karalamadan Sanat',
};

export interface PictionaryOptions {
  roundsPerPlayer: 1 | 2 | 3;
  drawSeconds: 60 | 75 | 90;
  category: PictionaryCategory;
  invisibleInk: boolean;
}

export const DEFAULT_PICTIONARY_OPTIONS: PictionaryOptions = {
  roundsPerPlayer: 2,
  drawSeconds: 75,
  category: 'all',
  invisibleInk: false,
};

export interface FakeArtistOptions {
  totalRounds: 1 | 3 | 5;
  strokesPerPlayer: 2 | 3;
  strokeSeconds: 20 | 30 | 45;
  category: PictionaryCategory;
}

export const DEFAULT_FAKE_ARTIST_OPTIONS: FakeArtistOptions = {
  totalRounds: 3,
  strokesPerPlayer: 2,
  strokeSeconds: 30,
  category: 'all',
};

export interface TelephoneOptions {
  drawSeconds: 45 | 60 | 90;
  writeSeconds: 30 | 45;
  invisibleInk: boolean;
}

export const DEFAULT_TELEPHONE_OPTIONS: TelephoneOptions = {
  drawSeconds: 60,
  writeSeconds: 30,
  invisibleInk: false,
};

export interface ExquisiteCorpseOptions {
  drawSeconds: 45 | 60 | 90;
  themeMode: 'free' | 'themed';
  invisibleInk: boolean;
}

export const DEFAULT_EXQUISITE_CORPSE_OPTIONS: ExquisiteCorpseOptions = {
  drawSeconds: 60,
  themeMode: 'themed',
  invisibleInk: false,
};

export interface ScribbleArtOptions {
  totalRounds: 1 | 2 | 3;
  drawSeconds: 45 | 60 | 90;
  scribbleSource: 'shared' | 'players';
  invisibleInk: boolean;
}

export const DEFAULT_SCRIBBLE_ART_OPTIONS: ScribbleArtOptions = {
  totalRounds: 2,
  drawSeconds: 60,
  scribbleSource: 'shared',
  invisibleInk: false,
};

export type CardGameType = 'pisti' | 'dost_kazigi'; // Future: | 'poker' | 'batak' | 'papaz_kacti'

export const CARD_GAME_LABELS: Record<CardGameType, string> = {
  pisti: 'Pişti',
  dost_kazigi: 'Dost Kazığı',
};

export type DiceGameType = 'farkle'; // Future: | 'yatzy' | 'liars_dice'

export const DICE_GAME_LABELS: Record<DiceGameType, string> = {
  farkle: 'Farkle',
};

export interface FarkleOptions {
  targetScore: 5000 | 10000;
  entryThreshold: 0 | 500;
}

export const DEFAULT_FARKLE_OPTIONS: FarkleOptions = {
  targetScore: 10000,
  entryThreshold: 500,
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

export interface ReversiOptions {
  showMoveHints: boolean; // Tahtada +1 / +2 / +3 hamle belirteçleri
}

export const DEFAULT_REVERSI_OPTIONS: ReversiOptions = {
  showMoveHints: true,
};

export type DrinkType = 'none' | 'tea' | 'coffee';

export type CafeTrackId = 'lo_fi' | 'hicaz' | 'jazz' | 'halay' | 'rain';

export interface CafeTrackDef {
  id: CafeTrackId;
  title: string;
  subtitle: string;
  mood: string;
}

export const CAFE_TRACKS: CafeTrackDef[] = [
  {
    id: 'lo_fi',
    title: 'Gece Demliği',
    subtitle: 'Sıcak Lo-Fi & Plak Çıtırtısı',
    mood: 'Rahatlatıcı',
  },
  {
    id: 'hicaz',
    title: 'İstanbul Akşamı',
    subtitle: 'Hicaz Makamı · Ud & Bendir',
    mood: 'Nostaljik',
  },
  {
    id: 'jazz',
    title: 'Kadife Caz',
    subtitle: 'Kafe Piyano & Kontrbas',
    mood: 'Akustik',
  },
  {
    id: 'halay',
    title: 'Kafe Halayı',
    subtitle: 'Davul · Zurna · Bağlama · Tef',
    mood: 'Coşkulu',
  },
  {
    id: 'rain',
    title: 'Yağmurlu Cam',
    subtitle: 'Hafif Yağmur & Sıcak Kafe Ortamı',
    mood: 'Ortam Sesi',
  },
];

export interface RoomMusicState {
  playing: boolean;
  trackId: CafeTrackId;
  updatedBy: string | null;
}

export type CafeEmoteId =
  | 'clap'
  | 'tea'
  | 'laugh'
  | 'fire'
  | 'sweat'
  | 'mindblown'
  | 'gg'
  | 'love'
  | 'think'
  | 'cry';

export interface CafeEmoteDef {
  id: CafeEmoteId;
  emoji: string;
  label: string;
}

export const CAFE_EMOTES: CafeEmoteDef[] = [
  { id: 'clap', emoji: '👏', label: 'Alkış' },
  { id: 'tea', emoji: '🫖', label: 'Çaylar Benden' },
  { id: 'laugh', emoji: '😂', label: 'Kahkaha' },
  { id: 'fire', emoji: '🔥', label: 'Alev Aldı' },
  { id: 'sweat', emoji: '😅', label: 'Eyvah!' },
  { id: 'mindblown', emoji: '🤯', label: 'Yok Artık' },
  { id: 'gg', emoji: '🤝', label: 'Eline Sağlık' },
  { id: 'love', emoji: '❤️', label: 'Harika' },
  { id: 'think', emoji: '🤔', label: 'Düşünüyor' },
  { id: 'cry', emoji: '😭', label: 'Yandım' },
];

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
  spectatingTableId?: string | null;
  chatText: string | null;
  chatAt: number;
  emoteId?: CafeEmoteId | null;
  emoteAt?: number;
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
  spectatorIds?: string[];
  status: 'open' | 'playing' | 'finished';
  practiceMode: boolean;
  boardGame?: BoardGameType;
  battleshipOptions?: BattleshipOptions;
  okeyOptions?: Okey101Options;
  cardGame?: CardGameType;
  pistiOptions?: PistiOptions;
  dostKazigiOptions?: DostKazigiOptions;
  drawingGame?: DrawingGameType;
  pictionaryOptions?: PictionaryOptions;
  fakeArtistOptions?: FakeArtistOptions;
  telephoneOptions?: TelephoneOptions;
  exquisiteCorpseOptions?: ExquisiteCorpseOptions;
  scribbleArtOptions?: ScribbleArtOptions;
  diceGame?: DiceGameType;
  farkleOptions?: FarkleOptions;
  reversiOptions?: ReversiOptions;
  state: unknown | null;
}

export interface RoomSnapshot {
  roomCode: string;
  hostId?: string | null;
  players: CafePlayer[];
  tables: Record<string, TableSession>;
  music?: RoomMusicState;
  dancerTips?: number;
  cat?: CafeCatState;
  halayIds?: string[];
}

export type CafeCatMode = 'walking' | 'sitting' | 'sleeping';

export interface CafeCatState {
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: number;
  mode: CafeCatMode;
  pettedAt: number;
  pettedBy: string | null;
  petCount: number;
}

export interface CatPetEvent {
  id: string;
  playerId: string;
  playerName: string;
  at: number;
  reaction: string;
}

export interface DancerTipEvent {
  id: string;
  playerId: string;
  playerName: string;
  fromX: number;
  fromY: number;
  at: number;
  amount: number;
  phrase: string;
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

export const JUKEBOX_RECT: ObstacleRect = {
  x: 774,
  y: 86,
  w: 96,
  h: 48,
};

export const JUKEBOX_INTERACT_POINT = {
  x: 822,
  y: 162,
  radius: 92,
};

export const DANCER_POS = {
  x: 822,
  y: 204,
};

export const DANCER_RECT: ObstacleRect = {
  x: 808,
  y: 192,
  w: 28,
  h: 24,
};

export const DANCER_INTERACT_POINT = {
  x: 822,
  y: 204,
  radius: 112,
};

export const CAFE_TABLES: CafeTableDef[] = [
  {
    id: 'table-chess-1',
    name: 'Klasik Oyun Masası',
    subtitle: '2 Kişilik · Satranç, Türk Daması & Amiral Battı',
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
    subtitle: '2–6 Kişilik · 5 Farklı Çizim Oyunu',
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
  {
    id: 'table-dice-1',
    name: 'Zar Masası',
    subtitle: '2–4 Kişilik · Farkle',
    gameType: 'dice',
    x: 495,
    y: 565,
    width: 146,
    height: 108,
    minPlayers: 2,
    maxPlayers: 4,
    seats: [
      { index: 0, dx: 0, dy: 74, facing: -Math.PI / 2, label: 'Güney' },
      { index: 1, dx: 94, dy: 0, facing: Math.PI, label: 'Doğu' },
      { index: 2, dx: 0, dy: -74, facing: Math.PI / 2, label: 'Kuzey' },
      { index: 3, dx: -94, dy: 0, facing: 0, label: 'Batı' },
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
  // Vintage vinyl turntable & speaker stand
  JUKEBOX_RECT,
  // Belly dancer performance spot in front of jukebox
  DANCER_RECT,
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
  dice: 'Zar Oyunları',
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
      reconnectPlayerId?: string;
      sessionToken?: string;
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'room:kick';
      targetPlayerId: string;
    }
  | {
      type: 'ping';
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
      type: 'player:emote';
      emoteId: CafeEmoteId;
    }
  | {
      type: 'player:drink';
      drink: DrinkType;
    }
  | {
      type: 'room:music';
      playing?: boolean;
      trackId?: CafeTrackId;
    }
  | {
      type: 'dancer:tip';
    }
  | {
      type: 'cat:pet';
    }
  | {
      type: 'halay:toggle';
    }
  | {
      type: 'halay:leave';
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
      type: 'table:spectate';
      tableId: string;
    }
  | {
      type: 'table:stop_spectate';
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
      boardGame?: BoardGameType;
      battleshipOptions?: Partial<BattleshipOptions>;
      options?: Partial<Okey101Options>;
      cardGame?: CardGameType;
      pistiOptions?: Partial<PistiOptions>;
      dostKazigiOptions?: Partial<DostKazigiOptions>;
      drawingGame?: DrawingGameType;
      pictionaryOptions?: Partial<PictionaryOptions>;
      fakeArtistOptions?: Partial<FakeArtistOptions>;
      telephoneOptions?: Partial<TelephoneOptions>;
      exquisiteCorpseOptions?: Partial<ExquisiteCorpseOptions>;
      scribbleArtOptions?: Partial<ScribbleArtOptions>;
      diceGame?: DiceGameType;
      farkleOptions?: Partial<FarkleOptions>;
      reversiOptions?: Partial<ReversiOptions>;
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
      sessionToken: string;
      reconnected?: boolean;
      snapshot: RoomSnapshot;
    }
  | {
      type: 'pong';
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
      type: 'room:music';
      music: RoomMusicState;
    }
  | {
      type: 'player:emote';
      playerId: string;
      emoteId: CafeEmoteId;
      at: number;
    }
  | {
      type: 'dancer:tipped';
      tip: DancerTipEvent;
      totalTips: number;
    }
  | {
      type: 'cat:updated';
      cat: CafeCatState;
    }
  | {
      type: 'cat:petted';
      event: CatPetEvent;
      cat: CafeCatState;
    }
  | {
      type: 'room:halay';
      halayIds: string[];
    }
  | {
      type: 'room:host';
      hostId: string | null;
    }
  | {
      type: 'room:kicked';
      reason: string;
    }
  | {
      type: 'toast';
      message: string;
    };
