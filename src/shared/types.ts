import type { PlayerCosmetics, ShopCategory } from './shop.ts';
import type { LangirtOptions } from './langirt.ts';
import type { AirHockeyOptions } from './airHockey.ts';
import type { BlokusOptions } from './blokus.ts';
import type { AbaloneOptions } from './abalone.ts';
export { DEFAULT_LANGIRT_OPTIONS, type LangirtOptions } from './langirt.ts';
export { DEFAULT_AIR_HOCKEY_OPTIONS, type AirHockeyOptions } from './airHockey.ts';
export { DEFAULT_BLOKUS_OPTIONS, type BlokusOptions } from './blokus.ts';
export {
  ABALONE_LAYOUT_LABELS,
  DEFAULT_ABALONE_OPTIONS,
  type AbaloneLayout,
  type AbaloneOptions,
} from './abalone.ts';
export {
  DEFAULT_COSMETICS,
  SHOP_CATEGORY_LABELS,
  SHOP_ITEMS,
  getShopItem,
  getTitleLabel,
  type PlayerCosmetics,
  type ShopCategory,
  type ShopItemDef,
} from './shop.ts';

export type GameType =
  | 'chess'
  | 'tavla'
  | 'okey101'
  | 'mangala'
  | 'reversi'
  | 'cards'
  | 'pictionary'
  | 'dice'
  | 'koridor'
  | 'emlak'
  | 'langirt'
  | 'airhockey'
  | 'blokus'
  | 'abalone'
  | 'roulette'
  | 'blackjack';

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

export type DrinkType = 'none' | 'tea' | 'coffee' | 'cocktail' | 'whiskey' | 'raki';

export function isAlcoholicDrink(drink: DrinkType): boolean {
  return drink === 'cocktail' || drink === 'whiskey' || drink === 'raki';
}

export type SlotSymbolId = 'seven' | 'diamond' | 'bell' | 'clover' | 'cherry' | 'lemon';

export interface SlotSymbolDef {
  id: SlotSymbolId;
  icon: string;
  label: string;
  pairMultiplier: number;
  tripleMultiplier: number;
  weight: number;
}

export const SLOT_SYMBOLS: SlotSymbolDef[] = [
  { id: 'seven', icon: '7️⃣', label: 'Altın 7', pairMultiplier: 3, tripleMultiplier: 25, weight: 6 },
  { id: 'diamond', icon: '💎', label: 'Elmas', pairMultiplier: 2.5, tripleMultiplier: 14, weight: 10 },
  { id: 'bell', icon: '🔔', label: 'Altın Çan', pairMultiplier: 2, tripleMultiplier: 9, weight: 14 },
  { id: 'clover', icon: '🍀', label: 'Yonca', pairMultiplier: 1.8, tripleMultiplier: 6, weight: 18 },
  { id: 'cherry', icon: '🍒', label: 'Kiraz', pairMultiplier: 1.5, tripleMultiplier: 4, weight: 24 },
  { id: 'lemon', icon: '🍋', label: 'Limon', pairMultiplier: 1.5, tripleMultiplier: 3, weight: 28 },
];

export const SLOT_BET_OPTIONS = [10, 25, 50, 100] as const;
export const STARTING_CHIPS = 1000;

export interface SlotSpinResult {
  machineId: string;
  playerId: string;
  bet: number;
  reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  payout: number;
  chips: number;
  isJackpot: boolean;
  label: string;
  at: number;
}

export interface SlotLeaderboardEntry {
  playerId: string;
  playerName: string;
  jacketColor: string;
  totalWon: number;
  bestWin: number;
  spins: number;
  jackpots: number;
  netProfit: number;
  updatedAt: number;
}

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
  cosmetics?: PlayerCosmetics;
  ownedItems?: string[];
  drink: DrinkType;
  chips?: number;
  drunkLevel?: number; // 0..3
  drunkUntil?: number; // epoch ms when full buzz wears off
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
  langirtOptions?: LangirtOptions;
  airHockeyOptions?: AirHockeyOptions;
  blokusOptions?: BlokusOptions;
  abaloneOptions?: AbaloneOptions;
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
  secretRoomUnlocked?: boolean;
  secretRoomPassword?: string;
  slotLeaderboard?: SlotLeaderboardEntry[];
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

