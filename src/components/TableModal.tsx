import { useState } from 'react';
import { Check, Copy, Disc3, Eye, EyeOff, LogOut, MessageSquare, Play, SlidersHorizontal, Smile, UserPlus, Users } from 'lucide-react';
import {
  ABALONE_LAYOUT_LABELS,
  BOARD_GAME_LABELS,
  CAFE_TABLES,
  CARD_GAME_LABELS,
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
  DEFAULT_TELEPHONE_OPTIONS,
  DICE_GAME_LABELS,
  DRAWING_GAME_LABELS,
  GAME_LABELS,
  PICTIONARY_CATEGORY_LABELS,
  QUICK_CHAT_PHRASES,
  type AbaloneLayout,
  type AbaloneOptions,
  type AirHockeyOptions,
  type BattleshipOptions,
  type BlokusOptions,
  type BoardGameType,
  type CafeEmoteId,
  type CafePlayer,
  type CafeTrackId,
  type CardGameType,
  type DiceGameType,
  type DostKazigiOptions,
  type DrawingGameType,
  type ExquisiteCorpseOptions,
  type FakeArtistOptions,
  type FarkleOptions,
  type LangirtOptions,
  type Okey101Options,
  type PictionaryCategory,
  type PictionaryOptions,
  type PistiOptions,
  type ReversiOptions,
  type RoomMusicState,
  type ScribbleArtOptions,
  type TableSession,
  type TelephoneOptions,
} from '../shared/types';
import type { ChessState } from '../shared/chess';
import type { TurkishCheckersState } from '../shared/turkishCheckers';
import type { BattleshipClientState } from '../shared/battleship';
import type { TavlaState } from '../shared/tavla';
import type { MangalaState } from '../shared/mangala';
import type { ReversiState } from '../shared/reversi';
import type { Okey101ClientState } from '../shared/okey101';
import type { PistiClientState } from '../shared/pisti';
import type { DostKazigiClientState } from '../shared/dostKazigi';
import type { PictionaryClientState } from '../shared/pictionary';
import type { FakeArtistClientState } from '../shared/fakeArtist';
import type { TelephoneClientState } from '../shared/telephone';
import type { ExquisiteCorpseClientState } from '../shared/exquisiteCorpse';
import type { ScribbleArtClientState } from '../shared/scribbleArt';
import type { FarkleState } from '../shared/farkle';
import type { KoridorState } from '../shared/koridor';
import type { EmlakState } from '../shared/emlak';
import type { RouletteState } from '../shared/roulette';
import type { BlackjackClientState } from '../shared/blackjack';
import type { BlokusState } from '../shared/blokus';
import type { AbaloneState } from '../shared/abalone';
import { ChessBoard } from './games/ChessBoard';
import { TurkishCheckersBoard } from './games/TurkishCheckersBoard';
import { BattleshipBoard } from './games/BattleshipBoard';
import { TavlaBoard } from './games/TavlaBoard';
import { MangalaBoard } from './games/MangalaBoard';
import { ReversiBoard } from './games/ReversiBoard';
import { Okey101Board } from './games/Okey101Board';
import { PistiBoard } from './games/PistiBoard';
import { DostKazigiBoard } from './games/DostKazigiBoard';
import { PictionaryBoard } from './games/PictionaryBoard';
import { FakeArtistBoard } from './games/FakeArtistBoard';
import { TelephoneBoard } from './games/TelephoneBoard';
import { ExquisiteCorpseBoard } from './games/ExquisiteCorpseBoard';
import { ScribbleArtBoard } from './games/ScribbleArtBoard';
import { FarkleBoard } from './games/FarkleBoard';
import { KoridorBoard } from './games/KoridorBoard';
import { EmlakBoard } from './games/EmlakBoard';
import { LangirtGame } from './games/LangirtGame';
import { AirHockeyGame } from './games/AirHockeyGame';
import { BlokusBoard } from './games/BlokusBoard';
import { AbaloneBoard } from './games/AbaloneBoard';
import { RouletteBoard } from './games/RouletteBoard';
import { BlackjackBoard } from './games/BlackjackBoard';
import { sound } from '../game/sound';
import { MusicPlayerPopover } from './MusicPlayerPopover';
import { EmotePicker, TableEmoteOverlay, type EmoteEvent } from './EmotePicker';

interface TableModalProps {
  roomCode: string;
  table: TableSession;
  localPlayer: CafePlayer;
  players: Record<string, CafePlayer>;
  isSpectator: boolean;
  music: RoomMusicState;
  musicVolume: number;
  musicLocalMuted: boolean;
  recentEmotes: EmoteEvent[];
  onSetMusic: (payload: { playing?: boolean; trackId?: CafeTrackId }) => void;
  onSetMusicVolume: (vol: number) => void;
  onToggleMusicLocalMute: () => void;
  onSendEmote: (emoteId: CafeEmoteId) => void;
  onLeaveTable: () => void;
  onStopSpectating: () => void;
  onSitAtTable: (tableId: string) => void;
  onToggleReady: () => void;
  onStartPractice: () => void;
  onTableAction: (action: Record<string, unknown>) => void;
  onUpdateOptions: (payload: {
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
  }) => void;
  onSwitchSeat?: (seatIndex: number) => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
  onSendChat: (text: string) => void;
  onRefillChips: () => void;
  onSubscribeRealtimeTick?: (listener: (tableId: string, state: unknown) => void) => () => void;
}

