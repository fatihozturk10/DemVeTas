import { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  Check,
  Coffee,
  Copy,
  Disc3,
  DoorOpen,
  Eye,
  MessageSquare,
  Send,
  Smile,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CAFE_OBSTACLES,
  CAFE_TABLES,
  DANCER_INTERACT_POINT,
  DANCER_POS,
  JUKEBOX_INTERACT_POINT,
  JUKEBOX_RECT,
  QUICK_CHAT_PHRASES,
  TEA_BAR_INTERACT_POINT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type CafeEmoteId,
  type CafePlayer,
  type CafeTrackId,
  type DancerTipEvent,
  type DrinkType,
  type RoomMusicState,
  type TableSession,
} from '../shared/types';
import { renderCafeWorld, type RenderPlayer } from '../game/cafeRenderer';
import { sound } from '../game/sound';
import { MusicPlayerPopover } from './MusicPlayerPopover';
import { EmotePicker } from './EmotePicker';

interface CafeWorldProps {
  roomCode: string;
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
  onMove: (x: number, y: number, facing: number, moving: boolean) => void;
  onSitAtTable: (tableId: string) => void;
  onSpectateTable: (tableId: string) => void;
  onOrderDrink: (drink: DrinkType) => void;
  onSendChat: (text: string) => void;
  onLeaveRoom: () => void;
}

const PLAYER_RADIUS = 17;
const MOVE_SPEED = 215; // logical px/sec

