import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  CAFE_EMOTES,
  CAFE_TABLES,
  CAFE_TRACKS,
  DANCER_POS,
  DEFAULT_ABALONE_OPTIONS,
  DEFAULT_AIR_HOCKEY_OPTIONS,
  DEFAULT_BATTLESHIP_OPTIONS,
  DEFAULT_BLOKUS_OPTIONS,
  DEFAULT_DOST_KAZIGI_OPTIONS,
  DEFAULT_EXQUISITE_CORPSE_OPTIONS,
  DEFAULT_FAKE_ARTIST_OPTIONS,
  DEFAULT_FARKLE_OPTIONS,
  DEFAULT_LANGIRT_OPTIONS,
  DEFAULT_OKEY101_OPTIONS,
  DEFAULT_PICTIONARY_OPTIONS,
  DEFAULT_PISTI_OPTIONS,
  DEFAULT_REVERSI_OPTIONS,
  DEFAULT_SCRIBBLE_ART_OPTIONS,
  DEFAULT_SECRET_ROOM_PASSWORD,
  DEFAULT_TELEPHONE_OPTIONS,
  HIDDEN_PASSAGE_Y_TOP,
  HIDDEN_WALL_W,
  HIDDEN_WALL_X,
  SECRET_DOOR_Y_BOTTOM,
  SECRET_DOOR_Y_TOP,
  SECRET_WALL_W,
  SECRET_WALL_X,
  SLOT_BET_OPTIONS,
  SLOT_MACHINES,
  SLOT_SYMBOLS,
  STARTING_CHIPS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  isAlcoholicDrink,
  type AbaloneOptions,
  type AirHockeyOptions,
  type AvatarConfig,
  type BattleshipOptions,
  type BlokusOptions,
  type BoardGameType,
  type CafeCatState,
  type CafeEmoteId,
  type CafePlayer,
  type CafeTrackId,
  type CardGameType,
  type CatPetEvent,
  type ClientMessage,
  type DancerTipEvent,
  type DiceGameType,
  type DostKazigiOptions,
  type DrawingGameType,
  type DrinkType,
  type ExquisiteCorpseOptions,
  type FakeArtistOptions,
  type FarkleOptions,
  type LangirtOptions,
  type Okey101Options,
  type PictionaryOptions,
  type PistiOptions,
  type ReversiOptions,
  type RoomMusicState,
  type RoomSnapshot,
  type ScribbleArtOptions,
  type ServerMessage,
  type ShopCategory,
  type SlotLeaderboardEntry,
  type SlotSpinResult,
  type SlotSymbolId,
  type TableSession,
  type TelephoneOptions,
} from './src/shared/types.ts';
import {
  DEFAULT_COSMETICS,
  getShopItem,
  sanitizeCosmetics,
  sanitizeOwnedItems,
} from './src/shared/shop.ts';
import {
  applyLangirtInput,
  createInitialLangirtState,
  stepLangirtState,
  type LangirtState,
} from './src/shared/langirt.ts';
import {
  applyAirHockeyInput,
  createInitialAirHockeyState,
  stepAirHockeyState,
  type AirHockeyState,
} from './src/shared/airHockey.ts';
import {
  applyBlokusAction,
  createInitialBlokusState,
  findSmartBlokusMove,
  type BlokusState,
} from './src/shared/blokus.ts';
import {
  applyAbaloneAction,
  createInitialAbaloneState,
  findSmartAbaloneMove,
  type AbaloneState,
} from './src/shared/abalone.ts';
import {
  applyChessMove,
  createInitialChessState,
  resignChess,
  type ChessMove,
  type ChessState,
} from './src/shared/chess.ts';
import {
  applyTurkishCheckersMove,
  createInitialTurkishCheckersState,
  resignTurkishCheckers,
  type TurkishCheckersState,
} from './src/shared/turkishCheckers.ts';
import {
  applyBattleshipAction,
  createInitialBattleshipState,
  projectBattleshipState,
  type BattleshipFullState,
} from './src/shared/battleship.ts';
import {
  applyTavlaMove,
  createInitialTavlaState,
  rollTavlaDice,
  undoTavlaTurn,
  type TavlaState,
} from './src/shared/tavla.ts';
import {
  applyMangalaMove,
  createInitialMangalaState,
  type MangalaState,
} from './src/shared/mangala.ts';
import {
  applyOkey101Action,
  createInitialOkey101State,
  projectOkey101State,
  type Okey101FullState,
} from './src/shared/okey101.ts';
import {
  applyReversiMove,
  createInitialReversiState,
  type ReversiState,
} from './src/shared/reversi.ts';
import {
  applyPistiAction,
  createInitialPistiState,
  projectPistiState,
  type PistiFullState,
} from './src/shared/pisti.ts';
import {
  applyDostKazigiAction,
  createInitialDostKazigiState,
  projectDostKazigiState,
  type DostKazigiFullState,
} from './src/shared/dostKazigi.ts';
import {
  applyPictionaryAction,
  createInitialPictionaryState,
  projectPictionaryState,
  tickPictionaryState,
  type PictionaryFullState,
} from './src/shared/pictionary.ts';
import {
  applyFakeArtistAction,
  createInitialFakeArtistState,
  projectFakeArtistState,
  tickFakeArtistState,
  type FakeArtistFullState,
} from './src/shared/fakeArtist.ts';
import {
  applyTelephoneAction,
  createInitialTelephoneState,
  projectTelephoneState,
  tickTelephoneState,
  type TelephoneFullState,
} from './src/shared/telephone.ts';
import {
  applyCorpseAction,
  createInitialCorpseState,
  projectCorpseState,
  tickCorpseState,
  type ExquisiteCorpseFullState,
} from './src/shared/exquisiteCorpse.ts';
import {
  applyScribbleArtAction,
  createInitialScribbleArtState,
  projectScribbleArtState,
  tickScribbleArtState,
  type ScribbleArtFullState,
} from './src/shared/scribbleArt.ts';
import {
  applyFarkleAction,
  createInitialFarkleState,
  type FarkleState,
} from './src/shared/farkle.ts';
import {
  applyKoridorAction,
  createInitialKoridorState,
  type KoridorState,
} from './src/shared/koridor.ts';
import {
  applyEmlakAction,
  createInitialEmlakState,
  type EmlakState,
} from './src/shared/emlak.ts';
import {
  ROULETTE_CHIP_VALUES,
  ROULETTE_MAX_BET_PER_PLAYER,
  createInitialRouletteState,
  isValidRouletteBetType,
  resolveRouletteSpin,
  type RouletteBetType,
  type RouletteState,
} from './src/shared/roulette.ts';
import {
  BLACKJACK_CHIP_VALUES,
  BLACKJACK_MAX_BET,
  applyBlackjackDouble,
  applyBlackjackHit,
  applyBlackjackSplit,
  applyBlackjackStand,
  createInitialBlackjackState,
  dealBlackjackRound,
  handleBlackjackPlayerLeave,
  projectBlackjackState,
  resetBlackjackToBetting,
  type BlackjackFullState,
} from './src/shared/blackjack.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ServerRoom {
  code: string;
  hostId: string | null;
  players: Map<string, CafePlayer>;
  sockets: Map<string, WebSocket>;
  sessionTokens: Map<string, string>;
  disconnectTimers: Map<string, ReturnType<typeof setTimeout>>;
  tables: Record<string, TableSession>;
  music: RoomMusicState;
  dancerTips: number;
  lastTipAt: Map<string, number>;
  cat: CafeCatState;
  catWaypointIdx: number;
  catNextActionAt: number;
  lastCatPetAt: Map<string, number>;
  halayIds: string[];
  halayTrail: Array<{ x: number; y: number }>;
  secretRoomPassword: string;
  secretRoomUnlockedIds: Set<string>;
  lastSlotSpinAt: Map<string, number>;
  slotScores: Map<string, SlotLeaderboardEntry>;
  emptySince: number | null;
}

const DANCER_TIP_PHRASES = [
  'Yaşa!',
  'Eline sağlık!',
  'Helal olsun!',
  'Çok yaşa!',
  'Şerefine!',
  'Bravo!',
];
const DANCER_TIP_AMOUNTS = [50, 100, 100, 200];

const CAT_REACTIONS = ['Mırrr~ ♥', 'Miyav! ♥', 'Pırrr~', 'Mır mır ♥'];
const CAT_WAYPOINTS: Array<{ x: number; y: number; next: number[] }> = [
  { x: 185, y: 265, next: [1] },
  { x: 525, y: 255, next: [0, 2, 3] },
  { x: 745, y: 270, next: [1, 4] },
  { x: 525, y: 525, next: [1, 5] },
  { x: 1110, y: 295, next: [2, 7] },
  { x: 525, y: 785, next: [3, 6] },
  { x: 560, y: 945, next: [5, 8] },
  { x: 1055, y: 760, next: [4, 8] },
  { x: 1110, y: 945, next: [7, 6] },
];
const HALAY_SPACING = 44;

