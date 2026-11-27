import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ArtAuctionOptions,
  AvatarConfig,
  CafePlayer,
  CardGameType,
  ClientMessage,
  DiceGameType,
  DostKazigiOptions,
  DrawingGameType,
  DrinkType,
  ExquisiteCorpseOptions,
  FakeArtistOptions,
  FarkleOptions,
  Okey101Options,
  PictionaryOptions,
  PistiOptions,
  ScribbleArtOptions,
  ServerMessage,
  TableSession,
  TelephoneOptions,
} from '../shared/types';
import { sound } from '../game/sound';

export interface CafeSessionState {
  connected: boolean;
  roomCode: string | null;
  playerId: string | null;
  players: Record<string, CafePlayer>;
  tables: Record<string, TableSession>;
  error: string | null;
  toast: string | null;
}

export function useCafeSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pendingJoinRef = useRef<ClientMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [state, setState] = useState<CafeSessionState>({
    connected: false,
    roomCode: null,
    playerId: null,
    players: {},
    tables: {},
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

  const connect = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setState((prev) => ({ ...prev, connected: true, error: null }));
      if (pendingJoinRef.current) {
        ws.send(JSON.stringify(pendingJoinRef.current));
      }
    };

    ws.onmessage = (event) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'room:joined') {
        const playersMap: Record<string, CafePlayer> = {};
        for (const p of msg.snapshot.players) {
          playersMap[p.id] = p;
        }
        // Keep room code for automatic rejoin on disconnect
        if (pendingJoinRef.current && pendingJoinRef.current.type === 'room:create') {
          pendingJoinRef.current = {
            type: 'room:join',
            roomCode: msg.snapshot.roomCode,
            name: pendingJoinRef.current.name,
            avatar: pendingJoinRef.current.avatar,
          };
        }
        sound.playTurnChime();
        setState((prev) => ({
          ...prev,
          roomCode: msg.snapshot.roomCode,
          playerId: msg.playerId,
          players: playersMap,
          tables: msg.snapshot.tables,
          error: null,
        }));
      } else if (msg.type === 'room:error') {
        pendingJoinRef.current = null;
        setState((prev) => ({ ...prev, error: msg.message }));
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
        setState((prev) => ({
          ...prev,
          players: {
            ...prev.players,
            [msg.player.id]: msg.player,
          },
        }));
      } else if (msg.type === 'table:updated') {
        setState((prev) => ({
          ...prev,
          tables: {
            ...prev.tables,
            [msg.table.tableId]: msg.table,
          },
        }));
      } else if (msg.type === 'toast') {
        showToast(msg.message);
      }
    };

    ws.onclose = () => {
      setState((prev) => ({ ...prev, connected: false }));
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, 1500);
    };
  }, [showToast]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((msg: ClientMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const createRoom = useCallback(
    (name: string, avatar: AvatarConfig) => {
      const msg: ClientMessage = { type: 'room:create', name, avatar };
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
    wsRef.current?.close();
    setState({
      connected: false,
      roomCode: null,
      playerId: null,
      players: {},
      tables: {},
      error: null,
      toast: null,
    });
  }, []);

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
      sound.playTeaClink();
      send({ type: 'player:drink', drink });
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
      options?: Partial<Okey101Options>;
      cardGame?: CardGameType;
      pistiOptions?: Partial<PistiOptions>;
      dostKazigiOptions?: Partial<DostKazigiOptions>;
      drawingGame?: DrawingGameType;
      pictionaryOptions?: Partial<PictionaryOptions>;
      fakeArtistOptions?: Partial<FakeArtistOptions>;
      telephoneOptions?: Partial<TelephoneOptions>;
      exquisiteCorpseOptions?: Partial<ExquisiteCorpseOptions>;
      artAuctionOptions?: Partial<ArtAuctionOptions>;
      scribbleArtOptions?: Partial<ScribbleArtOptions>;
      diceGame?: DiceGameType;
      farkleOptions?: Partial<FarkleOptions>;
    }) => {
      sound.playWoodTap(440, 0.07);
      send({ type: 'table:update_options', ...payload });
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

  return {
    state,
    createRoom,
    joinRoom,
    leaveRoom,
    sendMove,
    sendChat,
    sendDrink,
    sitAtTable,
    leaveTable,
    toggleReady,
    startPractice,
    sendTableAction,
    updateTableOptions,
    sendRematch,
    returnToTableLobby,
    showToast,
  };
}