// Logical cafe world dimensions (Main Cafe + Casino Right Room + Secret Empty Room)
export const MAIN_ROOM_WIDTH = 1680;
export const RIGHT_ROOM_WIDTH = 1280;
export const CASINO_RIGHT_X = MAIN_ROOM_WIDTH + RIGHT_ROOM_WIDTH; // 2960
export const HIDDEN_ROOM_WIDTH = 860;
export const WORLD_WIDTH = CASINO_RIGHT_X + HIDDEN_ROOM_WIDTH; // 3820
export const WORLD_HEIGHT = 1040;

// Dividing wall & guarded right-side entrance into the adjacent room
export const SECRET_WALL_X = MAIN_ROOM_WIDTH - 36; // 1644..1680
export const SECRET_WALL_W = 36;
export const SECRET_DOOR_Y_TOP = 474;
export const SECRET_DOOR_Y_BOTTOM = 614;
export const SECRET_DOOR_CENTER_Y = (SECRET_DOOR_Y_TOP + SECRET_DOOR_Y_BOTTOM) / 2;

// Secret unmarked passage behind the casino's bottom-right potted plant
export const HIDDEN_WALL_X = CASINO_RIGHT_X - 36; // 2924..2960
export const HIDDEN_WALL_W = 36;
export const HIDDEN_PASSAGE_Y_TOP = WORLD_HEIGHT - 122; // 918
export const HIDDEN_PASSAGE_Y_BOTTOM = WORLD_HEIGHT - 36; // 1004

export const SECRET_DOOR_BARRIER: ObstacleRect = {
  x: SECRET_WALL_X - 8,
  y: SECRET_DOOR_Y_TOP,
  w: SECRET_WALL_W + 16,
  h: SECRET_DOOR_Y_BOTTOM - SECRET_DOOR_Y_TOP,
};

export const GUARD_LOCKED_POS = { x: 1604, y: SECRET_DOOR_CENTER_Y };
export const GUARD_UNLOCKED_POS = { x: 1604, y: 446 };

export const GUARD_LOCKED_RECT: ObstacleRect = {
  x: GUARD_LOCKED_POS.x - 14,
  y: GUARD_LOCKED_POS.y - 14,
  w: 28,
  h: 28,
};

export const GUARD_UNLOCKED_RECT: ObstacleRect = {
  x: GUARD_UNLOCKED_POS.x - 14,
  y: GUARD_UNLOCKED_POS.y - 14,
  w: 28,
  h: 28,
};

export const GUARD_INTERACT_POINT = {
  x: 1592,
  y: SECRET_DOOR_CENTER_Y,
  radius: 122,
};

export const DEFAULT_SECRET_ROOM_PASSWORD = 'demtas';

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

// Backroom VIP Speakeasy Cocktail Bar & Lever Slot Machines
export const VIP_BAR_RECT: ObstacleRect = {
  x: 1790,
  y: 92,
  w: 320,
  h: 92,
};

export const VIP_BAR_INTERACT_POINT = {
  x: 1950,
  y: 224,
  radius: 115,
};

export interface SlotMachineDef {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
}

export const SLOT_MACHINES: SlotMachineDef[] = [
  { id: 'slot-1', label: 'Altın Yedili', x: 2340, y: 100, w: 78, h: 56, accent: '#f59e0b' },
  { id: 'slot-2', label: 'Zümrüt Şans', x: 2454, y: 100, w: 78, h: 56, accent: '#10b981' },
  { id: 'slot-3', label: 'Yakut Jackpot', x: 2568, y: 100, w: 78, h: 56, accent: '#ef4444' },
];

export const JUKEBOX_RECT: ObstacleRect = {
  x: 865,
  y: 86,
  w: 96,
  h: 48,
};

export const JUKEBOX_INTERACT_POINT = {
  x: 913,
  y: 162,
  radius: 92,
};

export const DANCER_POS = {
  x: 913,
  y: 204,
};

export const DANCER_RECT: ObstacleRect = {
  x: 899,
  y: 192,
  w: 28,
  h: 24,
};

