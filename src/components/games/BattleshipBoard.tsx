import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Check,
  Crosshair,
  Eye,
  Flag,
  Flame,
  RotateCcw,
  RotateCw,
  Shield,
  Shuffle,
  Trash2,
  Waves,
} from 'lucide-react';
import {
  BATTLESHIP_GRID_SIZE,
  BATTLESHIP_SHIPS,
  canPlaceShip,
  getShipCells,
  type BattleshipClientState,
  type CellShotResult,
  type PlacedShip,
  type ShipId,
  type ShipOrientation,
  type ShipStatusItem,
} from '../../shared/battleship';
import { sound } from '../../game/sound';

interface BattleshipBoardProps {
  state: BattleshipClientState;
  practiceMode: boolean;
  seatNames: (string | null)[];
  onAction: (action: Record<string, unknown>) => void;
  onRematch: () => void;
}

const COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

interface ShipCellMeta {
  ship: PlacedShip;
  index: number;
  isStart: boolean;
  isEnd: boolean;
  sunk: boolean;
}

function buildShipCellMap(
  ships: PlacedShip[],
  sunkIds?: Set<ShipId>
): Map<string, ShipCellMeta> {
  const map = new Map<string, ShipCellMeta>();
  for (const ship of ships) {
    const cells = getShipCells(ship.row, ship.col, ship.length, ship.orientation);
    const sunk = Boolean(sunkIds?.has(ship.id));
    cells.forEach(([r, c], idx) => {
      map.set(`${r},${c}`, {
        ship,
        index: idx,
        isStart: idx === 0,
        isEnd: idx === cells.length - 1,
        sunk,
      });
    });
  }
  return map;
}

function shipHullRadiusClass(meta: ShipCellMeta): string {
  if (meta.ship.orientation === 'h') {
    if (meta.isStart && meta.isEnd) return 'rounded-full';
    if (meta.isStart) return 'rounded-l-full rounded-r-none';
    if (meta.isEnd) return 'rounded-r-full rounded-l-none';
    return 'rounded-none';
  }
  if (meta.isStart && meta.isEnd) return 'rounded-full';
  if (meta.isStart) return 'rounded-t-full rounded-b-none';
  if (meta.isEnd) return 'rounded-b-full rounded-t-none';
  return 'rounded-none';
}

