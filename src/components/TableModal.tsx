import { useState } from 'react';
import { Check, Copy, EyeOff, LogOut, MessageSquare, Play, SlidersHorizontal, Users } from 'lucide-react';
import {
  CAFE_TABLES,
  CARD_GAME_LABELS,
  DEFAULT_ART_AUCTION_OPTIONS,
  DEFAULT_DOST_KAZIGI_OPTIONS,
  DEFAULT_EXQUISITE_CORPSE_OPTIONS,
  DEFAULT_FAKE_ARTIST_OPTIONS,
  DEFAULT_FARKLE_OPTIONS,
  DEFAULT_OKEY101_OPTIONS,
  DEFAULT_PICTIONARY_OPTIONS,
  DEFAULT_PISTI_OPTIONS,
  DEFAULT_SCRIBBLE_ART_OPTIONS,
  DEFAULT_TELEPHONE_OPTIONS,
  DICE_GAME_LABELS,
  DRAWING_GAME_LABELS,
  GAME_LABELS,
  PICTIONARY_CATEGORY_LABELS,
  QUICK_CHAT_PHRASES,
  type ArtAuctionOptions,
  type CafePlayer,
  type CardGameType,
  type DiceGameType,
  type DostKazigiOptions,
  type DrawingGameType,
  type ExquisiteCorpseOptions,
  type FakeArtistOptions,
  type FarkleOptions,
  type Okey101Options,
  type PictionaryCategory,
  type PictionaryOptions,
  type PistiOptions,
  type ScribbleArtOptions,
  type TableSession,
  type TelephoneOptions,
} from '../shared/types';
import type { ChessState } from '../shared/chess';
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
import type { ArtAuctionClientState } from '../shared/artAuction';
import type { ScribbleArtClientState } from '../shared/scribbleArt';
import type { FarkleState } from '../shared/farkle';
import { ChessBoard } from './games/ChessBoard';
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
import { ArtAuctionBoard } from './games/ArtAuctionBoard';
import { ScribbleArtBoard } from './games/ScribbleArtBoard';
import { FarkleBoard } from './games/FarkleBoard';
import { sound } from '../game/sound';

interface TableModalProps {
  roomCode: string;
  table: TableSession;
  localPlayer: CafePlayer;
  players: Record<string, CafePlayer>;
  onLeaveTable: () => void;
  onToggleReady: () => void;
  onStartPractice: () => void;
  onTableAction: (action: Record<string, unknown>) => void;
  onUpdateOptions: (payload: {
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
  }) => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
  onSendChat: (text: string) => void;
}