export function TableModal({
  roomCode,
  table,
  localPlayer,
  players,
  isSpectator,
  music,
  musicVolume,
  musicLocalMuted,
  recentEmotes,
  onSetMusic,
  onSetMusicVolume,
  onToggleMusicLocalMute,
  onSendEmote,
  onLeaveTable,
  onStopSpectating,
  onSitAtTable,
  onToggleReady,
  onStartPractice,
  onTableAction,
  onUpdateOptions,
  onSwitchSeat,
  onRematch,
  onReturnToLobby,
  onSendChat,
  onRefillChips,
  onSubscribeRealtimeTick,
}: TableModalProps) {
  const [copied, setCopied] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const def = CAFE_TABLES.find((t) => t.id === table.tableId);
  if (!def) return null;

  const mySeat = isSpectator ? -1 : table.seats.indexOf(localPlayer.id);
  const effectiveSeat = !isSpectator && mySeat >= 0 ? mySeat : null;
  const effectivePractice = !isSpectator && table.practiceMode;
  const seatNames = table.seats.map((pid) => (pid ? players[pid]?.name ?? 'Oyuncu' : null));
  const seatedCount = table.seats.filter(Boolean).length;
  const isReady = !isSpectator && table.readyPlayerIds.includes(localPlayer.id);
  const spectatorIds = table.spectatorIds ?? [];
  const hasOpenSeat = table.seats.some((s) => s === null);
  const canSitNow =
    isSpectator &&
    hasOpenSeat &&
    (table.status === 'open' ||
      table.practiceMode ||
      table.gameType === 'roulette' ||
      table.gameType === 'blackjack');

  const noop = () => {};
  const safeAction = isSpectator ? noop : onTableAction;
  const safeRematch = isSpectator ? noop : onRematch;
  const safeReturnLobby = isSpectator ? noop : onReturnToLobby;
  const safeUpdateOptions = isSpectator ? noop : onUpdateOptions;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      sound.playWoodTap(460, 0.08);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput.trim());
    setChatInput('');
    setChatOpen(false);
  };

  // Recent chat messages from seated players & spectators at this table
  const now = Date.now();
  const participantIds = Array.from(
    new Set([
      ...table.seats.filter((pid): pid is string => Boolean(pid)),
      ...spectatorIds,
    ])
  );
  const tableBubbles = participantIds
    .map((pid) => players[pid] ?? null)
    .filter((p): p is CafePlayer => Boolean(p && p.chatText && now - p.chatAt < 6500));

  const activeGameSubtitle =
    table.gameType === 'chess'
      ? BOARD_GAME_LABELS[table.boardGame ?? 'chess']
      : table.gameType === 'cards'
      ? CARD_GAME_LABELS[table.cardGame ?? 'pisti']
      : table.gameType === 'pictionary'
      ? DRAWING_GAME_LABELS[table.drawingGame ?? 'pictionary']
      : table.gameType === 'dice'
      ? DICE_GAME_LABELS[table.diceGame ?? 'farkle']
      : GAME_LABELS[table.gameType];

  return (
    <div className="fixed inset-0 z-40 bg-[#120b07]/95 flex flex-col overflow-hidden">
      {/* Compact Top Tabletop Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 mland:py-1 mland:px-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] bg-[#1b110b] border-b border-amber-200/12 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="font-display text-lg sm:text-xl mland:text-sm font-bold text-[#fbf2e4] truncate">
            {def.name}
          </h2>
          <span className="hidden sm:inline mland:text-[11px] text-xs text-amber-200/55 whitespace-nowrap">
            · {activeGameSubtitle}
            {table.practiceMode ? ' · Tek Kişi Pratik' : ''}
          </span>
          {isSpectator && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/35 text-[11px] font-semibold text-amber-200 whitespace-nowrap">
              <Eye className="w-3 h-3" />
              Seyirci
            </span>
          )}
          {spectatorIds.length > 0 && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-mono-num text-amber-200/70 whitespace-nowrap"
              title="Masayı izleyenler"
            >
              <Eye className="w-3.5 h-3.5 text-amber-400/80" />
              {spectatorIds.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canSitNow && (
            <button
              type="button"
              onClick={() => onSitAtTable(table.tableId)}
              className="flex items-center gap-1.5 px-3 py-1.5 mland:py-1 mland:px-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] text-xs mland:text-[11px] font-bold whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Masaya Otur
            </button>
          )}

          {/* Shared Kafe Pikabı Toggle */}
          <button
            type="button"
            onClick={() => {
              setMusicOpen((o) => !o);
              setEmoteOpen(false);
              setChatOpen(false);
            }}
            aria-label="Kafe Pikabı"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 mland:py-1 mland:px-2 rounded-lg border text-xs mland:text-[11px] font-medium whitespace-nowrap transition-colors ${
              music.playing || musicOpen
                ? 'bg-amber-600/25 hover:bg-amber-600/35 border-amber-400/50 text-amber-200'
                : 'bg-[#2b1a10] hover:bg-[#3d2517] border-amber-200/12 text-amber-100'
            }`}
          >
            <Disc3
              className={`w-3.5 h-3.5 text-amber-400 ${
                music.playing ? 'animate-[spin_4s_linear_infinite]' : ''
              }`}
            />
            <span className="hidden md:inline">Pikap</span>
          </button>

          {/* Live Emote Toggle */}
          <button
            type="button"
            onClick={() => {
              setEmoteOpen((o) => !o);
              setMusicOpen(false);
              setChatOpen(false);
            }}
            aria-label="Tepki gönder"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 mland:py-1 mland:px-2 rounded-lg border text-xs mland:text-[11px] font-medium whitespace-nowrap transition-colors ${
              emoteOpen
                ? 'bg-amber-600/30 border-amber-400/55 text-amber-200'
                : 'bg-[#2b1a10] hover:bg-[#3d2517] border-amber-200/12 text-amber-100'
            }`}
          >
            <Smile className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">Tepki</span>
          </button>

          {/* Quick Table Chat Toggle */}
          <button
            type="button"
            onClick={() => {
              setChatOpen((o) => !o);
              setMusicOpen(false);
              setEmoteOpen(false);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 mland:py-1 mland:px-2.5 rounded-lg border text-xs mland:text-[11px] font-medium whitespace-nowrap transition-colors ${
              chatOpen
                ? 'bg-amber-600/30 border-amber-400/55 text-amber-200'
                : 'bg-[#2b1a10] hover:bg-[#3d2517] border-amber-200/12 text-amber-100'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sohbet</span>
          </button>

          {/* Leave / Stop Spectating Button */}
          <button
            type="button"
            onClick={isSpectator ? onStopSpectating : onLeaveTable}
            className="flex items-center gap-1.5 px-3 py-1.5 mland:py-1 mland:px-2.5 rounded-lg bg-[#351a14] hover:bg-red-900/60 border border-red-400/20 text-xs mland:text-[11px] font-semibold text-red-100 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isSpectator ? 'İzlemeyi Bırak' : 'Masadan Kalk'}
          </button>
        </div>
      </div>

      {/* Anchored Music Player / Emote Popovers */}
      {musicOpen && (
        <div className="fixed right-3 sm:right-4 top-13 mland:top-10 z-50">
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
      {emoteOpen && (
        <div className="fixed right-3 sm:right-4 top-13 mland:top-10 z-50">
          <EmotePicker
            onSelect={(emoteId) => {
              onSendEmote(emoteId);
              setEmoteOpen(false);
            }}
          />
        </div>
      )}

      {/* Inline Table Chat Floating Strip */}
      {tableBubbles.length > 0 && (
        <div className="px-4 py-1.5 bg-[#24160e] border-b border-amber-200/10 flex flex-wrap items-center gap-3 text-xs shrink-0">
          {tableBubbles.map((p) => (
            <div key={p.id} className="text-amber-100">
              <span className="font-semibold text-amber-300">{p.name}:</span> {p.chatText}
            </div>
          ))}
        </div>
      )}

      {/* Quick Chat Drawer */}
      {chatOpen && (
        <div className="px-4 py-2.5 bg-[#20130c] border-b border-amber-200/15 space-y-2 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_CHAT_PHRASES.slice(0, 6).map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => {
                  onSendChat(phrase);
                  setChatOpen(false);
                }}
                className="px-2.5 py-1 rounded-md bg-[#321f14] hover:bg-amber-600/30 border border-amber-200/15 text-xs text-amber-100"
              >
                {phrase}
              </button>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="flex gap-2">
            <input
              type="text"
              maxLength={72}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Masaya kısa mesaj yaz..."
              className="flex-1 px-3 py-1.5 rounded-lg bg-[#120b07] border border-amber-200/15 text-xs text-[#fbf2e4] focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-semibold text-xs"
            >
              Gönder
            </button>
          </form>
        </div>
      )}

      {/* Body: Waiting Lobby OR Active Board */}
      <div className="flex-1 min-h-0 overflow-y-auto mland:overflow-hidden cafe-scroll p-3 sm:p-4 mland:p-1.5 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-center mland:items-stretch">
        {table.status === 'open' || !table.state ? (
          <div className="w-full max-w-lg mland:max-w-3xl mland:my-auto mland:max-h-full mland:overflow-y-auto cafe-scroll bg-[#1d120c] border border-amber-200/15 rounded-2xl p-5 sm:p-6 mland:p-3.5 shadow-2xl space-y-5 mland:space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#fbf2e4]">
                  {def.name}
                </h3>
                <p className="text-xs text-amber-200/65 mt-0.5">
                  {def.subtitle} · Başlamak için en az {def.minPlayers} arkadaş oturup Hazır vermeli
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs font-mono-num text-amber-200/80">
                <Users className="w-4 h-4 text-amber-400" />
                {seatedCount}/{def.maxPlayers}
              </div>
            </div>

            {/* Seated Players Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {def.seats.map((seat) => {
                const pid = table.seats[seat.index];
                const occupant = pid ? players[pid] : null;
                const seatReady = pid ? table.readyPlayerIds.includes(pid) : false;
                const canSwitchHere = !occupant && !isSpectator && Boolean(onSwitchSeat);
                const isDualTeam =
                  table.gameType === 'langirt' || table.gameType === 'airhockey';
                const isRedSeat = isDualTeam && seat.index % 2 === 0;
                const isBlueSeat = isDualTeam && seat.index % 2 === 1;
                const blokusSeatStyles = [
                  { box: 'bg-blue-950/35 border-blue-400/40', label: 'font-semibold text-sky-300' },
                  { box: 'bg-amber-950/35 border-amber-400/40', label: 'font-semibold text-amber-300' },
                  { box: 'bg-red-950/35 border-red-400/40', label: 'font-semibold text-red-300' },
                  { box: 'bg-emerald-950/35 border-emerald-400/40', label: 'font-semibold text-emerald-300' },
                ];
                const blokusStyle =
                  table.gameType === 'blokus' ? blokusSeatStyles[seat.index % 4] : null;

                return (
                  <div
                    key={seat.index}
                    onClick={() => {
                      if (canSwitchHere && onSwitchSeat) {
                        onSwitchSeat(seat.index);
                      }
                    }}
                    className={`p-3 rounded-xl border transition-colors ${
                      occupant
                        ? blokusStyle
                          ? blokusStyle.box
                          : isRedSeat
                          ? 'bg-red-950/35 border-red-400/40'
                          : isBlueSeat
                          ? 'bg-blue-950/35 border-blue-400/40'
                          : 'bg-[#2a1a11] border-amber-300/25'
                        : canSwitchHere
                        ? 'cursor-pointer bg-[#140c08] border-amber-200/15 border-dashed hover:border-amber-400/50 hover:bg-[#22140c]'
                        : 'bg-[#140c08] border-amber-200/10 border-dashed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span
                        className={
                          blokusStyle
                            ? blokusStyle.label
                            : isRedSeat
                            ? 'font-semibold text-red-300/90'
                            : isBlueSeat
                            ? 'font-semibold text-blue-300/90'
                            : 'text-amber-200/55'
                        }
                      >
                        {seat.label}
                      </span>
                      {canSwitchHere && (
                        <span className="text-[10px] font-semibold text-amber-400/80">
                          Geç →
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold truncate ${
                          occupant ? 'text-[#fbf2e4]' : 'text-amber-200/35'
                        }`}
                      >
                        {occupant ? occupant.name : 'Boş Sandalye'}
                      </span>
                      {occupant && (
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            seatReady ? 'text-emerald-400' : 'text-amber-300/65'
                          }`}
                        >
                          {seatReady ? 'Hazır' : 'Bekliyor'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Spectators Strip */}
            {spectatorIds.length > 0 && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#150d08] border border-amber-200/10 text-xs text-amber-200/75">
                <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">
                  İzleyiciler:{' '}
                  <strong className="text-[#fbf2e4]">
                    {spectatorIds.map((id) => players[id]?.name ?? 'Misafir').join(', ')}
                  </strong>
                </span>
              </div>
            )}

            {/* Pre-Game Settings Wrapper (read-only for spectators) */}
            <div className={isSpectator ? 'pointer-events-none opacity-80 space-y-3' : 'space-y-3'}>
            {/* Klasik Oyun Masası Picker (Satranç, Türk Daması, Amiral Battı) */}
            {table.gameType === 'chess' && (() => {
              const activeBoardGame = table.boardGame ?? 'chess';
              const bsOpts = table.battleshipOptions ?? DEFAULT_BATTLESHIP_OPTIONS;
              return (
                <div className="space-y-2.5 pt-1 border-t border-amber-200/10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200/85">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      Masa Oyunu Seçimi
                    </div>
                    <span className="text-[11px] text-amber-200/55">
                      Seçili Oyun: {BOARD_GAME_LABELS[activeBoardGame]}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(Object.keys(BOARD_GAME_LABELS) as BoardGameType[]).map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => safeUpdateOptions({ boardGame: bg })}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          activeBoardGame === bg
                            ? 'bg-amber-600/20 border-amber-400 text-[#fbf2e4]'
                            : 'bg-[#150d08] border-amber-200/12 text-amber-100/75 hover:border-amber-200/35'
                        }`}
                      >
                        <div className="text-xs font-bold">{BOARD_GAME_LABELS[bg]}</div>
                        <div className="text-[10px] text-amber-200/60 mt-0.5 leading-snug">
                          {bg === 'chess'
                            ? 'Klasik 8×8 · Rok, geçerken alma ve piyon terfisi'
                            : bg === 'turkish_checkers'
                            ? '16 taş · Düz hamle, uçan Dama ve çoklu yeme'
                            : '10×10 deniz · 5 gemilik filo ve radar savaşı'}
                        </div>
                      </button>
                    ))}
                  </div>

                  {activeBoardGame === 'battleship' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          safeUpdateOptions({
                            battleshipOptions: { extraTurnOnHit: !bsOpts.extraTurnOnHit },
                          })
                        }
                        className={`flex items-start justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                          bsOpts.extraTurnOnHit
                            ? 'bg-[#2e1e12] border-amber-400/55 hover:border-amber-300'
                            : 'bg-[#150d08] border-amber-200/10 hover:border-amber-200/25'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            İsabette Tekrar Atış
                          </div>
                          <div className="text-[10px] text-amber-200/55 leading-snug mt-0.5">
                            Gemiyi vurduğunda sıra sende kalır
                          </div>
                        </div>
                        <span
                          className={`shrink-0 mt-0.5 w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                            bsOpts.extraTurnOnHit
                              ? 'bg-amber-500 justify-end'
                              : 'bg-[#362418] justify-start'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-[#fbf2e4] shadow" />
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          safeUpdateOptions({
                            battleshipOptions: { noTouch: !bsOpts.noTouch },
                          })
                        }
                        className={`flex items-start justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                          bsOpts.noTouch
                            ? 'bg-[#2e1e12] border-amber-400/55 hover:border-amber-300'
                            : 'bg-[#150d08] border-amber-200/10 hover:border-amber-200/25'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Gemiler Değmesin
                          </div>
                          <div className="text-[10px] text-amber-200/55 leading-snug mt-0.5">
                            Gemiler arasında en az 1 kare boşluk zorunlu
                          </div>
                        </div>
                        <span
                          className={`shrink-0 mt-0.5 w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                            bsOpts.noTouch
                              ? 'bg-amber-500 justify-end'
                              : 'bg-[#362418] justify-start'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-[#fbf2e4] shadow" />
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Okey 101 Pre-Game Rule Settings */}
            {table.gameType === 'okey101' && (() => {
              const opts = table.okeyOptions ?? DEFAULT_OKEY101_OPTIONS;
              const toggles: {
                key: keyof Okey101Options;
                label: string;
                hint: string;
                disabled?: boolean;
              }[] = [
                {
                  key: 'paired',
                  label: 'Eşli Oyun (2v2)',
                  hint: '4 kişide Güney–Kuzey ve Doğu–Batı eş olur',
                },
                {
                  key: 'katlamali',
                  label: 'Katlamalı',
                  hint: 'Sonraki açan en yüksek puandan +1 fazla açar',
                },
                {
                  key: 'eseKatlamasiz',
                  label: 'Eşe Katlamasız',
                  hint: 'Eşli & Katlamalıda eşinin barajını katlamazsın',
                  disabled: !opts.paired || !opts.katlamali,
                },
                {
                  key: 'yandanAlmaCezali',
                  label: 'Yandan Alma Cezalı',
                  hint: 'Seri açarsa 10x · Çift açarsa 20x ceza',
                },
                {
                  key: 'islekAtmaCezali',
                  label: 'İşlek Atma Cezalı',
                  hint: 'Masaya işleyen taşı yere atana +101 ceza',
                },
                {
                  key: 'okeyAtmaCarpani',
                  label: 'Okey / Elden 2x',
                  hint: 'Okey atarak veya elden bitişte 2 kat puan',
                },
              ];
              return (
                <div className="space-y-2 pt-1 border-t border-amber-200/10">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200/85">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                    Okey 101 Masa Ayarları
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {toggles.map((item) => {
                      const active = Boolean(opts[item.key]);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          disabled={item.disabled}
                          onClick={() => onUpdateOptions({ options: { [item.key]: !active } })}
                          className={`flex items-start justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                            item.disabled
                              ? 'bg-[#140d09] border-amber-200/5 opacity-45 cursor-not-allowed'
                              : active
                              ? 'bg-[#2e1e12] border-amber-400/55 hover:border-amber-300'
                              : 'bg-[#150d08] border-amber-200/10 hover:border-amber-200/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#fbf2e4]">
                              {item.label}
                            </div>
                            <div className="text-[10px] text-amber-200/55 leading-snug mt-0.5">
                              {item.hint}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 mt-0.5 w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                              active && !item.disabled ? 'bg-amber-500 justify-end' : 'bg-[#362418] justify-start'
                            }`}
                          >
                            <span className="w-3.5 h-3.5 rounded-full bg-[#fbf2e4] shadow" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Kart Masası Game & Rule Settings */}
            {table.gameType === 'cards' && (() => {
              const activeCardGame = table.cardGame ?? 'pisti';
              const pOpts = table.pistiOptions ?? DEFAULT_PISTI_OPTIONS;
              const dkOpts = table.dostKazigiOptions ?? DEFAULT_DOST_KAZIGI_OPTIONS;
              const scores: (51 | 101 | 151)[] = [51, 101, 151];
              const dkRounds: (3 | 5 | 7)[] = [3, 5, 7];
              return (
                <div className="space-y-3 pt-1 border-t border-amber-200/10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200/85">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      Kart Masası Ayarları
                    </div>
                    <span className="text-[11px] text-amber-200/55">
                      Seçili Oyun: {CARD_GAME_LABELS[activeCardGame]}
                    </span>
                  </div>

                  {/* Card game picker (extensible for Poker, Batak, Papaz Kaçtı) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(Object.keys(CARD_GAME_LABELS) as CardGameType[]).map((cg) => (
                      <button
                        key={cg}
                        type="button"
                        onClick={() => onUpdateOptions({ cardGame: cg })}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                          activeCardGame === cg
                            ? 'bg-amber-600 text-[#180f0a] border-amber-300'
                            : 'bg-[#150d08] text-amber-100/75 border-amber-200/15 hover:border-amber-200/35'
                        }`}
                      >
                        {CARD_GAME_LABELS[cg]}
                      </button>
                    ))}
                  </div>

                  {activeCardGame === 'pisti' ? (
                    /* Pişti Target Score & Paired 2v2 Option */
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                        <div className="text-xs font-semibold text-[#fbf2e4]">Hedef Puan</div>
                        <div className="grid grid-cols-3 gap-1">
                          {scores.map((sc) => (
                            <button
                              key={sc}
                              type="button"
                              onClick={() =>
                                onUpdateOptions({ pistiOptions: { targetScore: sc } })
                              }
                              className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                pOpts.targetScore === sc
                                  ? 'bg-amber-500 text-[#180f0a]'
                                  : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                              }`}
                            >
                              {sc}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateOptions({ pistiOptions: { paired: !pOpts.paired } })
                        }
                        className={`flex items-start justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                          pOpts.paired
                            ? 'bg-[#2e1e12] border-amber-400/55 hover:border-amber-300'
                            : 'bg-[#150d08] border-amber-200/10 hover:border-amber-200/25'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Eşli Pişti (2v2)
                          </div>
                          <div className="text-[10px] text-amber-200/55 leading-snug mt-0.5">
                            4 kişide Güney–Kuzey ve Doğu–Batı eş olur
                          </div>
                        </div>
                        <span
                          className={`shrink-0 mt-0.5 w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                            pOpts.paired ? 'bg-amber-500 justify-end' : 'bg-[#362418] justify-start'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-[#fbf2e4] shadow" />
                        </span>
                      </button>
                    </div>
                  ) : (
                    /* Dost Kazığı Round Count & Concise Rules */
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                        <div className="text-xs font-semibold text-[#fbf2e4]">El Sayısı</div>
                        <div className="grid grid-cols-3 gap-1">
                          {dkRounds.map((rd) => (
                            <button
                              key={rd}
                              type="button"
                              onClick={() =>
                                onUpdateOptions({ dostKazigiOptions: { totalRounds: rd } })
                              }
                              className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                dkOpts.totalRounds === rd
                                  ? 'bg-amber-500 text-[#180f0a]'
                                  : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                              }`}
                            >
                              {rd} El
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/10 flex flex-col justify-center">
                        <div className="text-xs font-semibold text-[#fbf2e4]">
                          Dost Kazığı Kuralları
                        </div>
                        <div className="text-[10px] text-amber-200/60 leading-snug mt-0.5">
                          Yerdeki veya rakibin üst kartıyla eşleştirip ceza yükle. 3&apos;lü 30p · J 20p · A/K/Q 10p · En az ceza kazanır.
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Çizim Masası (Çiz & Bil, Sahte Ressam, Kulaktan Kulağa) Pre-Game Settings */}
            {table.gameType === 'pictionary' && (() => {
              const activeDrawingGame = table.drawingGame ?? 'pictionary';
              const picOpts = table.pictionaryOptions ?? DEFAULT_PICTIONARY_OPTIONS;
              const faOpts = table.fakeArtistOptions ?? DEFAULT_FAKE_ARTIST_OPTIONS;
              const tpOpts = table.telephoneOptions ?? DEFAULT_TELEPHONE_OPTIONS;
              const ecOpts = table.exquisiteCorpseOptions ?? DEFAULT_EXQUISITE_CORPSE_OPTIONS;
              const saOpts = table.scribbleArtOptions ?? DEFAULT_SCRIBBLE_ART_OPTIONS;
              const picRounds: (1 | 2 | 3)[] = [1, 2, 3];
              const picTimes: (60 | 75 | 90)[] = [60, 75, 90];
              const faRounds: (1 | 3 | 5)[] = [1, 3, 5];
              const faStrokes: (2 | 3)[] = [2, 3];
              const faTimes: (20 | 30 | 45)[] = [20, 30, 45];
              const tpDrawTimes: (45 | 60 | 90)[] = [45, 60, 90];
              const tpWriteTimes: (30 | 45)[] = [30, 45];
              const categories = Object.keys(
                PICTIONARY_CATEGORY_LABELS
              ) as PictionaryCategory[];
              return (
                <div className="space-y-3 pt-1 border-t border-amber-200/10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200/85">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      Çizim Masası Ayarları
                    </div>
                    <span className="text-[11px] text-amber-200/55">
                      Seçili Oyun: {DRAWING_GAME_LABELS[activeDrawingGame]}
                    </span>
                  </div>

                  {/* Drawing game picker */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(Object.keys(DRAWING_GAME_LABELS) as DrawingGameType[]).map((dg) => (
                      <button
                        key={dg}
                        type="button"
                        onClick={() => onUpdateOptions({ drawingGame: dg })}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                          activeDrawingGame === dg
                            ? 'bg-amber-600 text-[#180f0a] border-amber-300'
                            : 'bg-[#150d08] text-amber-100/75 border-amber-200/15 hover:border-amber-200/35'
                        }`}
                      >
                        {DRAWING_GAME_LABELS[dg]}
                      </button>
                    ))}
                  </div>

                  {activeDrawingGame === 'pictionary' ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Tur Sayısı (Kişi Başı)
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {picRounds.map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    pictionaryOptions: { roundsPerPlayer: r },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  picOpts.roundsPerPlayer === r
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {r} Tur
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Çizim Süresi
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {picTimes.map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    pictionaryOptions: { drawSeconds: sec },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  picOpts.drawSeconds === sec
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {sec} sn
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-amber-200/70">
                          Kelime Kategorisi
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {categories.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() =>
                                onUpdateOptions({ pictionaryOptions: { category: cat } })
                              }
                              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                                picOpts.category === cat
                                  ? 'bg-amber-600 text-[#180f0a] border-amber-300'
                                  : 'bg-[#150d08] text-amber-100/75 border-amber-200/15 hover:border-amber-200/35'
                              }`}
                            >
                              {PICTIONARY_CATEGORY_LABELS[cat]}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateOptions({
                            pictionaryOptions: { invisibleInk: !picOpts.invisibleInk },
                          })
                        }
                        className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                          picOpts.invisibleInk
                            ? 'bg-violet-950/45 border-violet-400/55 hover:border-violet-300'
                            : 'bg-[#150d08] border-amber-200/12 hover:border-amber-200/25'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <EyeOff
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              picOpts.invisibleInk ? 'text-violet-300' : 'text-amber-200/50'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#fbf2e4]">
                              Görünmez Mürekkep Modu
                            </div>
                            <div className="text-[10px] text-amber-200/60 leading-snug mt-0.5">
                              Çizen kişi kendi çizdiklerini göremez; sadece tahmin edenler canlı görür!
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                            picOpts.invisibleInk ? 'bg-violet-500 justify-end' : 'bg-[#362418] justify-start'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-[#fbf2e4] shadow" />
                        </span>
                      </button>
                    </>
                  ) : activeDrawingGame === 'fake_artist' ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Tur Sayısı
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {faRounds.map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    fakeArtistOptions: { totalRounds: r },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  faOpts.totalRounds === r
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {r} Tur
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Çizgi Turu
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            {faStrokes.map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    fakeArtistOptions: { strokesPerPlayer: st },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  faOpts.strokesPerPlayer === st
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {st} Çizgi
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Çizgi Süresi
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {faTimes.map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    fakeArtistOptions: { strokeSeconds: sec },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  faOpts.strokeSeconds === sec
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {sec}s
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-amber-200/70">
                          Kelime Kategorisi
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {categories.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() =>
                                onUpdateOptions({ fakeArtistOptions: { category: cat } })
                              }
                              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                                faOpts.category === cat
                                  ? 'bg-amber-600 text-[#180f0a] border-amber-300'
                                  : 'bg-[#150d08] text-amber-100/75 border-amber-200/15 hover:border-amber-200/35'
                              }`}
                            >
                              {PICTIONARY_CATEGORY_LABELS[cat]}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/10 text-[11px] text-amber-200/65 leading-snug">
                        <strong className="text-[#fbf2e4]">Sahte Ressam:</strong> Bir kişi gizli kelimeyi bilmez, sadece kategoriyi görür. Herkes kendi rengiyle sırayla tek çizgi çizer, sonra Sahte Ressam oylanır! (En keyifli 3–6 kişiyle oynanır.)
                      </div>
                    </>
                  ) : activeDrawingGame === 'telephone' ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Çizim Süresi
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {tpDrawTimes.map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    telephoneOptions: { drawSeconds: sec },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  tpOpts.drawSeconds === sec
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {sec} sn
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Yazma / Tahmin Süresi
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            {tpWriteTimes.map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    telephoneOptions: { writeSeconds: sec },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  tpOpts.writeSeconds === sec
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {sec} sn
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateOptions({
                            telephoneOptions: { invisibleInk: !tpOpts.invisibleInk },
                          })
                        }
                        className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                          tpOpts.invisibleInk
                            ? 'bg-violet-950/45 border-violet-400/55 hover:border-violet-300'
                            : 'bg-[#150d08] border-amber-200/12 hover:border-amber-200/25'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <EyeOff
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              tpOpts.invisibleInk ? 'text-violet-300' : 'text-amber-200/50'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#fbf2e4]">
                              Görünmez Mürekkep Modu
                            </div>
                            <div className="text-[10px] text-amber-200/60 leading-snug mt-0.5">
                              Çizim adımında kendi çizgini görmeden kör çizersin; tahminci ve final albümü her şeyi görür!
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                            tpOpts.invisibleInk ? 'bg-violet-500 justify-end' : 'bg-[#362418] justify-start'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-[#fbf2e4] shadow" />
                        </span>
                      </button>

                      <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/10 text-[11px] text-amber-200/65 leading-snug">
                        <strong className="text-[#fbf2e4]">Kulaktan Kulağa:</strong> Herkes komik bir cümle yazar, yanındaki onu çizer, bir sonraki çizimi tahmin eder. Finalde tüm defterler adım adım birlikte açılır! (En keyifli 3–6 kişiyle oynanır.)
                      </div>
                    </>
                  ) : activeDrawingGame === 'exquisite_corpse' ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Parça Başı Süre
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {tpDrawTimes.map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    exquisiteCorpseOptions: { drawSeconds: sec },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  ecOpts.drawSeconds === sec
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {sec} sn
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Tema Modu
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            {(
                              [
                                { id: 'themed', label: 'Temalı' },
                                { id: 'free', label: 'Serbest' },
                              ] as const
                            ).map((tm) => (
                              <button
                                key={tm.id}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    exquisiteCorpseOptions: { themeMode: tm.id },
                                  })
                                }
                                className={`py-1 rounded-md text-xs font-bold transition-colors ${
                                  ecOpts.themeMode === tm.id
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {tm.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateOptions({
                            exquisiteCorpseOptions: { invisibleInk: !ecOpts.invisibleInk },
                          })
                        }
                        className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                          ecOpts.invisibleInk
                            ? 'bg-violet-950/45 border-violet-400/55 hover:border-violet-300'
                            : 'bg-[#150d08] border-amber-200/12 hover:border-amber-200/25'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <EyeOff
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              ecOpts.invisibleInk ? 'text-violet-300' : 'text-amber-200/50'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#fbf2e4]">
                              Görünmez Mürekkep Modu
                            </div>
                            <div className="text-[10px] text-amber-200/60 leading-snug mt-0.5">
                              Sadece önceki bölümün katlı kenarını görürsün; kendi çizdiklerin kağıt açılınca ortaya çıkar!
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                            ecOpts.invisibleInk ? 'bg-violet-500 justify-end' : 'bg-[#362418] justify-start'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-[#fbf2e4] shadow" />
                        </span>
                      </button>

                      <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/10 text-[11px] text-amber-200/65 leading-snug">
                        <strong className="text-[#fbf2e4]">Karakter Tamamla:</strong> Bir kişi kafayı, sonraki sadece katlı boyun kenarını görüp gövdeyi, üçüncüsü bacakları çizer. Finalde kağıtlar açılınca absürt karakterler sergilenir!
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Tur Sayısı
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {picRounds.map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    scribbleArtOptions: { totalRounds: r },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  saOpts.totalRounds === r
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {r} Tur
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Çizim Süresi
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {tpDrawTimes.map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    scribbleArtOptions: { drawSeconds: sec },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  saOpts.drawSeconds === sec
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {sec}s
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                          <div className="text-xs font-semibold text-[#fbf2e4]">
                            Karalama Kaynağı
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            {(
                              [
                                { id: 'shared', label: 'Aynı' },
                                { id: 'players', label: 'Arkadaş' },
                              ] as const
                            ).map((src) => (
                              <button
                                key={src.id}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    scribbleArtOptions: { scribbleSource: src.id },
                                  })
                                }
                                className={`py-1 rounded-md text-xs font-bold transition-colors ${
                                  saOpts.scribbleSource === src.id
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {src.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateOptions({
                            scribbleArtOptions: { invisibleInk: !saOpts.invisibleInk },
                          })
                        }
                        className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                          saOpts.invisibleInk
                            ? 'bg-violet-950/45 border-violet-400/55 hover:border-violet-300'
                            : 'bg-[#150d08] border-amber-200/12 hover:border-amber-200/25'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <EyeOff
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              saOpts.invisibleInk ? 'text-violet-300' : 'text-amber-200/50'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#fbf2e4]">
                              Görünmez Mürekkep Modu
                            </div>
                            <div className="text-[10px] text-amber-200/60 leading-snug mt-0.5">
                              Sadece ana karalamayı görürsün; kendi eklediğin çizgiler sergide ortaya çıkar!
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                            saOpts.invisibleInk ? 'bg-violet-500 justify-end' : 'bg-[#362418] justify-start'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-[#fbf2e4] shadow" />
                        </span>
                      </button>

                      <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/10 text-[11px] text-amber-200/65 leading-snug">
                        <strong className="text-[#fbf2e4]">Karalamadan Sanat:</strong>{' '}
                        {saOpts.scribbleSource === 'shared'
                          ? 'Herkes aynı rastgele karalamayı bambaşka bir sanat eserine dönüştürür; sergide karalama ile eseri kıyaslayıp en yaratıcı çizimi oylayın!'
                          : 'Önce herkes yanındakine çılgın bir karalama çizer, sonra herkes kendisine gelen karalamayı yaratıcı bir esere dönüştürür!'}
                      </div>
                    </>
                  )}
                </div>
              );
            })()}

            {/* Zar Masası (Dice Table) Game & Rule Settings */}
            {table.gameType === 'dice' && (() => {
              const activeDiceGame = table.diceGame ?? 'farkle';
              const fOpts = table.farkleOptions ?? DEFAULT_FARKLE_OPTIONS;
              const targets: (5000 | 10000)[] = [5000, 10000];
              const thresholds: (0 | 500)[] = [0, 500];
              return (
                <div className="space-y-3 pt-1 border-t border-amber-200/10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200/85">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      Zar Masası Ayarları
                    </div>
                    <span className="text-[11px] text-amber-200/55">
                      Seçili Oyun: {DICE_GAME_LABELS[activeDiceGame]}
                    </span>
                  </div>

                  {/* Dice game picker (extensible for future Yatzy, Liar's Dice, etc.) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(Object.keys(DICE_GAME_LABELS) as DiceGameType[]).map((dg) => (
                      <button
                        key={dg}
                        type="button"
                        onClick={() => onUpdateOptions({ diceGame: dg })}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                          activeDiceGame === dg
                            ? 'bg-amber-600 text-[#180f0a] border-amber-300'
                            : 'bg-[#150d08] text-amber-100/75 border-amber-200/15 hover:border-amber-200/35'
                        }`}
                      >
                        {DICE_GAME_LABELS[dg]}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                      <div className="text-xs font-semibold text-[#fbf2e4]">Hedef Puan</div>
                      <div className="grid grid-cols-2 gap-1">
                        {targets.map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() =>
                              onUpdateOptions({ farkleOptions: { targetScore: sc } })
                            }
                            className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                              fOpts.targetScore === sc
                                ? 'bg-amber-500 text-[#180f0a]'
                                : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                            }`}
                          >
                            {sc.toLocaleString('tr-TR')}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/12 space-y-1.5">
                      <div className="text-xs font-semibold text-[#fbf2e4]">İlk Açılış Barajı</div>
                      <div className="grid grid-cols-2 gap-1">
                        {thresholds.map((th) => (
                          <button
                            key={th}
                            type="button"
                            onClick={() =>
                              onUpdateOptions({ farkleOptions: { entryThreshold: th } })
                            }
                            className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                              fOpts.entryThreshold === th
                                ? 'bg-amber-500 text-[#180f0a]'
                                : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                            }`}
                          >
                            {th === 0 ? 'Baraj Yok' : `${th} Puan`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Reversi Table Settings */}
            {table.gameType === 'reversi' && (() => {
              const rOpts = table.reversiOptions ?? DEFAULT_REVERSI_OPTIONS;
              return (
                <div className="p-3.5 rounded-xl bg-[#160d08] border border-amber-200/12 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      Reversi Masa Ayarları
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#1d120b] border border-amber-200/10">
                    <div>
                      <div className="text-xs font-semibold text-amber-100">
                        Hamle Belirteçleri (+1, +2)
                      </div>
                      <div className="text-[11px] text-amber-200/55">
                        Kapalıysa her iki oyuncu da tahtada ipucu olmadan oynar
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateOptions({ reversiOptions: { showMoveHints: true } })}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                          rOpts.showMoveHints
                            ? 'bg-amber-500 text-[#180f0a]'
                            : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                        }`}
                      >
                        Açık
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateOptions({ reversiOptions: { showMoveHints: false } })}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                          !rOpts.showMoveHints
                            ? 'bg-amber-500 text-[#180f0a]'
                            : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                        }`}
                      >
                        Kapalı
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Koridor Rules Quick Card */}
            {table.gameType === 'koridor' && (
              <div className="p-3.5 rounded-xl bg-[#160d08] border border-amber-200/12 space-y-1.5 text-xs text-amber-100/80">
                <div className="font-semibold text-amber-200">Koridor Kuralları (2–4 Kişilik)</div>
                <p className="text-[11px] leading-relaxed text-amber-100/65">
                  Sıran geldiğinde piyonunu 1 kare ilerlet ya da rakibin yolunu kesmek için tahtaya 2 karelik bir duvar koy. 2 kişide 10, 3 kişide 6, 4 kişide 5 duvar hakkın olur. Hiçbir oyuncunun hedef kenara çıkış yolu tamamen kapatılamaz — karşı kenara ilk ulaşan kazanır!
                </p>
              </div>
            )}

            {/* Anadolu Emlak Rules Quick Card */}
            {table.gameType === 'emlak' && (
              <div className="p-3.5 rounded-xl bg-[#160d08] border border-amber-200/12 space-y-1.5 text-xs text-amber-100/80">
                <div className="font-semibold text-amber-200">Anadolu Emlak Kuralları (2–4 Kişilik)</div>
                <p className="text-[11px] leading-relaxed text-amber-100/65">
                  Herkes 15.000 ₺ ile Başlangıç noktasından yola çıkar. Kars&apos;tan İstanbul Boğaz&apos;a kadar Türkiye şehirlerinin ve ulaşım hatlarının tapusunu satın al, aynı renk grubunu tamamlayınca 2× kira topla ve ev/otel dikerek rakiplerini iflas ettir!
                </p>
              </div>
            )}

            {/* Langırt Settings & 2-3-4 Player Team Guide */}
            {table.gameType === 'langirt' && (() => {
              const lOpts = table.langirtOptions ?? DEFAULT_LANGIRT_OPTIONS;
              const goalTargets: Array<5 | 7 | 10> = [5, 7, 10];
              return (
                <div className="p-3.5 rounded-xl bg-[#160d08] border border-amber-200/12 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      Langırt Masa Ayarları
                    </div>
                    <span className="text-[11px] text-amber-200/60">2, 3 veya 4 Kişilik</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-[#1d120b] border border-amber-200/10 space-y-1.5">
                      <div className="text-xs font-semibold text-[#fbf2e4]">Hedef Gol Sayısı</div>
                      <div className="grid grid-cols-3 gap-1">
                        {goalTargets.map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() =>
                              safeUpdateOptions({ langirtOptions: { targetScore: sc } })
                            }
                            className={`py-1.5 rounded-md font-mono-num text-xs font-bold transition-colors ${
                              lOpts.targetScore === sc
                                ? 'bg-amber-500 text-[#180f0a]'
                                : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                            }`}
                          >
                            {sc} Gol
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#1d120b] border border-amber-200/10 space-y-1.5">
                      <div className="text-xs font-semibold text-[#fbf2e4]">Top & Oyun Hızı</div>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            safeUpdateOptions({ langirtOptions: { ballSpeed: 'normal' } })
                          }
                          className={`py-1.5 rounded-md text-xs font-bold transition-colors ${
                            lOpts.ballSpeed === 'normal'
                              ? 'bg-amber-500 text-[#180f0a]'
                              : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                          }`}
                        >
                          Normal
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            safeUpdateOptions({ langirtOptions: { ballSpeed: 'turbo' } })
                          }
                          className={`py-1.5 rounded-md text-xs font-bold transition-colors ${
                            lOpts.ballSpeed === 'turbo'
                              ? 'bg-amber-500 text-[#180f0a]'
                              : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                          }`}
                        >
                          Turbo ⚡
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed text-amber-100/65">
                    • <strong className="text-amber-200">2 Kişi (1v1):</strong> Her oyuncu kendi takımının tüm çubuklarını kontrol eder.
                    <br />• <strong className="text-amber-200">3 Kişi (2v1):</strong> İki kişilik takımda Hücum & Savunma paylaşılır, tek kalan oyuncu tam takımı yönetir.
                    <br />• <strong className="text-amber-200">4 Kişi (2v2):</strong> Klasik eşli langırt! Boş koltuklara tıklayarak takımını veya mevkini değiştirebilirsin.
                  </p>
                </div>
              );
            })()}

            {/* Air Hockey Settings */}
            {table.gameType === 'airhockey' && (() => {
              const ahOpts = table.airHockeyOptions ?? DEFAULT_AIR_HOCKEY_OPTIONS;
              const goalTargets: Array<5 | 7 | 10> = [5, 7, 10];
              return (
                <div className="p-3.5 rounded-xl bg-[#160d08] border border-amber-200/12 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      Hava Hokeyi Masa Ayarları
                    </div>
                    <span className="text-[11px] text-amber-200/60">2 Kişilik · 1v1</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-[#1d120b] border border-amber-200/10 space-y-1.5">
                      <div className="text-xs font-semibold text-[#fbf2e4]">Hedef Gol Sayısı</div>
                      <div className="grid grid-cols-3 gap-1">
                        {goalTargets.map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() =>
                              safeUpdateOptions({ airHockeyOptions: { targetScore: sc } })
                            }
                            className={`py-1.5 rounded-md font-mono-num text-xs font-bold transition-colors ${
                              ahOpts.targetScore === sc
                                ? 'bg-amber-500 text-[#180f0a]'
                                : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                            }`}
                          >
                            {sc} Gol
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#1d120b] border border-amber-200/10 space-y-1.5">
                      <div className="text-xs font-semibold text-[#fbf2e4]">Disk Hızı</div>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            safeUpdateOptions({ airHockeyOptions: { puckSpeed: 'normal' } })
                          }
                          className={`py-1.5 rounded-md text-xs font-bold transition-colors ${
                            ahOpts.puckSpeed === 'normal'
                              ? 'bg-amber-500 text-[#180f0a]'
                              : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                          }`}
                        >
                          Normal
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            safeUpdateOptions({ airHockeyOptions: { puckSpeed: 'turbo' } })
                          }
                          className={`py-1.5 rounded-md text-xs font-bold transition-colors ${
                            ahOpts.puckSpeed === 'turbo'
                              ? 'bg-amber-500 text-[#180f0a]'
                              : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                          }`}
                        >
                          Turbo ⚡
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed text-amber-100/65">
                    Fare veya parmağını kendi yarı sahanda gezdirerek tokmağını hareket ettir (klavyede WASD / Ok Tuşları da çalışır). Hızlı savurarak sert şut çek, rakip kaleye hedef gol sayısına ilk ulaşan kazanır!
                  </p>
                </div>
              );
            })()}

            {/* Blokus Settings */}
            {table.gameType === 'blokus' && (() => {
              const bOpts = table.blokusOptions ?? DEFAULT_BLOKUS_OPTIONS;
              const modes: Array<{ id: BlokusOptions['boardMode']; label: string; desc: string }> = [
                {
                  id: 'auto',
                  label: 'Otomatik',
                  desc: '1–2 kişide 14×14 Düello, 3–4 kişide 20×20 Klasik',
                },
                {
                  id: 'duo14',
                  label: '14×14 Düello',
                  desc: 'Hızlı 2 renk kapışması (Tek kişi vs Kafe Bot)',
                },
                {
                  id: 'classic20',
                  label: '20×20 (4 Renk)',
                  desc: 'Tam 4 köşe arenası (eksik koltuklar Kafe Bot olur)',
                },
              ];
              return (
                <div className="p-3.5 rounded-xl bg-[#160d08] border border-amber-200/12 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      Blokus Tahta Modu
                    </div>
                    <span className="text-[11px] text-amber-200/60">21 Parça · 89 Kare</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {modes.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => safeUpdateOptions({ blokusOptions: { boardMode: m.id } })}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          bOpts.boardMode === m.id
                            ? 'bg-amber-600/20 border-amber-400 text-[#fbf2e4]'
                            : 'bg-[#1d120b] border-amber-200/12 text-amber-100/75 hover:border-amber-200/35'
                        }`}
                      >
                        <div className="text-xs font-bold">{m.label}</div>
                        <div className="text-[10px] text-amber-200/60 mt-0.5 leading-snug">
                          {m.desc}
                        </div>
                      </button>
                    ))}
                  </div>

                  <p className="text-[11px] leading-relaxed text-amber-100/65">
                    Her oyuncunun 21 farklı geometrik taşı vardır. Kendi rengine <strong className="text-amber-200">yalnızca köşeden</strong> bağlanarak ilerle (kenardan değemez!). En çok kareyi yerleştiren kazanır; tüm 21 taşı bitiren <strong className="text-emerald-300">+15</strong> bonus alır!
                  </p>
                </div>
              );
            })()}

            {/* Abalone Settings */}
            {table.gameType === 'abalone' && (() => {
              const abOpts = table.abaloneOptions ?? DEFAULT_ABALONE_OPTIONS;
              const layouts: Array<{ id: AbaloneLayout; desc: string }> = [
                {
                  id: 'classic',
                  desc: 'Resmi başlangıç — karşılıklı 14’er bilye dizilimi',
                },
                {
                  id: 'belgian',
                  desc: 'Turnuva favorisi — köşelerde 4 papatya, hızlı çarpışma',
                },
                {
                  id: 'german',
                  desc: 'Merkeze yakın 4 papatya — anında taktiksel Sumito',
                },
              ];
              return (
                <div className="p-3.5 rounded-xl bg-[#160d08] border border-amber-200/12 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      Abalone Başlangıç Dizilimi
                    </div>
                    <span className="text-[11px] text-amber-200/60">14 vs 14 · 6 Düşüren Kazanır</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {layouts.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => safeUpdateOptions({ abaloneOptions: { layout: item.id } })}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          abOpts.layout === item.id
                            ? 'bg-amber-600/20 border-amber-400 text-[#fbf2e4]'
                            : 'bg-[#1d120b] border-amber-200/12 text-amber-100/75 hover:border-amber-200/35'
                        }`}
                      >
                        <div className="text-xs font-bold">{ABALONE_LAYOUT_LABELS[item.id]}</div>
                        <div className="text-[10px] text-amber-200/60 mt-0.5 leading-snug">
                          {item.desc}
                        </div>
                      </button>
                    ))}
                  </div>

                  <p className="text-[11px] leading-relaxed text-amber-100/65">
                    Aynı çizgideki <strong className="text-amber-200">1, 2 veya 3</strong> bilyeni birlikte hareket ettir. Sayıca üstün olduğun hatlarda (<strong className="text-[#fbf2e4]">2v1, 3v1, 3v2</strong>) Sumito ile rakip bilyeleri itip tahtadan dışarı düşür; <strong className="text-emerald-300">6 bilyeyi</strong> ilk düşüren kazanır!
                  </p>
                </div>
              );
            })()}

            </div>

            {/* Invite Friend Room Code Strip */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#130b07] border border-amber-200/12">
              <div>
                <div className="text-[11px] text-amber-200/55">Arkadaşını Davet Et · Oda Kodu</div>
                <div className="font-mono-num text-lg font-bold tracking-[0.2em] text-amber-300">
                  {roomCode}
                </div>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2e1c12] hover:bg-[#412819] border border-amber-200/15 text-xs font-semibold text-amber-100 whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Kopyalandı' : 'Kodu Kopyala'}
              </button>
            </div>

            {/* Ready / Solo Practice OR Spectator Controls */}
            {isSpectator ? (
              <div className="flex flex-col sm:flex-row gap-2.5">
                {canSitNow ? (
                  <button
                    type="button"
                    onClick={() => onSitAtTable(table.tableId)}
                    className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#180f0a] font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    <UserPlus className="w-4 h-4" />
                    Masaya Otur
                  </button>
                ) : (
                  <div className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#271810] border border-amber-300/20 text-amber-200 text-xs sm:text-sm font-medium">
                    <Eye className="w-4 h-4 text-amber-400 shrink-0" />
                    Oyun başladığında buradan canlı izleyeceksin
                  </div>
                )}
                <button
                  type="button"
                  onClick={onStopSpectating}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#2d1c12] hover:bg-[#3f281a] border border-amber-200/15 text-amber-100 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" />
                  İzlemeyi Bırak
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onToggleReady}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm transition-colors whitespace-nowrap ${
                    isReady
                      ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                      : 'bg-amber-600 hover:bg-amber-500 text-[#180f0a]'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  {isReady ? 'Hazırsın (İptal Et)' : 'Hazırım'}
                </button>

                {seatedCount === 1 && (
                  <button
                    type="button"
                    onClick={onStartPractice}
                    className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#2d1c12] hover:bg-[#3f281a] border border-amber-200/15 text-amber-100 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 text-amber-400" />
                    Masa Pratiği (Tek Kişi)
                  </button>
                )}
              </div>
            )}
          </div>
        ) : table.gameType === 'chess' ? (
          table.boardGame === 'battleship' ? (
            <BattleshipBoard
              state={table.state as BattleshipClientState}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
            />
          ) : table.boardGame === 'turkish_checkers' ? (
            <TurkishCheckersBoard
              state={table.state as TurkishCheckersState}
              mySeat={effectiveSeat}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
            />
          ) : (
            <ChessBoard
              state={table.state as ChessState}
              mySeat={effectiveSeat}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
            />
          )
        ) : table.gameType === 'tavla' ? (
          <TavlaBoard
            state={table.state as TavlaState}
            mySeat={effectiveSeat}
            practiceMode={effectivePractice}
            seatNames={seatNames}
            onAction={safeAction}
            onRematch={safeRematch}
          />
        ) : table.gameType === 'mangala' ? (
          <MangalaBoard
            state={table.state as MangalaState}
            mySeat={effectiveSeat}
            practiceMode={effectivePractice}
            seatNames={seatNames}
            onAction={safeAction}
            onRematch={safeRematch}
          />
        ) : table.gameType === 'reversi' ? (
          <ReversiBoard
            state={table.state as ReversiState}
            mySeat={effectiveSeat}
            practiceMode={effectivePractice}
            seatNames={seatNames}
            tableShowHints={table.reversiOptions?.showMoveHints ?? true}
            onAction={safeAction}
            onRematch={safeRematch}
          />
        ) : table.gameType === 'cards' ? (
          table.cardGame === 'dost_kazigi' ? (
            <DostKazigiBoard
              state={table.state as DostKazigiClientState}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
            />
          ) : (
            <PistiBoard
              state={table.state as PistiClientState}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
            />
          )
        ) : table.gameType === 'pictionary' ? (
          table.drawingGame === 'fake_artist' ? (
            <FakeArtistBoard
              state={table.state as FakeArtistClientState}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
              onReturnToLobby={safeReturnLobby}
            />
          ) : table.drawingGame === 'telephone' ? (
            <TelephoneBoard
              state={table.state as TelephoneClientState}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
              onReturnToLobby={safeReturnLobby}
            />
          ) : table.drawingGame === 'exquisite_corpse' ? (
            <ExquisiteCorpseBoard
              state={table.state as ExquisiteCorpseClientState}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
              onReturnToLobby={safeReturnLobby}
            />
          ) : table.drawingGame === 'scribble_art' ? (
            <ScribbleArtBoard
              state={table.state as ScribbleArtClientState}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
              onReturnToLobby={safeReturnLobby}
            />
          ) : (
            <PictionaryBoard
              state={table.state as PictionaryClientState}
              practiceMode={effectivePractice}
              seatNames={seatNames}
              onAction={safeAction}
              onRematch={safeRematch}
              onReturnToLobby={safeReturnLobby}
            />
          )
        ) : table.gameType === 'dice' ? (
          <FarkleBoard
            state={table.state as FarkleState}
            mySeat={effectiveSeat}
            practiceMode={effectivePractice}
            seatNames={seatNames}
            onAction={safeAction}
            onRematch={safeRematch}
            onReturnToLobby={safeReturnLobby}
          />
        ) : table.gameType === 'koridor' ? (
          <KoridorBoard
            state={table.state as KoridorState}
            mySeat={effectiveSeat}
            practiceMode={effectivePractice}
            seatNames={seatNames}
            onAction={safeAction}
            onRematch={safeRematch}
          />
        ) : table.gameType === 'emlak' ? (
          <EmlakBoard
            state={table.state as EmlakState}
            mySeat={effectiveSeat}
            practiceMode={effectivePractice}
            seatNames={seatNames}
            onAction={safeAction}
            onRematch={safeRematch}
          />
        ) : table.gameType === 'langirt' ? (
          <LangirtGame
            session={table}
            players={players}
            localPlayerId={localPlayer.id}
            isSpectator={isSpectator}
            onAction={safeAction}
            onRematch={safeRematch}
            onReturnLobby={safeReturnLobby}
            onSubscribeRealtimeTick={onSubscribeRealtimeTick}
          />
        ) : table.gameType === 'airhockey' ? (
          <AirHockeyGame
            session={table}
            players={players}
            localPlayerId={localPlayer.id}
            isSpectator={isSpectator}
            onAction={safeAction}
            onRematch={safeRematch}
            onReturnLobby={safeReturnLobby}
            onSubscribeRealtimeTick={onSubscribeRealtimeTick}
          />
        ) : table.gameType === 'blokus' ? (
          <BlokusBoard
            state={table.state as BlokusState}
            mySeat={effectiveSeat}
            practiceMode={effectivePractice}
            seatNames={seatNames}
            isSpectator={isSpectator}
            onAction={safeAction}
            onRematch={safeRematch}
            onReturnLobby={safeReturnLobby}
          />
        ) : table.gameType === 'abalone' ? (
          <AbaloneBoard
            state={table.state as AbaloneState}
            mySeat={effectiveSeat}
            practiceMode={effectivePractice}
            seatNames={seatNames}
            isSpectator={isSpectator}
            onAction={safeAction}
            onRematch={safeRematch}
            onReturnLobby={safeReturnLobby}
          />
        ) : table.gameType === 'roulette' ? (
          <RouletteBoard
            state={table.state as RouletteState}
            localPlayer={localPlayer}
            players={players}
            seatIds={table.seats}
            isSpectator={isSpectator}
            onAction={safeAction}
            onRefillChips={onRefillChips}
          />
        ) : table.gameType === 'blackjack' ? (
          <BlackjackBoard
            state={table.state as BlackjackClientState}
            localPlayer={localPlayer}
            players={players}
            seatIds={table.seats}
            isSpectator={isSpectator}
            onAction={safeAction}
            onRefillChips={onRefillChips}
          />
        ) : (
          <Okey101Board
            state={table.state as Okey101ClientState}
            practiceMode={effectivePractice}
            seatNames={seatNames}
            onAction={safeAction}
            onRematch={safeRematch}
          />
        )}
      </div>

      {/* Floating Live Table Emote Bursts (Players & Spectators) */}
      <TableEmoteOverlay
        emotes={recentEmotes}
        players={players}
        participantIds={new Set(participantIds)}
      />
    </div>
  );
}