function FleetStatusStrip({
  label,
  items,
  align = 'left',
}: {
  label: string;
  items: ShipStatusItem[];
  align?: 'left' | 'right';
}) {
  const remaining = items.filter((s) => !s.sunk).length;
  return (
    <div
      className={`flex flex-col gap-1 ${
        align === 'right' ? 'items-end text-right' : 'items-start text-left'
      }`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200/80">
        <span>{label}</span>
        <span className="font-mono-num text-amber-300">
          ({remaining}/{items.length})
        </span>
      </div>
      <div className="flex flex-wrap gap-1">
        {items.map((ship) => (
          <div
            key={ship.id}
            title={`${ship.name} (${ship.length} kare)${ship.sunk ? ' · Battı' : ''}`}
            className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10px] ${
              ship.sunk
                ? 'bg-red-950/60 border-red-500/40 text-red-300/70 line-through'
                : 'bg-[#162735] border-sky-300/20 text-sky-100/85'
            }`}
          >
            {Array.from({ length: ship.length }).map((_, i) => (
              <span
                key={i}
                className={`w-1.5 h-1.5 rounded-[1px] ${
                  ship.sunk ? 'bg-red-400/70' : 'bg-sky-300/80'
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function SeaGrid({
  title,
  subtitle,
  ships,
  shots,
  sunkIds,
  interactive,
  lastShotCoord,
  previewCells,
  previewValid,
  onCellClick,
  onCellHover,
  onGridLeave,
  compact = false,
  isEnemyGrid = false,
}: {
  title: string;
  subtitle?: string;
  ships: PlacedShip[];
  shots: Record<string, CellShotResult>;
  sunkIds: Set<ShipId>;
  interactive: boolean;
  lastShotCoord?: string | null;
  previewCells?: Set<string>;
  previewValid?: boolean;
  onCellClick?: (r: number, c: number) => void;
  onCellHover?: (r: number, c: number) => void;
  onGridLeave?: () => void;
  compact?: boolean;
  isEnemyGrid?: boolean;
}) {
  const shipMap = useMemo(() => buildShipCellMap(ships, sunkIds), [ships, sunkIds]);

  return (
    <div className="flex flex-col items-center gap-1.5 mland:gap-1 w-full">
      <div className="w-full flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 min-w-0">
          {isEnemyGrid ? (
            <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          ) : (
            <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          )}
          <span className="text-xs sm:text-sm mland:text-xs font-bold text-[#fbf2e4] truncate">
            {title}
          </span>
        </div>
        {subtitle && (
          <span className="text-[11px] mland:text-[10px] text-amber-200/65 truncate">
            {subtitle}
          </span>
        )}
      </div>

      {/* Mahogany & Brass Nautical Chart Frame */}
      <div
        onMouseLeave={onGridLeave}
        className={`w-full aspect-square p-1.5 sm:p-2 mland:p-1 rounded-xl bg-[#341f13] border-2 ${
          interactive
            ? 'border-amber-400/70 shadow-[0_0_24px_rgba(245,158,11,0.16)]'
            : 'border-[#6d4528]'
        } shadow-2xl`}
      >
        <div className="grid grid-cols-[18px_repeat(10,minmax(0,1fr))] grid-rows-[18px_repeat(10,minmax(0,1fr))] mland:grid-cols-[14px_repeat(10,minmax(0,1fr))] mland:grid-rows-[14px_repeat(10,minmax(0,1fr))] w-full h-full rounded-md overflow-hidden bg-[#0c1a26] border border-[#1d394f]">
          {/* Corner Compass Cell */}
          <div className="flex items-center justify-center bg-[#142736] border-b border-r border-[#24435c]/60">
            <Anchor className="w-2.5 h-2.5 text-amber-300/60" />
          </div>

          {/* Column Headers A-J */}
          {COLS.map((col) => (
            <div
              key={col}
              className="flex items-center justify-center bg-[#142736] border-b border-r border-[#24435c]/40 text-[9px] mland:text-[8px] font-mono-num font-bold text-amber-200/75 select-none"
            >
              {col}
            </div>
          ))}

          {/* Rows 1-10 */}
          {ROWS.map((r) => (
            <div key={`row-${r}`} className="contents">
              <div className="flex items-center justify-center bg-[#142736] border-b border-r border-[#24435c]/40 text-[9px] mland:text-[8px] font-mono-num font-bold text-amber-200/75 select-none">
                {r + 1}
              </div>

              {ROWS.map((c) => {
                const key = `${r},${c}`;
                const shipMeta = shipMap.get(key);
                const shot = shots[key];
                const isLast = lastShotCoord === key;
                const isPreview = previewCells?.has(key) ?? false;
                const canClickCell = interactive && (!isEnemyGrid || !shot);

                const isAltWave = (r + c) % 2 === 0;
                let bgClass = isAltWave ? 'bg-[#102738]' : 'bg-[#0d2131]';
                if (isPreview) {
                  bgClass = previewValid ? 'bg-emerald-500/45' : 'bg-red-500/50';
                } else if (shot === 'miss') {
                  bgClass = 'bg-[#16344a]';
                } else if (shot === 'hit') {
                  bgClass = shipMeta?.sunk ? 'bg-[#421514]' : 'bg-[#361914]';
                }

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!canClickCell}
                    onClick={() => canClickCell && onCellClick?.(r, c)}
                    onMouseEnter={() => onCellHover?.(r, c)}
                    aria-label={`${COLS[c]}${r + 1}`}
                    className={`relative flex items-center justify-center border-b border-r border-[#244660]/45 transition-colors duration-100 select-none focus:outline-none ${bgClass} ${
                      canClickCell
                        ? 'cursor-crosshair hover:bg-amber-400/25 active:bg-amber-400/40'
                        : 'cursor-default'
                    }`}
                  >
                    {/* Ship Hull Segment */}
                    {shipMeta && (
                      <div
                        className={`absolute inset-[10%] pointer-events-none transition-colors ${shipHullRadiusClass(
                          shipMeta
                        )} ${
                          shipMeta.sunk
                            ? 'bg-gradient-to-br from-red-900/90 to-red-950/95 border border-red-400/70'
                            : 'bg-gradient-to-br from-[#8ea2b5] via-[#677d91] to-[#47596b] border border-[#b7c9d9]/65 shadow-inner'
                        }`}
                      >
                        <span
                          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 rounded-full ${
                            shipMeta.sunk ? 'bg-red-300/60' : 'bg-slate-200/60'
                          }`}
                        />
                      </div>
                    )}

                    {/* Shot Markers */}
                    {shot === 'miss' && (
                      <span
                        className={`relative z-10 rounded-full border-2 border-sky-200/80 bg-sky-300/25 pointer-events-none ${
                          compact ? 'w-2 h-2' : 'w-2.5 h-2.5 sm:w-3 sm:h-3'
                        } ${isLast ? 'ring-2 ring-sky-200 animate-ping' : ''}`}
                      />
                    )}
                    {shot === 'hit' && (
                      <span
                        className={`relative z-10 flex items-center justify-center rounded-full pointer-events-none ${
                          shipMeta?.sunk
                            ? 'bg-red-600 text-amber-100 shadow-[0_0_8px_rgba(239,68,68,0.85)]'
                            : 'bg-orange-500 text-[#180f0a] shadow-[0_0_8px_rgba(249,115,22,0.85)]'
                        } ${compact ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-5 sm:h-5'}`}
                      >
                        <Flame className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
                      </span>
                    )}

                    {/* Latest Shot Target Ring */}
                    {isLast && (
                      <span className="pointer-events-none absolute inset-0 border-2 border-amber-300 z-20 animate-pulse" />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BattleshipBoard({
  state,
  practiceMode,
  seatNames,
  onAction,
  onRematch,
}: BattleshipBoardProps) {
  const [selectedShipId, setSelectedShipId] = useState<ShipId>('carrier');
  const [orientation, setOrientation] = useState<ShipOrientation>('h');
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);
  const [mobileTab, setMobileTab] = useState<'enemy' | 'mine'>('enemy');
  const lastShotSeqRef = useRef<number>(state.lastShot?.seq ?? 0);

  const isSpectator = state.mySeat === null && !practiceMode;
  const seat0Name = practiceMode ? '1. Filo (Pratik)' : seatNames[0] ?? '1. Komutan';
  const seat1Name = practiceMode ? '2. Filo (Pratik)' : seatNames[1] ?? '2. Komutan';
  const nameOf = (seat: number) => (seat === 0 ? seat0Name : seat1Name);

  // Auto-advance selected ship in dock to the first unplaced ship
  useEffect(() => {
    if (state.phase !== 'setup' || state.mySeat === null) return;
    const placedIds = new Set(state.myFleet.map((s) => s.id));
    if (placedIds.has(selectedShipId)) {
      const nextUnplaced = BATTLESHIP_SHIPS.find((s) => !placedIds.has(s.id));
      if (nextUnplaced) setSelectedShipId(nextUnplaced.id);
    }
  }, [state.phase, state.mySeat, state.myFleet, selectedShipId]);

  // Keyboard 'R' shortcut to rotate ship during setup
  useEffect(() => {
    if (state.phase !== 'setup' || isSpectator) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key.toLowerCase() === 'r') {
        setOrientation((o) => (o === 'h' ? 'v' : 'h'));
        sound.playWoodTap(430, 0.05);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.phase, isSpectator]);

  // Audio cues for hits, sunk ships, and splashes
  useEffect(() => {
    const ls = state.lastShot;
    if (!ls || ls.seq === lastShotSeqRef.current) return;
    lastShotSeqRef.current = ls.seq;
    if (ls.sunkShipId) {
      sound.playTurnChime();
    } else if (ls.result === 'hit') {
      sound.playWoodTap(200, 0.2);
    } else {
      sound.playWoodTap(520, 0.08);
    }
  }, [state.lastShot]);

  // Setup hover ghost preview
  const setupPreview = useMemo(() => {
    if (state.phase !== 'setup' || state.mySeat === null || !hoverCell) {
      return { cells: new Set<string>(), valid: false };
    }
    const isLocked = state.readySeats.includes(state.mySeat);
    if (isLocked) return { cells: new Set<string>(), valid: false };
    const spec = BATTLESHIP_SHIPS.find((s) => s.id === selectedShipId);
    if (!spec) return { cells: new Set<string>(), valid: false };

    const [r, c] = hoverCell;
    const rawCells = getShipCells(r, c, spec.length, orientation);
    const inBoard = new Set<string>();
    for (const [cr, cc] of rawCells) {
      if (cr >= 0 && cr < BATTLESHIP_GRID_SIZE && cc >= 0 && cc < BATTLESHIP_GRID_SIZE) {
        inBoard.add(`${cr},${cc}`);
      }
    }
    const valid = canPlaceShip(
      state.myFleet,
      selectedShipId,
      r,
      c,
      orientation,
      state.options.noTouch
    );
    return { cells: inBoard, valid };
  }, [
    state.phase,
    state.mySeat,
    state.readySeats,
    state.myFleet,
    state.options.noTouch,
    hoverCell,
    selectedShipId,
    orientation,
  ]);

  const handleSetupCellClick = (r: number, c: number) => {
    if (state.mySeat === null || state.readySeats.includes(state.mySeat)) return;

    // If clicking an already-placed ship (different from currently selected unplaced ship), pick it up to reposition
    const existing = state.myFleet.find((ship) =>
      getShipCells(ship.row, ship.col, ship.length, ship.orientation).some(
        ([sr, sc]) => sr === r && sc === c
      )
    );

    const isSelectedAlreadyPlaced = state.myFleet.some((s) => s.id === selectedShipId);
    if (existing && (existing.id === selectedShipId || isSelectedAlreadyPlaced)) {
      setSelectedShipId(existing.id);
      setOrientation(existing.orientation);
      sound.playWoodTap(320, 0.08);
      onAction({ kind: 'remove_ship', shipId: existing.id });
      return;
    }

    if (
      canPlaceShip(
        state.myFleet,
        selectedShipId,
        r,
        c,
        orientation,
        state.options.noTouch
      )
    ) {
      sound.playWoodTap(390, 0.12);
      onAction({
        kind: 'place_ship',
        shipId: selectedShipId,
        row: r,
        col: c,
        orientation,
      });
    } else {
      sound.playWoodTap(170, 0.09);
    }
  };

  // =========================================================================
  // 1. SPECTATOR VIEW DURING SETUP
  // =========================================================================
  if (state.phase === 'setup' && isSpectator) {
    return (
      <div className="w-full max-w-md mx-auto my-auto bg-[#1d120c] border border-amber-300/20 rounded-2xl p-6 text-center shadow-2xl space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
          <Eye className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="font-display text-xl font-bold text-[#fbf2e4]">
            Seyirci Modu · Filolar Hazırlanıyor
          </h3>
          <p className="text-xs text-amber-200/70 leading-relaxed">
            Komutanlar gemilerini haritalarına gizlice yerleştiriyor. İkisi de hazır olduğunda
            deniz savaşını canlı izleyebilirsin!
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          {[0, 1].map((seat) => {
            const done = state.readySeats.includes(seat);
            return (
              <div
                key={seat}
                className={`p-3 rounded-xl border text-left ${
                  done
                    ? 'bg-emerald-950/40 border-emerald-400/40'
                    : 'bg-[#140c08] border-amber-200/15'
                }`}
              >
                <div className="text-xs font-bold text-[#fbf2e4] truncate">{nameOf(seat)}</div>
                <div
                  className={`text-[11px] font-semibold mt-1 ${
                    done ? 'text-emerald-300' : 'text-amber-300/65'
                  }`}
                >
                  {done ? 'Filo Hazır' : 'Gemileri diziyor...'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. SETUP PHASE (SEATED / PRACTICE)
  // =========================================================================
  if (state.phase === 'setup' && state.mySeat !== null) {
    const isLocked = state.readySeats.includes(state.mySeat);
    const allPlaced = state.myFleet.length === BATTLESHIP_SHIPS.length;
    const placedIds = new Set(state.myFleet.map((s) => s.id));

    return (
      <div className="flex flex-col lg:flex-row mland:flex-row items-center lg:items-stretch mland:items-center justify-center gap-4 mland:gap-3 w-full h-full max-w-5xl mx-auto px-2 py-1 mland:px-1 mland:py-0">
        {/* Placement Grid */}
        <div className="w-full max-w-[min(88vw,460px)] mland:w-[min(calc(100dvh-64px),50vw)] mland:max-w-none shrink-0">
          <SeaGrid
            title={
              practiceMode
                ? `${nameOf(state.mySeat)} · Filo Yerleşimi`
                : 'Kendi Deniz Haritan'
            }
            subtitle={
              isLocked
                ? 'Kilitlendi · Rakip bekleniyor'
                : state.options.noTouch
                ? 'Gemiler birbirine değemez'
                : 'Tıkla yerleştir · Gemine tıkla kaldır'
            }
            ships={state.myFleet}
            shots={{}}
            sunkIds={new Set()}
            interactive={!isLocked}
            previewCells={setupPreview.cells}
            previewValid={setupPreview.valid}
            onCellClick={handleSetupCellClick}
            onCellHover={(r, c) => setHoverCell([r, c])}
            onGridLeave={() => setHoverCell(null)}
          />
        </div>

        {/* Ship Dock & Setup Controls */}
        <div className="w-full max-w-[460px] lg:w-72 mland:flex-1 mland:max-w-[300px] mland:max-h-[calc(100dvh-54px)] flex flex-col justify-between gap-3 mland:gap-2 bg-[#1d120c]/95 border border-amber-200/15 rounded-xl p-3.5 mland:p-2.5 overflow-y-auto cafe-scroll">
          <div className="space-y-2.5 mland:space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#fbf2e4]">Filo Dizilimi</div>
                <div className="text-[11px] text-amber-200/60">
                  {state.myFleet.length}/{BATTLESHIP_SHIPS.length} gemi yerleştirildi
                </div>
              </div>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => {
                  setOrientation((o) => (o === 'h' ? 'v' : 'h'));
                  sound.playWoodTap(430, 0.06);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2e1c12] hover:bg-[#412819] disabled:opacity-45 border border-amber-300/25 text-xs font-semibold text-amber-100 whitespace-nowrap"
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                {orientation === 'h' ? 'Yatay (R)' : 'Dikey (R)'}
              </button>
            </div>

            {/* 5 Ship Cards */}
            <div className="space-y-1.5 mland:space-y-1">
              {BATTLESHIP_SHIPS.map((spec) => {
                const isPlaced = placedIds.has(spec.id);
                const isSel = selectedShipId === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      setSelectedShipId(spec.id);
                      if (isPlaced) {
                        onAction({ kind: 'remove_ship', shipId: spec.id });
                      }
                      sound.playWoodTap(420, 0.05);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 mland:py-1.5 rounded-lg border text-left transition-colors ${
                      isSel
                        ? 'bg-amber-600/20 border-amber-400 text-[#fbf2e4]'
                        : isPlaced
                        ? 'bg-emerald-950/30 border-emerald-400/30 text-emerald-100/85 hover:border-amber-300/40'
                        : 'bg-[#140c08] border-amber-200/12 text-amber-100/80 hover:border-amber-200/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{spec.name}</div>
                      <div className="text-[10px] text-amber-200/55">
                        {isPlaced ? 'Yerleştirildi (kaldırmak için tıkla)' : `${spec.length} kare`}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {Array.from({ length: spec.length }).map((_, i) => (
                        <span
                          key={i}
                          className={`w-3 h-3 rounded-sm border ${
                            isPlaced
                              ? 'bg-emerald-400/75 border-emerald-200/70'
                              : isSel
                              ? 'bg-amber-400/85 border-amber-200'
                              : 'bg-[#4f6578] border-sky-200/40'
                          }`}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Helpers + Lock Ready */}
          <div className="space-y-2 pt-2 border-t border-amber-200/10">
            {!isLocked && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playWoodTap(360, 0.09);
                    onAction({ kind: 'randomize' });
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-[#2b1a10] hover:bg-[#3d2517] border border-amber-200/15 text-xs font-semibold text-amber-100"
                >
                  <Shuffle className="w-3.5 h-3.5 text-amber-400" />
                  Rastgele Diz
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playWoodTap(260, 0.08);
                    onAction({ kind: 'clear_fleet' });
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-[#26160e] hover:bg-[#382115] border border-amber-200/12 text-xs font-medium text-amber-200/80"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Temizle
                </button>
              </div>
            )}

            {isLocked ? (
              <div className="space-y-2">
                <div className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-emerald-950/50 border border-emerald-400/35 text-xs font-semibold text-emerald-300">
                  <Check className="w-4 h-4" />
                  Filon Hazır · Rakip bekleniyor...
                </div>
                {!practiceMode && (
                  <button
                    type="button"
                    onClick={() => onAction({ kind: 'unconfirm_setup' })}
                    className="w-full py-2 px-3 rounded-lg bg-[#2c1b11] hover:bg-[#3e2618] border border-amber-200/15 text-xs font-semibold text-amber-100"
                  >
                    Düzenlemeye Dön
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={!allPlaced}
                onClick={() => {
                  sound.playTurnChime();
                  onAction({ kind: 'confirm_setup' });
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-[#2a1b12] disabled:text-amber-200/35 text-white font-bold text-xs sm:text-sm transition-colors"
              >
                <Check className="w-4 h-4" />
                {practiceMode && state.mySeat === 0
                  ? '1. Filoyu Onayla'
                  : 'Filom Hazır — Savaşı Başlat'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. SPECTATOR BATTLE / FINISHED VIEW (DUAL LIVE RADARS, ZERO LEAKS)
  // =========================================================================
  if (isSpectator) {
    const b0 = state.spectatorBoards[0];
    const b1 = state.spectatorBoards[1];
    const sunk0 = new Set(b0.shipStatus.filter((s) => s.sunk).map((s) => s.id));
    const sunk1 = new Set(b1.shipStatus.filter((s) => s.sunk).map((s) => s.id));
    const lastOn0 =
      state.lastShot && state.lastShot.target === 0
        ? `${state.lastShot.row},${state.lastShot.col}`
        : null;
    const lastOn1 =
      state.lastShot && state.lastShot.target === 1
        ? `${state.lastShot.row},${state.lastShot.col}`
        : null;

    return (
      <div className="flex flex-col items-center justify-center gap-3 mland:gap-1.5 w-full h-full max-w-5xl mx-auto px-2 py-1">
        {/* Top Live Status Banner */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 mland:py-1 rounded-xl bg-[#1d120c] border border-amber-300/20 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#fbf2e4]">
            <Eye className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {state.phase === 'finished' && state.winner !== null
                ? `${nameOf(state.winner)} kazandı! · ${state.endReason}`
                : `Atış Sırası: ${nameOf(state.turn)}`}
            </span>
          </div>
          <span className="text-amber-200/80">{state.notice}</span>
        </div>

        {/* Dual Sea Radars Side-by-Side */}
        <div className="grid grid-cols-1 md:grid-cols-2 mland:grid-cols-2 gap-4 mland:gap-3 w-full max-w-4xl items-start">
          <div className="flex flex-col gap-2 max-w-[380px] mland:max-w-[min(calc(100dvh-118px),44vw)] w-full mx-auto">
            <SeaGrid
              title={`${seat0Name} Suları`}
              subtitle={state.turn === 1 && state.phase === 'battle' ? 'Hedef altında' : undefined}
              ships={b0.revealedShips}
              shots={b0.shotsReceived}
              sunkIds={sunk0}
              interactive={false}
              lastShotCoord={lastOn0}
              compact
            />
            <div className="mland:hidden">
              <FleetStatusStrip label={`${seat0Name} Filosu`} items={b0.shipStatus} />
            </div>
          </div>

          <div className="flex flex-col gap-2 max-w-[380px] mland:max-w-[min(calc(100dvh-118px),44vw)] w-full mx-auto">
            <SeaGrid
              title={`${seat1Name} Suları`}
              subtitle={state.turn === 0 && state.phase === 'battle' ? 'Hedef altında' : undefined}
              ships={b1.revealedShips}
              shots={b1.shotsReceived}
              sunkIds={sunk1}
              interactive={false}
              lastShotCoord={lastOn1}
              compact
            />
            <div className="mland:hidden">
              <FleetStatusStrip label={`${seat1Name} Filosu`} items={b1.shipStatus} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. SEATED PLAYER BATTLE / FINISHED VIEW
  // =========================================================================
  const mySeat = state.mySeat ?? 0;
  const enemySeat: 0 | 1 = mySeat === 0 ? 1 : 0;
  const isMyTurn = state.phase === 'battle' && (practiceMode || state.turn === mySeat);
  const mySunkIds = new Set(state.myShipStatus.filter((s) => s.sunk).map((s) => s.id));
  const enemySunkIds = new Set(state.enemyShipStatus.filter((s) => s.sunk).map((s) => s.id));
  const lastShotOnEnemy =
    state.lastShot && state.lastShot.target === enemySeat
      ? `${state.lastShot.row},${state.lastShot.col}`
      : null;
  const lastShotOnMe =
    state.lastShot && state.lastShot.target === mySeat
      ? `${state.lastShot.row},${state.lastShot.col}`
      : null;

  return (
    <div className="flex flex-col items-center justify-center gap-2.5 mland:gap-1.5 w-full h-full max-w-5xl mx-auto px-2 py-1 mland:px-1 mland:py-0">
      {/* Compact Battle Status Header */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 mland:py-1 rounded-xl bg-[#1d120c] border border-amber-300/20 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {state.phase === 'finished' ? (
            <span className="font-bold text-amber-300 truncate">
              {state.winner !== null
                ? `${nameOf(state.winner)} Kazandı! · ${state.endReason}`
                : 'Oyun Sona Erdi'}
            </span>
          ) : isMyTurn ? (
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
              <Crosshair className="w-3.5 h-3.5" />
              {practiceMode ? `Atış Sırası: ${nameOf(state.turn)}` : 'Senin Sıran — Ateş Et!'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200/80">
              <Waves className="w-3.5 h-3.5 text-sky-400" />
              {nameOf(state.turn)} ateş ediyor...
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-amber-100/85 hidden sm:inline">{state.notice}</span>
          {state.phase === 'finished' ? (
            <button
              type="button"
              onClick={onRematch}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-xs whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tekrar Oyna
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAction({ kind: 'resign' })}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2e1c13] hover:bg-red-900/50 text-amber-100/75 hover:text-red-200 border border-amber-200/12 text-[11px] font-medium whitespace-nowrap"
            >
              <Flag className="w-3 h-3" />
              Teslim Ol
            </button>
          )}
        </div>
      </div>

      {/* Mobile Portrait Notice + View Switcher */}
      <div className="w-full sm:hidden mland:hidden flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 w-full p-1 rounded-xl bg-[#1a100a] border border-amber-200/12">
          <button
            type="button"
            onClick={() => setMobileTab('enemy')}
            className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
              mobileTab === 'enemy'
                ? 'bg-amber-600 text-[#180f0a]'
                : 'text-amber-200/70'
            }`}
          >
            Rakip Radarı
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('mine')}
            className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
              mobileTab === 'mine'
                ? 'bg-sky-600 text-white'
                : 'text-amber-200/70'
            }`}
          >
            Benim Filom
          </button>
        </div>
      </div>

      {/* Dual Battle Charts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 mland:grid-cols-2 gap-4 mland:gap-3 w-full max-w-4xl items-start">
        {/* Enemy Radar (Primary Firing Target) */}
        <div
          className={`flex flex-col gap-2 max-w-[400px] mland:max-w-[min(calc(100dvh-112px),44vw)] w-full mx-auto ${
            mobileTab === 'enemy' ? 'flex' : 'hidden sm:flex mland:flex'
          }`}
        >
          <SeaGrid
            title={`${nameOf(enemySeat)} · Atış Radarı`}
            subtitle={
              state.phase === 'finished'
                ? 'Tüm gemiler açıldı'
                : isMyTurn
                ? 'Hedef seç ve ateş et'
                : 'Rakip sırası'
            }
            ships={state.revealedEnemyShips}
            shots={state.shotsOnEnemy}
            sunkIds={enemySunkIds}
            interactive={isMyTurn}
            lastShotCoord={lastShotOnEnemy}
            isEnemyGrid
            onCellClick={(r, c) => onAction({ kind: 'fire', row: r, col: c })}
          />
          <div className="mland:hidden">
            <FleetStatusStrip label="Rakip Gemileri" items={state.enemyShipStatus} />
          </div>
        </div>

        {/* Own Fleet Chart */}
        <div
          className={`flex flex-col gap-2 max-w-[400px] mland:max-w-[min(calc(100dvh-112px),44vw)] w-full mx-auto ${
            mobileTab === 'mine' ? 'flex' : 'hidden sm:flex mland:flex'
          }`}
        >
          <SeaGrid
            title={`${nameOf(mySeat)} · Benim Filom`}
            subtitle={
              state.options.extraTurnOnHit ? 'İsabette tekrar atış açık' : 'Sıralı atış'
            }
            ships={state.myFleet}
            shots={state.shotsOnMe}
            sunkIds={mySunkIds}
            interactive={false}
            lastShotCoord={lastShotOnMe}
          />
          <div className="mland:hidden">
            <FleetStatusStrip label="Benim Gemilerim" items={state.myShipStatus} />
          </div>
        </div>
      </div>
    </div>
  );
}
