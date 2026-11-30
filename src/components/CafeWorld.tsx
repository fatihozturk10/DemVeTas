import { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  Check,
  ChevronDown,
  Coffee,
  Coins,
  Copy,
  Crown,
  Disc3,
  DoorOpen,
  Eye,
  Heart,
  KeyRound,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  ShoppingBag,
  Smile,
  Sparkles,
  Unlock,
  UserX,
  Users,
  Volume2,
  VolumeX,
  Wine,
  X,
} from 'lucide-react';
import {
  CAFE_OBSTACLES,
  CAFE_TABLES,
  CASINO_RIGHT_X,
  DANCER_INTERACT_POINT,
  DANCER_POS,
  GUARD_INTERACT_POINT,
  GUARD_LOCKED_POS,
  GUARD_LOCKED_RECT,
  GUARD_UNLOCKED_POS,
  GUARD_UNLOCKED_RECT,
  HIDDEN_PASSAGE_Y_TOP,
  HIDDEN_WALL_X,
  JUKEBOX_INTERACT_POINT,
  JUKEBOX_RECT,
  MAIN_ROOM_WIDTH,
  QUICK_CHAT_PHRASES,
  SECRET_DOOR_BARRIER,
  SECRET_DOOR_CENTER_Y,
  SECRET_DOOR_Y_BOTTOM,
  SECRET_DOOR_Y_TOP,
  SECRET_WALL_W,
  SECRET_WALL_X,
  SLOT_MACHINES,
  STARTING_CHIPS,
  TEA_BAR_INTERACT_POINT,
  VIP_BAR_INTERACT_POINT,
  VIP_BAR_RECT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type CafeCatState,
  type CafeEmoteId,
  type CafePlayer,
  type CafeTrackId,
  type CatPetEvent,
  type DancerTipEvent,
  type DrinkType,
  type RoomMusicState,
  type ShopCategory,
  type SlotLeaderboardEntry,
  type SlotSpinResult,
  type TableSession,
} from '../shared/types';
import { renderCafeWorld, type RenderCat, type RenderPlayer } from '../game/cafeRenderer';
import { sound } from '../game/sound';
import { MusicPlayerPopover } from './MusicPlayerPopover';
import { EmotePicker } from './EmotePicker';
import { SlotMachineModal } from './SlotMachineModal';
import { ShopModal } from './ShopModal';

interface CafeWorldProps {
  roomCode: string;
  hostId: string | null;
  localPlayerId: string;
  players: Record<string, CafePlayer>;
  tables: Record<string, TableSession>;
  music: RoomMusicState;
  musicVolume: number;
  musicLocalMuted: boolean;
  onSetMusic: (payload: { playing?: boolean; trackId?: CafeTrackId }) => void;
  onSetMusicVolume: (vol: number) => void;
  onToggleMusicLocalMute: () => void;
  onSendEmote: (emoteId: CafeEmoteId) => void;
  dancerTips: number;
  tipEvents: DancerTipEvent[];
  onTipDancer: () => void;
  cat: CafeCatState | null;
  catPetEvents: CatPetEvent[];
  onPetCat: () => void;
  halayIds: string[];
  onToggleHalay: () => void;
  onLeaveHalay: () => void;
  secretRoomUnlocked: boolean;
  secretRoomPassword: string | null;
  secretRoomFeedback: { ok: boolean; message: string; at: number } | null;
  lastSlotResult: SlotSpinResult | null;
  slotLeaderboard: SlotLeaderboardEntry[];
  onUnlockSecretRoom: (password: string) => void;
  onSetSecretRoomPassword: (password: string) => void;
  onSpinSlot: (machineId: string, bet: number) => void;
  onRefillChips: () => void;
  onBuyShopItem: (itemId: string) => void;
  onEquipShopItem: (category: ShopCategory, itemId: string) => void;
  onMove: (x: number, y: number, facing: number, moving: boolean) => void;
  onSitAtTable: (tableId: string) => void;
  onSpectateTable: (tableId: string) => void;
  onOrderDrink: (drink: DrinkType) => void;
  onSendChat: (text: string) => void;
  onKickPlayer: (targetPlayerId: string) => void;
  onLeaveRoom: () => void;
}

const PLAYER_RADIUS = 17;
const MOVE_SPEED = 215; // logical px/sec