export const DANCER_INTERACT_POINT = {
  x: 913,
  y: 204,
  radius: 112,
};

export const CAFE_TABLES: CafeTableDef[] = [
  // Left Wing: Klasik Oyun, Tavla & Zar
  {
    id: 'table-chess-1',
    name: 'Klasik Oyun Masası',
    subtitle: '2 Kişilik · Satranç, Türk Daması & Amiral Battı',
    gameType: 'chess',
    x: 260,
    y: 390,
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
    x: 260,
    y: 635,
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
    id: 'table-dice-1',
    name: 'Zar Masası',
    subtitle: '2–4 Kişilik · Farkle',
    gameType: 'dice',
    x: 260,
    y: 870,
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
  // Abalone Corner: 2-Player Hexagonal Marble Pushing Table
  {
    id: 'table-abalone-1',
    name: 'Abalone Masası',
    subtitle: '2 Kişilik · Altıgen Bilye & Sumito Stratejisi',
    gameType: 'abalone',
    x: 495,
    y: 370,
    width: 140,
    height: 124,
    minPlayers: 2,
    maxPlayers: 2,
    seats: [
      { index: 0, dx: 0, dy: 82, facing: -Math.PI / 2, label: 'Siyah Bilye' },
      { index: 1, dx: 0, dy: -82, facing: Math.PI / 2, label: 'Beyaz Bilye' },
    ],
  },
  // Blokus Corner: 2-4 Player Polyomino Strategy Table
  {
    id: 'table-blokus-1',
    name: 'Blokus Masası',
    subtitle: '2–4 Kişilik · 21 Parçalık Renkli Strateji',
    gameType: 'blokus',
    x: 495,
    y: 635,
    width: 136,
    height: 136,
    minPlayers: 2,
    maxPlayers: 4,
    seats: [
      { index: 0, dx: 0, dy: 88, facing: -Math.PI / 2, label: 'Mavi · Güney' },
      { index: 1, dx: 88, dy: 0, facing: Math.PI, label: 'Sarı · Doğu' },
      { index: 2, dx: 0, dy: -88, facing: Math.PI / 2, label: 'Kırmızı · Kuzey' },
      { index: 3, dx: -88, dy: 0, facing: 0, label: 'Yeşil · Batı' },
    ],
  },
  // Center Wing: Okey 101, Kart Masası & Anadolu Emlak
  {
    id: 'table-okey-1',
    name: 'Okey 101 Masası',
    subtitle: '2–4 Kişilik · Çuha Masa',
    gameType: 'okey101',
    x: 730,
    y: 475,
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
    x: 730,
    y: 810,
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
    id: 'table-emlak-1',
    name: 'Anadolu Emlak Masası',
    subtitle: '2–4 Kişilik · Türkiye Emlak & Tapu',
    gameType: 'emlak',
    x: 1055,
    y: 570,
    width: 156,
    height: 156,
    minPlayers: 2,
    maxPlayers: 4,
    seats: [
      { index: 0, dx: 0, dy: 96, facing: -Math.PI / 2, label: 'Güney' },
      { index: 1, dx: 96, dy: 0, facing: Math.PI, label: 'Doğu' },
      { index: 2, dx: 0, dy: -96, facing: Math.PI / 2, label: 'Kuzey' },
      { index: 3, dx: -96, dy: 0, facing: 0, label: 'Batı' },
    ],
  },
  {
    id: 'table-langirt-1',
    name: 'Langırt Masası',
    subtitle: '2–4 Kişilik · 1v1, 2v1 & 2v2 Langırt',
    gameType: 'langirt',
    x: 1055,
    y: 855,
    width: 176,
    height: 104,
    minPlayers: 2,
    maxPlayers: 4,
    seats: [
      { index: 0, dx: -44, dy: 74, facing: -Math.PI / 2, label: 'Kırmızı · Hücum' },
      { index: 1, dx: 44, dy: 74, facing: -Math.PI / 2, label: 'Mavi · Hücum' },
      { index: 2, dx: -44, dy: -74, facing: Math.PI / 2, label: 'Kırmızı · Savunma' },
      { index: 3, dx: 44, dy: -74, facing: Math.PI / 2, label: 'Mavi · Savunma' },
    ],
  },
  {
    id: 'table-airhockey-1',
    name: 'Hava Hokeyi Masası',
    subtitle: '2 Kişilik · Neon & Hızlı Refleks',
    gameType: 'airhockey',
    x: 1055,
    y: 320,
    width: 170,
    height: 96,
    minPlayers: 2,
    maxPlayers: 2,
    seats: [
      { index: 0, dx: -108, dy: 0, facing: 0, label: 'Kırmızı Kale' },
      { index: 1, dx: 108, dy: 0, facing: Math.PI, label: 'Mavi Kale' },
    ],
  },
  // Right Wing: Çiz & Bil, Mangala, Reversi & Koridor
  {
    id: 'table-pictionary-1',
    name: 'Çiz & Bil Masası',
    subtitle: '2–6 Kişilik · 5 Farklı Çizim Oyunu',
    gameType: 'pictionary',
    x: 1340,
    y: 220,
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
    x: 1360,
    y: 440,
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
    x: 1360,
    y: 650,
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
    id: 'table-koridor-1',
    name: 'Koridor Masası',
    subtitle: '2–4 Kişilik · Labirent & Duvar',
    gameType: 'koridor',
    x: 1360,
    y: 860,
    width: 136,
    height: 136,
    minPlayers: 2,
    maxPlayers: 4,
    seats: [
      { index: 0, dx: 0, dy: 88, facing: -Math.PI / 2, label: 'Güney' },
      { index: 1, dx: 88, dy: 0, facing: Math.PI, label: 'Doğu' },
      { index: 2, dx: 0, dy: -88, facing: Math.PI / 2, label: 'Kuzey' },
      { index: 3, dx: -88, dy: 0, facing: 0, label: 'Batı' },
    ],
  },
  // Backroom Casino Centerpieces: European Roulette & Blackjack 21
  {
    id: 'table-roulette-1',
    name: 'Rulet Masası',
    subtitle: '1–6 Kişilik · Avrupa Ruleti',
    gameType: 'roulette',
    x: 2080,
    y: 590,
    width: 256,
    height: 140,
    minPlayers: 1,
    maxPlayers: 6,
    seats: [
      { index: 0, dx: -54, dy: 92, facing: -Math.PI / 2, label: '1. Koltuk' },
      { index: 1, dx: 54, dy: 92, facing: -Math.PI / 2, label: '2. Koltuk' },
      { index: 2, dx: 154, dy: 0, facing: Math.PI, label: '3. Koltuk' },
      { index: 3, dx: 54, dy: -92, facing: Math.PI / 2, label: '4. Koltuk' },
      { index: 4, dx: -54, dy: -92, facing: Math.PI / 2, label: '5. Koltuk' },
      { index: 5, dx: -154, dy: 0, facing: 0, label: '6. Koltuk' },
    ],
  },
  {
    id: 'table-blackjack-1',
    name: 'Blackjack Masası',
    subtitle: '1–5 Kişilik · 21 (3:2 Ödeme)',
    gameType: 'blackjack',
    x: 2610,
    y: 590,
    width: 236,
    height: 142,
    minPlayers: 1,
    maxPlayers: 5,
    seats: [
      { index: 0, dx: -138, dy: 14, facing: -0.25, label: '1. Koltuk' },
      { index: 1, dx: -72, dy: 92, facing: -Math.PI / 2 + 0.2, label: '2. Koltuk' },
      { index: 2, dx: 0, dy: 98, facing: -Math.PI / 2, label: '3. Koltuk' },
      { index: 3, dx: 72, dy: 92, facing: -Math.PI / 2 - 0.2, label: '4. Koltuk' },
      { index: 4, dx: 138, dy: 14, facing: Math.PI + 0.25, label: '5. Koltuk' },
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
  // Outer right wall (far right of secret hidden room)
  { x: WORLD_WIDTH - 36, y: 0, w: 36, h: WORLD_HEIGHT },
  // Dividing wall between main cafe and adjacent right room (open doorway between 474..614)
  { x: SECRET_WALL_X, y: 0, w: SECRET_WALL_W, h: SECRET_DOOR_Y_TOP },
  { x: SECRET_WALL_X, y: SECRET_DOOR_Y_BOTTOM, w: SECRET_WALL_W, h: WORLD_HEIGHT - SECRET_DOOR_Y_BOTTOM },
  // Dividing wall between casino right room and hidden empty room (unmarked passage behind bottom-right plant)
  { x: HIDDEN_WALL_X, y: 0, w: HIDDEN_WALL_W, h: HIDDEN_PASSAGE_Y_TOP },
  // Tea bar counter
  TEA_BAR_RECT,
  // Backroom VIP Cocktail Bar counter
  VIP_BAR_RECT,
  // Backroom Lever Slot Machines
  ...SLOT_MACHINES.map((m) => ({ x: m.x, y: m.y, w: m.w, h: m.h })),
  // Bookshelf along top-center
  { x: 590, y: 86, w: 220, h: 42 },
  // Vintage vinyl turntable & speaker stand
  JUKEBOX_RECT,
  // Belly dancer performance spot in front of jukebox
  DANCER_RECT,
  // Potted plants (Main cafe 4 corners)
  { x: 46, y: 102, w: 48, h: 48 },
  { x: MAIN_ROOM_WIDTH - 96, y: 102, w: 48, h: 48 },
  { x: 46, y: WORLD_HEIGHT - 100, w: 48, h: 48 },
  { x: MAIN_ROOM_WIDTH - 96, y: WORLD_HEIGHT - 100, w: 48, h: 48 },
  // Potted plants (Right adjacent room — bottom-right plant has no obstacle so players walk through it)
  { x: MAIN_ROOM_WIDTH + 12, y: 102, w: 48, h: 48 },
  { x: CASINO_RIGHT_X - 96, y: 102, w: 48, h: 48 },
  { x: MAIN_ROOM_WIDTH + 12, y: WORLD_HEIGHT - 100, w: 48, h: 48 },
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
  koridor: 'Koridor',
  emlak: 'Anadolu Emlak',
  langirt: 'Langırt',
  airhockey: 'Hava Hokeyi',
  blokus: 'Blokus',
  abalone: 'Abalone',
  roulette: 'Rulet',
  blackjack: 'Blackjack',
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

export interface SavedEconomyPayload {
  chips?: number;
  ownedItems?: string[];
  cosmetics?: Partial<PlayerCosmetics>;
}

// Client -> Server WebSocket Messages
export type ClientMessage =
  | {
      type: 'room:create';
      name: string;
      avatar: AvatarConfig;
      savedEconomy?: SavedEconomyPayload;
    }
  | {
      type: 'room:join';
      roomCode: string;
      name: string;
      avatar: AvatarConfig;
      reconnectPlayerId?: string;
      sessionToken?: string;
      savedEconomy?: SavedEconomyPayload;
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
      type: 'secret_room:unlock';
      password: string;
    }
  | {
      type: 'secret_room:set_password';
      password: string;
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
      langirtOptions?: Partial<LangirtOptions>;
      airHockeyOptions?: Partial<AirHockeyOptions>;
      blokusOptions?: Partial<BlokusOptions>;
      abaloneOptions?: Partial<AbaloneOptions>;
    }
  | {
      type: 'table:switch_seat';
      seatIndex: number;
    }
  | {
      type: 'table:rematch';
    }
  | {
      type: 'table:return_lobby';
    }
  | {
      type: 'slot:spin';
      machineId: string;
      bet: number;
    }
  | {
      type: 'casino:refill';
    }
  | {
      type: 'shop:buy';
      itemId: string;
    }
  | {
      type: 'shop:equip';
      category: ShopCategory;
      itemId: string;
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
      type: 'table:tick';
      tableId: string;
      state: unknown;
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
      type: 'secret_room:result';
      ok: boolean;
      message: string;
    }
  | {
      type: 'secret_room:password';
      password: string;
    }
  | {
      type: 'slot:result';
      result: SlotSpinResult;
    }
  | {
      type: 'slot:leaderboard';
      leaderboard: SlotLeaderboardEntry[];
    }
  | {
      type: 'player:chips';
      playerId: string;
      chips: number;
    }
  | {
      type: 'toast';
      message: string;
    };