const RECONNECT_GRACE_MS = 45_000;
const HEARTBEAT_INTERVAL_MS = 20_000;
const rooms = new Map<string, ServerRoom>();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `K${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

function createInitialTables(): Record<string, TableSession> {
  const tables: Record<string, TableSession> = {};
  for (const def of CAFE_TABLES) {
    tables[def.id] = {
      tableId: def.id,
      gameType: def.gameType,
      seats: Array(def.maxPlayers).fill(null),
      readyPlayerIds: [],
      spectatorIds: [],
      status: 'open',
      practiceMode: false,
      boardGame: def.gameType === 'chess' ? 'chess' : undefined,
      battleshipOptions:
        def.gameType === 'chess' ? { ...DEFAULT_BATTLESHIP_OPTIONS } : undefined,
      okeyOptions: def.gameType === 'okey101' ? { ...DEFAULT_OKEY101_OPTIONS } : undefined,
      cardGame: def.gameType === 'cards' ? 'pisti' : undefined,
      pistiOptions: def.gameType === 'cards' ? { ...DEFAULT_PISTI_OPTIONS } : undefined,
      dostKazigiOptions:
        def.gameType === 'cards' ? { ...DEFAULT_DOST_KAZIGI_OPTIONS } : undefined,
      drawingGame: def.gameType === 'pictionary' ? 'pictionary' : undefined,
      pictionaryOptions:
        def.gameType === 'pictionary' ? { ...DEFAULT_PICTIONARY_OPTIONS } : undefined,
      fakeArtistOptions:
        def.gameType === 'pictionary' ? { ...DEFAULT_FAKE_ARTIST_OPTIONS } : undefined,
      telephoneOptions:
        def.gameType === 'pictionary' ? { ...DEFAULT_TELEPHONE_OPTIONS } : undefined,
      exquisiteCorpseOptions:
        def.gameType === 'pictionary' ? { ...DEFAULT_EXQUISITE_CORPSE_OPTIONS } : undefined,
      scribbleArtOptions:
        def.gameType === 'pictionary' ? { ...DEFAULT_SCRIBBLE_ART_OPTIONS } : undefined,
      diceGame: def.gameType === 'dice' ? 'farkle' : undefined,
      farkleOptions: def.gameType === 'dice' ? { ...DEFAULT_FARKLE_OPTIONS } : undefined,
      reversiOptions: def.gameType === 'reversi' ? { ...DEFAULT_REVERSI_OPTIONS } : undefined,
      langirtOptions: def.gameType === 'langirt' ? { ...DEFAULT_LANGIRT_OPTIONS } : undefined,
      airHockeyOptions: def.gameType === 'airhockey' ? { ...DEFAULT_AIR_HOCKEY_OPTIONS } : undefined,
      blokusOptions: def.gameType === 'blokus' ? { ...DEFAULT_BLOKUS_OPTIONS } : undefined,
      abaloneOptions: def.gameType === 'abalone' ? { ...DEFAULT_ABALONE_OPTIONS } : undefined,
      state: null,
    };
  }
  return tables;
}

function createRoom(): ServerRoom {
  const code = generateRoomCode();
  const room: ServerRoom = {
    code,
    hostId: null,
    players: new Map(),
    sockets: new Map(),
    sessionTokens: new Map(),
    disconnectTimers: new Map(),
    tables: createInitialTables(),
    music: {
      playing: false,
      trackId: 'lo_fi',
      updatedBy: null,
    },
    dancerTips: 0,
    lastTipAt: new Map(),
    cat: {
      name: 'Tarçın',
      x: CAT_WAYPOINTS[2].x,
      y: CAT_WAYPOINTS[2].y,
      targetX: CAT_WAYPOINTS[2].x,
      targetY: CAT_WAYPOINTS[2].y,
      facing: Math.PI / 2,
      mode: 'sitting',
      pettedAt: 0,
      pettedBy: null,
      petCount: 0,
    },
    catWaypointIdx: 2,
    catNextActionAt: Date.now() + 3500,
    lastCatPetAt: new Map(),
    halayIds: [],
    halayTrail: [],
    secretRoomPassword: DEFAULT_SECRET_ROOM_PASSWORD,
    secretRoomUnlockedIds: new Set(),
    lastSlotSpinAt: new Map(),
    slotScores: new Map(),
    emptySince: null,
  };
  rooms.set(code, room);
  return room;
}

function getSortedSlotLeaderboard(room: ServerRoom): SlotLeaderboardEntry[] {
  return Array.from(room.slotScores.values())
    .sort((a, b) => {
      if (b.totalWon !== a.totalWon) return b.totalWon - a.totalWon;
      if (b.bestWin !== a.bestWin) return b.bestWin - a.bestWin;
      if (b.jackpots !== a.jackpots) return b.jackpots - a.jackpots;
      if (a.spins !== b.spins) return a.spins - b.spins;
      return a.updatedAt - b.updatedAt;
    })
    .slice(0, 15);
}

function pickWeightedSlotSymbol(): SlotSymbolId {
  const totalWeight = SLOT_SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * totalWeight;
  for (const sym of SLOT_SYMBOLS) {
    r -= sym.weight;
    if (r <= 0) return sym.id;
  }
  return SLOT_SYMBOLS[SLOT_SYMBOLS.length - 1].id;
}

function evaluateSlotSpin(
  bet: number,
  reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId]
): { payout: number; isJackpot: boolean; label: string } {
  const [a, b, c] = reels;
  const byId = (id: SlotSymbolId) => SLOT_SYMBOLS.find((s) => s.id === id)!;

  if (a === b && b === c) {
    const sym = byId(a);
    const payout = bet * sym.tripleMultiplier;
    const isJackpot = a === 'seven' || a === 'diamond';
    return {
      payout,
      isJackpot,
      label: a === 'seven' ? 'BÜYÜK JACKPOT! 7-7-7' : `Üçlü ${sym.label}! (${sym.tripleMultiplier}x)`,
    };
  }

  let pairId: SlotSymbolId | null = null;
  if (a === b || a === c) pairId = a;
  else if (b === c) pairId = b;

  if (pairId) {
    const sym = byId(pairId);
    const payout = Math.round(bet * sym.pairMultiplier);
    return {
      payout,
      isJackpot: false,
      label: `İkili ${sym.label}! (${sym.pairMultiplier}x · +${payout} fiş)`,
    };
  }

  return {
    payout: 0,
    isJackpot: false,
    label: 'Bu el çıkmadı, kolu tekrar çek!',
  };
}

function passwordsMatch(input: string, actual: string): boolean {
  const cleanInput = input.trim().toLocaleLowerCase('tr-TR');
  const cleanActual = actual.trim().toLocaleLowerCase('tr-TR');
  if (!cleanInput) return false;
  if (cleanInput === cleanActual) return true;
  if (cleanActual === DEFAULT_SECRET_ROOM_PASSWORD && cleanInput === 'demtaş') {
    return true;
  }
  return false;
}

function clearDisconnectTimer(room: ServerRoom, playerId: string) {
  const timer = room.disconnectTimers.get(playerId);
  if (timer) {
    clearTimeout(timer);
    room.disconnectTimers.delete(playerId);
  }
}

function finalizePlayerDeparture(room: ServerRoom, playerId: string) {
  clearDisconnectTimer(room, playerId);
  removeFromHalay(room, playerId, true);
  const player = room.players.get(playerId);
  if (player) {
    stopSpectating(room, player, false);
    standUpPlayer(room, player);
  }
  room.players.delete(playerId);
  room.sockets.delete(playerId);
  room.sessionTokens.delete(playerId);
  room.secretRoomUnlockedIds.delete(playerId);
  broadcast(room, { type: 'player:left', playerId });
  if (room.hostId === playerId) {
    const nextHostId = room.players.keys().next().value ?? null;
    room.hostId = nextHostId;
    broadcast(room, { type: 'room:host', hostId: nextHostId });
    if (nextHostId) {
      const nextHostWs = room.sockets.get(nextHostId);
      if (nextHostWs) {
        sendMsg(nextHostWs, {
          type: 'secret_room:password',
          password: room.secretRoomPassword,
        });
      }
      const nextHost = room.players.get(nextHostId);
      if (nextHost) {
        broadcast(room, { type: 'toast', message: `${nextHost.name} yeni oda kurucusu oldu.` });
      }
    }
  }
  if (room.players.size === 0) {
    room.emptySince = Date.now();
  }
}

function sanitizeAvatar(raw: unknown): AvatarConfig {
  const a = (raw && typeof raw === 'object' ? raw : {}) as Partial<AvatarConfig>;
  const safeColor = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;
  const hairStyle =
    typeof a.hairStyle === 'number' && Number.isInteger(a.hairStyle) && a.hairStyle >= 0 && a.hairStyle <= 5
      ? a.hairStyle
      : 0;
  const facialHair =
    a.facialHair === 'mustache' || a.facialHair === 'beard'
      ? a.facialHair
      : 'none';
  const accessory =
    a.accessory === 'glasses' ||
    a.accessory === 'sunglasses' ||
    a.accessory === 'beanie' ||
    a.accessory === 'cap' ||
    a.accessory === 'scarf'
      ? a.accessory
      : 'none';
  return {
    jacketColor: safeColor(a.jacketColor, '#b45309'),
    skinTone: safeColor(a.skinTone, '#eac09b'),
    hairColor: safeColor(a.hairColor, '#1c1613'),
    hairStyle,
    facialHair,
    accessory,
  };
}

function sanitizeName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, 16) : '';
  return s.length > 0 ? s : 'Misafir';
}

function projectTableForPlayer(table: TableSession, playerId: string): TableSession {
  const seatIdx = table.seats.indexOf(playerId);
  const viewerSeat = seatIdx >= 0 ? seatIdx : null;
  // Never expose solo practice hands/words/fleets to spectators
  const effectivePractice = table.practiceMode && seatIdx >= 0;

  if (table.gameType === 'chess' && table.boardGame === 'battleship' && table.state) {
    return {
      ...table,
      state: projectBattleshipState(
        table.state as BattleshipFullState,
        viewerSeat,
        effectivePractice
      ),
    };
  }

  if (table.gameType === 'okey101' && table.state) {
    return {
      ...table,
      state: projectOkey101State(
        table.state as Okey101FullState,
        viewerSeat,
        effectivePractice
      ),
    };
  }
  if (table.gameType === 'cards' && table.state) {
    if (table.cardGame === 'dost_kazigi') {
      return {
        ...table,
        state: projectDostKazigiState(
          table.state as DostKazigiFullState,
          viewerSeat,
          effectivePractice
        ),
      };
    }
    return {
      ...table,
      state: projectPistiState(
        table.state as PistiFullState,
        viewerSeat,
        effectivePractice
      ),
    };
  }
  if (table.gameType === 'pictionary' && table.state) {
    if (table.drawingGame === 'fake_artist') {
      return {
        ...table,
        state: projectFakeArtistState(
          table.state as FakeArtistFullState,
          viewerSeat,
          effectivePractice
        ),
      };
    }
    if (table.drawingGame === 'telephone') {
      return {
        ...table,
        state: projectTelephoneState(
          table.state as TelephoneFullState,
          viewerSeat,
          effectivePractice
        ),
      };
    }
    if (table.drawingGame === 'exquisite_corpse') {
      return {
        ...table,
        state: projectCorpseState(
          table.state as ExquisiteCorpseFullState,
          viewerSeat,
          effectivePractice
        ),
      };
    }
    if (table.drawingGame === 'scribble_art') {
      return {
        ...table,
        state: projectScribbleArtState(
          table.state as ScribbleArtFullState,
          viewerSeat,
          effectivePractice
        ),
      };
    }
    return {
      ...table,
      state: projectPictionaryState(
        table.state as PictionaryFullState,
        viewerSeat,
        effectivePractice
      ),
    };
  }
  if (table.gameType === 'blackjack' && table.state) {
    return {
      ...table,
      state: projectBlackjackState(table.state as BlackjackFullState),
    };
  }
  return table;
}

function sendMsg(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(room: ServerRoom, msg: ServerMessage, excludeId?: string) {
  const serialized = JSON.stringify(msg);
  for (const [pid, sock] of room.sockets.entries()) {
    if (pid === excludeId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(serialized);
    }
  }
}

function broadcastTable(room: ServerRoom, table: TableSession) {
  for (const [pid, sock] of room.sockets.entries()) {
    if (sock.readyState === WebSocket.OPEN) {
      sendMsg(sock, {
        type: 'table:updated',
        table: projectTableForPlayer(table, pid),
      });
    }
  }
}

function broadcastTableToParticipants(room: ServerRoom, table: TableSession) {
  const targetIds = new Set<string>();
  for (const pid of table.seats) {
    if (pid) targetIds.add(pid);
  }
  for (const sid of table.spectatorIds ?? []) {
    targetIds.add(sid);
  }
  for (const pid of targetIds) {
    const sock = room.sockets.get(pid);
    if (sock && sock.readyState === WebSocket.OPEN) {
      sendMsg(sock, {
        type: 'table:updated',
        table: projectTableForPlayer(table, pid),
      });
    }
  }
}

function awardTableCoins(
  room: ServerRoom,
  table: TableSession,
  winnerSeats: number[],
  winReward = 220,
  participationReward = 70
) {
  const winners = new Set(winnerSeats);
  const scale = table.practiceMode ? 0.35 : 1;
  const winAmt = Math.max(25, Math.round(winReward * scale));
  const partAmt = Math.max(15, Math.round(participationReward * scale));

  for (let seatIdx = 0; seatIdx < table.seats.length; seatIdx++) {
    const pid = table.seats[seatIdx];
    if (!pid) continue;
    const p = room.players.get(pid);
    if (!p) continue;
    const isWin = winners.has(seatIdx);
    const bonus = isWin ? winAmt : partAmt;
    p.chips = (p.chips ?? STARTING_CHIPS) + bonus;
    broadcast(room, {
      type: 'player:chips',
      playerId: p.id,
      chips: p.chips,
    });
    const sock = room.sockets.get(p.id);
    if (sock && sock.readyState === WebSocket.OPEN) {
      sendMsg(sock, {
        type: 'toast',
        message: isWin
          ? `🏆 Galibiyet ödülü: +${bonus} Jeton!`
          : `🎮 Oyun ödülü: +${bonus} Jeton!`,
      });
    }
  }
}

function buildSnapshotForPlayer(room: ServerRoom, playerId: string): RoomSnapshot {
  const projectedTables: Record<string, TableSession> = {};
  for (const [tid, t] of Object.entries(room.tables)) {
    projectedTables[tid] = projectTableForPlayer(t, playerId);
  }
  return {
    roomCode: room.code,
    hostId: room.hostId,
    players: Array.from(room.players.values()),
    tables: projectedTables,
    music: room.music,
    dancerTips: room.dancerTips,
    cat: { ...room.cat },
    halayIds: [...room.halayIds],
    secretRoomUnlocked: room.secretRoomUnlockedIds.has(playerId),
    ...(room.hostId === playerId ? { secretRoomPassword: room.secretRoomPassword } : {}),
    slotLeaderboard: getSortedSlotLeaderboard(room),
  };
}

function sampleHalayTrail(
  trail: Array<{ x: number; y: number }>,
  targetDist: number
): { x: number; y: number; dx: number; dy: number } {
  if (trail.length === 0) {
    return { x: 780, y: 280, dx: -1, dy: 0 };
  }
  if (trail.length === 1) {
    const p = trail[0];
    const dir = p.x > WORLD_WIDTH - 220 ? -1 : 1;
    return {
      x: Math.max(54, Math.min(WORLD_WIDTH - 54, p.x + dir * targetDist)),
      y: p.y,
      dx: -dir,
      dy: 0,
    };
  }
  let acc = 0;
  for (let i = 0; i < trail.length - 1; i++) {
    const a = trail[i];
    const b = trail[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 0.001) continue;
    if (acc + segLen >= targetDist) {
      const ratio = (targetDist - acc) / segLen;
      return {
        x: Math.max(54, Math.min(WORLD_WIDTH - 54, a.x + (b.x - a.x) * ratio)),
        y: Math.max(106, Math.min(WORLD_HEIGHT - 54, a.y + (b.y - a.y) * ratio)),
        dx: (a.x - b.x) / segLen,
        dy: (a.y - b.y) / segLen,
      };
    }
    acc += segLen;
  }
  // Extrapolate cleanly past end of trail (e.g. stationary halay line forming)
  const last = trail[trail.length - 1];
  const prev = trail[trail.length - 2];
  let ux = last.x - prev.x;
  let uy = last.y - prev.y;
  const ulen = Math.hypot(ux, uy);
  if (ulen > 0.001) {
    ux /= ulen;
    uy /= ulen;
  } else {
    ux = last.x > WORLD_WIDTH - 220 ? -1 : 1;
    uy = 0;
  }
  const rem = targetDist - acc;
  return {
    x: Math.max(54, Math.min(WORLD_WIDTH - 54, last.x + ux * rem)),
    y: Math.max(106, Math.min(WORLD_HEIGHT - 54, last.y + uy * rem)),
    dx: -ux,
    dy: -uy,
  };
}

function syncHalayFollowers(room: ServerRoom, leaderMoving: boolean) {
  room.halayIds = room.halayIds.filter((pid) => {
    const p = room.players.get(pid);
    return Boolean(p && !p.seatedTableId && !p.spectatingTableId);
  });
  if (room.halayIds.length === 0) {
    room.halayTrail = [];
    return;
  }
  const leader = room.players.get(room.halayIds[0]);
  if (!leader) return;
  if (room.halayTrail.length === 0) {
    room.halayTrail = [{ x: leader.x, y: leader.y }];
  }

  const droppedFollowerIds: string[] = [];
  for (let i = 1; i < room.halayIds.length; i++) {
    const follower = room.players.get(room.halayIds[i]);
    if (!follower) continue;
    const sample = sampleHalayTrail(room.halayTrail, i * HALAY_SPACING);
    if (!room.secretRoomUnlockedIds.has(follower.id) && sample.x > SECRET_WALL_X - 20) {
      droppedFollowerIds.push(follower.id);
      const sock = room.sockets.get(follower.id);
      if (sock) {
        sendMsg(sock, {
          type: 'toast',
          message: 'Güvenlik seni özel odaya almadı! Önce şifreyi söylemelisin.',
        });
      }
      continue;
    }
    follower.x = Math.round(sample.x * 10) / 10;
    follower.y = Math.round(sample.y * 10) / 10;
    follower.facing = leaderMoving
      ? Math.round(Math.atan2(sample.dy, sample.dx) * 100) / 100
      : Math.PI / 2;
    follower.moving = leaderMoving;
    broadcast(room, {
      type: 'player:moved',
      playerId: follower.id,
      x: follower.x,
      y: follower.y,
      facing: follower.facing,
      moving: follower.moving,
    });
  }
  if (droppedFollowerIds.length > 0) {
    room.halayIds = room.halayIds.filter((id) => !droppedFollowerIds.includes(id));
    broadcast(room, { type: 'room:halay', halayIds: [...room.halayIds] });
  }
}

function removeFromHalay(room: ServerRoom, playerId: string, notify = true) {
  const idx = room.halayIds.indexOf(playerId);
  if (idx === -1) return;
  room.halayIds.splice(idx, 1);
  if (room.halayIds.length === 0) {
    room.halayTrail = [];
  } else {
    const newLeader = room.players.get(room.halayIds[0]);
    if (newLeader && idx === 0) {
      room.halayTrail = [{ x: newLeader.x, y: newLeader.y }];
    }
    syncHalayFollowers(room, false);
  }
  if (notify) {
    broadcast(room, { type: 'room:halay', halayIds: [...room.halayIds] });
  }
}

const blokusBotTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clearBlokusBotTimer(roomCode: string, tableId: string) {
  const key = `${roomCode}:${tableId}`;
  const existing = blokusBotTimers.get(key);
  if (existing) {
    clearTimeout(existing);
    blokusBotTimers.delete(key);
  }
}

function scheduleBlokusBotMove(room: ServerRoom, table: TableSession) {
  if (table.gameType !== 'blokus') return;
  clearBlokusBotTimer(room.code, table.tableId);
  if (table.status !== 'playing' || !table.state) return;

  const state = table.state as BlokusState;
  if (state.phase !== 'playing') return;
  const activeSlot = state.players[state.currentTurnIdx];
  if (!activeSlot || !activeSlot.isBot) return;

  const key = `${room.code}:${table.tableId}`;
  const timer = setTimeout(() => {
    blokusBotTimers.delete(key);
    if (!rooms.has(room.code)) return;
    if (table.status !== 'playing' || table.gameType !== 'blokus' || !table.state) return;
    const liveState = table.state as BlokusState;
    if (liveState.phase !== 'playing') return;
    const slot = liveState.players[liveState.currentTurnIdx];
    if (!slot || !slot.isBot) return;

    const move = findSmartBlokusMove(liveState, slot.colorIdx);
    const res = applyBlokusAction(
      liveState,
      -1,
      move
        ? {
            kind: 'place',
            pieceId: move.pieceId,
            rotation: move.rotation,
            flipped: move.flipped,
            anchorRow: move.anchorRow,
            anchorCol: move.anchorCol,
          }
        : { kind: 'pass' },
      true
    );
    table.state = res.state;
    if (res.finishedNow || res.state.phase === 'finished') {
      table.status = 'finished';
      const winnerSeats = res.state.players
        .filter((p) => !p.isBot && res.state.winnerColorIndices.includes(p.colorIdx))
        .map((p) => p.seatIndex);
      awardTableCoins(room, table, winnerSeats, 220, 75);
    }
    broadcastTable(room, table);

    if (table.status === 'playing' && res.state.phase === 'playing') {
      scheduleBlokusBotMove(room, table);
    }
  }, 560);

  blokusBotTimers.set(key, timer);
}

const abaloneBotTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clearAbaloneBotTimer(roomCode: string, tableId: string) {
  const key = `${roomCode}:${tableId}`;
  const existing = abaloneBotTimers.get(key);
  if (existing) {
    clearTimeout(existing);
    abaloneBotTimers.delete(key);
  }
}

function scheduleAbaloneBotMove(room: ServerRoom, table: TableSession) {
  if (table.gameType !== 'abalone') return;
  clearAbaloneBotTimer(room.code, table.tableId);
  if (table.status !== 'playing' || !table.state) return;

  const state = table.state as AbaloneState;
  if (state.phase !== 'playing') return;
  if (state.botColor === null || state.turn !== state.botColor) return;

  const key = `${room.code}:${table.tableId}`;
  const timer = setTimeout(() => {
    abaloneBotTimers.delete(key);
    if (!rooms.has(room.code)) return;
    if (table.status !== 'playing' || table.gameType !== 'abalone' || !table.state) return;
    const liveState = table.state as AbaloneState;
    if (liveState.phase !== 'playing') return;
    if (liveState.botColor === null || liveState.turn !== liveState.botColor) return;

    const pick = findSmartAbaloneMove(liveState, liveState.botColor);
    if (!pick) return;

    const res = applyAbaloneAction(
      liveState,
      liveState.botColor,
      { kind: 'move', marbles: pick.move.marbles, dir: pick.move.dir },
      true
    );
    table.state = res.state;
    if (res.finishedNow || res.state.phase === 'finished') {
      table.status = 'finished';
      const humanSeat = table.seats.findIndex(Boolean);
      const winnerSeats =
        res.state.winner !== null && res.state.winner !== res.state.botColor
          ? table.practiceMode
            ? humanSeat >= 0
              ? [humanSeat]
              : []
            : [res.state.winner]
          : [];
      awardTableCoins(room, table, winnerSeats, 220, 75);
    }
    broadcastTable(room, table);
  }, 580);

  abaloneBotTimers.set(key, timer);
}

function startTableGame(table: TableSession) {
  if (table.gameType === 'chess') {
    if (table.boardGame === 'turkish_checkers') {
      table.state = createInitialTurkishCheckersState();
    } else if (table.boardGame === 'battleship') {
      table.state = createInitialBattleshipState(table.battleshipOptions);
    } else {
      table.state = createInitialChessState();
    }
  } else if (table.gameType === 'tavla') {
    table.state = createInitialTavlaState();
  } else if (table.gameType === 'mangala') {
    table.state = createInitialMangalaState();
  } else if (table.gameType === 'reversi') {
    table.state = createInitialReversiState();
  } else if (table.gameType === 'okey101') {
    const occupiedSeats = table.seats
      .map((pid, idx) => (pid ? idx : -1))
      .filter((idx) => idx >= 0);
    const activeSeats = table.practiceMode ? [0, 1] : occupiedSeats;
    table.state = createInitialOkey101State(activeSeats, table.okeyOptions);
  } else if (table.gameType === 'cards') {
    const occupiedSeats = table.seats
      .map((pid, idx) => (pid ? idx : -1))
      .filter((idx) => idx >= 0);
    if (table.cardGame === 'dost_kazigi') {
      const activeSeats = table.practiceMode ? [0, 1, 2] : occupiedSeats;
      table.state = createInitialDostKazigiState(activeSeats, table.dostKazigiOptions);
    } else {
      const activeSeats = table.practiceMode ? [0, 1] : occupiedSeats;
      table.state = createInitialPistiState(activeSeats, table.pistiOptions);
    }
  } else if (table.gameType === 'pictionary') {
    const occupiedSeats = table.seats
      .map((pid, idx) => (pid ? idx : -1))
      .filter((idx) => idx >= 0);
    if (table.drawingGame === 'fake_artist') {
      const activeSeats = table.practiceMode ? [0, 1, 2] : occupiedSeats;
      table.state = createInitialFakeArtistState(activeSeats, table.fakeArtistOptions);
    } else if (table.drawingGame === 'telephone') {
      const activeSeats = table.practiceMode ? [0, 1, 2] : occupiedSeats;
      table.state = createInitialTelephoneState(activeSeats, table.telephoneOptions);
    } else if (table.drawingGame === 'exquisite_corpse') {
      const activeSeats = table.practiceMode ? [0, 1, 2] : occupiedSeats;
      table.state = createInitialCorpseState(activeSeats, table.exquisiteCorpseOptions);
    } else if (table.drawingGame === 'scribble_art') {
      const activeSeats = table.practiceMode ? [0, 1, 2] : occupiedSeats;
      table.state = createInitialScribbleArtState(activeSeats, table.scribbleArtOptions);
    } else {
      const activeSeats = table.practiceMode ? [0, 1] : occupiedSeats;
      table.state = createInitialPictionaryState(activeSeats, table.pictionaryOptions);
    }
  } else if (table.gameType === 'dice') {
    const occupiedSeats = table.seats
      .map((pid, idx) => (pid ? idx : -1))
      .filter((idx) => idx >= 0);
    const activeSeats = table.practiceMode ? [0, 1] : occupiedSeats;
    table.state = createInitialFarkleState(activeSeats, table.farkleOptions);
  } else if (table.gameType === 'koridor') {
    const occupiedSeats = table.seats
      .map((pid, idx) => (pid ? idx : -1))
      .filter((idx) => idx >= 0);
    const activeSeats = table.practiceMode ? [0, 1] : occupiedSeats;
    table.state = createInitialKoridorState(activeSeats);
  } else if (table.gameType === 'emlak') {
    const occupiedSeats = table.seats
      .map((pid, idx) => (pid ? idx : -1))
      .filter((idx) => idx >= 0);
    const activeSeats = table.practiceMode ? [0, 1] : occupiedSeats;
    table.state = createInitialEmlakState(activeSeats);
  } else if (table.gameType === 'langirt') {
    const occupiedSeats = table.seats
      .map((pid, idx) => (pid ? idx : -1))
      .filter((idx) => idx >= 0);
    const activeSeats = table.practiceMode ? [occupiedSeats[0] ?? 0] : occupiedSeats;
    table.state = createInitialLangirtState(activeSeats, table.langirtOptions, table.practiceMode);
  } else if (table.gameType === 'airhockey') {
    const occupiedSeats = table.seats
      .map((pid, idx) => (pid ? idx : -1))
      .filter((idx) => idx >= 0);
    const activeSeats = table.practiceMode ? [occupiedSeats[0] ?? 0] : occupiedSeats;
    table.state = createInitialAirHockeyState(
      activeSeats,
      table.airHockeyOptions,
      table.practiceMode
    );
  } else if (table.gameType === 'blokus') {
    const occupiedSeats = table.seats
      .map((pid, idx) => (pid ? idx : -1))
      .filter((idx) => idx >= 0);
    const activeSeats = table.practiceMode ? [occupiedSeats[0] ?? 0] : occupiedSeats;
    table.state = createInitialBlokusState(
      activeSeats,
      table.blokusOptions,
      table.practiceMode
    );
  } else if (table.gameType === 'abalone') {
    table.state = createInitialAbaloneState(table.abaloneOptions, table.practiceMode);
  } else if (table.gameType === 'roulette') {
    table.state = createInitialRouletteState();
  } else if (table.gameType === 'blackjack') {
    table.state = createInitialBlackjackState();
  }
  table.status = 'playing';
}

function standUpPlayer(room: ServerRoom, player: CafePlayer) {
  if (!player.seatedTableId) return;
  const table = room.tables[player.seatedTableId];
  const def = CAFE_TABLES.find((t) => t.id === player.seatedTableId);

  if (table) {
    // Refund any unspun roulette bets when leaving the roulette table
    if (table.gameType === 'roulette' && table.state) {
      const rState = table.state as RouletteState;
      let refund = 0;
      const keptBets = [];
      for (const bet of rState.bets) {
        if (bet.playerId === player.id) {
          refund += bet.amount;
        } else {
          keptBets.push(bet);
        }
      }
      if (refund > 0) {
        rState.bets = keptBets;
        player.chips = (player.chips ?? STARTING_CHIPS) + refund;
        broadcast(room, {
          type: 'player:chips',
          playerId: player.id,
          chips: player.chips,
        });
      }
    }

    // Refund un-dealt blackjack bet or auto-stand active turn so other players never deadlock
    if (table.gameType === 'blackjack' && table.state) {
      const bjState = table.state as BlackjackFullState;
      const { refund, payoutsByPlayer } = handleBlackjackPlayerLeave(bjState, player.id);
      if (refund > 0) {
        player.chips = (player.chips ?? STARTING_CHIPS) + refund;
        broadcast(room, {
          type: 'player:chips',
          playerId: player.id,
          chips: player.chips,
        });
      }
      for (const [pid, returned] of payoutsByPlayer.entries()) {
        const target = room.players.get(pid);
        if (target) {
          target.chips = (target.chips ?? STARTING_CHIPS) + returned;
          broadcast(room, {
            type: 'player:chips',
            playerId: target.id,
            chips: target.chips,
          });
        }
      }
    }

    const idx = table.seats.indexOf(player.id);
    if (idx !== -1) {
      table.seats[idx] = null;
    }
    table.readyPlayerIds = table.readyPlayerIds.filter((id) => id !== player.id);

    const remainingSeated = table.seats.filter(Boolean).length;
    if (table.gameType === 'roulette' || table.gameType === 'blackjack') {
      if (remainingSeated === 0) {
        table.status = 'open';
        table.practiceMode = false;
        table.state = null;
        table.readyPlayerIds = [];
      }
    } else if (table.status === 'playing' || table.status === 'finished') {
      if (table.practiceMode || remainingSeated < (def?.minPlayers ?? 2)) {
        clearBlokusBotTimer(room.code, table.tableId);
        clearAbaloneBotTimer(room.code, table.tableId);
        table.status = 'open';
        table.practiceMode = false;
        table.state = null;
        table.readyPlayerIds = [];
        if (remainingSeated > 0) {
          broadcast(room, {
            type: 'toast',
            message: `${player.name} masadan kalktı. Masa tekrar açık.`,
          });
        }
      }
    } else if (remainingSeated === 0) {
      table.practiceMode = false;
      table.state = null;
    }
    broadcastTable(room, table);
  }

  // Nudge character slightly outward from table
  if (def && player.seatIndex !== null) {
    const seat = def.seats[player.seatIndex];
    if (seat) {
      const len = Math.hypot(seat.dx, seat.dy) || 1;
      player.x = Math.max(54, Math.min(WORLD_WIDTH - 54, def.x + seat.dx + (seat.dx / len) * 26));
      player.y = Math.max(106, Math.min(WORLD_HEIGHT - 54, def.y + seat.dy + (seat.dy / len) * 26));
    }
  }
  player.seatedTableId = null;
  player.seatIndex = null;
  broadcast(room, { type: 'player:updated', player });
}

function stopSpectating(room: ServerRoom, player: CafePlayer, notifyPlayer = true) {
  if (!player.spectatingTableId) return;
  const table = room.tables[player.spectatingTableId];
  player.spectatingTableId = null;
  if (table) {
    table.spectatorIds = (table.spectatorIds ?? []).filter((id) => id !== player.id);
    broadcastTable(room, table);
  }
  if (notifyPlayer) {
    broadcast(room, { type: 'player:updated', player });
  }
}

// Periodically purge empty rooms after 3 minutes
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (room.players.size === 0 && room.emptySince && now - room.emptySince > 180_000) {
      rooms.delete(code);
    }
  }
}, 30_000);

// Tick timed drawing tables every second (Pictionary & Sahte Ressam timers)
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    for (const table of Object.values(room.tables)) {
      if (table.gameType !== 'pictionary' || table.status !== 'playing' || !table.state) {
        continue;
      }
      if (table.drawingGame === 'fake_artist') {
        const res = tickFakeArtistState(table.state as FakeArtistFullState, now);
        if (res.changed) {
          table.state = res.state;
          if (res.state.phase === 'match_finished') {
            table.status = 'finished';
          }
          broadcastTable(room, table);
        }
        continue;
      }
      if (table.drawingGame === 'telephone') {
        const res = tickTelephoneState(table.state as TelephoneFullState, now);
        if (res.changed) {
          table.state = res.state;
          broadcastTable(room, table);
        }
        continue;
      }
      if (table.drawingGame === 'exquisite_corpse') {
        const res = tickCorpseState(table.state as ExquisiteCorpseFullState, now);
        if (res.changed) {
          table.state = res.state;
          broadcastTable(room, table);
        }
        continue;
      }
      if (table.drawingGame === 'scribble_art') {
        const res = tickScribbleArtState(table.state as ScribbleArtFullState, now);
        if (res.changed) {
          table.state = res.state;
          if (res.state.phase === 'match_finished') {
            table.status = 'finished';
          }
          broadcastTable(room, table);
        }
        continue;
      }
      const res = tickPictionaryState(table.state as PictionaryFullState, now);
      if (res.changed) {
        table.state = res.state;
        if (res.state.phase === 'match_finished') {
          table.status = 'finished';
        }
        broadcastTable(room, table);
      }
    }
  }
}, 1000);

// Compact 50Hz real-time physics broadcast (skips full TableSession wrapper & React re-renders)
function broadcastRealtimeTick(room: ServerRoom, table: TableSession) {
  const recipients = new Set<string>();
  for (const pid of table.seats) {
    if (pid) recipients.add(pid);
  }
  for (const sid of table.spectatorIds ?? []) {
    if (sid) recipients.add(sid);
  }
  if (recipients.size === 0) return;

  const payload = JSON.stringify({
    type: 'table:tick',
    tableId: table.tableId,
    state: table.state,
  });
  for (const pid of recipients) {
    const ws = room.sockets.get(pid);
    if (ws && ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 16_384) {
      ws.send(payload);
    }
  }
}

// Tick real-time Langırt & Air Hockey physics tables at 60Hz (zero work when none active)
let lastRealtimeTickAt = Date.now();
setInterval(() => {
  const now = Date.now();
  const dtSec = Math.min(0.05, Math.max(0.004, (now - lastRealtimeTickAt) / 1000));
  lastRealtimeTickAt = now;

  for (const room of rooms.values()) {
    if (room.sockets.size === 0) continue;
    for (const table of Object.values(room.tables)) {
      if (table.status !== 'playing' || !table.state) continue;

      if (table.gameType === 'langirt') {
        if (table.practiceMode && (table.spectatorIds?.length ?? 0) === 0) continue;
        const lState = table.state as LangirtState;
        const { finishedNow } = stepLangirtState(lState, dtSec, now);
        if (finishedNow) {
          table.status = 'finished';
          const winnerTeam = lState.winner;
          const winnerSeats = lState.assignments
            .filter((a) => !a.isBot && a.team === winnerTeam && a.seatIndex >= 0)
            .map((a) => a.seatIndex);
          awardTableCoins(room, table, winnerSeats, 220, 75);
          broadcastTable(room, table);
        } else {
          broadcastRealtimeTick(room, table);
        }
      } else if (table.gameType === 'airhockey') {
        if (table.practiceMode && (table.spectatorIds?.length ?? 0) === 0) continue;
        const ahState = table.state as AirHockeyState;
        const { finishedNow } = stepAirHockeyState(ahState, dtSec, now);
        if (finishedNow) {
          table.status = 'finished';
          const winSeat =
            ahState.winner === 'red'
              ? ahState.seatSides.redSeat
              : ahState.winner === 'blue'
              ? ahState.seatSides.blueSeat
              : -1;
          const winnerSeats = winSeat >= 0 ? [winSeat] : [];
          awardTableCoins(room, table, winnerSeats, 200, 65);
          broadcastTable(room, table);
        } else {
          broadcastRealtimeTick(room, table);
        }
      }
    }
  }
}, 16);

// Tick wandering/sleeping cafe cat AI smoothly (4Hz only for rooms with active players)
setInterval(() => {
  const now = Date.now();
  const dt = 0.25;
  const catSpeed = 62;
  for (const room of rooms.values()) {
    if (room.sockets.size === 0) continue;
    const cat = room.cat;
    if (cat.mode === 'walking') {
      const dx = cat.targetX - cat.x;
      const dy = cat.targetY - cat.y;
      const dist = Math.hypot(dx, dy);
      const step = catSpeed * dt;
      if (dist <= step + 2) {
        cat.x = cat.targetX;
        cat.y = cat.targetY;
        const willSleep = Math.random() < 0.52;
        cat.mode = willSleep ? 'sleeping' : 'sitting';
        cat.facing = Math.PI / 2;
        room.catNextActionAt =
          now + (willSleep ? 7000 + Math.random() * 4500 : 4200 + Math.random() * 3200);
      } else {
        cat.x = Math.round((cat.x + (dx / dist) * step) * 10) / 10;
        cat.y = Math.round((cat.y + (dy / dist) * step) * 10) / 10;
        cat.facing = Math.round(Math.atan2(dy, dx) * 100) / 100;
      }
      broadcast(room, { type: 'cat:updated', cat: { ...cat } });
    } else if (now >= room.catNextActionAt) {
      const curWp = CAT_WAYPOINTS[room.catWaypointIdx] ?? CAT_WAYPOINTS[0];
      const nextIdx = curWp.next[Math.floor(Math.random() * curWp.next.length)];
      const nextWp = CAT_WAYPOINTS[nextIdx];
      room.catWaypointIdx = nextIdx;
      cat.targetX = nextWp.x;
      cat.targetY = nextWp.y;
      cat.mode = 'walking';
      cat.facing = Math.round(Math.atan2(nextWp.y - cat.y, nextWp.x - cat.x) * 100) / 100;
      broadcast(room, { type: 'cat:updated', cat: { ...cat } });
    }
  }
}, 250);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 2 * 1024 * 1024,
  });

  // Track socket liveness for Cloud Run / mobile proxy keepalive
  const socketAlive = new WeakMap<WebSocket, boolean>();
  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState !== WebSocket.OPEN) continue;
      if (socketAlive.get(client) === false) {
        client.terminate();
        continue;
      }
      socketAlive.set(client, false);
      try {
        client.ping();
      } catch {
        // Ignore transient ping error; close handler will trigger grace period
      }
    }
  }, HEARTBEAT_INTERVAL_MS);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws) => {
    socketAlive.set(ws, true);
    let currentRoom: ServerRoom | null = null;
    let currentPlayerId: string | null = null;

    ws.on('pong', () => {
      socketAlive.set(ws, true);
    });

    ws.on('error', () => {
      // Handled gracefully by close event
    });

    ws.on('message', (raw) => {
      socketAlive.set(ws, true);
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        sendMsg(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'room:leave') {
        if (currentRoom && currentPlayerId) {
          finalizePlayerDeparture(currentRoom, currentPlayerId);
          currentRoom = null;
          currentPlayerId = null;
        }
        return;
      }

      if (msg.type === 'room:create' || msg.type === 'room:join') {
        // Check seamless reconnect before creating a new player entry
        if (msg.type === 'room:join' && msg.reconnectPlayerId && msg.sessionToken) {
          const code = String(msg.roomCode ?? '')
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
          const targetRoom = rooms.get(code);
          if (
            targetRoom &&
            targetRoom.players.has(msg.reconnectPlayerId) &&
            targetRoom.sessionTokens.get(msg.reconnectPlayerId) === msg.sessionToken
          ) {
            const resumeId = msg.reconnectPlayerId;
            clearDisconnectTimer(targetRoom, resumeId);
            const prevSock = targetRoom.sockets.get(resumeId);
            if (prevSock && prevSock !== ws) {
              try {
                prevSock.terminate();
              } catch {
                // Ignore
              }
            }
            targetRoom.emptySince = null;
            targetRoom.sockets.set(resumeId, ws);
            currentRoom = targetRoom;
            currentPlayerId = resumeId;

            sendMsg(ws, {
              type: 'room:joined',
              playerId: resumeId,
              sessionToken: msg.sessionToken,
              reconnected: true,
              snapshot: buildSnapshotForPlayer(targetRoom, resumeId),
            });
            return;
          }
        }

        // Leave previous room if already in one on this socket
        if (currentRoom && currentPlayerId) {
          finalizePlayerDeparture(currentRoom, currentPlayerId);
          currentRoom = null;
          currentPlayerId = null;
        }

        let room: ServerRoom | undefined;
        if (msg.type === 'room:create') {
          room = createRoom();
        } else {
          const code = String(msg.roomCode ?? '')
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
          room = rooms.get(code);
          if (!room) {
            sendMsg(ws, {
              type: 'room:error',
              message: `"${code || '—'}" oda kodu bulunamadı. Arkadaşından kodu tekrar kontrol et.`,
            });
            return;
          }
          if (room.players.size >= 12) {
            sendMsg(ws, {
              type: 'room:error',
              message: 'Bu kafe odası şu an dolu (en fazla 12 kişi).',
            });
            return;
          }
        }

        const playerId = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        const sessionToken = crypto.randomBytes(16).toString('hex');
        const spawnOffset = (room.players.size % 5) * 38 - 76;
        const savedEco = msg.savedEconomy;
        const ownedItems = sanitizeOwnedItems(savedEco?.ownedItems);
        const cosmetics = sanitizeCosmetics(savedEco?.cosmetics, ownedItems);
        const restoredChips =
          typeof savedEco?.chips === 'number' &&
          Number.isFinite(savedEco.chips) &&
          savedEco.chips >= 0 &&
          savedEco.chips <= 500_000
            ? Math.round(savedEco.chips)
            : STARTING_CHIPS;

        const player: CafePlayer = {
          id: playerId,
          name: sanitizeName(msg.name),
          x: 780 + spawnOffset,
          y: 255 + Math.floor(room.players.size / 5) * 28,
          facing: Math.PI / 2,
          moving: false,
          avatar: sanitizeAvatar(msg.avatar),
          cosmetics,
          ownedItems,
          drink: 'none',
          chips: restoredChips,
          drunkLevel: 0,
          drunkUntil: 0,
          seatedTableId: null,
          seatIndex: null,
          spectatingTableId: null,
          chatText: null,
          chatAt: 0,
          emoteId: null,
          emoteAt: 0,
        };

        room.emptySince = null;
        if (msg.type === 'room:create' || !room.hostId || !room.players.has(room.hostId)) {
          room.hostId = playerId;
        }
        room.players.set(playerId, player);
        room.sockets.set(playerId, ws);
        room.sessionTokens.set(playerId, sessionToken);
        currentRoom = room;
        currentPlayerId = playerId;

        sendMsg(ws, {
          type: 'room:joined',
          playerId,
          sessionToken,
          snapshot: buildSnapshotForPlayer(room, playerId),
        });
        broadcast(room, { type: 'player:joined', player }, playerId);
        return;
      }

      if (!currentRoom || !currentPlayerId) return;
      const player = currentRoom.players.get(currentPlayerId);
      if (!player) return;

      if (msg.type === 'room:kick') {
        if (currentRoom.hostId !== currentPlayerId) {
          sendMsg(ws, {
            type: 'toast',
            message: 'Sadece odayı kuran kişi oyuncuları atabilir.',
          });
          return;
        }
        const targetId = typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId : '';
        if (!targetId || targetId === currentPlayerId) return;
        const targetPlayer = currentRoom.players.get(targetId);
        if (!targetPlayer) return;
        const targetWs = currentRoom.sockets.get(targetId);
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          sendMsg(targetWs, {
            type: 'room:kicked',
            reason: `${player.name} seni odadan çıkardı.`,
          });
        }
        finalizePlayerDeparture(currentRoom, targetId);
        broadcast(currentRoom, {
          type: 'toast',
          message: `${targetPlayer.name}, oda kurucusu tarafından odadan çıkarıldı.`,
        });
        return;
      }

      if (msg.type === 'player:move') {
        if (player.seatedTableId || player.spectatingTableId) return;
        const halayIdx = currentRoom.halayIds.indexOf(player.id);
        // Followers in a Halay chain are steered by the Halaybaşı
        if (halayIdx > 0) return;

        const x = Number(msg.x);
        const y = Number(msg.y);
        const facing = Number(msg.facing);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(facing)) return;
        const hasSecretAccess = currentRoom.secretRoomUnlockedIds.has(player.id);
        let nextX = hasSecretAccess
          ? Math.max(48, Math.min(WORLD_WIDTH - 48, x))
          : Math.max(48, Math.min(SECRET_WALL_X - 18, x));
        const nextY = Math.max(98, Math.min(WORLD_HEIGHT - 48, y));
        // Prevent walking through solid upper/lower sections of the dividing wall
        const inWallBand =
          nextX > SECRET_WALL_X - 16 && nextX < SECRET_WALL_X + SECRET_WALL_W + 16;
        const inDoorOpening =
          nextY >= SECRET_DOOR_Y_TOP + 8 && nextY <= SECRET_DOOR_Y_BOTTOM - 8;
        if (inWallBand && !inDoorOpening) {
          nextX =
            player.x <= SECRET_WALL_X + SECRET_WALL_W / 2
              ? SECRET_WALL_X - 18
              : SECRET_WALL_X + SECRET_WALL_W + 18;
        }
        // Prevent walking through solid upper section of the hidden room dividing wall
        const inHiddenWallBand =
          nextX > HIDDEN_WALL_X - 16 && nextX < HIDDEN_WALL_X + HIDDEN_WALL_W + 16;
        const inHiddenPassage =
          nextY >= HIDDEN_PASSAGE_Y_TOP + 6 && nextY <= WORLD_HEIGHT - 44;
        if (inHiddenWallBand && !inHiddenPassage) {
          nextX =
            player.x <= HIDDEN_WALL_X + HIDDEN_WALL_W / 2
              ? HIDDEN_WALL_X - 18
              : HIDDEN_WALL_X + HIDDEN_WALL_W + 18;
        }
        player.x = nextX;
        player.y = nextY;
        player.facing = facing;
        player.moving = Boolean(msg.moving);
        broadcast(
          currentRoom,
          {
            type: 'player:moved',
            playerId: player.id,
            x: player.x,
            y: player.y,
            facing: player.facing,
            moving: player.moving,
          },
          player.id
        );

        if (halayIdx === 0 && currentRoom.halayIds.length > 1) {
          const head = currentRoom.halayTrail[0];
          if (!head || Math.hypot(player.x - head.x, player.y - head.y) >= 6) {
            currentRoom.halayTrail.unshift({ x: player.x, y: player.y });
            const maxLen = Math.max(40, currentRoom.halayIds.length * 16);
            if (currentRoom.halayTrail.length > maxLen) {
              currentRoom.halayTrail.length = maxLen;
            }
          }
          syncHalayFollowers(currentRoom, player.moving);
        }
        return;
      }

      if (msg.type === 'player:chat') {
        const text = String(msg.text ?? '').trim().slice(0, 72);
        if (!text) return;
        player.chatText = text;
        player.chatAt = Date.now();
        broadcast(currentRoom, { type: 'player:updated', player });
        return;
      }

      if (msg.type === 'player:drink') {
        const validDrinks: DrinkType[] = ['none', 'tea', 'coffee', 'cocktail', 'whiskey', 'raki'];
        const drink: DrinkType = validDrinks.includes(msg.drink) ? msg.drink : 'none';
        if (isAlcoholicDrink(drink) && !currentRoom.secretRoomUnlockedIds.has(player.id)) {
          sendMsg(ws, {
            type: 'toast',
            message: 'VIP kokteyl barı için önce özel odaya girmelisin.',
          });
          return;
        }
        const now = Date.now();
        player.drink = drink;
        if (isAlcoholicDrink(drink)) {
          const activeBuzz = (player.drunkUntil ?? 0) > now ? (player.drunkLevel ?? 0) : 0;
          player.drunkLevel = Math.min(3, activeBuzz + 1);
          player.drunkUntil = now + 42_000;
        } else if (drink === 'coffee' && (player.drunkLevel ?? 0) > 0) {
          const nextLevel = Math.max(0, (player.drunkLevel ?? 0) - 1);
          player.drunkLevel = nextLevel;
          player.drunkUntil = nextLevel > 0 ? now + 22_000 : 0;
        }
        broadcast(currentRoom, { type: 'player:updated', player });
        return;
      }

      if (msg.type === 'casino:refill') {
        const currentChips = player.chips ?? STARTING_CHIPS;
        if (currentChips >= 250) {
          sendMsg(ws, {
            type: 'toast',
            message: 'Bakiyen hâlâ yeterli (250 jetonun altında ücretsiz kasa avansı açılır).',
          });
          return;
        }
        player.chips = currentChips + 500;
        broadcast(currentRoom, {
          type: 'player:chips',
          playerId: player.id,
          chips: player.chips,
        });
        sendMsg(ws, {
          type: 'toast',
          message: '+500 ücretsiz kafe jetonu eklendi!',
        });
        return;
      }

      if (msg.type === 'shop:buy') {
        const item = getShopItem(String(msg.itemId ?? ''));
        if (!item) return;
        const owned = player.ownedItems ?? [];
        if (owned.includes(item.id)) {
          sendMsg(ws, { type: 'toast', message: 'Bu ürüne zaten sahipsin.' });
          return;
        }
        const currentChips = player.chips ?? STARTING_CHIPS;
        if (currentChips < item.price) {
          sendMsg(ws, {
            type: 'toast',
            message: `Yetersiz jeton! ${item.price - currentChips} jeton daha gerekiyor.`,
          });
          return;
        }
        player.chips = currentChips - item.price;
        player.ownedItems = [...owned, item.id];
        player.cosmetics = {
          ...(player.cosmetics ?? DEFAULT_COSMETICS),
          [item.category]: item.id,
        };
        broadcast(currentRoom, {
          type: 'player:chips',
          playerId: player.id,
          chips: player.chips,
        });
        broadcast(currentRoom, { type: 'player:updated', player });
        sendMsg(ws, {
          type: 'toast',
          message: `${item.name} satın alındı ve kuşanıldı!`,
        });
        return;
      }

      if (msg.type === 'shop:equip') {
        const validCats: ShopCategory[] = ['hat', 'eyewear', 'outfit', 'aura', 'title'];
        const category = msg.category;
        if (!validCats.includes(category)) return;
        const itemId = String(msg.itemId ?? '');
        const defaultVal = category === 'outfit' ? 'default' : 'none';
        if (itemId !== defaultVal) {
          const item = getShopItem(itemId);
          if (!item || item.category !== category) return;
          if (!(player.ownedItems ?? []).includes(itemId)) {
            sendMsg(ws, { type: 'toast', message: 'Önce bu ürünü mağazadan satın almalısın.' });
            return;
          }
        }
        player.cosmetics = {
          ...(player.cosmetics ?? DEFAULT_COSMETICS),
          [category]: itemId,
        };
        broadcast(currentRoom, { type: 'player:updated', player });
        return;
      }

      if (msg.type === 'slot:spin') {
        if (!currentRoom.secretRoomUnlockedIds.has(player.id)) {
          sendMsg(ws, { type: 'toast', message: 'Önce özel odaya girmelisin.' });
          return;
        }
        if (player.seatedTableId || player.spectatingTableId) return;
        const machine = SLOT_MACHINES.find((m) => m.id === msg.machineId);
        if (!machine) return;
        const bet = Number(msg.bet);
        if (!SLOT_BET_OPTIONS.includes(bet as (typeof SLOT_BET_OPTIONS)[number])) return;

        const now = Date.now();
        const prevSpin = currentRoom.lastSlotSpinAt.get(player.id) ?? 0;
        if (now - prevSpin < 750) return;

        const currentChips = player.chips ?? STARTING_CHIPS;
        if (currentChips < bet) {
          sendMsg(ws, {
            type: 'toast',
            message: 'Yetersiz fiş! Ücretsiz kasa avansı alabilirsin.',
          });
          return;
        }

        currentRoom.lastSlotSpinAt.set(player.id, now);
        const reels: [SlotSymbolId, SlotSymbolId, SlotSymbolId] = [
          pickWeightedSlotSymbol(),
          pickWeightedSlotSymbol(),
          pickWeightedSlotSymbol(),
        ];
        const evalRes = evaluateSlotSpin(bet, reels);
        player.chips = currentChips - bet + evalRes.payout;

        const result: SlotSpinResult = {
          machineId: machine.id,
          playerId: player.id,
          bet,
          reels,
          payout: evalRes.payout,
          chips: player.chips,
          isJackpot: evalRes.isJackpot,
          label: evalRes.label,
          at: now,
        };

        const prevScore = currentRoom.slotScores.get(player.id);
        const updatedScore: SlotLeaderboardEntry = {
          playerId: player.id,
          playerName: player.name,
          jacketColor: player.avatar.jacketColor,
          totalWon: (prevScore?.totalWon ?? 0) + evalRes.payout,
          bestWin: Math.max(prevScore?.bestWin ?? 0, evalRes.payout),
          spins: (prevScore?.spins ?? 0) + 1,
          jackpots: (prevScore?.jackpots ?? 0) + (evalRes.isJackpot ? 1 : 0),
          netProfit: (prevScore?.netProfit ?? 0) + (evalRes.payout - bet),
          updatedAt: now,
        };
        currentRoom.slotScores.set(player.id, updatedScore);

        sendMsg(ws, { type: 'slot:result', result });
        broadcast(currentRoom, {
          type: 'slot:leaderboard',
          leaderboard: getSortedSlotLeaderboard(currentRoom),
        });
        broadcast(currentRoom, {
          type: 'player:chips',
          playerId: player.id,
          chips: player.chips,
        });
        if (evalRes.isJackpot) {
          broadcast(currentRoom, {
            type: 'toast',
            message: `🎰 ${player.name}, ${machine.label} makinesinde JACKPOT tutturdu! (+${evalRes.payout} fiş)`,
          });
        }
        return;
      }

      if (msg.type === 'player:emote') {
        const valid = CAFE_EMOTES.some((e) => e.id === msg.emoteId);
        if (!valid) return;
        const now = Date.now();
        if (now - (player.emoteAt ?? 0) < 450) return;
        const emoteId = msg.emoteId as CafeEmoteId;
        player.emoteId = emoteId;
        player.emoteAt = now;
        broadcast(currentRoom, {
          type: 'player:emote',
          playerId: player.id,
          emoteId,
          at: now,
        });
        return;
      }

      if (msg.type === 'room:music') {
        let changed = false;
        if (typeof msg.trackId === 'string' && CAFE_TRACKS.some((t) => t.id === msg.trackId)) {
          currentRoom.music.trackId = msg.trackId as CafeTrackId;
          changed = true;
        }
        if (typeof msg.playing === 'boolean') {
          currentRoom.music.playing = msg.playing;
          changed = true;
        }
        if (changed) {
          currentRoom.music.updatedBy = player.name;
          broadcast(currentRoom, {
            type: 'room:music',
            music: { ...currentRoom.music },
          });
        }
        return;
      }

      if (msg.type === 'dancer:tip') {
        if (player.seatedTableId || player.spectatingTableId) return;
        const dist = Math.hypot(player.x - DANCER_POS.x, player.y - DANCER_POS.y);
        if (dist > 185) return;
        const now = Date.now();
        const prevTipAt = currentRoom.lastTipAt.get(player.id) ?? 0;
        if (now - prevTipAt < 350) return;
        currentRoom.lastTipAt.set(player.id, now);

        const amount =
          DANCER_TIP_AMOUNTS[Math.floor(Math.random() * DANCER_TIP_AMOUNTS.length)];
        const phrase =
          DANCER_TIP_PHRASES[Math.floor(Math.random() * DANCER_TIP_PHRASES.length)];
        currentRoom.dancerTips += amount;

        const tip: DancerTipEvent = {
          id: `tip-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          playerId: player.id,
          playerName: player.name,
          fromX: player.x,
          fromY: player.y,
          at: now,
          amount,
          phrase,
        };

        broadcast(currentRoom, {
          type: 'dancer:tipped',
          tip,
          totalTips: currentRoom.dancerTips,
        });
        return;
      }

      if (msg.type === 'cat:pet') {
        if (player.seatedTableId || player.spectatingTableId) return;
        const cat = currentRoom.cat;
        const dist = Math.hypot(player.x - cat.x, player.y - cat.y);
        if (dist > 155) return;
        const now = Date.now();
        const prevPet = currentRoom.lastCatPetAt.get(player.id) ?? 0;
        if (now - prevPet < 450) return;
        currentRoom.lastCatPetAt.set(player.id, now);

        cat.mode = 'sitting';
        cat.targetX = cat.x;
        cat.targetY = cat.y;
        cat.facing = Math.PI / 2;
        cat.pettedAt = now;
        cat.pettedBy = player.name;
        cat.petCount += 1;
        currentRoom.catNextActionAt = now + 4800;

        const reaction = CAT_REACTIONS[Math.floor(Math.random() * CAT_REACTIONS.length)];
        const event: CatPetEvent = {
          id: `pet-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          playerId: player.id,
          playerName: player.name,
          at: now,
          reaction,
        };
        broadcast(currentRoom, {
          type: 'cat:petted',
          event,
          cat: { ...cat },
        });
        return;
      }

      if (msg.type === 'halay:toggle') {
        if (player.seatedTableId || player.spectatingTableId) return;
        if (currentRoom.halayIds.includes(player.id)) {
          removeFromHalay(currentRoom, player.id, true);
          return;
        }
        if (currentRoom.halayIds.length === 0) {
          currentRoom.halayIds = [player.id];
          currentRoom.halayTrail = [{ x: player.x, y: player.y }];
          broadcast(currentRoom, { type: 'room:halay', halayIds: [...currentRoom.halayIds] });
          broadcast(currentRoom, {
            type: 'toast',
            message: `${player.name} mendili kaptı, halaybaşı oldu!`,
          });
        } else {
          currentRoom.halayIds.push(player.id);
          syncHalayFollowers(currentRoom, false);
          broadcast(currentRoom, { type: 'room:halay', halayIds: [...currentRoom.halayIds] });
          broadcast(currentRoom, {
            type: 'toast',
            message: `${player.name} el ele halaya katıldı! (${currentRoom.halayIds.length} kişi)`,
          });
        }
        return;
      }

      if (msg.type === 'halay:leave') {
        removeFromHalay(currentRoom, player.id, true);
        return;
      }

      if (msg.type === 'secret_room:unlock') {
        if (currentRoom.secretRoomUnlockedIds.has(player.id)) {
          sendMsg(ws, {
            type: 'secret_room:result',
            ok: true,
            message: 'Geçiş iznin zaten açık, buyurun!',
          });
          return;
        }
        const attempt = typeof msg.password === 'string' ? msg.password.trim().slice(0, 32) : '';
        if (!attempt) {
          sendMsg(ws, {
            type: 'secret_room:result',
            ok: false,
            message: 'Şifreyi söylemeden geçiş yok!',
          });
          return;
        }
        if (passwordsMatch(attempt, currentRoom.secretRoomPassword)) {
          currentRoom.secretRoomUnlockedIds.add(player.id);
          sendMsg(ws, {
            type: 'secret_room:result',
            ok: true,
            message: 'Doğru şifre! Buyurun, hoş geldiniz.',
          });
        } else {
          sendMsg(ws, {
            type: 'secret_room:result',
            ok: false,
            message: 'Yanlış şifre! Buradan geçiş yasak.',
          });
        }
        return;
      }

      if (msg.type === 'secret_room:set_password') {
        if (currentRoom.hostId !== currentPlayerId) {
          sendMsg(ws, {
            type: 'toast',
            message: 'Sadece oda kurucusu özel oda şifresini değiştirebilir.',
          });
          return;
        }
        const nextPwd =
          typeof msg.password === 'string'
            ? msg.password.trim().replace(/\s+/g, ' ').slice(0, 24)
            : '';
        if (nextPwd.length < 2) {
          sendMsg(ws, {
            type: 'toast',
            message: 'Şifre en az 2 karakter olmalıdır.',
          });
          return;
        }
        currentRoom.secretRoomPassword = nextPwd;
        sendMsg(ws, {
          type: 'secret_room:password',
          password: nextPwd,
        });
        sendMsg(ws, {
          type: 'toast',
          message: `Özel oda şifresi "${nextPwd}" olarak güncellendi.`,
        });
        return;
      }

      if (msg.type === 'table:sit') {
        const def = CAFE_TABLES.find((t) => t.id === msg.tableId);
        const table = currentRoom.tables[msg.tableId];
        if (!def || !table) return;

        if (def.x > SECRET_WALL_X && !currentRoom.secretRoomUnlockedIds.has(player.id)) {
          sendMsg(ws, {
            type: 'toast',
            message: 'Bu masaya oturmak için önce özel odaya girmelisin.',
          });
          return;
        }

        if (player.seatedTableId === table.tableId) return;

        // Prevent joining an already-started game unless open or drop-in casino table
        const isDropInCasino = table.gameType === 'roulette' || table.gameType === 'blackjack';
        if (table.status === 'playing' && !table.practiceMode && !isDropInCasino) {
          sendMsg(ws, {
            type: 'toast',
            message: 'Bu masada oyun devam ediyor. Bitmesini bekleyebilirsin.',
          });
          return;
        }

        // If practice mode was running solo and a real friend sits, reset to open lobby so they can play together!
        if (table.practiceMode && !isDropInCasino) {
          clearBlokusBotTimer(currentRoom.code, table.tableId);
          clearAbaloneBotTimer(currentRoom.code, table.tableId);
          table.practiceMode = false;
          table.status = 'open';
          table.state = null;
          table.readyPlayerIds = [];
        }

        let targetSeat =
          typeof msg.seatIndex === 'number' &&
          msg.seatIndex >= 0 &&
          msg.seatIndex < def.maxPlayers &&
          table.seats[msg.seatIndex] === null
            ? msg.seatIndex
            : table.seats.findIndex((s) => s === null);

        if (targetSeat === -1) {
          sendMsg(ws, { type: 'toast', message: 'Bu masada boş sandalye kalmadı.' });
          return;
        }

        if (player.spectatingTableId) {
          stopSpectating(currentRoom, player, false);
        }
        if (player.seatedTableId) {
          standUpPlayer(currentRoom, player);
        }
        removeFromHalay(currentRoom, player.id, true);

        table.seats[targetSeat] = player.id;
        player.seatedTableId = table.tableId;
        player.seatIndex = targetSeat;
        player.x = def.x + def.seats[targetSeat].dx;
        player.y = def.y + def.seats[targetSeat].dy;
        player.facing = def.seats[targetSeat].facing;
        player.moving = false;

        // Drop-in Casino tables (Roulette & Blackjack) open immediately for simultaneous players
        if (isDropInCasino && (table.status !== 'playing' || !table.state)) {
          table.practiceMode = false;
          table.readyPlayerIds = [];
          table.state =
            table.gameType === 'blackjack'
              ? createInitialBlackjackState()
              : createInitialRouletteState();
          table.status = 'playing';
        }

        broadcast(currentRoom, { type: 'player:updated', player });
        broadcastTable(currentRoom, table);
        return;
      }

      if (msg.type === 'table:leave') {
        if (player.spectatingTableId) {
          stopSpectating(currentRoom, player, true);
        }
        standUpPlayer(currentRoom, player);
        return;
      }

      if (msg.type === 'table:spectate') {
        const def = CAFE_TABLES.find((t) => t.id === msg.tableId);
        const table = currentRoom.tables[msg.tableId];
        if (!def || !table) return;

        if (def.x > SECRET_WALL_X && !currentRoom.secretRoomUnlockedIds.has(player.id)) {
          sendMsg(ws, {
            type: 'toast',
            message: 'Bu masayı izlemek için önce özel odaya girmelisin.',
          });
          return;
        }

        // Already seated or already spectating this table
        if (player.seatedTableId === table.tableId || player.spectatingTableId === table.tableId) {
          return;
        }

        if (player.seatedTableId) {
          standUpPlayer(currentRoom, player);
        }
        if (player.spectatingTableId) {
          stopSpectating(currentRoom, player, false);
        }
        removeFromHalay(currentRoom, player.id, true);

        const list = table.spectatorIds ?? [];
        if (!list.includes(player.id)) {
          table.spectatorIds = [...list, player.id];
        }
        player.spectatingTableId = table.tableId;
        player.moving = false;

        broadcast(currentRoom, { type: 'player:updated', player });
        broadcastTable(currentRoom, table);
        return;
      }

      if (msg.type === 'table:stop_spectate') {
        stopSpectating(currentRoom, player, true);
        return;
      }

      if (msg.type === 'table:ready') {
        if (!player.seatedTableId) return;
        const table = currentRoom.tables[player.seatedTableId];
        const def = CAFE_TABLES.find((t) => t.id === player.seatedTableId);
        if (!table || !def || table.status === 'playing') return;

        if (table.readyPlayerIds.includes(player.id)) {
          table.readyPlayerIds = table.readyPlayerIds.filter((id) => id !== player.id);
        } else {
          table.readyPlayerIds.push(player.id);
        }

        const seatedIds = table.seats.filter((id): id is string => id !== null);
        if (
          seatedIds.length >= def.minPlayers &&
          seatedIds.every((id) => table.readyPlayerIds.includes(id))
        ) {
          table.practiceMode = false;
          startTableGame(table);
          if (table.gameType === 'blokus') {
            scheduleBlokusBotMove(currentRoom, table);
          }
        }

        broadcastTable(currentRoom, table);
        return;
      }

      if (msg.type === 'table:start_practice') {
        if (!player.seatedTableId) return;
        const table = currentRoom.tables[player.seatedTableId];
        if (!table || table.status === 'playing') return;
        const seatedCount = table.seats.filter(Boolean).length;
        if (seatedCount !== 1) {
          sendMsg(ws, {
            type: 'toast',
            message: 'Masada başka oyuncu varken birlikte Hazır verip oynayabilirsiniz.',
          });
          return;
        }
        table.practiceMode = true;
        startTableGame(table);
        if (table.gameType === 'blokus') {
          scheduleBlokusBotMove(currentRoom, table);
        } else if (table.gameType === 'abalone') {
          scheduleAbaloneBotMove(currentRoom, table);
        }
        broadcastTable(currentRoom, table);
        return;
      }

      if (msg.type === 'table:update_options') {
        if (!player.seatedTableId) return;
        const table = currentRoom.tables[player.seatedTableId];
        if (!table || table.status !== 'open') return;

        if (table.gameType === 'chess') {
          let changed = false;
          if (
            msg.boardGame === 'chess' ||
            msg.boardGame === 'turkish_checkers' ||
            msg.boardGame === 'battleship'
          ) {
            table.boardGame = msg.boardGame as BoardGameType;
            changed = true;
          }
          if (msg.battleshipOptions) {
            const prev: BattleshipOptions = table.battleshipOptions ?? {
              ...DEFAULT_BATTLESHIP_OPTIONS,
            };
            const inc = msg.battleshipOptions;
            table.battleshipOptions = {
              extraTurnOnHit:
                typeof inc.extraTurnOnHit === 'boolean'
                  ? inc.extraTurnOnHit
                  : prev.extraTurnOnHit,
              noTouch: typeof inc.noTouch === 'boolean' ? inc.noTouch : prev.noTouch,
            };
            changed = true;
          }
          if (changed) {
            table.readyPlayerIds = [];
            broadcastTable(currentRoom, table);
          }
          return;
        }

        if (table.gameType === 'okey101' && msg.options) {
          const incoming = msg.options;
          const prev: Okey101Options = table.okeyOptions ?? { ...DEFAULT_OKEY101_OPTIONS };
          table.okeyOptions = {
            paired: typeof incoming.paired === 'boolean' ? incoming.paired : prev.paired,
            katlamali: typeof incoming.katlamali === 'boolean' ? incoming.katlamali : prev.katlamali,
            eseKatlamasiz:
              typeof incoming.eseKatlamasiz === 'boolean'
                ? incoming.eseKatlamasiz
                : prev.eseKatlamasiz,
            yandanAlmaCezali:
              typeof incoming.yandanAlmaCezali === 'boolean'
                ? incoming.yandanAlmaCezali
                : prev.yandanAlmaCezali,
            islekAtmaCezali:
              typeof incoming.islekAtmaCezali === 'boolean'
                ? incoming.islekAtmaCezali
                : prev.islekAtmaCezali,
            okeyAtmaCarpani:
              typeof incoming.okeyAtmaCarpani === 'boolean'
                ? incoming.okeyAtmaCarpani
                : prev.okeyAtmaCarpani,
          };
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'cards') {
          if (msg.cardGame === 'pisti' || msg.cardGame === 'dost_kazigi') {
            table.cardGame = msg.cardGame as CardGameType;
          }
          if (msg.pistiOptions) {
            const prev: PistiOptions = table.pistiOptions ?? { ...DEFAULT_PISTI_OPTIONS };
            const inc = msg.pistiOptions;
            table.pistiOptions = {
              targetScore:
                inc.targetScore === 51 || inc.targetScore === 101 || inc.targetScore === 151
                  ? inc.targetScore
                  : prev.targetScore,
              paired: typeof inc.paired === 'boolean' ? inc.paired : prev.paired,
            };
          }
          if (msg.dostKazigiOptions) {
            const prev: DostKazigiOptions = table.dostKazigiOptions ?? {
              ...DEFAULT_DOST_KAZIGI_OPTIONS,
            };
            const inc = msg.dostKazigiOptions;
            table.dostKazigiOptions = {
              totalRounds:
                inc.totalRounds === 3 || inc.totalRounds === 5 || inc.totalRounds === 7
                  ? inc.totalRounds
                  : prev.totalRounds,
            };
          }
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'pictionary') {
          if (
            msg.drawingGame === 'pictionary' ||
            msg.drawingGame === 'fake_artist' ||
            msg.drawingGame === 'telephone' ||
            msg.drawingGame === 'exquisite_corpse' ||
            msg.drawingGame === 'scribble_art'
          ) {
            table.drawingGame = msg.drawingGame as DrawingGameType;
          }
          if (msg.pictionaryOptions) {
            const prev: PictionaryOptions = table.pictionaryOptions ?? {
              ...DEFAULT_PICTIONARY_OPTIONS,
            };
            const inc = msg.pictionaryOptions;
            table.pictionaryOptions = {
              roundsPerPlayer:
                inc.roundsPerPlayer === 1 ||
                inc.roundsPerPlayer === 2 ||
                inc.roundsPerPlayer === 3
                  ? inc.roundsPerPlayer
                  : prev.roundsPerPlayer,
              drawSeconds:
                inc.drawSeconds === 60 || inc.drawSeconds === 75 || inc.drawSeconds === 90
                  ? inc.drawSeconds
                  : prev.drawSeconds,
              category:
                inc.category === 'all' ||
                inc.category === 'daily' ||
                inc.category === 'animals' ||
                inc.category === 'food' ||
                inc.category === 'places'
                  ? inc.category
                  : prev.category,
              invisibleInk:
                typeof inc.invisibleInk === 'boolean' ? inc.invisibleInk : prev.invisibleInk,
            };
          }
          if (msg.fakeArtistOptions) {
            const prev: FakeArtistOptions = table.fakeArtistOptions ?? {
              ...DEFAULT_FAKE_ARTIST_OPTIONS,
            };
            const inc = msg.fakeArtistOptions;
            table.fakeArtistOptions = {
              totalRounds:
                inc.totalRounds === 1 || inc.totalRounds === 3 || inc.totalRounds === 5
                  ? inc.totalRounds
                  : prev.totalRounds,
              strokesPerPlayer:
                inc.strokesPerPlayer === 2 || inc.strokesPerPlayer === 3
                  ? inc.strokesPerPlayer
                  : prev.strokesPerPlayer,
              strokeSeconds:
                inc.strokeSeconds === 20 ||
                inc.strokeSeconds === 30 ||
                inc.strokeSeconds === 45
                  ? inc.strokeSeconds
                  : prev.strokeSeconds,
              category:
                inc.category === 'all' ||
                inc.category === 'daily' ||
                inc.category === 'animals' ||
                inc.category === 'food' ||
                inc.category === 'places'
                  ? inc.category
                  : prev.category,
            };
          }
          if (msg.telephoneOptions) {
            const prev: TelephoneOptions = table.telephoneOptions ?? {
              ...DEFAULT_TELEPHONE_OPTIONS,
            };
            const inc = msg.telephoneOptions;
            table.telephoneOptions = {
              drawSeconds:
                inc.drawSeconds === 45 || inc.drawSeconds === 60 || inc.drawSeconds === 90
                  ? inc.drawSeconds
                  : prev.drawSeconds,
              writeSeconds:
                inc.writeSeconds === 30 || inc.writeSeconds === 45
                  ? inc.writeSeconds
                  : prev.writeSeconds,
              invisibleInk:
                typeof inc.invisibleInk === 'boolean' ? inc.invisibleInk : prev.invisibleInk,
            };
          }
          if (msg.exquisiteCorpseOptions) {
            const prev: ExquisiteCorpseOptions = table.exquisiteCorpseOptions ?? {
              ...DEFAULT_EXQUISITE_CORPSE_OPTIONS,
            };
            const inc = msg.exquisiteCorpseOptions;
            table.exquisiteCorpseOptions = {
              drawSeconds:
                inc.drawSeconds === 45 || inc.drawSeconds === 60 || inc.drawSeconds === 90
                  ? inc.drawSeconds
                  : prev.drawSeconds,
              themeMode:
                inc.themeMode === 'free' || inc.themeMode === 'themed'
                  ? inc.themeMode
                  : prev.themeMode,
              invisibleInk:
                typeof inc.invisibleInk === 'boolean' ? inc.invisibleInk : prev.invisibleInk,
            };
          }
          if (msg.scribbleArtOptions) {
            const prev: ScribbleArtOptions = table.scribbleArtOptions ?? {
              ...DEFAULT_SCRIBBLE_ART_OPTIONS,
            };
            const inc = msg.scribbleArtOptions;
            table.scribbleArtOptions = {
              totalRounds:
                inc.totalRounds === 1 || inc.totalRounds === 2 || inc.totalRounds === 3
                  ? inc.totalRounds
                  : prev.totalRounds,
              drawSeconds:
                inc.drawSeconds === 45 || inc.drawSeconds === 60 || inc.drawSeconds === 90
                  ? inc.drawSeconds
                  : prev.drawSeconds,
              scribbleSource:
                inc.scribbleSource === 'shared' || inc.scribbleSource === 'players'
                  ? inc.scribbleSource
                  : prev.scribbleSource,
              invisibleInk:
                typeof inc.invisibleInk === 'boolean' ? inc.invisibleInk : prev.invisibleInk,
            };
          }
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'dice') {
          if (msg.diceGame === 'farkle') {
            table.diceGame = msg.diceGame as DiceGameType;
          }
          if (msg.farkleOptions) {
            const prev: FarkleOptions = table.farkleOptions ?? { ...DEFAULT_FARKLE_OPTIONS };
            const inc = msg.farkleOptions;
            table.farkleOptions = {
              targetScore:
                inc.targetScore === 5000 || inc.targetScore === 10000
                  ? inc.targetScore
                  : prev.targetScore,
              entryThreshold:
                inc.entryThreshold === 0 || inc.entryThreshold === 500
                  ? inc.entryThreshold
                  : prev.entryThreshold,
            };
          }
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
          return;
        }
        if (table.gameType === 'reversi' && msg.reversiOptions) {
          const prev: ReversiOptions = table.reversiOptions ?? { ...DEFAULT_REVERSI_OPTIONS };
          const inc = msg.reversiOptions;
          table.reversiOptions = {
            showMoveHints:
              typeof inc.showMoveHints === 'boolean' ? inc.showMoveHints : prev.showMoveHints,
          };
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
          return;
        }
        if (table.gameType === 'langirt' && msg.langirtOptions) {
          const prev: LangirtOptions = table.langirtOptions ?? { ...DEFAULT_LANGIRT_OPTIONS };
          const inc = msg.langirtOptions;
          table.langirtOptions = {
            targetScore:
              inc.targetScore === 5 || inc.targetScore === 7 || inc.targetScore === 10
                ? inc.targetScore
                : prev.targetScore,
            ballSpeed:
              inc.ballSpeed === 'normal' || inc.ballSpeed === 'turbo'
                ? inc.ballSpeed
                : prev.ballSpeed,
          };
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
          return;
        }
        if (table.gameType === 'airhockey' && msg.airHockeyOptions) {
          const prev: AirHockeyOptions = table.airHockeyOptions ?? {
            ...DEFAULT_AIR_HOCKEY_OPTIONS,
          };
          const inc = msg.airHockeyOptions;
          table.airHockeyOptions = {
            targetScore:
              inc.targetScore === 5 || inc.targetScore === 7 || inc.targetScore === 10
                ? inc.targetScore
                : prev.targetScore,
            puckSpeed:
              inc.puckSpeed === 'normal' || inc.puckSpeed === 'turbo'
                ? inc.puckSpeed
                : prev.puckSpeed,
          };
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
          return;
        }
        if (table.gameType === 'blokus' && msg.blokusOptions) {
          const prev: BlokusOptions = table.blokusOptions ?? { ...DEFAULT_BLOKUS_OPTIONS };
          const inc = msg.blokusOptions;
          table.blokusOptions = {
            boardMode:
              inc.boardMode === 'auto' ||
              inc.boardMode === 'duo14' ||
              inc.boardMode === 'classic20'
                ? inc.boardMode
                : prev.boardMode,
          };
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
          return;
        }
        if (table.gameType === 'abalone' && msg.abaloneOptions) {
          const prev: AbaloneOptions = table.abaloneOptions ?? { ...DEFAULT_ABALONE_OPTIONS };
          const inc = msg.abaloneOptions;
          table.abaloneOptions = {
            layout:
              inc.layout === 'classic' || inc.layout === 'belgian' || inc.layout === 'german'
                ? inc.layout
                : prev.layout,
          };
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
          return;
        }
        return;
      }

      if (msg.type === 'table:switch_seat') {
        if (!player.seatedTableId || player.seatIndex === null) return;
        const table = currentRoom.tables[player.seatedTableId];
        const def = CAFE_TABLES.find((t) => t.id === player.seatedTableId);
        if (!table || !def || table.status !== 'open') return;
        const targetSeat = Number(msg.seatIndex);
        if (
          !Number.isInteger(targetSeat) ||
          targetSeat < 0 ||
          targetSeat >= def.maxPlayers ||
          table.seats[targetSeat] !== null
        ) {
          return;
        }
        const prevSeat = table.seats.indexOf(player.id);
        if (prevSeat !== -1) table.seats[prevSeat] = null;
        table.seats[targetSeat] = player.id;
        table.readyPlayerIds = table.readyPlayerIds.filter((id) => id !== player.id);
        player.seatIndex = targetSeat;
        player.x = def.x + def.seats[targetSeat].dx;
        player.y = def.y + def.seats[targetSeat].dy;
        player.facing = def.seats[targetSeat].facing;
        broadcast(currentRoom, { type: 'player:updated', player });
        broadcastTable(currentRoom, table);
        return;
      }

      if (msg.type === 'table:rematch') {
        if (!player.seatedTableId) return;
        const table = currentRoom.tables[player.seatedTableId];
        const def = CAFE_TABLES.find((t) => t.id === player.seatedTableId);
        if (!table || !def) return;
        const seatedCount = table.seats.filter(Boolean).length;
        if (table.practiceMode || seatedCount >= def.minPlayers) {
          clearBlokusBotTimer(currentRoom.code, table.tableId);
          clearAbaloneBotTimer(currentRoom.code, table.tableId);
          startTableGame(table);
          if (table.gameType === 'blokus') {
            scheduleBlokusBotMove(currentRoom, table);
          } else if (table.gameType === 'abalone') {
            scheduleAbaloneBotMove(currentRoom, table);
          }
          broadcastTable(currentRoom, table);
        } else {
          clearBlokusBotTimer(currentRoom.code, table.tableId);
          clearAbaloneBotTimer(currentRoom.code, table.tableId);
          table.status = 'open';
          table.state = null;
          table.readyPlayerIds = [];
          broadcastTable(currentRoom, table);
        }
        return;
      }

      if (msg.type === 'table:return_lobby') {
        if (!player.seatedTableId) return;
        const table = currentRoom.tables[player.seatedTableId];
        if (!table) return;
        clearBlokusBotTimer(currentRoom.code, table.tableId);
        clearAbaloneBotTimer(currentRoom.code, table.tableId);
        table.status = 'open';
        table.practiceMode = false;
        table.state = null;
        table.readyPlayerIds = [];
        broadcastTable(currentRoom, table);
        return;
      }

      if (msg.type === 'table:action') {
        if (!player.seatedTableId || player.seatIndex === null) return;
        const table = currentRoom.tables[player.seatedTableId];
        if (!table || table.status !== 'playing' || !table.state) return;

        const action = msg.action ?? {};
        const allowAny = table.practiceMode;

        if (table.gameType === 'chess') {
          if (table.boardGame === 'battleship') {
            const state = table.state as BattleshipFullState;
            const res = applyBattleshipAction(state, player.seatIndex, action, allowAny);
            if (res.error) {
              sendMsg(ws, { type: 'toast', message: res.error });
              return;
            }
            table.state = res.state;
            if (res.state.phase === 'finished') table.status = 'finished';
            broadcastTable(currentRoom, table);
            return;
          }

          if (table.boardGame === 'turkish_checkers') {
            const state = table.state as TurkishCheckersState;
            if (action.kind === 'resign') {
              table.state = resignTurkishCheckers(state, player.seatIndex);
              table.status = 'finished';
              broadcastTable(currentRoom, table);
              return;
            }
            const from = Array.isArray(action.from)
              ? ([Number(action.from[0]), Number(action.from[1])] as [number, number])
              : null;
            const to = Array.isArray(action.to)
              ? ([Number(action.to[0]), Number(action.to[1])] as [number, number])
              : null;
            if (!from || !to) return;
            const res = applyTurkishCheckersMove(state, player.seatIndex, from, to, allowAny);
            if (res.error) {
              sendMsg(ws, { type: 'toast', message: res.error });
              return;
            }
            table.state = res.state;
            if (res.state.winner) table.status = 'finished';
            broadcastTable(currentRoom, table);
            return;
          }

          const state = table.state as ChessState;
          if (action.kind === 'resign') {
            table.state = resignChess(state, player.seatIndex);
            table.status = 'finished';
            broadcastTable(currentRoom, table);
            return;
          }
          const res = applyChessMove(state, player.seatIndex, action as unknown as ChessMove, allowAny);
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.state.winner) table.status = 'finished';
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'tavla') {
          const state = table.state as TavlaState;
          let res: { state: TavlaState; error?: string };
          if (action.kind === 'roll') {
            res = rollTavlaDice(state, player.seatIndex, allowAny);
          } else if (action.kind === 'undo') {
            res = undoTavlaTurn(state, player.seatIndex, allowAny);
          } else if (action.kind === 'move') {
            res = applyTavlaMove(
              state,
              player.seatIndex,
              Number(action.from),
              Number(action.to),
              allowAny
            );
          } else {
            return;
          }
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.state.phase === 'finished') table.status = 'finished';
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'mangala') {
          const state = table.state as MangalaState;
          const res = applyMangalaMove(
            state,
            player.seatIndex,
            Number(action.pitIndex),
            allowAny
          );
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.state.winner !== null) table.status = 'finished';
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'reversi') {
          const state = table.state as ReversiState;
          const res = applyReversiMove(
            state,
            player.seatIndex,
            Number(action.row),
            Number(action.col),
            allowAny
          );
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.state.winner !== null) table.status = 'finished';
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'okey101') {
          const state = table.state as Okey101FullState;
          const res = applyOkey101Action(state, player.seatIndex, action, allowAny);
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.state.phase === 'finished') table.status = 'finished';
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'cards') {
          if (table.cardGame === 'dost_kazigi') {
            const state = table.state as DostKazigiFullState;
            const res = applyDostKazigiAction(state, player.seatIndex, action, allowAny);
            if (res.error) {
              sendMsg(ws, { type: 'toast', message: res.error });
              return;
            }
            table.state = res.state;
            if (res.state.phase === 'match_finished') table.status = 'finished';
            broadcastTable(currentRoom, table);
            return;
          }

          const state = table.state as PistiFullState;
          const res = applyPistiAction(state, player.seatIndex, action, allowAny);
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.state.phase === 'match_finished') table.status = 'finished';
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'pictionary') {
          if (table.drawingGame === 'fake_artist') {
            const state = table.state as FakeArtistFullState;
            const res = applyFakeArtistAction(state, player.seatIndex, action, allowAny);
            if (res.error) {
              sendMsg(ws, { type: 'toast', message: res.error });
              return;
            }
            table.state = res.state;
            if (res.state.phase === 'match_finished') table.status = 'finished';
            broadcastTable(currentRoom, table);
            return;
          }

          if (table.drawingGame === 'telephone') {
            const state = table.state as TelephoneFullState;
            const res = applyTelephoneAction(state, player.seatIndex, action, allowAny);
            if (res.error) {
              sendMsg(ws, { type: 'toast', message: res.error });
              return;
            }
            table.state = res.state;
            broadcastTable(currentRoom, table);
            return;
          }

          if (table.drawingGame === 'exquisite_corpse') {
            const state = table.state as ExquisiteCorpseFullState;
            const res = applyCorpseAction(state, player.seatIndex, action, allowAny);
            if (res.error) {
              sendMsg(ws, { type: 'toast', message: res.error });
              return;
            }
            table.state = res.state;
            broadcastTable(currentRoom, table);
            return;
          }

          if (table.drawingGame === 'scribble_art') {
            const state = table.state as ScribbleArtFullState;
            const res = applyScribbleArtAction(state, player.seatIndex, action, allowAny);
            if (res.error) {
              sendMsg(ws, { type: 'toast', message: res.error });
              return;
            }
            table.state = res.state;
            if (res.state.phase === 'match_finished') table.status = 'finished';
            broadcastTable(currentRoom, table);
            return;
          }

          const state = table.state as PictionaryFullState;
          const res = applyPictionaryAction(state, player.seatIndex, action, allowAny);
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.state.phase === 'match_finished') table.status = 'finished';
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'dice') {
          const state = table.state as FarkleState;
          const res = applyFarkleAction(state, player.seatIndex, action, allowAny);
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.state.phase === 'finished') table.status = 'finished';
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'koridor') {
          const state = table.state as KoridorState;
          const res = applyKoridorAction(state, player.seatIndex, action, allowAny);
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.state.winner !== null) table.status = 'finished';
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'emlak') {
          const state = table.state as EmlakState;
          const actorSeat = allowAny ? state.currentSeat : player.seatIndex;
          const seatNames = table.seats.map((pid) =>
            pid ? currentRoom!.players.get(pid)?.name ?? 'Oyuncu' : null
          );
          const res = applyEmlakAction(state, actorSeat, action, seatNames);
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          if (!res.ok) return;
          table.state = res.state;
          if (res.state.turnPhase === 'game_over') {
            table.status = 'finished';
            const winSeats = res.state.winnerSeat !== null ? [res.state.winnerSeat] : [];
            awardTableCoins(currentRoom, table, winSeats, 350, 100);
          }
          broadcastTable(currentRoom, table);
          return;
        }

        if (table.gameType === 'langirt') {
          const state = table.state as LangirtState;
          applyLangirtInput(state, player.seatIndex, action);
          return;
        }

        if (table.gameType === 'airhockey') {
          const state = table.state as AirHockeyState;
          applyAirHockeyInput(state, player.seatIndex, action);
          return;
        }

        if (table.gameType === 'blokus') {
          const state = table.state as BlokusState;
          const res = applyBlokusAction(state, player.seatIndex, action, allowAny);
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.finishedNow || res.state.phase === 'finished') {
            clearBlokusBotTimer(currentRoom.code, table.tableId);
            table.status = 'finished';
            const winnerSeats = res.state.players
              .filter((p) => !p.isBot && res.state.winnerColorIndices.includes(p.colorIdx))
              .map((p) => p.seatIndex);
            awardTableCoins(currentRoom, table, winnerSeats, 220, 75);
          }
          broadcastTable(currentRoom, table);
          if (table.status === 'playing' && res.state.phase === 'playing') {
            scheduleBlokusBotMove(currentRoom, table);
          }
          return;
        }

        if (table.gameType === 'abalone') {
          const state = table.state as AbaloneState;
          const res = applyAbaloneAction(state, player.seatIndex, action, allowAny);
          if (res.error) {
            sendMsg(ws, { type: 'toast', message: res.error });
            return;
          }
          table.state = res.state;
          if (res.finishedNow || res.state.phase === 'finished') {
            clearAbaloneBotTimer(currentRoom.code, table.tableId);
            table.status = 'finished';
            const humanSeat = table.seats.findIndex(Boolean);
            const winnerSeats =
              res.state.winner !== null && res.state.winner !== res.state.botColor
                ? table.practiceMode
                  ? humanSeat >= 0
                    ? [humanSeat]
                    : []
                  : [res.state.winner]
                : [];
            awardTableCoins(currentRoom, table, winnerSeats, 220, 75);
          }
          broadcastTable(currentRoom, table);
          if (table.status === 'playing' && res.state.phase === 'playing') {
            scheduleAbaloneBotMove(currentRoom, table);
          }
          return;
        }

        if (table.gameType === 'roulette') {
          const state = table.state as RouletteState;
          const now = Date.now();
          if (now < state.spinningUntil) {
            sendMsg(ws, { type: 'toast', message: 'Çark dönüyor, lütfen sonucun gelmesini bekle!' });
            return;
          }
          const currentChips = player.chips ?? STARTING_CHIPS;
          const myCurrentWager = state.bets
            .filter((b) => b.playerId === player.id)
            .reduce((sum, b) => sum + b.amount, 0);

          if (action.kind === 'place_bet') {
            if (!isValidRouletteBetType(action.betType)) return;
            const betType = action.betType as RouletteBetType;
            const amount = Number(action.amount);
            if (!ROULETTE_CHIP_VALUES.includes(amount as (typeof ROULETTE_CHIP_VALUES)[number])) {
              return;
            }
            let num: number | undefined;
            if (betType === 'straight') {
              const parsed = Number(action.number);
              if (!Number.isInteger(parsed) || parsed < 0 || parsed > 36) return;
              num = parsed;
            }
            if (currentChips < amount) {
              sendMsg(ws, {
                type: 'toast',
                message: 'Yetersiz fiş! Ücretsiz kasa avansı alabilirsin.',
              });
              return;
            }
            if (myCurrentWager + amount > ROULETTE_MAX_BET_PER_PLAYER) {
              sendMsg(ws, {
                type: 'toast',
                message: `Masa limiti en fazla ${ROULETTE_MAX_BET_PER_PLAYER} fiş.`,
              });
              return;
            }
            player.chips = currentChips - amount;
            const existing = state.bets.find(
              (b) => b.playerId === player.id && b.betType === betType && b.number === num
            );
            if (existing) {
              existing.amount += amount;
            } else {
              state.bets.push({
                id: `rb-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                playerId: player.id,
                playerName: player.name,
                betType,
                number: num,
                amount,
              });
            }
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'clear_bets') {
            if (myCurrentWager === 0) return;
            state.bets = state.bets.filter((b) => b.playerId !== player.id);
            player.chips = currentChips + myCurrentWager;
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'double_bets') {
            if (myCurrentWager === 0) return;
            if (currentChips < myCurrentWager) {
              sendMsg(ws, { type: 'toast', message: 'Bahisleri ikiye katlamak için yeterli fiş yok.' });
              return;
            }
            if (myCurrentWager * 2 > ROULETTE_MAX_BET_PER_PLAYER) {
              sendMsg(ws, {
                type: 'toast',
                message: `Masa limiti en fazla ${ROULETTE_MAX_BET_PER_PLAYER} fiş.`,
              });
              return;
            }
            player.chips = currentChips - myCurrentWager;
            for (const b of state.bets) {
              if (b.playerId === player.id) {
                b.amount *= 2;
              }
            }
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'rebet') {
            const saved = state.previousBetsByPlayer[player.id];
            if (!saved || saved.length === 0) {
              sendMsg(ws, { type: 'toast', message: 'Tekrarlanacak önceki bahis bulunamadı.' });
              return;
            }
            const totalCost = saved.reduce((sum, s) => sum + s.amount, 0);
            if (currentChips < totalCost) {
              sendMsg(ws, { type: 'toast', message: 'Önceki bahsi tekrarlamak için yeterli fiş yok.' });
              return;
            }
            if (myCurrentWager + totalCost > ROULETTE_MAX_BET_PER_PLAYER) {
              sendMsg(ws, {
                type: 'toast',
                message: `Masa limiti en fazla ${ROULETTE_MAX_BET_PER_PLAYER} fiş.`,
              });
              return;
            }
            player.chips = currentChips - totalCost;
            for (const item of saved) {
              const existing = state.bets.find(
                (b) =>
                  b.playerId === player.id &&
                  b.betType === item.betType &&
                  b.number === item.number
              );
              if (existing) {
                existing.amount += item.amount;
              } else {
                state.bets.push({
                  id: `rb-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                  playerId: player.id,
                  playerName: player.name,
                  betType: item.betType,
                  number: item.number,
                  amount: item.amount,
                });
              }
            }
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'spin') {
            if (state.bets.length === 0) {
              sendMsg(ws, {
                type: 'toast',
                message: 'Çarkı çevirmek için önce masaya en az bir bahis koy!',
              });
              return;
            }
            const { nextState, payoutsByPlayer } = resolveRouletteSpin(state, player.name, now);
            table.state = nextState;
            for (const [pid, returned] of payoutsByPlayer.entries()) {
              const target = currentRoom.players.get(pid);
              if (target) {
                target.chips = (target.chips ?? STARTING_CHIPS) + returned;
                broadcast(currentRoom, {
                  type: 'player:chips',
                  playerId: target.id,
                  chips: target.chips,
                });
              }
            }
            broadcastTable(currentRoom, table);
            return;
          }
          return;
        }

        if (table.gameType === 'blackjack') {
          const room = currentRoom;
          const state = table.state as BlackjackFullState;
          const currentChips = player.chips ?? STARTING_CHIPS;

          const creditPayouts = (payoutsByPlayer: Map<string, number>) => {
            for (const [pid, returned] of payoutsByPlayer.entries()) {
              const target = room.players.get(pid);
              if (target && returned > 0) {
                target.chips = (target.chips ?? STARTING_CHIPS) + returned;
                broadcast(room, {
                  type: 'player:chips',
                  playerId: target.id,
                  chips: target.chips,
                });
              }
            }
          };

          const ensureSeatEntry = () => {
            if (!state.playerSeats[player.id]) {
              state.playerSeats[player.id] = {
                playerId: player.id,
                playerName: player.name,
                jacketColor: player.avatar.jacketColor,
                pendingBet: 0,
                hands: [],
              };
            } else {
              state.playerSeats[player.id].playerName = player.name;
              state.playerSeats[player.id].jacketColor = player.avatar.jacketColor;
            }
            return state.playerSeats[player.id];
          };

          if (action.kind === 'new_round') {
            if (state.phase !== 'settled') return;
            resetBlackjackToBetting(state);
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'place_bet') {
            if (state.phase === 'playing') return;
            if (state.phase === 'settled') {
              resetBlackjackToBetting(state);
            }
            const amount = Number(action.amount);
            if (!BLACKJACK_CHIP_VALUES.includes(amount as (typeof BLACKJACK_CHIP_VALUES)[number])) {
              return;
            }
            if (currentChips < amount) {
              sendMsg(ws, {
                type: 'toast',
                message: 'Yetersiz fiş! Ücretsiz kasa avansı alabilirsin.',
              });
              return;
            }
            const seatEntry = ensureSeatEntry();
            if (seatEntry.pendingBet + amount > BLACKJACK_MAX_BET) {
              sendMsg(ws, {
                type: 'toast',
                message: `Masa limiti en fazla ${BLACKJACK_MAX_BET} fiş.`,
              });
              return;
            }
            player.chips = currentChips - amount;
            seatEntry.pendingBet += amount;
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'clear_bet') {
            if (state.phase !== 'betting') return;
            const seatEntry = state.playerSeats[player.id];
            if (!seatEntry || seatEntry.pendingBet <= 0) return;
            const refund = seatEntry.pendingBet;
            seatEntry.pendingBet = 0;
            player.chips = currentChips + refund;
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'double_bet') {
            if (state.phase !== 'betting') return;
            const seatEntry = state.playerSeats[player.id];
            if (!seatEntry || seatEntry.pendingBet <= 0) return;
            const add = seatEntry.pendingBet;
            if (currentChips < add) {
              sendMsg(ws, { type: 'toast', message: 'Bahsi ikiye katlamak için yeterli fiş yok.' });
              return;
            }
            if (seatEntry.pendingBet + add > BLACKJACK_MAX_BET) {
              sendMsg(ws, {
                type: 'toast',
                message: `Masa limiti en fazla ${BLACKJACK_MAX_BET} fiş.`,
              });
              return;
            }
            player.chips = currentChips - add;
            seatEntry.pendingBet += add;
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'rebet') {
            if (state.phase === 'playing') return;
            const prevAmount = state.previousBetsByPlayer[player.id] ?? 0;
            if (prevAmount <= 0) return;
            if (state.phase === 'settled') {
              resetBlackjackToBetting(state);
            }
            const seatEntry = ensureSeatEntry();
            if (seatEntry.pendingBet + prevAmount > BLACKJACK_MAX_BET) {
              sendMsg(ws, {
                type: 'toast',
                message: `Masa limiti en fazla ${BLACKJACK_MAX_BET} fiş.`,
              });
              return;
            }
            if (currentChips < prevAmount) {
              sendMsg(ws, { type: 'toast', message: 'Önceki bahsi tekrarlamak için yeterli fiş yok.' });
              return;
            }
            player.chips = currentChips - prevAmount;
            seatEntry.pendingBet += prevAmount;
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'deal') {
            const res = dealBlackjackRound(state, table.seats);
            if (!res.ok) {
              if (res.error) sendMsg(ws, { type: 'toast', message: res.error });
              return;
            }
            creditPayouts(res.payoutsByPlayer);
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'hit') {
            const res = applyBlackjackHit(state, player.id);
            if (!res.ok) return;
            creditPayouts(res.payoutsByPlayer);
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'stand') {
            const res = applyBlackjackStand(state, player.id);
            if (!res.ok) return;
            creditPayouts(res.payoutsByPlayer);
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'double') {
            const seatEntry = state.playerSeats[player.id];
            const activeHand = seatEntry?.hands[state.activeHandIndex];
            if (!activeHand || activeHand.cards.length !== 2) return;
            if (currentChips < activeHand.bet) {
              sendMsg(ws, { type: 'toast', message: 'İkiye katlamak için yeterli fiş yok.' });
              return;
            }
            const res = applyBlackjackDouble(state, player.id);
            if (!res.ok) return;
            player.chips = currentChips - res.extraCost;
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            creditPayouts(res.payoutsByPlayer);
            broadcastTable(currentRoom, table);
            return;
          }

          if (action.kind === 'split') {
            const seatEntry = state.playerSeats[player.id];
            const activeHand = seatEntry?.hands[state.activeHandIndex];
            if (!activeHand || activeHand.cards.length !== 2) return;
            if (currentChips < activeHand.bet) {
              sendMsg(ws, { type: 'toast', message: 'Eli bölmek için yeterli fiş yok.' });
              return;
            }
            const res = applyBlackjackSplit(state, player.id);
            if (!res.ok) return;
            player.chips = currentChips - res.extraCost;
            broadcast(currentRoom, {
              type: 'player:chips',
              playerId: player.id,
              chips: player.chips,
            });
            creditPayouts(res.payoutsByPlayer);
            broadcastTable(currentRoom, table);
            return;
          }
          return;
        }
      }
    });

    ws.on('close', () => {
      if (!currentRoom || !currentPlayerId) return;
      const room = currentRoom;
      const pid = currentPlayerId;
      // Ignore stale socket close if the player already reconnected on a newer socket
      if (room.sockets.get(pid) !== ws) return;

      room.sockets.delete(pid);
      clearDisconnectTimer(room, pid);

      // Keep the player's seat and active game intact for 45s so brief Wi-Fi/proxy drops never kick anyone
      const timer = setTimeout(() => {
        room.disconnectTimers.delete(pid);
        if (room.sockets.has(pid)) return;
        finalizePlayerDeparture(room, pid);
      }, RECONNECT_GRACE_MS);

      room.disconnectTimers.set(pid, timer);
    });
  });

  const distPath = path.resolve(__dirname, 'dist');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && fs.existsSync(path.join(distPath, 'index.html')));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Dem & Taş sunucusu port ${PORT} üzerinde çalışıyor.`);
  });
}

startServer().catch((err) => {
  console.error('Sunucu başlatılamadı:', err);
  process.exit(1);
});