function collidesRect(x: number, y: number, rect: { x: number; y: number; w: number; h: number }): boolean {
  const closestX = Math.max(rect.x, Math.min(x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(y, rect.y + rect.h));
  const dx = x - closestX;
  const dy = y - closestY;
  return dx * dx + dy * dy < PLAYER_RADIUS * PLAYER_RADIUS;
}

function collidesWithObstacles(x: number, y: number, hasSecretAccess: boolean): boolean {
  if (x < 44 || x > WORLD_WIDTH - 44 || y < 96 || y > WORLD_HEIGHT - 44) return true;
  if (!hasSecretAccess && x > SECRET_WALL_X - PLAYER_RADIUS) return true;
  for (const rect of CAFE_OBSTACLES) {
    if (collidesRect(x, y, rect)) return true;
  }
  if (!hasSecretAccess) {
    if (collidesRect(x, y, SECRET_DOOR_BARRIER)) return true;
    if (collidesRect(x, y, GUARD_LOCKED_RECT)) return true;
  } else {
    if (collidesRect(x, y, GUARD_UNLOCKED_RECT)) return true;
  }
  return false;
}

export function CafeWorld({
  roomCode,
  hostId,
  localPlayerId,
  players,
  tables,
  music,
  musicVolume,
  musicLocalMuted,
  onSetMusic,
  onSetMusicVolume,
  onToggleMusicLocalMute,
  onSendEmote,
  dancerTips,
  tipEvents,
  onTipDancer,
  cat,
  catPetEvents,
  onPetCat,
  halayIds,
  onToggleHalay,
  onLeaveHalay,
  secretRoomUnlocked,
  secretRoomPassword,
  secretRoomFeedback,
  lastSlotResult,
  slotLeaderboard,
  onUnlockSecretRoom,
  onSetSecretRoomPassword,
  onSpinSlot,
  onRefillChips,
  onBuyShopItem,
  onEquipShopItem,
  onMove,
  onSitAtTable,
  onSpectateTable,
  onOrderDrink,
  onSendChat,
  onKickPlayer,
  onLeaveRoom,
}: CafeWorldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playersRef = useRef<Record<string, CafePlayer>>(players);
  const tablesRef = useRef<Record<string, TableSession>>(tables);
  const musicRef = useRef<RoomMusicState>(music);
  const dancerTipsRef = useRef<number>(dancerTips);
  const tipEventsRef = useRef<DancerTipEvent[]>(tipEvents);
  const onTipDancerRef = useRef(onTipDancer);
  const catRef = useRef<CafeCatState | null>(cat);
  const catPetEventsRef = useRef<CatPetEvent[]>(catPetEvents);
  const onPetCatRef = useRef(onPetCat);
  const halayIdsRef = useRef<string[]>(halayIds);
  const onToggleHalayRef = useRef(onToggleHalay);
  const onLeaveHalayRef = useRef(onLeaveHalay);
  const secretRoomUnlockedRef = useRef<boolean>(secretRoomUnlocked);
  const secretRoomFeedbackRef = useRef<{ ok: boolean; message: string; at: number } | null>(
    secretRoomFeedback
  );
  const onMoveRef = useRef(onMove);
  const onSitRef = useRef(onSitAtTable);
  const onSpectateRef = useRef(onSpectateTable);

  // Sync latest React props into refs so the 60fps canvas loop never re-mounts
  playersRef.current = players;
  tablesRef.current = tables;
  musicRef.current = music;
  dancerTipsRef.current = dancerTips;
  tipEventsRef.current = tipEvents;
  onTipDancerRef.current = onTipDancer;
  catRef.current = cat;
  catPetEventsRef.current = catPetEvents;
  onPetCatRef.current = onPetCat;
  halayIdsRef.current = halayIds;
  onToggleHalayRef.current = onToggleHalay;
  onLeaveHalayRef.current = onLeaveHalay;
  secretRoomUnlockedRef.current = secretRoomUnlocked;
  secretRoomFeedbackRef.current = secretRoomFeedback;
  onMoveRef.current = onMove;
  onSitRef.current = onSitAtTable;
  onSpectateRef.current = onSpectateTable;

  const shouldSpectateTable = (tableId: string): boolean => {
    const t = tablesRef.current[tableId];
    if (!t) return false;
    if (t.gameType === 'roulette' || t.gameType === 'blackjack') {
      return t.seats.every((s) => s !== null);
    }
    if (t.status === 'playing' && !t.practiceMode) return true;
    const isFull = t.seats.every((s) => s !== null);
    return isFull;
  };

  const interactWithTable = (tableId: string) => {
    if (shouldSpectateTable(tableId)) {
      onSpectateRef.current(tableId);
    } else {
      onSitRef.current(tableId);
    }
  };

  // Local physics & interpolation state inside refs
  const localPosRef = useRef<{ x: number; y: number; facing: number; initialized: boolean }>({
    x: 780,
    y: 280,
    facing: Math.PI / 2,
    initialized: false,
  });
  const renderMapRef = useRef<Record<string, RenderPlayer>>({});
  const renderCatRef = useRef<RenderCat | null>(null);
  const guardYRef = useRef<number>(
    secretRoomUnlocked ? GUARD_UNLOCKED_POS.y : GUARD_LOCKED_POS.y
  );
  const heldKeysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const walkGoalRef = useRef<{
    x: number;
    y: number;
    at: number;
    targetTableId?: string;
    openJukebox?: boolean;
    tipDancer?: boolean;
    petCat?: boolean;
    talkToGuard?: boolean;
    openSlotId?: string;
  } | null>(null);
  const cameraRef = useRef<{ x: number; y: number; zoom: number; roll: number }>({
    x: 820,
    y: 480,
    zoom: 1,
    roll: 0,
  });
  const lastNetSentRef = useRef<number>(0);

  // Face the dancer, immediately sync coordinates to server, and trigger tip animation
  const triggerTipDancer = () => {
    const faceAngle = Math.atan2(
      DANCER_POS.y - localPosRef.current.y,
      DANCER_POS.x - localPosRef.current.x
    );
    localPosRef.current.facing = faceAngle;
    onMoveRef.current(
      Math.round(localPosRef.current.x * 10) / 10,
      Math.round(localPosRef.current.y * 10) / 10,
      Math.round(faceAngle * 100) / 100,
      false
    );
    lastNetSentRef.current = performance.now();
    onTipDancerRef.current();
  };

  // Face the cafe cat, sync position immediately, and pet
  const triggerPetCat = () => {
    const cx = renderCatRef.current?.renderX ?? catRef.current?.x;
    const cy = renderCatRef.current?.renderY ?? catRef.current?.y;
    if (cx === undefined || cy === undefined) return;
    const faceAngle = Math.atan2(cy - localPosRef.current.y, cx - localPosRef.current.x);
    localPosRef.current.facing = faceAngle;
    onMoveRef.current(
      Math.round(localPosRef.current.x * 10) / 10,
      Math.round(localPosRef.current.y * 10) / 10,
      Math.round(faceAngle * 100) / 100,
      false
    );
    lastNetSentRef.current = performance.now();
    onPetCatRef.current();
  };

  // Proximity HUD state (only updated when proximity target actually changes)
  const [nearbyTableId, setNearbyTableId] = useState<string | null>(null);
  const [nearTeaBar, setNearTeaBar] = useState(false);
  const [nearVipBar, setNearVipBar] = useState(false);
  const [nearSlotId, setNearSlotId] = useState<string | null>(null);
  const [nearJukebox, setNearJukebox] = useState(false);
  const [nearDancer, setNearDancer] = useState(false);
  const [nearCat, setNearCat] = useState(false);
  const [nearHalay, setNearHalay] = useState(false);
  const [nearGuard, setNearGuard] = useState(false);
  const [inCasinoRoom, setInCasinoRoom] = useState(false);
  const [activeTipsyLevel, setActiveTipsyLevel] = useState(0);
  const nearbyTableRef = useRef<string | null>(null);
  const nearTeaBarRef = useRef(false);
  const nearVipBarRef = useRef(false);
  const nearSlotIdRef = useRef<string | null>(null);
  const nearJukeboxRef = useRef(false);
  const nearDancerRef = useRef(false);
  const nearCatRef = useRef(false);
  const nearHalayRef = useRef(false);
  const nearGuardRef = useRef(false);
  const inCasinoRoomRef = useRef(false);
  const activeTipsyLevelRef = useRef(0);

  // HUD controls state
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(sound.isMuted());
  const [playersOpen, setPlayersOpen] = useState(false);
  const [confirmKickId, setConfirmKickId] = useState<string | null>(null);
  const [musicOpen, setMusicOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [guardDialogOpen, setGuardDialogOpen] = useState(false);
  const [guardPasswordInput, setGuardPasswordInput] = useState('');
  const [editingRoomPwd, setEditingRoomPwd] = useState(false);
  const [newRoomPwdInput, setNewRoomPwdInput] = useState('');
  const [activeSlotMachineId, setActiveSlotMachineId] = useState<string | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const joyOriginRef = useRef<{ id: number; cx: number; cy: number } | null>(null);

  const openGuardDialog = () => {
    setGuardDialogOpen(true);
    setGuardPasswordInput('');
    setEditingRoomPwd(false);
    setActiveSlotMachineId(null);
    setShopOpen(false);
    setPlayersOpen(false);
    setMusicOpen(false);
    setChatOpen(false);
    setEmoteOpen(false);
    heldKeysRef.current.clear();
  };

  const openSlotMachine = (machineId: string) => {
    setActiveSlotMachineId(machineId);
    setGuardDialogOpen(false);
    setShopOpen(false);
    setPlayersOpen(false);
    setMusicOpen(false);
    setChatOpen(false);
    setEmoteOpen(false);
    heldKeysRef.current.clear();
  };

  const openShopModal = () => {
    setShopOpen(true);
    setActiveSlotMachineId(null);
    setGuardDialogOpen(false);
    setPlayersOpen(false);
    setMusicOpen(false);
    setChatOpen(false);
    setEmoteOpen(false);
    heldKeysRef.current.clear();
  };

  // Smoothly auto-close guard dialog right after unlocking so player sees guard step aside
  const prevUnlockedRef = useRef<boolean>(secretRoomUnlocked);
  useEffect(() => {
    const justUnlocked = !prevUnlockedRef.current && secretRoomUnlocked;
    prevUnlockedRef.current = secretRoomUnlocked;
    if (justUnlocked && guardDialogOpen) {
      const timer = window.setTimeout(() => {
        setGuardDialogOpen(false);
        setGuardPasswordInput('');
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [secretRoomUnlocked, guardDialogOpen]);

  const localPlayer = players[localPlayerId];
  const isSeated = Boolean(localPlayer?.seatedTableId || localPlayer?.spectatingTableId);

  const prevSeatedRef = useRef<string | null>(null);

  // Sync local position when server spawns, sits, or stands us up from a table
  useEffect(() => {
    if (!localPlayer) return;
    const justStoodUp = prevSeatedRef.current !== null && localPlayer.seatedTableId === null;
    prevSeatedRef.current = localPlayer.seatedTableId;

    if (!localPosRef.current.initialized || localPlayer.seatedTableId || justStoodUp) {
      localPosRef.current = {
        x: localPlayer.x,
        y: localPlayer.y,
        facing: localPlayer.facing,
        initialized: true,
      };
      walkGoalRef.current = null;
    }
  }, [localPlayer?.id, localPlayer?.seatedTableId, localPlayer?.x, localPlayer?.y, localPlayer?.facing]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (shopOpen) {
          setShopOpen(false);
        } else if (activeSlotMachineId) {
          setActiveSlotMachineId(null);
        } else if (guardDialogOpen) {
          setGuardDialogOpen(false);
        } else if (halayIdsRef.current.includes(localPlayerId)) {
          onLeaveHalayRef.current();
        }
        return;
      }
      if (shopOpen) return;

      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        heldKeysRef.current.add(key);
        walkGoalRef.current = null;
      } else if (key === 'h') {
        const me = playersRef.current[localPlayerId];
        if (!me || me.seatedTableId || me.spectatingTableId) return;
        e.preventDefault();
        onToggleHalayRef.current();
      } else if (key === 'e' || key === ' ') {
        if (activeSlotMachineId) return;
        const me = playersRef.current[localPlayerId];
        if (!me || me.seatedTableId || me.spectatingTableId) return;
        if (nearbyTableRef.current) {
          e.preventDefault();
          interactWithTable(nearbyTableRef.current);
        } else if (nearSlotIdRef.current) {
          e.preventDefault();
          openSlotMachine(nearSlotIdRef.current);
        } else if (nearVipBarRef.current) {
          e.preventDefault();
          onOrderDrink('cocktail');
        } else if (nearGuardRef.current) {
          e.preventDefault();
          openGuardDialog();
        } else if (nearCatRef.current) {
          e.preventDefault();
          triggerPetCat();
        } else if (nearTeaBarRef.current) {
          e.preventDefault();
          onOrderDrink('tea');
        } else if (nearDancerRef.current) {
          e.preventDefault();
          triggerTipDancer();
        } else if (nearJukeboxRef.current) {
          e.preventDefault();
          setMusicOpen((o) => !o);
          setChatOpen(false);
          setEmoteOpen(false);
        } else if (nearHalayRef.current && !halayIdsRef.current.includes(localPlayerId)) {
          e.preventDefault();
          onToggleHalayRef.current();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
      joyVecRef.current = { dx: 0, dy: 0 };
      setJoyKnob({ x: 0, y: 0, active: false });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [localPlayerId, onOrderDrink, guardDialogOpen, activeSlotMachineId, shopOpen]);

  // Isolated 60fps Game Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
    };
    resize();
    window.addEventListener('resize', resize);

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      const timeSec = now / 1000;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewW = canvas.clientWidth;
      const viewH = canvas.clientHeight;
      if (canvas.width !== Math.floor(viewW * dpr) || canvas.height !== Math.floor(viewH * dpr)) {
        canvas.width = Math.floor(viewW * dpr);
        canvas.height = Math.floor(viewH * dpr);
      }

      const currentPlayers = playersRef.current;
      const me = currentPlayers[localPlayerId];

      // 1. Update local character movement if not seated or spectating
      let isMovingNow = false;
      const localHalayIdx = halayIdsRef.current.indexOf(localPlayerId);
      const isHalayFollower = localHalayIdx > 0;

      if (me && !me.seatedTableId && !me.spectatingTableId) {
        if (isHalayFollower) {
          // Smoothly glide hand-in-hand behind the Halaybaşı
          walkGoalRef.current = null;
          const lerp = Math.min(1, dt * 11);
          localPosRef.current.x += (me.x - localPosRef.current.x) * lerp;
          localPosRef.current.y += (me.y - localPosRef.current.y) * lerp;
          localPosRef.current.facing = me.facing;
          isMovingNow = Boolean(me.moving);
        } else {
          let vx = 0;
          let vy = 0;
          const keys = heldKeysRef.current;
          if (keys.has('w') || keys.has('arrowup')) vy -= 1;
          if (keys.has('s') || keys.has('arrowdown')) vy += 1;
          if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
          if (keys.has('d') || keys.has('arrowright')) vx += 1;

          if (vx === 0 && vy === 0 && (joyVecRef.current.dx !== 0 || joyVecRef.current.dy !== 0)) {
            vx = joyVecRef.current.dx;
            vy = joyVecRef.current.dy;
            walkGoalRef.current = null;
          }

          // Tap-to-walk steering
          if (vx === 0 && vy === 0 && walkGoalRef.current) {
            if (walkGoalRef.current.petCat && renderCatRef.current) {
              // Track moving cat dynamically until close enough to pet
              walkGoalRef.current.x = renderCatRef.current.renderX;
              walkGoalRef.current.y = renderCatRef.current.renderY + 26;
            }
            const dx = walkGoalRef.current.x - localPosRef.current.x;
            const dy = walkGoalRef.current.y - localPosRef.current.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 14) {
              const targetTable = walkGoalRef.current.targetTableId;
              const shouldOpenJukebox = walkGoalRef.current.openJukebox;
              const shouldTipDancer = walkGoalRef.current.tipDancer;
              const shouldPetCat = walkGoalRef.current.petCat;
              const shouldTalkToGuard = walkGoalRef.current.talkToGuard;
              const shouldOpenSlotId = walkGoalRef.current.openSlotId;
              walkGoalRef.current = null;
              if (targetTable) {
                interactWithTable(targetTable);
              } else if (shouldOpenSlotId) {
                openSlotMachine(shouldOpenSlotId);
              } else if (shouldTalkToGuard) {
                openGuardDialog();
              } else if (shouldPetCat) {
                triggerPetCat();
              } else if (shouldTipDancer) {
                triggerTipDancer();
              } else if (shouldOpenJukebox) {
                setMusicOpen(true);
                setChatOpen(false);
                setEmoteOpen(false);
              }
            } else {
              vx = dx / dist;
              vy = dy / dist;
            }
          }

          const activeSpeed = localHalayIdx === 0 ? 152 : MOVE_SPEED;
          const mag = Math.hypot(vx, vy);
          if (mag > 0.05) {
            isMovingNow = true;
            const nx = vx / Math.max(1, mag);
            const ny = vy / Math.max(1, mag);
            const stepX = nx * activeSpeed * dt;
            const stepY = ny * activeSpeed * dt;
            const hasAccess = secretRoomUnlockedRef.current;

            // Axis-separated sliding collision
            const nextX = localPosRef.current.x + stepX;
            if (!collidesWithObstacles(nextX, localPosRef.current.y, hasAccess)) {
              localPosRef.current.x = nextX;
            }
            const nextY = localPosRef.current.y + stepY;
            if (!collidesWithObstacles(localPosRef.current.x, nextY, hasAccess)) {
              localPosRef.current.y = nextY;
            }

            localPosRef.current.facing = Math.atan2(ny, nx);

            // If heading to sit at a table, slot machine, or talk to guard and now close enough, trigger automatically!
            if (walkGoalRef.current?.targetTableId) {
              const tDef = CAFE_TABLES.find((t) => t.id === walkGoalRef.current?.targetTableId);
              if (tDef) {
                const distToTable = Math.hypot(
                  localPosRef.current.x - tDef.x,
                  localPosRef.current.y - tDef.y
                );
                if (distToTable < Math.max(tDef.width, tDef.height) * 0.65 + 52) {
                  const tid = tDef.id;
                  walkGoalRef.current = null;
                  interactWithTable(tid);
                }
              }
            } else if (walkGoalRef.current?.openSlotId) {
              const mDef = SLOT_MACHINES.find((m) => m.id === walkGoalRef.current?.openSlotId);
              if (mDef) {
                const distToSlot = Math.hypot(
                  localPosRef.current.x - (mDef.x + mDef.w / 2),
                  localPosRef.current.y - (mDef.y + mDef.h + 18)
                );
                if (distToSlot < 72) {
                  const sid = mDef.id;
                  walkGoalRef.current = null;
                  openSlotMachine(sid);
                }
              }
            } else if (walkGoalRef.current?.talkToGuard) {
              const distToGuard = Math.hypot(
                localPosRef.current.x - GUARD_LOCKED_POS.x,
                localPosRef.current.y - guardYRef.current
              );
              const distToDoor = Math.hypot(
                localPosRef.current.x - (SECRET_WALL_X - 24),
                localPosRef.current.y - SECRET_DOOR_CENTER_Y
              );
              if (Math.min(distToGuard, distToDoor) < 88) {
                walkGoalRef.current = null;
                openGuardDialog();
              }
            } else if (walkGoalRef.current?.tipDancer) {
              const distToDancer = Math.hypot(
                localPosRef.current.x - DANCER_POS.x,
                localPosRef.current.y - DANCER_POS.y
              );
              if (distToDancer < 76) {
                walkGoalRef.current = null;
                triggerTipDancer();
              }
            } else if (walkGoalRef.current?.petCat && renderCatRef.current) {
              const distToCat = Math.hypot(
                localPosRef.current.x - renderCatRef.current.renderX,
                localPosRef.current.y - renderCatRef.current.renderY
              );
              if (distToCat < 64) {
                walkGoalRef.current = null;
                triggerPetCat();
              }
            }
          }

          // Throttled network emit (~18Hz while moving or on stop)
          if (now - lastNetSentRef.current > 55) {
            const prevRender = renderMapRef.current[localPlayerId];
            const movedDist = prevRender
              ? Math.hypot(
                  localPosRef.current.x - prevRender.x,
                  localPosRef.current.y - prevRender.y
                )
              : 1;
            if (isMovingNow || movedDist > 0.5 || prevRender?.moving) {
              onMoveRef.current(
                Math.round(localPosRef.current.x * 10) / 10,
                Math.round(localPosRef.current.y * 10) / 10,
                Math.round(localPosRef.current.facing * 100) / 100,
                isMovingNow
              );
              lastNetSentRef.current = now;
            }
          }
        }

        // 2. Proximity check for Tables, Tea Bar, Jukebox, Belly Dancer, Cat & Halay
        let closestTable: string | null = null;
        let closestDist = Infinity;
        for (const t of CAFE_TABLES) {
          const d = Math.hypot(localPosRef.current.x - t.x, localPosRef.current.y - t.y);
          const threshold = Math.max(t.width, t.height) * 0.58 + 56;
          if (d < threshold && d < closestDist) {
            closestDist = d;
            closestTable = t.id;
          }
        }
        if (closestTable !== nearbyTableRef.current) {
          nearbyTableRef.current = closestTable;
          setNearbyTableId(closestTable);
        }

        const teaDist = Math.hypot(
          localPosRef.current.x - TEA_BAR_INTERACT_POINT.x,
          localPosRef.current.y - TEA_BAR_INTERACT_POINT.y
        );
        const isNearTea = teaDist < TEA_BAR_INTERACT_POINT.radius;
        if (isNearTea !== nearTeaBarRef.current) {
          nearTeaBarRef.current = isNearTea;
          setNearTeaBar(isNearTea);
        }

        const jukeDist = Math.hypot(
          localPosRef.current.x - JUKEBOX_INTERACT_POINT.x,
          localPosRef.current.y - JUKEBOX_INTERACT_POINT.y
        );
        const isNearJuke = jukeDist < JUKEBOX_INTERACT_POINT.radius;
        if (isNearJuke !== nearJukeboxRef.current) {
          nearJukeboxRef.current = isNearJuke;
          setNearJukebox(isNearJuke);
        }

        const dancerDist = Math.hypot(
          localPosRef.current.x - DANCER_INTERACT_POINT.x,
          localPosRef.current.y - DANCER_INTERACT_POINT.y
        );
        const isNearDancer = dancerDist < DANCER_INTERACT_POINT.radius;
        if (isNearDancer !== nearDancerRef.current) {
          nearDancerRef.current = isNearDancer;
          setNearDancer(isNearDancer);
        }

        const catX = renderCatRef.current?.renderX ?? catRef.current?.x;
        const catY = renderCatRef.current?.renderY ?? catRef.current?.y;
        const isNearCatNow =
          catX !== undefined && catY !== undefined
            ? Math.hypot(localPosRef.current.x - catX, localPosRef.current.y - catY) < 88
            : false;
        if (isNearCatNow !== nearCatRef.current) {
          nearCatRef.current = isNearCatNow;
          setNearCat(isNearCatNow);
        }

        let isNearHalayNow = false;
        if (localHalayIdx === -1 && halayIdsRef.current.length > 0) {
          for (const hid of halayIdsRef.current) {
            const hp = currentPlayers[hid];
            if (!hp || hp.seatedTableId) continue;
            if (Math.hypot(localPosRef.current.x - hp.x, localPosRef.current.y - hp.y) < 120) {
              isNearHalayNow = true;
              break;
            }
          }
        }
        if (isNearHalayNow !== nearHalayRef.current) {
          nearHalayRef.current = isNearHalayNow;
          setNearHalay(isNearHalayNow);
        }

        const guardDist = Math.hypot(
          localPosRef.current.x - GUARD_LOCKED_POS.x,
          localPosRef.current.y - guardYRef.current
        );
        const doorDist = Math.hypot(
          localPosRef.current.x - GUARD_INTERACT_POINT.x,
          localPosRef.current.y - GUARD_INTERACT_POINT.y
        );
        const isNearGuardNow =
          Math.min(guardDist, doorDist) < GUARD_INTERACT_POINT.radius;
        if (isNearGuardNow !== nearGuardRef.current) {
          nearGuardRef.current = isNearGuardNow;
          setNearGuard(isNearGuardNow);
        }

        // Backroom VIP Cocktail Bar & Lever Slot Machines proximity
        const isInRightRoom =
          secretRoomUnlockedRef.current &&
          localPosRef.current.x > SECRET_WALL_X + SECRET_WALL_W / 2;
        if (isInRightRoom !== inCasinoRoomRef.current) {
          inCasinoRoomRef.current = isInRightRoom;
          setInCasinoRoom(isInRightRoom);
        }

        const vipDist = Math.hypot(
          localPosRef.current.x - VIP_BAR_INTERACT_POINT.x,
          localPosRef.current.y - VIP_BAR_INTERACT_POINT.y
        );
        const isNearVipNow = secretRoomUnlockedRef.current && vipDist < VIP_BAR_INTERACT_POINT.radius;
        if (isNearVipNow !== nearVipBarRef.current) {
          nearVipBarRef.current = isNearVipNow;
          setNearVipBar(isNearVipNow);
        }

        let closestSlot: string | null = null;
        let closestSlotDist = Infinity;
        if (secretRoomUnlockedRef.current) {
          for (const m of SLOT_MACHINES) {
            const d = Math.hypot(
              localPosRef.current.x - (m.x + m.w / 2),
              localPosRef.current.y - (m.y + m.h + 18)
            );
            if (d < 86 && d < closestSlotDist) {
              closestSlotDist = d;
              closestSlot = m.id;
            }
          }
        }
        if (closestSlot !== nearSlotIdRef.current) {
          nearSlotIdRef.current = closestSlot;
          setNearSlotId(closestSlot);
        }
      }

      // Smoothly animate Security Guard stepping aside when unlocked
      const targetGuardY = secretRoomUnlockedRef.current
        ? GUARD_UNLOCKED_POS.y
        : GUARD_LOCKED_POS.y;
      guardYRef.current += (targetGuardY - guardYRef.current) * Math.min(1, dt * 6);

      // 2b. Smoothly interpolate Cafe Cat position between server ticks
      const serverCat = catRef.current;
      if (serverCat) {
        if (!renderCatRef.current) {
          renderCatRef.current = {
            ...serverCat,
            renderX: serverCat.x,
            renderY: serverCat.y,
            renderFacing: serverCat.facing,
            walkCycle: 0,
          };
        } else {
          const rc = renderCatRef.current;
          Object.assign(rc, serverCat);
          const lerp = Math.min(1, dt * 8);
          rc.renderX += (serverCat.x - rc.renderX) * lerp;
          rc.renderY += (serverCat.y - rc.renderY) * lerp;
          rc.renderFacing = serverCat.facing;
          if (serverCat.mode === 'walking') rc.walkCycle += dt;
        }
      } else {
        renderCatRef.current = null;
      }

      // 3. Reconcile & smoothly interpolate all players for rendering
      const activeIds = new Set(Object.keys(currentPlayers));
      for (const id of Object.keys(renderMapRef.current)) {
        if (!activeIds.has(id)) delete renderMapRef.current[id];
      }

      const renderList: RenderPlayer[] = [];
      for (const p of Object.values(currentPlayers)) {
        let rp = renderMapRef.current[p.id];
        if (!rp) {
          rp = {
            ...p,
            renderX: p.x,
            renderY: p.y,
            renderFacing: p.facing,
            walkCycle: 0,
          };
          renderMapRef.current[p.id] = rp;
        } else {
          Object.assign(rp, p);
        }

        if (p.id === localPlayerId && !p.seatedTableId) {
          rp.renderX = localPosRef.current.x;
          rp.renderY = localPosRef.current.y;
          rp.renderFacing = localPosRef.current.facing;
          rp.moving = isMovingNow;
          if (isMovingNow) rp.walkCycle += dt;
        } else {
          const lerp = Math.min(1, dt * 12);
          rp.renderX += (p.x - rp.renderX) * lerp;
          rp.renderY += (p.y - rp.renderY) * lerp;
          rp.renderFacing = p.facing;
          if (p.moving && !p.seatedTableId) rp.walkCycle += dt;
        }
        renderList.push(rp);
      }

      // 4. Camera tracking & responsive zoom
      const minDim = Math.min(viewW, viewH);
      const targetZoom = minDim < 560 ? 0.78 : minDim < 820 ? 0.92 : 1.04;
      cameraRef.current.zoom += (targetZoom - cameraRef.current.zoom) * Math.min(1, dt * 6);

      const focusX = me?.seatedTableId ? me.x : localPosRef.current.x;
      const focusY = me?.seatedTableId ? me.y : localPosRef.current.y;

      const inHiddenRoom =
        secretRoomUnlockedRef.current && focusX > HIDDEN_WALL_X + 6;
      const halfViewW = viewW / (2 * cameraRef.current.zoom);
      const halfViewH = viewH / (2 * cameraRef.current.zoom);
      const maxWorldX = !secretRoomUnlockedRef.current
        ? MAIN_ROOM_WIDTH + 96
        : inHiddenRoom
        ? WORLD_WIDTH
        : CASINO_RIGHT_X;
      const clampedX =
        maxWorldX <= halfViewW * 2
          ? maxWorldX / 2
          : Math.max(halfViewW, Math.min(maxWorldX - halfViewW, focusX));
      const clampedY =
        WORLD_HEIGHT <= halfViewH * 2
          ? WORLD_HEIGHT / 2
          : Math.max(halfViewH, Math.min(WORLD_HEIGHT - halfViewH, focusY));

      cameraRef.current.x += (clampedX - cameraRef.current.x) * Math.min(1, dt * 7);
      cameraRef.current.y += (clampedY - cameraRef.current.y) * Math.min(1, dt * 7);

      // Smooth playful drunk camera rotation when player has been drinking at the VIP Cocktail Bar
      const wallNowMs = Date.now();
      let drunkIntensity = 0;
      let displayTipsyLevel = 0;
      if (me && (me.drunkLevel ?? 0) > 0 && (me.drunkUntil ?? 0) > wallNowMs) {
        const remainingMs = (me.drunkUntil ?? 0) - wallNowMs;
        const fade = Math.min(1, remainingMs / 6000);
        const level = Math.min(3, me.drunkLevel ?? 1);
        drunkIntensity = (level / 3) * fade;
        displayTipsyLevel = level;
      }
      if (displayTipsyLevel !== activeTipsyLevelRef.current) {
        activeTipsyLevelRef.current = displayTipsyLevel;
        setActiveTipsyLevel(displayTipsyLevel);
      }

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const maxRoll = prefersReducedMotion ? 0.045 : 0.145;
      const targetRoll =
        drunkIntensity > 0.01
          ? (Math.sin(timeSec * 0.95) * 0.72 + Math.sin(timeSec * 1.65) * 0.28) *
            maxRoll *
            (0.45 + 0.55 * drunkIntensity)
          : 0;
      cameraRef.current.roll += (targetRoll - cameraRef.current.roll) * Math.min(1, dt * 3.5);

      // 5. Render world
      const fb = secretRoomFeedbackRef.current;
      ctx.save();
      ctx.scale(dpr, dpr);
      renderCafeWorld({
        ctx,
        viewWidth: viewW,
        viewHeight: viewH,
        cameraX: cameraRef.current.x,
        cameraY: cameraRef.current.y,
        zoom: cameraRef.current.zoom,
        cameraRoll: cameraRef.current.roll,
        drunkIntensity,
        time: timeSec,
        localPlayerId,
        players: renderList,
        tables: tablesRef.current,
        nearbyTableId: nearbyTableRef.current,
        nearTeaBar: nearTeaBarRef.current,
        nearVipBar: nearVipBarRef.current,
        nearSlotId: nearSlotIdRef.current,
        nearJukebox: nearJukeboxRef.current,
        nearDancer: nearDancerRef.current,
        nearCat: nearCatRef.current,
        nearGuard: nearGuardRef.current,
        secretRoomUnlocked: secretRoomUnlockedRef.current,
        inHiddenRoom,
        guardPosY: guardYRef.current,
        guardSpeech: fb ? { text: fb.message, ok: fb.ok, at: fb.at } : null,
        musicPlaying: musicRef.current.playing,
        dancerTips: dancerTipsRef.current,
        tipEvents: tipEventsRef.current,
        cat: renderCatRef.current,
        catPetEvents: catPetEventsRef.current,
        halayIds: halayIdsRef.current,
        walkTarget: walkGoalRef.current,
      });
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [localPlayerId, onOrderDrink]);

  // Tap-to-walk or tap-on-table handler on canvas
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (playersOpen) {
      setPlayersOpen(false);
      setConfirmKickId(null);
    }
    if (isSeated) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // Convert screen coords to world coords (including inverse drunk camera rotation!)
    const dxScreen = sx - rect.width / 2;
    const dyScreen = sy - rect.height / 2;
    const cosR = Math.cos(-cameraRef.current.roll);
    const sinR = Math.sin(-cameraRef.current.roll);
    const unrotX = dxScreen * cosR - dyScreen * sinR;
    const unrotY = dxScreen * sinR + dyScreen * cosR;
    const wx = unrotX / cameraRef.current.zoom + cameraRef.current.x;
    const wy = unrotY / cameraRef.current.zoom + cameraRef.current.y;

    // Check if user tapped on a table or its chairs
    for (const t of CAFE_TABLES) {
      if (t.x > SECRET_WALL_X && !secretRoomUnlockedRef.current) continue;
      if (
        Math.abs(wx - t.x) <= t.width / 2 + 34 &&
        Math.abs(wy - t.y) <= t.height / 2 + 44
      ) {
        const dist = Math.hypot(localPosRef.current.x - t.x, localPosRef.current.y - t.y);
        if (dist < Math.max(t.width, t.height) * 0.65 + 56) {
          interactWithTable(t.id);
        } else {
          // Walk to nearest side of table, then sit automatically
          const ang = Math.atan2(localPosRef.current.y - t.y, localPosRef.current.x - t.x);
          const standX = t.x + Math.cos(ang) * (t.width / 2 + 42);
          const standY = t.y + Math.sin(ang) * (t.height / 2 + 42);
          walkGoalRef.current = { x: standX, y: standY, at: Date.now(), targetTableId: t.id };
        }
        return;
      }
    }

    // Check if user tapped on a Backroom Lever Slot Machine
    if (secretRoomUnlockedRef.current) {
      for (const m of SLOT_MACHINES) {
        if (
          wx >= m.x - 10 &&
          wx <= m.x + m.w + 18 &&
          wy >= m.y - 10 &&
          wy <= m.y + m.h + 22
        ) {
          const standX = m.x + m.w / 2;
          const standY = m.y + m.h + 24;
          const dist = Math.hypot(localPosRef.current.x - standX, localPosRef.current.y - standY);
          if (dist < 86) {
            openSlotMachine(m.id);
          } else {
            walkGoalRef.current = { x: standX, y: standY, at: Date.now(), openSlotId: m.id };
          }
          return;
        }
      }

      // Check if user tapped on Backroom VIP Cocktail Bar
      if (
        wx >= VIP_BAR_RECT.x - 14 &&
        wx <= VIP_BAR_RECT.x + VIP_BAR_RECT.w + 14 &&
        wy >= VIP_BAR_RECT.y - 10 &&
        wy <= VIP_BAR_RECT.y + VIP_BAR_RECT.h + 26
      ) {
        const dist = Math.hypot(
          localPosRef.current.x - VIP_BAR_INTERACT_POINT.x,
          localPosRef.current.y - VIP_BAR_INTERACT_POINT.y
        );
        if (dist < VIP_BAR_INTERACT_POINT.radius) {
          onOrderDrink('cocktail');
        } else {
          walkGoalRef.current = {
            x: VIP_BAR_INTERACT_POINT.x,
            y: VIP_BAR_INTERACT_POINT.y,
            at: Date.now(),
          };
        }
        return;
      }
    }

    // Check if user tapped on Tea Bar
    if (
      wx >= 95 &&
      wx <= 445 &&
      wy >= 85 &&
      wy <= 215
    ) {
      const dist = Math.hypot(
        localPosRef.current.x - TEA_BAR_INTERACT_POINT.x,
        localPosRef.current.y - TEA_BAR_INTERACT_POINT.y
      );
      if (dist < TEA_BAR_INTERACT_POINT.radius) {
        onOrderDrink('tea');
      } else {
        walkGoalRef.current = {
          x: TEA_BAR_INTERACT_POINT.x,
          y: TEA_BAR_INTERACT_POINT.y,
          at: Date.now(),
        };
      }
      return;
    }

    // Check if user tapped on the Cafe Cat (Tarçın)
    const rc = renderCatRef.current;
    if (rc && Math.hypot(wx - rc.renderX, wy - rc.renderY) <= 30) {
      const dist = Math.hypot(localPosRef.current.x - rc.renderX, localPosRef.current.y - rc.renderY);
      if (dist < 88) {
        triggerPetCat();
      } else {
        walkGoalRef.current = {
          x: rc.renderX,
          y: rc.renderY + 26,
          at: Date.now(),
          petCat: true,
        };
      }
      return;
    }

    // Check if user tapped on a Halay dancer to join hands
    if (!halayIdsRef.current.includes(localPlayerId) && halayIdsRef.current.length > 0) {
      for (const hid of halayIdsRef.current) {
        const hp = renderMapRef.current[hid];
        if (hp && Math.hypot(wx - hp.renderX, wy - hp.renderY) <= 28) {
          onToggleHalayRef.current();
          return;
        }
      }
    }

    // Check if user tapped on the Belly Dancer (Dansöz)
    if (
      Math.abs(wx - DANCER_POS.x) <= 44 &&
      wy >= DANCER_POS.y - 44 &&
      wy <= DANCER_POS.y + 38
    ) {
      const dist = Math.hypot(
        localPosRef.current.x - DANCER_INTERACT_POINT.x,
        localPosRef.current.y - DANCER_INTERACT_POINT.y
      );
      if (dist < DANCER_INTERACT_POINT.radius) {
        triggerTipDancer();
      } else {
        const ang = Math.atan2(
          localPosRef.current.y - DANCER_POS.y,
          localPosRef.current.x - DANCER_POS.x
        );
        const standX = DANCER_POS.x + Math.cos(ang) * 58;
        const standY = Math.max(176, DANCER_POS.y + Math.sin(ang) * 54);
        walkGoalRef.current = {
          x: standX,
          y: standY,
          at: Date.now(),
          tipDancer: true,
        };
      }
      return;
    }

    // Check if user tapped on Jukebox (Kafe Pikabı)
    if (
      wx >= JUKEBOX_RECT.x - 10 &&
      wx <= JUKEBOX_RECT.x + JUKEBOX_RECT.w + 10 &&
      wy >= JUKEBOX_RECT.y - 10 &&
      wy <= JUKEBOX_RECT.y + JUKEBOX_RECT.h + 16
    ) {
      const dist = Math.hypot(
        localPosRef.current.x - JUKEBOX_INTERACT_POINT.x,
        localPosRef.current.y - JUKEBOX_INTERACT_POINT.y
      );
      if (dist < JUKEBOX_INTERACT_POINT.radius) {
        setMusicOpen((o) => !o);
        setChatOpen(false);
        setEmoteOpen(false);
      } else {
        walkGoalRef.current = {
          x: JUKEBOX_INTERACT_POINT.x - 50,
          y: JUKEBOX_INTERACT_POINT.y - 4,
          at: Date.now(),
          openJukebox: true,
        };
      }
      return;
    }

    // Check if user tapped on Security Guard, guarded entrance, or locked right room
    const tappedGuard =
      Math.hypot(wx - GUARD_LOCKED_POS.x, wy - guardYRef.current) <= 38;
    const tappedDoorway =
      !secretRoomUnlockedRef.current &&
      wx >= SECRET_WALL_X - 36 &&
      wy >= SECRET_DOOR_Y_TOP - 24 &&
      wy <= SECRET_DOOR_Y_BOTTOM + 24;
    const tappedLockedRightRoom =
      !secretRoomUnlockedRef.current && wx >= SECRET_WALL_X;

    if (tappedGuard || tappedDoorway || tappedLockedRightRoom) {
      const dist = Math.min(
        Math.hypot(
          localPosRef.current.x - GUARD_LOCKED_POS.x,
          localPosRef.current.y - guardYRef.current
        ),
        Math.hypot(
          localPosRef.current.x - GUARD_INTERACT_POINT.x,
          localPosRef.current.y - GUARD_INTERACT_POINT.y
        )
      );
      if (dist < GUARD_INTERACT_POINT.radius) {
        openGuardDialog();
      } else {
        walkGoalRef.current = {
          x: 1548,
          y: SECRET_DOOR_CENTER_Y,
          at: Date.now(),
          talkToGuard: true,
        };
      }
      return;
    }

    // Otherwise walk to tapped floor spot
    const currentlyInHiddenRoom =
      secretRoomUnlockedRef.current && localPosRef.current.x > HIDDEN_WALL_X + 6;
    if (
      secretRoomUnlockedRef.current &&
      !currentlyInHiddenRoom &&
      wx >= CASINO_RIGHT_X - 115 &&
      wy >= HIDDEN_PASSAGE_Y_TOP - 16
    ) {
      walkGoalRef.current = {
        x: Math.min(CASINO_RIGHT_X + 42, Math.max(wx, CASINO_RIGHT_X + 24)),
        y: Math.max(HIDDEN_PASSAGE_Y_TOP + 22, Math.min(WORLD_HEIGHT - 56, wy)),
        at: Date.now(),
      };
      return;
    }
    const maxWalkX = !secretRoomUnlockedRef.current
      ? SECRET_WALL_X - 24
      : currentlyInHiddenRoom
      ? WORLD_WIDTH - 52
      : HIDDEN_WALL_X - 20;
    walkGoalRef.current = {
      x: Math.max(52, Math.min(maxWalkX, wx)),
      y: Math.max(104, Math.min(WORLD_HEIGHT - 52, wy)),
      at: Date.now(),
    };
  };

  // Virtual Mobile Joystick handlers
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyOriginRef.current = { id: e.pointerId, cx, cy };
    updateJoystick(e.clientX, e.clientY);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    if (!joyOriginRef.current) return;
    const maxR = 38;
    const dx = clientX - joyOriginRef.current.cx;
    const dy = clientY - joyOriginRef.current.cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 2 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 2 ? Math.sin(ang) * clamped : 0;
    joyVecRef.current = { dx: kx / maxR, dy: ky / maxR };
    setJoyKnob({ x: kx, y: ky, active: true });
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyOriginRef.current?.id !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyOriginRef.current?.id !== e.pointerId) return;
    e.stopPropagation();
    joyOriginRef.current = null;
    joyVecRef.current = { dx: 0, dy: 0 };
    setJoyKnob({ x: 0, y: 0, active: false });
  };

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      sound.playWoodTap(460, 0.08);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput.trim());
    setChatInput('');
    setChatOpen(false);
  };

  const nearbyTableDef = nearbyTableId
    ? CAFE_TABLES.find((t) => t.id === nearbyTableId)
    : null;
  const playerList = Object.values(players).sort((a, b) => {
    if (a.id === hostId && b.id !== hostId) return -1;
    if (b.id === hostId && a.id !== hostId) return 1;
    if (a.id === localPlayerId && b.id !== localPlayerId) return -1;
    if (b.id === localPlayerId && a.id !== localPlayerId) return 1;
    return a.name.localeCompare(b.name, 'tr');
  });
  const playerCount = playerList.length;
  const isLocalHost = Boolean(hostId && hostId === localPlayerId);

  const getPlayerStatusLabel = (p: CafePlayer): string => {
    if (p.seatedTableId) {
      const t = CAFE_TABLES.find((tbl) => tbl.id === p.seatedTableId);
      return t ? `${t.name}nda` : 'Masada';
    }
    if (p.spectatingTableId) {
      const t = CAFE_TABLES.find((tbl) => tbl.id === p.spectatingTableId);
      return t ? `İzliyor · ${t.name}` : 'Masa izliyor';
    }
    if (halayIds.includes(p.id)) {
      return halayIds[0] === p.id ? 'Halaybaşı' : 'Halayda';
    }
    if (p.x > SECRET_WALL_X + SECRET_WALL_W / 2) {
      return 'Özel Odada';
    }
    return 'Kafede dolaşıyor';
  };

  const handleGuardPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardPasswordInput.trim()) return;
    onUnlockSecretRoom(guardPasswordInput.trim());
  };

  const handleSaveRoomPassword = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newRoomPwdInput.trim();
    if (cleaned.length < 2) return;
    onSetSecretRoomPassword(cleaned);
    setEditingRoomPwd(false);
    setNewRoomPwdInput('');
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#140e0a]">
      {/* Isolated 60fps Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="block w-full h-full cursor-pointer"
      />

      {/* World-Matched Low-Occlusion HUD Overlay (no backdrop-filter over canvas!) */}
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4 mland:p-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
        {/* Top Row: Room Code + Sound/Exit */}
        <div className="flex items-start justify-between gap-2">
          {/* Room Code & Presence Cluster */}
          <div className="pointer-events-auto relative flex items-center gap-2.5 px-3.5 py-2 mland:px-2.5 mland:py-1.5 rounded-xl bg-[#1d120c]/95 border border-amber-300/20 shadow-lg">
            <div className="flex flex-col">
              <span className="text-[10px] text-amber-200/60 leading-none">Özel Oda Kodu</span>
              <span className="font-mono-num text-sm sm:text-base font-bold tracking-[0.16em] text-amber-300 mt-0.5">
                {roomCode}
              </span>
            </div>
            <button
              type="button"
              onClick={copyRoomCode}
              aria-label="Oda kodunu kopyala"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#301e13] hover:bg-[#442a1b] text-xs font-semibold text-amber-100 border border-amber-200/12 transition-colors whitespace-nowrap"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{copied ? 'Kopyalandı' : 'Kopyala'}</span>
            </button>
            <div className="pl-2 border-l border-amber-200/12 flex items-center text-xs font-mono-num text-amber-100/85">
              <button
                type="button"
                onClick={() => {
                  setPlayersOpen((o) => !o);
                  setConfirmKickId(null);
                  setMusicOpen(false);
                  setChatOpen(false);
                  setEmoteOpen(false);
                }}
                aria-expanded={playersOpen}
                aria-label="Odadaki oyuncuları göster"
                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg transition-colors ${
                  playersOpen
                    ? 'bg-amber-600/25 text-amber-200 border border-amber-400/45'
                    : 'hover:bg-[#301e13] text-amber-100/90 border border-transparent'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>{playerCount}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-amber-300/70 transition-transform ${
                    playersOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {playersOpen && (
                <div className="absolute left-0 top-full mt-2 z-30 w-72 sm:w-80 max-w-[calc(100vw-1.5rem)] rounded-xl bg-[#1c120c]/98 border border-amber-300/25 shadow-2xl overflow-hidden font-sans">
                  <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-amber-200/12 bg-[#251710]">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-bold text-amber-100">
                        Odadaki Oyuncular
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-[11px] text-amber-200/70">
                        {playerCount}/12
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPlayersOpen(false);
                          setConfirmKickId(null);
                        }}
                        aria-label="Paneli kapat"
                        className="p-1 rounded-md text-amber-200/60 hover:text-amber-100 hover:bg-[#352116] transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-amber-200/8">
                    {playerList.map((p) => {
                      const isRowHost = p.id === hostId;
                      const isMe = p.id === localPlayerId;
                      const canKick = isLocalHost && !isMe;
                      const isConfirming = confirmKickId === p.id;
                      const initial = (p.name.trim()[0] || '?').toUpperCase();

                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-[#271810]/70 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              style={{ backgroundColor: p.avatar.jacketColor }}
                              className="w-7 h-7 rounded-lg border border-amber-100/25 flex items-center justify-center text-xs font-bold text-[#fff8f0] shrink-0 shadow-inner"
                            >
                              {initial}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-amber-50 truncate">
                                  {p.name}
                                </span>
                                {isMe && (
                                  <span className="text-[10px] font-medium text-amber-300/75 shrink-0">
                                    (Sen)
                                  </span>
                                )}
                                {isRowHost && (
                                  <span
                                    title="Oda Kurucusu"
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-[10px] font-semibold text-amber-300 shrink-0"
                                  >
                                    <Crown className="w-2.5 h-2.5" />
                                    Kurucu
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-amber-200/55 truncate">
                                {getPlayerStatusLabel(p)}
                              </div>
                            </div>
                          </div>

                          {canKick && (
                            <div className="flex items-center gap-1 shrink-0">
                              {isConfirming ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onKickPlayer(p.id);
                                      setConfirmKickId(null);
                                    }}
                                    className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-500 text-[11px] font-bold text-white transition-colors"
                                  >
                                    At
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmKickId(null)}
                                    aria-label="İptal"
                                    className="p-1 rounded-md bg-[#301e13] hover:bg-[#442a1b] text-amber-200/80 transition-colors"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmKickId(p.id)}
                                  title={`${p.name} oyuncusunu odadan at`}
                                  className="flex items-center gap-1 px-2 py-1 rounded-md bg-red-950/60 hover:bg-red-900/80 border border-red-400/25 text-[11px] font-semibold text-red-200 transition-colors"
                                >
                                  <UserX className="w-3 h-3" />
                                  <span>At</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {isLocalHost && (
                    <div className="px-3.5 py-2 border-t border-amber-200/10 bg-[#170e09] text-[10px] text-amber-200/55 flex items-center gap-1.5">
                      <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>Oda kurucusu olarak diğer oyuncuları odadan çıkarabilirsin.</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Casino Chip Balance & Tipsy Indicator when inside the backroom or tipsy */}
            {(inCasinoRoom || activeTipsyLevel > 0) && (
              <div className="pl-2.5 border-l border-amber-200/12 flex items-center gap-2 text-xs whitespace-nowrap">
                {inCasinoRoom && (
                  <span className="inline-flex items-center gap-1 font-mono-num font-bold text-amber-300">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    {localPlayer?.chips ?? STARTING_CHIPS}
                  </span>
                )}
                {activeTipsyLevel > 0 && (
                  <span className="text-[11px] font-semibold text-rose-300">
                    {inCasinoRoom ? '· ' : ''}
                    {activeTipsyLevel >= 3 ? 'Baş Dönüyor' : 'Çakırkeyif'}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Boutique Shop, Jukebox, Sound Toggle & Leave Room */}
          <div className="pointer-events-auto relative flex items-center gap-2">
            <button
              type="button"
              onClick={openShopModal}
              aria-label="Kafe Butiği ve Gardırop"
              className="flex items-center gap-2 h-10 px-3 rounded-xl bg-gradient-to-r from-[#2c1a0f]/95 to-[#3d2312]/95 hover:from-[#3a2213] hover:to-[#4d2c17] border border-amber-400/45 text-xs font-bold text-amber-100 shadow-lg transition-colors whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-1 font-mono-num text-amber-300">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                {(localPlayer?.chips ?? STARTING_CHIPS).toLocaleString('tr-TR')}
              </span>
              <span className="h-3.5 w-px bg-amber-300/25" />
              <ShoppingBag className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Butik</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMusicOpen((o) => !o);
                setPlayersOpen(false);
                setConfirmKickId(null);
                setChatOpen(false);
                setEmoteOpen(false);
              }}
              aria-label="Kafe Pikabı"
              className={`flex items-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-semibold shadow-lg transition-colors whitespace-nowrap ${
                music.playing
                  ? 'bg-amber-600/25 hover:bg-amber-600/35 border-amber-400/55 text-amber-200'
                  : 'bg-[#1d120c]/95 hover:bg-[#2d1c12] border-amber-300/20 text-amber-100'
              }`}
            >
              <Disc3
                className={`w-4 h-4 text-amber-400 ${
                  music.playing ? 'animate-[spin_4s_linear_infinite]' : ''
                }`}
              />
              <span className="hidden sm:inline">Pikap</span>
            </button>
            <button
              type="button"
              onClick={() => setMuted(sound.toggleMute())}
              aria-label={muted ? 'Efekt seslerini aç' : 'Efekt seslerini kapat'}
              className="w-10 h-10 rounded-xl bg-[#1d120c]/95 hover:bg-[#2d1c12] border border-amber-300/20 flex items-center justify-center text-amber-100 shadow-lg transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4 text-amber-300/60" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="Odadan çık"
              className="flex items-center gap-1.5 h-10 px-3 rounded-xl bg-[#1d120c]/95 hover:bg-red-950/90 border border-amber-300/20 text-xs font-semibold text-amber-100 shadow-lg transition-colors whitespace-nowrap"
            >
              <DoorOpen className="w-4 h-4" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>

            {musicOpen && (
              <div className="absolute right-0 top-12 z-30">
                <MusicPlayerPopover
                  music={music}
                  volume={musicVolume}
                  localMuted={musicLocalMuted}
                  onSetMusic={onSetMusic}
                  onSetVolume={onSetMusicVolume}
                  onToggleLocalMute={onToggleMusicLocalMute}
                />
              </div>
            )}
          </div>
        </div>

        {/* Bottom Row: Mobile Joystick (left) + Contextual Action & Chat (right) */}
        {!isSeated && (
          <div className="flex items-end justify-between gap-3">
            {/* Tactile Virtual Joystick */}
            <div
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyUp}
              onPointerCancel={handleJoyUp}
              className="pointer-events-auto relative w-28 h-28 mland:w-22 mland:h-22 rounded-full bg-[#1b110b]/75 border-2 border-amber-300/25 flex items-center justify-center touch-none select-none shadow-xl"
              aria-label="Yürüme kontrolü"
            >
              <div className="w-12 h-12 mland:w-10 mland:h-10 rounded-full border border-amber-200/15 pointer-events-none" />
              <div
                style={{
                  transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                }}
                className={`absolute w-11 h-11 mland:w-9 mland:h-9 rounded-full border-2 shadow-md transition-colors pointer-events-none ${
                  joyKnob.active
                    ? 'bg-amber-500 border-amber-200'
                    : 'bg-[#3d2517] border-amber-300/45'
                }`}
              />
            </div>

            {/* Right Action Cluster: Proximity CTA + Quick Chat */}
            <div className="pointer-events-auto flex flex-col items-end gap-2 max-w-[330px] sm:max-w-md">
              {/* Contextual Proximity CTA */}
              {nearbyTableDef && (() => {
                const nearSession = tables[nearbyTableDef.id];
                const isDropInCasino =
                  nearbyTableDef.gameType === 'roulette' || nearbyTableDef.gameType === 'blackjack';
                const isPlayingLive =
                  !isDropInCasino &&
                  nearSession?.status === 'playing' &&
                  !nearSession.practiceMode;
                const isFull = nearSession
                  ? nearSession.seats.every((s) => s !== null)
                  : false;
                if (isPlayingLive || isFull) {
                  return (
                    <button
                      type="button"
                      onClick={() => onSpectateTable(nearbyTableDef.id)}
                      className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap"
                    >
                      <Eye className="w-4 h-4" />
                      İzle · {nearbyTableDef.name}
                    </button>
                  );
                }
                return (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSpectateTable(nearbyTableDef.id)}
                      className="flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-[#2a1a10] hover:bg-[#3d2517] border border-amber-300/25 text-amber-100 font-semibold text-xs sm:text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap"
                    >
                      <Eye className="w-4 h-4 text-amber-400" />
                      İzle
                    </button>
                    <button
                      type="button"
                      onClick={() => onSitAtTable(nearbyTableDef.id)}
                      className="px-4 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap"
                    >
                      {nearbyTableDef.name}na Otur
                    </button>
                  </div>
                );
              })()}

              {!nearbyTableDef && nearSlotId && (() => {
                const slotDef = SLOT_MACHINES.find((m) => m.id === nearSlotId);
                if (!slotDef) return null;
                return (
                  <button
                    type="button"
                    onClick={() => openSlotMachine(slotDef.id)}
                    className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    Slot Oyna · {slotDef.label}
                  </button>
                );
              })()}

              {!nearbyTableDef && !nearSlotId && nearVipBar && (
                <div className="flex flex-wrap justify-end items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOrderDrink('cocktail')}
                    className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-xs sm:text-sm shadow-xl whitespace-nowrap"
                  >
                    <Wine className="w-4 h-4" />
                    Kokteyl
                  </button>
                  <button
                    type="button"
                    onClick={() => onOrderDrink('whiskey')}
                    className="px-3.5 py-2.5 rounded-xl bg-[#341c11] hover:bg-[#492818] border border-amber-400/35 text-amber-100 font-semibold text-xs sm:text-sm shadow-xl whitespace-nowrap"
                  >
                    Viski
                  </button>
                  <button
                    type="button"
                    onClick={() => onOrderDrink('raki')}
                    className="px-3.5 py-2.5 rounded-xl bg-[#341c11] hover:bg-[#492818] border border-amber-400/35 text-amber-100 font-semibold text-xs sm:text-sm shadow-xl whitespace-nowrap"
                  >
                    Rakı
                  </button>
                  {activeTipsyLevel > 0 && (
                    <button
                      type="button"
                      onClick={() => onOrderDrink('coffee')}
                      className="flex items-center gap-1 px-3 py-2.5 rounded-xl bg-[#22150e] hover:bg-[#332015] border border-emerald-400/35 text-emerald-200 font-semibold text-xs shadow-xl whitespace-nowrap"
                    >
                      <Coffee className="w-3.5 h-3.5" />
                      Ayıl (Kahve)
                    </button>
                  )}
                </div>
              )}

              {!nearbyTableDef && !nearSlotId && !nearVipBar && nearTeaBar && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOrderDrink('tea')}
                    className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-xs sm:text-sm shadow-xl whitespace-nowrap"
                  >
                    <Coffee className="w-4 h-4" />
                    İnce Belli Çay
                  </button>
                  <button
                    type="button"
                    onClick={() => onOrderDrink('coffee')}
                    className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#2f1d13] hover:bg-[#42291b] border border-amber-300/25 text-amber-100 font-semibold text-xs sm:text-sm shadow-xl whitespace-nowrap"
                  >
                    Türk Kahvesi
                  </button>
                </div>
              )}

              {!nearbyTableDef && !nearSlotId && !nearVipBar && !nearTeaBar && (nearGuard || nearCat || nearDancer || nearJukebox || (nearHalay && !halayIds.includes(localPlayerId))) && (
                <div className="flex flex-wrap justify-end items-center gap-2">
                  {nearGuard && (!secretRoomUnlocked || isLocalHost) && (
                    <button
                      type="button"
                      onClick={openGuardDialog}
                      className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap ${
                        secretRoomUnlocked
                          ? 'bg-[#251710] hover:bg-[#362218] border border-emerald-400/35 text-emerald-200 font-semibold'
                          : 'bg-amber-500 hover:bg-amber-400 text-[#180f0a]'
                      }`}
                    >
                      {secretRoomUnlocked ? (
                        <>
                          <KeyRound className="w-4 h-4 text-emerald-400" />
                          Güvenlik · Şifre Ayarı
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          Güvenliğe Şifre Söyle
                        </>
                      )}
                    </button>
                  )}
                  {nearCat && (
                    <button
                      type="button"
                      onClick={triggerPetCat}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-[#fff8f5] font-bold text-xs sm:text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap"
                    >
                      <Heart className="w-4 h-4 fill-current" />
                      Kediyi Sev
                    </button>
                  )}
                  {nearHalay && !halayIds.includes(localPlayerId) && (
                    <button
                      type="button"
                      onClick={onToggleHalay}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-xs sm:text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4" />
                      Halaya Katıl
                    </button>
                  )}
                  {nearJukebox && (
                    <button
                      type="button"
                      onClick={() => {
                        setMusicOpen((o) => !o);
                        setChatOpen(false);
                        setEmoteOpen(false);
                      }}
                      className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap ${
                        nearDancer || nearCat
                          ? 'bg-[#2f1d13] hover:bg-[#42291b] border border-amber-300/25 text-amber-100'
                          : 'bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold'
                      }`}
                    >
                      <Disc3 className="w-4 h-4" />
                      {nearDancer || nearCat ? 'Pikap' : 'Kafe Pikabını Aç'}
                    </button>
                  )}
                  {nearDancer && (
                    <button
                      type="button"
                      onClick={triggerTipDancer}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] font-bold text-xs sm:text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap"
                    >
                      <Banknote className="w-4 h-4" />
                      Para At
                    </button>
                  )}
                </div>
              )}

              {/* Live Emote Picker Popover */}
              {emoteOpen && (
                <EmotePicker
                  onSelect={(emoteId) => {
                    onSendEmote(emoteId);
                    setEmoteOpen(false);
                  }}
                />
              )}

              {/* Quick Chat Popover */}
              {chatOpen && (
                <div className="w-64 sm:w-72 p-3 rounded-xl bg-[#1c120c] border border-amber-300/20 shadow-2xl space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_CHAT_PHRASES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => {
                          onSendChat(phrase);
                          setChatOpen(false);
                        }}
                        className="px-2.5 py-1 rounded-md bg-[#2d1c12] hover:bg-amber-600/35 border border-amber-200/12 text-[11px] text-amber-100"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleChatSubmit} className="flex gap-1.5">
                    <input
                      type="text"
                      maxLength={72}
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Mesaj yaz..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#120b07] border border-amber-200/15 text-xs text-[#fbf2e4] focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      aria-label="Gönder"
                      className="w-8 h-8 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] flex items-center justify-center shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}

              {/* Bottom Action Triggers: Halay + Emote + Quick Chat */}
              <div className="flex flex-wrap justify-end items-center gap-2">
                {(() => {
                  const inHalay = halayIds.includes(localPlayerId);
                  return (
                    <button
                      type="button"
                      onClick={onToggleHalay}
                      aria-label={inHalay ? 'Halaydan çık' : 'Halay çek'}
                      className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold shadow-lg whitespace-nowrap transition-colors ${
                        inHalay
                          ? 'bg-rose-600 hover:bg-rose-500 border-amber-300/60 text-white'
                          : halayIds.length > 0
                          ? 'bg-amber-600/30 hover:bg-amber-600/45 border-amber-400/55 text-amber-100'
                          : 'bg-[#1d120c]/95 hover:bg-[#2d1c12] border-amber-300/20 text-amber-100'
                      }`}
                    >
                      <Sparkles className={`w-4 h-4 ${inHalay ? 'text-amber-200' : 'text-amber-400'}`} />
                      {inHalay
                        ? 'Halaydan Çık'
                        : halayIds.length > 0
                        ? `Halaya Katıl (${halayIds.length})`
                        : 'Halay'}
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => {
                    setEmoteOpen((o) => !o);
                    setChatOpen(false);
                    setMusicOpen(false);
                  }}
                  aria-label="Tepki gönder"
                  className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold shadow-lg whitespace-nowrap transition-colors ${
                    emoteOpen
                      ? 'bg-amber-600/30 border-amber-400/60 text-amber-200'
                      : 'bg-[#1d120c]/95 hover:bg-[#2d1c12] border-amber-300/20 text-amber-100'
                  }`}
                >
                  <Smile className="w-4 h-4 text-amber-400" />
                  Tepki
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChatOpen((o) => !o);
                    setEmoteOpen(false);
                    setMusicOpen(false);
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold shadow-lg whitespace-nowrap transition-colors ${
                    chatOpen
                      ? 'bg-amber-600/30 border-amber-400/60 text-amber-200'
                      : 'bg-[#1d120c]/95 hover:bg-[#2d1c12] border-amber-300/20 text-amber-100'
                  }`}
                >
                  <MessageSquare className="w-4 h-4 text-amber-400" />
                  Sohbet
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Security Guard Password Dialog */}
      {guardDialogOpen && !isSeated && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setGuardDialogOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#1c120c] border border-amber-300/25 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-[#261810] border-b border-amber-200/12">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                    secretRoomUnlocked
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                  }`}
                >
                  {secretRoomUnlocked ? (
                    <Unlock className="w-4 h-4" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-amber-50 leading-tight">
                    Kapı Güvenliği
                  </h2>
                  <p className="text-[11px] text-amber-200/60">Özel Oda Girişi</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuardDialogOpen(false)}
                aria-label="Kapat"
                className="p-1.5 rounded-lg text-amber-200/60 hover:text-amber-100 hover:bg-[#362216] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 space-y-3.5">
              <div className="px-3.5 py-2.5 rounded-xl bg-[#271810] border border-amber-200/10 text-xs text-amber-100/90 leading-relaxed">
                {secretRoomUnlocked
                  ? '“Buyurun, geçiş izniniz açık. Özel odaya istediğiniz gibi girip çıkabilirsiniz.”'
                  : '“Dur bakalım! Sağdaki özel odaya girmek için şifreyi söylemen gerekiyor.”'}
              </div>

              {!secretRoomUnlocked ? (
                <form onSubmit={handleGuardPasswordSubmit} className="space-y-2.5">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Lock className="w-3.5 h-3.5 text-amber-300/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        maxLength={32}
                        value={guardPasswordInput}
                        onChange={(e) => setGuardPasswordInput(e.target.value)}
                        placeholder="Şifreyi yaz..."
                        className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#120b07] border border-amber-200/20 text-sm text-amber-50 placeholder:text-amber-200/35 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#180f0a] text-sm font-bold transition-colors shrink-0"
                    >
                      Söyle
                    </button>
                  </div>

                  {secretRoomFeedback && !secretRoomFeedback.ok && (
                    <div className="px-3 py-2 rounded-lg bg-red-950/65 border border-red-400/30 text-xs font-medium text-red-200">
                      {secretRoomFeedback.message}
                    </div>
                  )}
                </form>
              ) : (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-950/50 border border-emerald-400/25 text-xs font-semibold text-emerald-200">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Şifre doğrulandı, kapı senin için açıldı!</span>
                </div>
              )}

              {/* Host-only password visibility & customization */}
              {isLocalHost && secretRoomPassword !== null && (
                <div className="pt-3 border-t border-amber-200/12 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 text-amber-200/75">
                      <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Oda Şifresi:</span>
                      <span className="font-mono-num font-bold text-amber-200 px-1.5 py-0.5 rounded bg-[#2d1c12] border border-amber-300/20">
                        {secretRoomPassword}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRoomPwd((v) => !v);
                        setNewRoomPwdInput(secretRoomPassword);
                      }}
                      className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2"
                    >
                      {editingRoomPwd ? 'Vazgeç' : 'Değiştir'}
                    </button>
                  </div>

                  {editingRoomPwd && (
                    <form onSubmit={handleSaveRoomPassword} className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        maxLength={24}
                        value={newRoomPwdInput}
                        onChange={(e) => setNewRoomPwdInput(e.target.value)}
                        placeholder="Yeni şifre (en az 2 harf)"
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#120b07] border border-amber-200/20 text-xs text-amber-50 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        disabled={newRoomPwdInput.trim().length < 2}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-[#180f0a] text-xs font-bold transition-colors"
                      >
                        Kaydet
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Mechanical Lever Slot Machine Modal */}
      {activeSlotMachineId && !isSeated && (() => {
        const machine = SLOT_MACHINES.find((m) => m.id === activeSlotMachineId);
        if (!machine) return null;
        return (
          <SlotMachineModal
            machine={machine}
            localPlayerId={localPlayerId}
            chips={localPlayer?.chips ?? STARTING_CHIPS}
            lastResult={lastSlotResult}
            leaderboard={slotLeaderboard}
            onSpin={onSpinSlot}
            onRefillChips={onRefillChips}
            onClose={() => setActiveSlotMachineId(null)}
          />
        );
      })()}

      {/* Kafe Butiği & Gardırop (In-Game Mini Economy & Cosmetics Shop) */}
      <ShopModal
        open={shopOpen && !isSeated}
        player={localPlayer ?? null}
        onClose={() => setShopOpen(false)}
        onBuyItem={onBuyShopItem}
        onEquipItem={onEquipShopItem}
        onRefillChips={onRefillChips}
      />
    </div>
  );
}
