import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AbaloneOptions,
  AirHockeyOptions,
  AvatarConfig,
  BattleshipOptions,
  BlokusOptions,
  BoardGameType,
  CafeCatState,
  CafeEmoteId,
  CafePlayer,
  CafeTrackId,
  CardGameType,
  CatPetEvent,
  ClientMessage,
  DancerTipEvent,
  DiceGameType,
  DostKazigiOptions,
  DrawingGameType,
  DrinkType,
  ExquisiteCorpseOptions,
  FakeArtistOptions,
  FarkleOptions,
  LangirtOptions,
  Okey101Options,
  PictionaryOptions,
  PistiOptions,
  ReversiOptions,
  RoomMusicState,
  SavedEconomyPayload,
  ScribbleArtOptions,
  ServerMessage,
  ShopCategory,
  SlotLeaderboardEntry,
  SlotSpinResult,
  TableSession,
  TelephoneOptions,
} from '../shared/types';
import { isAlcoholicDrink } from '../shared/types';
import type { EmoteEvent } from '../components/EmotePicker';
import { sound } from '../game/sound';

const ECONOMY_STORAGE_KEY = 'demtas_cafe_economy_v1';

function loadSavedEconomy(): SavedEconomyPayload | undefined {
  try {
    const raw = window.localStorage.getItem(ECONOMY_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as SavedEconomyPayload;
    if (!parsed || typeof parsed !== 'object') return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

function saveEconomyToStorage(player: CafePlayer | undefined): void {
  if (!player) return;
  try {
    const payload: SavedEconomyPayload = {
      chips: typeof player.chips === 'number' ? player.chips : undefined,
      ownedItems: Array.isArray(player.ownedItems) ? player.ownedItems : [],
      cosmetics: player.cosmetics,
    };
    window.localStorage.setItem(ECONOMY_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

const DEFAULT_ROOM_MUSIC: RoomMusicState = {
  playing: false,
  trackId: 'lo_fi',
  updatedBy: null,
};

export interface CafeSessionState {
  connected: boolean;
  roomCode: string | null;
  hostId: string | null;
  playerId: string | null;
  players: Record<string, CafePlayer>;
  tables: Record<string, TableSession>;
  music: RoomMusicState;
  dancerTips: number;
  tipEvents: DancerTipEvent[];
  cat: CafeCatState | null;
  catPetEvents: CatPetEvent[];
  halayIds: string[];
  recentEmotes: EmoteEvent[];
  secretRoomUnlocked: boolean;
  secretRoomPassword: string | null;
  secretRoomFeedback: { ok: boolean; message: string; at: number } | null;
  lastSlotResult: SlotSpinResult | null;
  slotLeaderboard: SlotLeaderboardEntry[];
  error: string | null;
  toast: string | null;
}

export type RealtimeTickListener = (tableId: string, state: unknown) => void;

function getRealtimeStateSignature(raw: unknown): string {
  if (!raw || typeof raw !== 'object') return '';
  const st = raw as {
    phase?: unknown;
    winner?: unknown;
    score?: { red?: unknown; blue?: unknown };
  };
  return `${String(st.phase ?? '')}|${String(st.score?.red ?? '')}|${String(st.score?.blue ?? '')}|${String(st.winner ?? '')}`;
}

export function useCafeSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingIntervalRef = useRef<number | null>(null);
  const lastActivityAtRef = useRef<number>(Date.now());
  const reconnectAttemptRef = useRef<number>(0);
  const pendingJoinRef = useRef<ClientMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const unmountedRef = useRef<boolean>(false);
  const realtimeListenersRef = useRef<Set<RealtimeTickListener>>(new Set());
  const lastTickMetaRef = useRef<Record<string, string>>({});

  const [state, setState] = useState<CafeSessionState>({
    connected: false,
    roomCode: null,
    hostId: null,
    playerId: null,
    players: {},
    tables: {},
    music: DEFAULT_ROOM_MUSIC,
    dancerTips: 0,
    tipEvents: [],
    cat: null,
    catPetEvents: [],
    halayIds: [],
    recentEmotes: [],
    secretRoomUnlocked: false,
    secretRoomPassword: null,
    secretRoomFeedback: null,
    lastSlotResult: null,
    slotLeaderboard: [],
    error: null,
    toast: null,
  });

  const showToast = useCallback((message: string) => {
    setState((prev) => ({ ...prev, toast: message }));
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setState((prev) => (prev.toast === message ? { ...prev, toast: null } : prev));
    }, 3400);
  }, []);

  const stopPingLoop = useCallback(() => {
    if (pingIntervalRef.current) {
      window.clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    if (unmountedRef.current) return;
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) {
      return;
    }

    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      if (wsRef.current !== ws) {
        ws.close();
        return;
      }
      lastActivityAtRef.current = Date.now();
      reconnectAttemptRef.current = 0;
      setState((prev) => ({ ...prev, connected: true, error: null }));
      if (pendingJoinRef.current) {
        ws.send(JSON.stringify(pendingJoinRef.current));
      }

      // Send periodic keepalive pings so Cloud Run / mobile proxies never drop idle tables
      stopPingLoop();
      pingIntervalRef.current = window.setInterval(() => {
        if (wsRef.current !== ws || ws.readyState !== WebSocket.OPEN) return;
        const silentMs = Date.now() - lastActivityAtRef.current;
        if (silentMs > 35_000) {
          // Dead / half-open TCP socket — force reconnect immediately
          ws.close();
          return;
        }
        try {
          ws.send(JSON.stringify({ type: 'ping' }));
        } catch {
          ws.close();
        }
      }, 15_000);
    };

    ws.onmessage = (event) => {
      if (wsRef.current !== ws) return;
      lastActivityAtRef.current = Date.now();

      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'pong') {
        return;
      }

      if (msg.type === 'room:joined') {
        const playersMap: Record<string, CafePlayer> = {};
        for (const p of msg.snapshot.players) {
          playersMap[p.id] = p;
        }
        // Preserve playerId + sessionToken for seamless in-seat resume after any network blip
        if (
          pendingJoinRef.current &&
          (pendingJoinRef.current.type === 'room:create' ||
            pendingJoinRef.current.type === 'room:join')
        ) {
          pendingJoinRef.current = {
            type: 'room:join',
            roomCode: msg.snapshot.roomCode,
            name: pendingJoinRef.current.name,
            avatar: pendingJoinRef.current.avatar,
            reconnectPlayerId: msg.playerId,
            sessionToken: msg.sessionToken,
            savedEconomy: loadSavedEconomy(),
          };
        }
        saveEconomyToStorage(playersMap[msg.playerId]);
        if (!msg.reconnected) {
          sound.playTurnChime();
        }
        setState((prev) => ({
          ...prev,
          roomCode: msg.snapshot.roomCode,
          hostId: msg.snapshot.hostId ?? null,
          playerId: msg.playerId,
          players: playersMap,
          tables: msg.snapshot.tables,
          music: msg.snapshot.music ?? DEFAULT_ROOM_MUSIC,
          dancerTips: msg.snapshot.dancerTips ?? 0,
          tipEvents: [],
          cat: msg.snapshot.cat ?? null,
          catPetEvents: [],
          halayIds: msg.snapshot.halayIds ?? [],
          recentEmotes: [],
          secretRoomUnlocked: Boolean(msg.snapshot.secretRoomUnlocked),
          secretRoomPassword:
            typeof msg.snapshot.secretRoomPassword === 'string'
              ? msg.snapshot.secretRoomPassword
              : null,
          secretRoomFeedback: null,
          lastSlotResult: null,
          slotLeaderboard: msg.snapshot.slotLeaderboard ?? [],
          error: null,
        }));
      } else if (msg.type === 'room:error') {
        pendingJoinRef.current = null;
        setState((prev) => ({
          ...prev,
          roomCode: null,
          hostId: null,
          playerId: null,
          players: {},
          tables: {},
          music: DEFAULT_ROOM_MUSIC,
          dancerTips: 0,
          tipEvents: [],
          cat: null,
          catPetEvents: [],
          halayIds: [],
          recentEmotes: [],
          secretRoomUnlocked: false,
          secretRoomPassword: null,
          secretRoomFeedback: null,
          lastSlotResult: null,
          slotLeaderboard: [],
          error: msg.message,
        }));
      } else if (msg.type === 'room:host') {
        setState((prev) => ({
          ...prev,
          hostId: msg.hostId,
          secretRoomPassword: msg.hostId === prev.playerId ? prev.secretRoomPassword : null,
        }));
      } else if (msg.type === 'room:kicked') {
        pendingJoinRef.current = null;
        setState((prev) => ({
          ...prev,
          roomCode: null,
          hostId: null,
          playerId: null,
          players: {},
          tables: {},
          music: DEFAULT_ROOM_MUSIC,
          dancerTips: 0,
          tipEvents: [],
          cat: null,
          catPetEvents: [],
          halayIds: [],
          recentEmotes: [],
          secretRoomUnlocked: false,
          secretRoomPassword: null,
          secretRoomFeedback: null,
          lastSlotResult: null,
          slotLeaderboard: [],
          error: msg.reason,
          toast: null,
        }));
      } else if (msg.type === 'secret_room:result') {
        if (msg.ok) {
          sound.playDoorUnlock();
        } else {
          sound.playGuardDeny();
        }
        setState((prev) => ({
          ...prev,
          secretRoomUnlocked: msg.ok ? true : prev.secretRoomUnlocked,
          secretRoomFeedback: {
            ok: msg.ok,
            message: msg.message,
            at: Date.now(),
          },
        }));
      } else if (msg.type === 'secret_room:password') {
        setState((prev) => ({
          ...prev,
          secretRoomPassword: msg.password,
        }));
      } else if (msg.type === 'slot:result') {
        setState((prev) => ({
          ...prev,
          lastSlotResult: msg.result,
        }));
      } else if (msg.type === 'slot:leaderboard') {
        setState((prev) => ({
          ...prev,
          slotLeaderboard: msg.leaderboard,
        }));
      } else if (msg.type === 'player:chips') {
        setState((prev) => {
          const existing = prev.players[msg.playerId];
          if (!existing) return prev;
          const updated = {
            ...existing,
            chips: msg.chips,
          };
          if (msg.playerId === prev.playerId) {
            saveEconomyToStorage(updated);
          }
          return {
            ...prev,
            players: {
              ...prev.players,
              [msg.playerId]: updated,
            },
          };
        });
      } else if (msg.type === 'player:joined') {
        setState((prev) => {
          if (prev.players[msg.player.id]) return prev;
          return {
            ...prev,
            players: { ...prev.players, [msg.player.id]: msg.player },
          };
        });
        showToast(`${msg.player.name} kafeye giriş yaptı.`);
      } else if (msg.type === 'player:left') {
        setState((prev) => {
          const leaving = prev.players[msg.playerId];
          if (!leaving) return prev;
          const next = { ...prev.players };
          delete next[msg.playerId];
          return { ...prev, players: next };
        });
      } else if (msg.type === 'player:moved') {
        setState((prev) => {
          const existing = prev.players[msg.playerId];
          if (!existing) return prev;
          return {
            ...prev,
            players: {
              ...prev.players,
              [msg.playerId]: {
                ...existing,
                x: msg.x,
                y: msg.y,
                facing: msg.facing,
                moving: msg.moving,
              },
            },
          };
        });
      } else if (msg.type === 'player:updated') {
        setState((prev) => {
          if (msg.player.id === prev.playerId) {
            const oldOwnedCount = prev.players[msg.player.id]?.ownedItems?.length ?? 0;
            const newOwnedCount = msg.player.ownedItems?.length ?? 0;
            if (newOwnedCount > oldOwnedCount) {
              sound.playShopBuy();
            }
            saveEconomyToStorage(msg.player);
          }
          return {
            ...prev,
            players: {
              ...prev.players,
              [msg.player.id]: msg.player,
            },
          };
        });
      } else if (msg.type === 'table:updated') {
        if (msg.table.state) {
          lastTickMetaRef.current[msg.table.tableId] = getRealtimeStateSignature(msg.table.state);
        } else {
          delete lastTickMetaRef.current[msg.table.tableId];
        }
        setState((prev) => ({
          ...prev,
          tables: {
            ...prev.tables,
            [msg.table.tableId]: msg.table,
          },
        }));
      } else if (msg.type === 'table:tick') {
        // Fan out immediately to real-time canvas subscribers with 0 React re-render overhead
        for (const listener of realtimeListenersRef.current) {
          listener(msg.tableId, msg.state);
        }
        // Only trigger a React update when scoreboard/phase/winner structurally changes
        const sig = getRealtimeStateSignature(msg.state);
        if (lastTickMetaRef.current[msg.tableId] !== sig) {
          lastTickMetaRef.current[msg.tableId] = sig;
          setState((prev) => {
            const existing = prev.tables[msg.tableId];
            if (!existing) return prev;
            return {
              ...prev,
              tables: {
                ...prev.tables,
                [msg.tableId]: {
                  ...existing,
                  state: msg.state,
                },
              },
            };
          });
        }
      } else if (msg.type === 'player:emote') {
        setState((prev) => {
          const existing = prev.players[msg.playerId];
          const updatedPlayers = existing
            ? {
                ...prev.players,
                [msg.playerId]: {
                  ...existing,
                  emoteId: msg.emoteId,
                  emoteAt: msg.at,
                },
              }
            : prev.players;
          const now = Date.now();
          const nextEmotes: EmoteEvent[] = [
            ...prev.recentEmotes.filter((e) => now - e.at < 4000),
            {
              id: `${msg.playerId}-${msg.at}-${Math.random().toString(36).slice(2, 6)}`,
              playerId: msg.playerId,
              emoteId: msg.emoteId,
              at: msg.at,
            },
          ].slice(-20);
          if (msg.playerId !== prev.playerId) {
            sound.playEmotePop();
          }
          return {
            ...prev,
            players: updatedPlayers,
            recentEmotes: nextEmotes,
          };
        });
      } else if (msg.type === 'room:music') {
        setState((prev) => ({
          ...prev,
          music: msg.music,
        }));
      } else if (msg.type === 'dancer:tipped') {
        sound.playMoneyThrow();
        const now = Date.now();
        // Stamp with local client clock so animations stay smooth even if clocks drift slightly
        const localTip: DancerTipEvent = { ...msg.tip, at: now };
        setState((prev) => ({
          ...prev,
          dancerTips: msg.totalTips,
          tipEvents: [...prev.tipEvents.filter((t) => now - t.at < 4500), localTip].slice(-14),
        }));
      } else if (msg.type === 'cat:updated') {
        setState((prev) => ({
          ...prev,
          cat: msg.cat,
        }));
      } else if (msg.type === 'cat:petted') {
        sound.playCatPurr();
        const now = Date.now();
        const localEvt: CatPetEvent = { ...msg.event, at: now };
        setState((prev) => ({
          ...prev,
          cat: msg.cat,
          catPetEvents: [...prev.catPetEvents.filter((e) => now - e.at < 3600), localEvt].slice(-8),
        }));
      } else if (msg.type === 'room:halay') {
        setState((prev) => {
          if (msg.halayIds.length > prev.halayIds.length) {
            sound.playHalayJoin();
          }
          return {
            ...prev,
            halayIds: msg.halayIds,
          };
        });
      } else if (msg.type === 'toast') {
        showToast(msg.message);
      }
    };

    ws.onerror = () => {
      // onclose handles cleanup and reconnect
    };

    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      stopPingLoop();
      setState((prev) => ({ ...prev, connected: false }));
      if (unmountedRef.current) return;

      const attempt = reconnectAttemptRef.current++;
      const delay = Math.min(3000, 600 + attempt * 600);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, delay);
    };
  }, [showToast, stopPingLoop]);

  useEffect(() => {
    unmountedRef.current = false;
    connect();

    const handleWakeUp = () => {
      if (document.visibilityState === 'hidden') return;
      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        reconnectAttemptRef.current = 0;
        connect();
      } else if (ws.readyState === WebSocket.OPEN) {
        // Verify connection immediately when returning from background tab / phone lock
        try {
          ws.send(JSON.stringify({ type: 'ping' }));
        } catch {
          ws.close();
        }
      }
    };

    window.addEventListener('online', handleWakeUp);
    document.addEventListener('visibilitychange', handleWakeUp);

    return () => {
      unmountedRef.current = true;
      window.removeEventListener('online', handleWakeUp);
      document.removeEventListener('visibilitychange', handleWakeUp);
      stopPingLoop();
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      wsRef.current?.close();
    };
  }, [connect, stopPingLoop]);

  const send = useCallback((msg: ClientMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const createRoom = useCallback(
    (name: string, avatar: AvatarConfig) => {
      const msg: ClientMessage = {
        type: 'room:create',
        name,
        avatar,
        savedEconomy: loadSavedEconomy(),
      };
      pendingJoinRef.current = msg;
      setState((prev) => ({ ...prev, error: null }));
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(msg));
      } else {
        connect();
      }
    },
    [connect]
  );

  const joinRoom = useCallback(
    (roomCode: string, name: string, avatar: AvatarConfig) => {
      const cleaned = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleaned.length < 4) {
        setState((prev) => ({
          ...prev,
          error: 'Lütfen arkadaşından aldığın 6 haneli oda kodunu gir.',
        }));
        return;
      }
      const msg: ClientMessage = {
        type: 'room:join',
        roomCode: cleaned,
        name,
        avatar,
        savedEconomy: loadSavedEconomy(),
      };
      pendingJoinRef.current = msg;
      setState((prev) => ({ ...prev, error: null }));
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(msg));
      } else {
        connect();
      }
    },
    [connect]
  );

  const leaveRoom = useCallback(() => {
    pendingJoinRef.current = null;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'room:leave' }));
      } catch {
        // Ignore
      }
    }
    setState((prev) => ({
      connected: prev.connected,
      roomCode: null,
      hostId: null,
      playerId: null,
      players: {},
      tables: {},
      music: DEFAULT_ROOM_MUSIC,
      dancerTips: 0,
      tipEvents: [],
      cat: null,
      catPetEvents: [],
      halayIds: [],
      recentEmotes: [],
      secretRoomUnlocked: false,
      secretRoomPassword: null,
      secretRoomFeedback: null,
      lastSlotResult: null,
      slotLeaderboard: [],
      error: null,
      toast: null,
    }));
  }, []);

  const kickPlayer = useCallback(
    (targetPlayerId: string) => {
      send({ type: 'room:kick', targetPlayerId });
    },
    [send]
  );

  const sendMove = useCallback(
    (x: number, y: number, facing: number, moving: boolean) => {
      send({ type: 'player:move', x, y, facing, moving });
    },
    [send]
  );

  const sendChat = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      send({ type: 'player:chat', text: clean });
    },
    [send]
  );

  const sendDrink = useCallback(
    (drink: DrinkType) => {
      if (isAlcoholicDrink(drink)) {
        sound.playCocktailClink();
      } else {
        sound.playTeaClink();
      }
      send({ type: 'player:drink', drink });
    },
    [send]
  );

  const sendEmote = useCallback(
    (emoteId: CafeEmoteId) => {
      send({ type: 'player:emote', emoteId });
    },
    [send]
  );

  const setRoomMusic = useCallback(
    (payload: { playing?: boolean; trackId?: CafeTrackId }) => {
      send({ type: 'room:music', ...payload });
    },
    [send]
  );

  const tipDancer = useCallback(() => {
    send({ type: 'dancer:tip' });
  }, [send]);

  const petCat = useCallback(() => {
    send({ type: 'cat:pet' });
  }, [send]);

  const toggleHalay = useCallback(() => {
    send({ type: 'halay:toggle' });
  }, [send]);

  const leaveHalay = useCallback(() => {
    send({ type: 'halay:leave' });
  }, [send]);

  const unlockSecretRoom = useCallback(
    (password: string) => {
      send({ type: 'secret_room:unlock', password });
    },
    [send]
  );

  const setSecretRoomPassword = useCallback(
    (password: string) => {
      send({ type: 'secret_room:set_password', password });
    },
    [send]
  );

  const sitAtTable = useCallback(
    (tableId: string, seatIndex?: number) => {
      sound.playSit();
      send({ type: 'table:sit', tableId, seatIndex });
    },
    [send]
  );

  const leaveTable = useCallback(() => {
    sound.playWoodTap(220, 0.1);
    send({ type: 'table:leave' });
  }, [send]);

  const spectateTable = useCallback(
    (tableId: string) => {
      sound.playWoodTap(390, 0.08);
      send({ type: 'table:spectate', tableId });
    },
    [send]
  );

  const stopSpectating = useCallback(() => {
    sound.playWoodTap(220, 0.08);
    send({ type: 'table:stop_spectate' });
  }, [send]);

  const toggleReady = useCallback(() => {
    sound.playWoodTap(420, 0.1);
    send({ type: 'table:ready' });
  }, [send]);

  const startPractice = useCallback(() => {
    sound.playTurnChime();
    send({ type: 'table:start_practice' });
  }, [send]);

  const sendTableAction = useCallback(
    (action: Record<string, unknown>) => {
      send({ type: 'table:action', action });
    },
    [send]
  );

  const updateTableOptions = useCallback(
    (payload: {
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
    }) => {
      sound.playWoodTap(440, 0.07);
      send({ type: 'table:update_options', ...payload });
    },
    [send]
  );

  const switchTableSeat = useCallback(
    (seatIndex: number) => {
      sound.playSit();
      send({ type: 'table:switch_seat', seatIndex });
    },
    [send]
  );

  const sendRematch = useCallback(() => {
    sound.playTurnChime();
    send({ type: 'table:rematch' });
  }, [send]);

  const returnToTableLobby = useCallback(() => {
    sound.playWoodTap(380, 0.08);
    send({ type: 'table:return_lobby' });
  }, [send]);

  const spinSlotMachine = useCallback(
    (machineId: string, bet: number) => {
      sound.playSlotLever();
      send({ type: 'slot:spin', machineId, bet });
    },
    [send]
  );

  const refillChips = useCallback(() => {
    sound.playChipClink();
    send({ type: 'casino:refill' });
  }, [send]);

  const buyShopItem = useCallback(
    (itemId: string) => {
      send({ type: 'shop:buy', itemId });
    },
    [send]
  );

  const equipShopItem = useCallback(
    (category: ShopCategory, itemId: string) => {
      sound.playWoodTap(520, 0.07);
      send({ type: 'shop:equip', category, itemId });
    },
    [send]
  );

  const subscribeRealtimeTick = useCallback((listener: RealtimeTickListener) => {
    realtimeListenersRef.current.add(listener);
    return () => {
      realtimeListenersRef.current.delete(listener);
    };
  }, []);

  return {
    state,
    subscribeRealtimeTick,
    createRoom,
    joinRoom,
    leaveRoom,
    kickPlayer,
    sendMove,
    sendChat,
    sendDrink,
    sendEmote,
    setRoomMusic,
    tipDancer,
    petCat,
    toggleHalay,
    leaveHalay,
    unlockSecretRoom,
    setSecretRoomPassword,
    sitAtTable,
    leaveTable,
    spectateTable,
    stopSpectating,
    toggleReady,
    startPractice,
    sendTableAction,
    updateTableOptions,
    switchTableSeat,
    sendRematch,
    returnToTableLobby,
    spinSlotMachine,
    refillChips,
    buyShopItem,
    equipShopItem,
    showToast,
  };
}