export function TableModal({
  roomCode,
  table,
  localPlayer,
  players,
  onLeaveTable,
  onToggleReady,
  onStartPractice,
  onTableAction,
  onUpdateOptions,
  onRematch,
  onReturnToLobby,
  onSendChat,
}: TableModalProps) {
  const [copied, setCopied] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const def = CAFE_TABLES.find((t) => t.id === table.tableId);
  if (!def) return null;

  const mySeat = table.seats.indexOf(localPlayer.id);
  const seatNames = table.seats.map((pid) => (pid ? players[pid]?.name ?? 'Oyuncu' : null));
  const seatedCount = table.seats.filter(Boolean).length;
  const isReady = table.readyPlayerIds.includes(localPlayer.id);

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

  // Recent chat messages from players at this table
  const now = Date.now();
  const tableBubbles = table.seats
    .map((pid) => (pid ? players[pid] : null))
    .filter((p): p is CafePlayer => Boolean(p && p.chatText && now - p.chatAt < 6500));

  return (
    <div className="fixed inset-0 z-40 bg-[#120b07]/95 flex flex-col overflow-hidden">
      {/* Compact Top Tabletop Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 mland:py-1 mland:px-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] bg-[#1b110b] border-b border-amber-200/12 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="font-display text-lg sm:text-xl mland:text-sm font-bold text-[#fbf2e4] truncate">
            {def.name}
          </h2>
          <span className="hidden sm:inline mland:text-[11px] text-xs text-amber-200/55 whitespace-nowrap">
            · {table.gameType === 'cards'
              ? CARD_GAME_LABELS[table.cardGame ?? 'pisti']
              : table.gameType === 'pictionary'
              ? DRAWING_GAME_LABELS[table.drawingGame ?? 'pictionary']
              : table.gameType === 'dice'
              ? DICE_GAME_LABELS[table.diceGame ?? 'farkle']
              : GAME_LABELS[table.gameType]}
            {table.practiceMode ? ' · Tek Kişi Pratik' : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Quick Table Chat Toggle */}
          <button
            type="button"
            onClick={() => setChatOpen((o) => !o)}
            className="flex items-center gap-1.5 px-3 py-1.5 mland:py-1 mland:px-2.5 rounded-lg bg-[#2b1a10] hover:bg-[#3d2517] border border-amber-200/12 text-xs mland:text-[11px] font-medium text-amber-100 whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sohbet</span>
          </button>

          {/* Leave Table Button */}
          <button
            type="button"
            onClick={onLeaveTable}
            className="flex items-center gap-1.5 px-3 py-1.5 mland:py-1 mland:px-2.5 rounded-lg bg-[#351a14] hover:bg-red-900/60 border border-red-400/20 text-xs mland:text-[11px] font-semibold text-red-100 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Masadan Kalk
          </button>
        </div>
      </div>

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

                return (
                  <div
                    key={seat.index}
                    className={`p-3 rounded-xl border ${
                      occupant
                        ? 'bg-[#2a1a11] border-amber-300/25'
                        : 'bg-[#140c08] border-amber-200/10 border-dashed'
                    }`}
                  >
                    <div className="text-[11px] text-amber-200/55">{seat.label}</div>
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
              const aaOpts = table.artAuctionOptions ?? DEFAULT_ART_AUCTION_OPTIONS;
              const saOpts = table.scribbleArtOptions ?? DEFAULT_SCRIBBLE_ART_OPTIONS;
              const picRounds: (1 | 2 | 3)[] = [1, 2, 3];
              const picTimes: (60 | 75 | 90)[] = [60, 75, 90];
              const faRounds: (1 | 3 | 5)[] = [1, 3, 5];
              const faStrokes: (2 | 3)[] = [2, 3];
              const faTimes: (20 | 30 | 45)[] = [20, 30, 45];
              const tpDrawTimes: (45 | 60 | 90)[] = [45, 60, 90];
              const tpWriteTimes: (30 | 45)[] = [30, 45];
              const aaBidTimes: (20 | 30 | 45)[] = [20, 30, 45];
              const aaBudgets: (1000 | 1500 | 2000)[] = [1000, 1500, 2000];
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
                  ) : activeDrawingGame === 'art_auction' ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                                    artAuctionOptions: { drawSeconds: sec },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  aaOpts.drawSeconds === sec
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
                            Açık Artırma
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {aaBidTimes.map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    artAuctionOptions: { bidSeconds: sec },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  aaOpts.bidSeconds === sec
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
                            Başlangıç Bütçesi
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {aaBudgets.map((b) => (
                              <button
                                key={b}
                                type="button"
                                onClick={() =>
                                  onUpdateOptions({
                                    artAuctionOptions: { startingBudget: b },
                                  })
                                }
                                className={`py-1 rounded-md font-mono-num text-xs font-bold transition-colors ${
                                  aaOpts.startingBudget === b
                                    ? 'bg-amber-500 text-[#180f0a]'
                                    : 'bg-[#26170e] text-amber-100/70 hover:bg-[#382215]'
                                }`}
                              >
                                {b}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateOptions({
                            artAuctionOptions: { invisibleInk: !aaOpts.invisibleInk },
                          })
                        }
                        className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                          aaOpts.invisibleInk
                            ? 'bg-violet-950/45 border-violet-400/55 hover:border-violet-300'
                            : 'bg-[#150d08] border-amber-200/12 hover:border-amber-200/25'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <EyeOff
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              aaOpts.invisibleInk ? 'text-violet-300' : 'text-amber-200/50'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#fbf2e4]">
                              Görünmez Mürekkep Modu
                            </div>
                            <div className="text-[10px] text-amber-200/60 leading-snug mt-0.5">
                              Ressamlar tablolarını kör çizer; şaheser mi facia mı olduğu müzayede salonunda ortaya çıkar!
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 w-8 h-4.5 rounded-full flex items-center px-0.5 transition-colors ${
                            aaOpts.invisibleInk ? 'bg-violet-500 justify-end' : 'bg-[#362418] justify-start'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-[#fbf2e4] shadow" />
                        </span>
                      </button>

                      <div className="p-2.5 rounded-xl bg-[#150d08] border border-amber-200/10 text-[11px] text-amber-200/65 leading-snug">
                        <strong className="text-[#fbf2e4]">Sanat Müzayedesi:</strong> Herkes bir eser çizip başlık koyar, ardından tablolar tek tek açık artırmaya çıkar! Her oyuncunun 1 tablo için gizli eksper ipucu vardır. Satıştan ressam %50 pay alır; finalde nakit + gerçek eser değeri en yüksek koleksiyoncu kazanır!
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

            {/* Ready / Solo Practice Controls */}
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
          </div>
        ) : table.gameType === 'chess' ? (
          <ChessBoard
            state={table.state as ChessState}
            mySeat={mySeat >= 0 ? mySeat : null}
            practiceMode={table.practiceMode}
            seatNames={seatNames}
            onAction={onTableAction}
            onRematch={onRematch}
          />
        ) : table.gameType === 'tavla' ? (
          <TavlaBoard
            state={table.state as TavlaState}
            mySeat={mySeat >= 0 ? mySeat : null}
            practiceMode={table.practiceMode}
            seatNames={seatNames}
            onAction={onTableAction}
            onRematch={onRematch}
          />
        ) : table.gameType === 'mangala' ? (
          <MangalaBoard
            state={table.state as MangalaState}
            mySeat={mySeat >= 0 ? mySeat : null}
            practiceMode={table.practiceMode}
            seatNames={seatNames}
            onAction={onTableAction}
            onRematch={onRematch}
          />
        ) : table.gameType === 'reversi' ? (
          <ReversiBoard
            state={table.state as ReversiState}
            mySeat={mySeat >= 0 ? mySeat : null}
            practiceMode={table.practiceMode}
            seatNames={seatNames}
            onAction={onTableAction}
            onRematch={onRematch}
          />
        ) : table.gameType === 'cards' ? (
          table.cardGame === 'dost_kazigi' ? (
            <DostKazigiBoard
              state={table.state as DostKazigiClientState}
              practiceMode={table.practiceMode}
              seatNames={seatNames}
              onAction={onTableAction}
              onRematch={onRematch}
            />
          ) : (
            <PistiBoard
              state={table.state as PistiClientState}
              practiceMode={table.practiceMode}
              seatNames={seatNames}
              onAction={onTableAction}
              onRematch={onRematch}
            />
          )
        ) : table.gameType === 'pictionary' ? (
          table.drawingGame === 'fake_artist' ? (
            <FakeArtistBoard
              state={table.state as FakeArtistClientState}
              practiceMode={table.practiceMode}
              seatNames={seatNames}
              onAction={onTableAction}
              onRematch={onRematch}
              onReturnToLobby={onReturnToLobby}
            />
          ) : table.drawingGame === 'telephone' ? (
            <TelephoneBoard
              state={table.state as TelephoneClientState}
              practiceMode={table.practiceMode}
              seatNames={seatNames}
              onAction={onTableAction}
              onRematch={onRematch}
              onReturnToLobby={onReturnToLobby}
            />
          ) : table.drawingGame === 'exquisite_corpse' ? (
            <ExquisiteCorpseBoard
              state={table.state as ExquisiteCorpseClientState}
              practiceMode={table.practiceMode}
              seatNames={seatNames}
              onAction={onTableAction}
              onRematch={onRematch}
              onReturnToLobby={onReturnToLobby}
            />
          ) : table.drawingGame === 'art_auction' ? (
            <ArtAuctionBoard
              state={table.state as ArtAuctionClientState}
              practiceMode={table.practiceMode}
              seatNames={seatNames}
              onAction={onTableAction}
              onRematch={onRematch}
              onReturnToLobby={onReturnToLobby}
            />
          ) : table.drawingGame === 'scribble_art' ? (
            <ScribbleArtBoard
              state={table.state as ScribbleArtClientState}
              practiceMode={table.practiceMode}
              seatNames={seatNames}
              onAction={onTableAction}
              onRematch={onRematch}
              onReturnToLobby={onReturnToLobby}
            />
          ) : (
            <PictionaryBoard
              state={table.state as PictionaryClientState}
              practiceMode={table.practiceMode}
              seatNames={seatNames}
              onAction={onTableAction}
              onRematch={onRematch}
              onReturnToLobby={onReturnToLobby}
            />
          )
        ) : table.gameType === 'dice' ? (
          <FarkleBoard
            state={table.state as FarkleState}
            mySeat={mySeat >= 0 ? mySeat : null}
            practiceMode={table.practiceMode}
            seatNames={seatNames}
            onAction={onTableAction}
            onRematch={onRematch}
            onReturnToLobby={onReturnToLobby}
          />
        ) : (
          <Okey101Board
            state={table.state as Okey101ClientState}
            practiceMode={table.practiceMode}
            seatNames={seatNames}
            onAction={onTableAction}
            onRematch={onRematch}
          />
        )}
      </div>
    </div>
  );
}