function collidesWithObstacles(x: number, y: number): boolean {
  if (x < 44 || x > WORLD_WIDTH - 44 || y < 96 || y > WORLD_HEIGHT - 44) return true;
  for (const rect of CAFE_OBSTACLES) {
    const closestX = Math.max(rect.x, Math.min(x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(y, rect.y + rect.h));
    const dx = x - closestX;
    const dy = y - closestY;
    if (dx * dx + dy * dy < PLAYER_RADIUS * PLAYER_RADIUS) {
      return true;
    }
  }
  return false;
}

export function CafeWorld({
  roomCode,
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
  onMove,
  onSitAtTable,
  onSpectateTable,
  onOrderDrink,
  onSendChat,
  onLeaveRoom,
}: CafeWorldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playersRef = useRef<Record<string, CafePlayer>>(players);
  const tablesRef = useRef<Record<string, TableSession>>(tables);
  const musicRef = useRef<RoomMusicState>(music);
  const dancerTipsRef = useRef<number>(dancerTips);
  const tipEventsRef = useRef<DancerTipEvent[]>(tipEvents);
  const onTipDancerRef = useRef(onTipDancer);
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
  onMoveRef.current = onMove;
  onSitRef.current = onSitAtTable;
  onSpectateRef.current = onSpectateTable;

  const shouldSpectateTable = (tableId: string): boolean => {
    const t = tablesRef.current[tableId];
    if (!t) return false;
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
    x: 680,
    y: 260,
    facing: Math.PI / 2,
    initialized: false,
  });
  const renderMapRef = useRef<Record<string, RenderPlayer>>({});
  const heldKeysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const walkGoalRef = useRef<{
    x: number;
    y: number;
    at: number;
    targetTableId?: string;
    openJukebox?: boolean;
    tipDancer?: boolean;
  } | null>(null);
  const cameraRef = useRef<{ x: number; y: number; zoom: number }>({
    x: 680,
    y: 440,
    zoom: 1,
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

  // Proximity HUD state (only updated when proximity target actually changes)
  const [nearbyTableId, setNearbyTableId] = useState<string | null>(null);
  const [nearTeaBar, setNearTeaBar] = useState(false);
  const [nearJukebox, setNearJukebox] = useState(false);
  const [nearDancer, setNearDancer] = useState(false);
  const nearbyTableRef = useRef<string | null>(null);
  const nearTeaBarRef = useRef(false);
  const nearJukeboxRef = useRef(false);
  const nearDancerRef = useRef(false);

  // HUD controls state
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(sound.isMuted());
  const [musicOpen, setMusicOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const joyOriginRef = useRef<{ id: number; cx: number; cy: number } | null>(null);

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
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        heldKeysRef.current.add(key);
        walkGoalRef.current = null;
      } else if (key === 'e' || key === ' ') {
        const me = playersRef.current[localPlayerId];
        if (!me || me.seatedTableId || me.spectatingTableId) return;
        if (nearbyTableRef.current) {
          e.preventDefault();
          interactWithTable(nearbyTableRef.current);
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
  }, [localPlayerId, onOrderDrink]);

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
      if (me && !me.seatedTableId && !me.spectatingTableId) {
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
          const dx = walkGoalRef.current.x - localPosRef.current.x;
          const dy = walkGoalRef.current.y - localPosRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 14) {
            const targetTable = walkGoalRef.current.targetTableId;
            const shouldOpenJukebox = walkGoalRef.current.openJukebox;
            const shouldTipDancer = walkGoalRef.current.tipDancer;
            walkGoalRef.current = null;
            if (targetTable) {
              interactWithTable(targetTable);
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

        const mag = Math.hypot(vx, vy);
        if (mag > 0.05) {
          isMovingNow = true;
          const nx = vx / Math.max(1, mag);
          const ny = vy / Math.max(1, mag);
          const stepX = nx * MOVE_SPEED * dt;
          const stepY = ny * MOVE_SPEED * dt;

          // Axis-separated sliding collision
          const nextX = localPosRef.current.x + stepX;
          if (!collidesWithObstacles(nextX, localPosRef.current.y)) {
            localPosRef.current.x = nextX;
          }
          const nextY = localPosRef.current.y + stepY;
          if (!collidesWithObstacles(localPosRef.current.x, nextY)) {
            localPosRef.current.y = nextY;
          }

          localPosRef.current.facing = Math.atan2(ny, nx);

          // If heading to sit at a table and now close enough, sit automatically!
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
          } else if (walkGoalRef.current?.tipDancer) {
            const distToDancer = Math.hypot(
              localPosRef.current.x - DANCER_POS.x,
              localPosRef.current.y - DANCER_POS.y
            );
            if (distToDancer < 76) {
              walkGoalRef.current = null;
              triggerTipDancer();
            }
          }
        }

        // Throttled network emit (~18Hz while moving or on stop)
        if (now - lastNetSentRef.current > 55) {
          const prevRender = renderMapRef.current[localPlayerId];
          const movedDist = prevRender
            ? Math.hypot(localPosRef.current.x - prevRender.x, localPosRef.current.y - prevRender.y)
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

        // 2. Proximity check for Tables & Tea Bar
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

      const halfViewW = viewW / (2 * cameraRef.current.zoom);
      const halfViewH = viewH / (2 * cameraRef.current.zoom);
      const clampedX =
        WORLD_WIDTH <= halfViewW * 2
          ? WORLD_WIDTH / 2
          : Math.max(halfViewW, Math.min(WORLD_WIDTH - halfViewW, focusX));
      const clampedY =
        WORLD_HEIGHT <= halfViewH * 2
          ? WORLD_HEIGHT / 2
          : Math.max(halfViewH, Math.min(WORLD_HEIGHT - halfViewH, focusY));

      cameraRef.current.x += (clampedX - cameraRef.current.x) * Math.min(1, dt * 7);
      cameraRef.current.y += (clampedY - cameraRef.current.y) * Math.min(1, dt * 7);

      // 5. Render world
      ctx.save();
      ctx.scale(dpr, dpr);
      renderCafeWorld({
        ctx,
        viewWidth: viewW,
        viewHeight: viewH,
        cameraX: cameraRef.current.x,
        cameraY: cameraRef.current.y,
        zoom: cameraRef.current.zoom,
        time: timeSec,
        localPlayerId,
        players: renderList,
        tables: tablesRef.current,
        nearbyTableId: nearbyTableRef.current,
        nearTeaBar: nearTeaBarRef.current,
        nearJukebox: nearJukeboxRef.current,
        nearDancer: nearDancerRef.current,
        musicPlaying: musicRef.current.playing,
        dancerTips: dancerTipsRef.current,
        tipEvents: tipEventsRef.current,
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
    if (isSeated) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // Convert screen coords to world coords
    const wx =
      (sx - rect.width / 2) / cameraRef.current.zoom + cameraRef.current.x;
    const wy =
      (sy - rect.height / 2) / cameraRef.current.zoom + cameraRef.current.y;

    // Check if user tapped on a table or its chairs
    for (const t of CAFE_TABLES) {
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
          x: 772,
          y: 158,
          at: Date.now(),
          openJukebox: true,
        };
      }
      return;
    }

    // Otherwise walk to tapped floor spot
    walkGoalRef.current = {
      x: Math.max(52, Math.min(WORLD_WIDTH - 52, wx)),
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
  const playerCount = Object.keys(players).length;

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
          <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 mland:px-2.5 mland:py-1.5 rounded-xl bg-[#1d120c]/95 border border-amber-300/20 shadow-lg">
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
            <div className="pl-2 border-l border-amber-200/12 flex items-center gap-1.5 text-xs font-mono-num text-amber-100/85">
              <Users className="w-3.5 h-3.5 text-amber-400" />
              <span>{playerCount}</span>
            </div>
          </div>

          {/* Jukebox, Sound Toggle & Leave Room */}
          <div className="pointer-events-auto relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMusicOpen((o) => !o);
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
            <div className="pointer-events-auto flex flex-col items-end gap-2 max-w-[260px] sm:max-w-xs">
              {/* Contextual Proximity CTA */}
              {nearbyTableDef && (() => {
                const nearSession = tables[nearbyTableDef.id];
                const isPlayingLive =
                  nearSession?.status === 'playing' && !nearSession.practiceMode;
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

              {!nearbyTableDef && nearTeaBar && (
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

              {!nearbyTableDef && !nearTeaBar && (nearDancer || nearJukebox) && (
                <div className="flex items-center gap-2">
                  {nearJukebox && (
                    <button
                      type="button"
                      onClick={() => {
                        setMusicOpen((o) => !o);
                        setChatOpen(false);
                        setEmoteOpen(false);
                      }}
                      className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap ${
                        nearDancer
                          ? 'bg-[#2f1d13] hover:bg-[#42291b] border border-amber-300/25 text-amber-100'
                          : 'bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold'
                      }`}
                    >
                      <Disc3 className="w-4 h-4" />
                      {nearDancer ? 'Pikap' : 'Kafe Pikabını Aç'}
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

              {/* Bottom Action Triggers: Emote + Quick Chat */}
              <div className="flex items-center gap-2">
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
    </div>
  );
}
