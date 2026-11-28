import { Disc3, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import {
  CAFE_TRACKS,
  type CafeTrackId,
  type RoomMusicState,
} from '../shared/types';
import { sound } from '../game/sound';

interface MusicPlayerPopoverProps {
  music: RoomMusicState;
  volume: number;
  localMuted: boolean;
  onSetMusic: (payload: { playing?: boolean; trackId?: CafeTrackId }) => void;
  onSetVolume: (vol: number) => void;
  onToggleLocalMute: () => void;
}

export function MusicPlayerPopover({
  music,
  volume,
  localMuted,
  onSetMusic,
  onSetVolume,
  onToggleLocalMute,
}: MusicPlayerPopoverProps) {
  const activeTrack =
    CAFE_TRACKS.find((t) => t.id === music.trackId) ?? CAFE_TRACKS[0];

  return (
    <div className="w-72 sm:w-80 p-3.5 rounded-2xl bg-[#1c120c]/98 border border-amber-300/25 shadow-2xl space-y-3 text-left">
      {/* Header: Spinning Vinyl + Play/Pause */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-full bg-[#110a06] border-2 border-amber-400/45 flex items-center justify-center shrink-0 shadow-inner ${
              music.playing ? 'animate-[spin_5s_linear_infinite]' : ''
            }`}
          >
            <Disc3 className="w-6 h-6 text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-amber-300/70 font-semibold">
              Kafe Pikabı · Ortak
            </div>
            <div className="text-sm font-bold text-[#fbf2e4] truncate">
              {activeTrack.title}
            </div>
            <div className="text-[10px] text-amber-200/55 truncate">
              {music.playing
                ? music.updatedBy
                  ? `${music.updatedBy} açtı`
                  : 'Şimdi çalıyor'
                : 'Duraklatıldı'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.playWoodTap(420, 0.08);
            onSetMusic({ playing: !music.playing });
          }}
          aria-label={music.playing ? 'Müziği duraklat' : 'Müziği başlat'}
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors shadow ${
            music.playing
              ? 'bg-amber-500 hover:bg-amber-400 text-[#180f0a]'
              : 'bg-[#2e1c12] hover:bg-amber-600/35 border border-amber-300/25 text-amber-200'
          }`}
        >
          {music.playing ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>
      </div>

      {/* Track List */}
      <div className="space-y-1">
        {CAFE_TRACKS.map((track) => {
          const isCurrent = track.id === music.trackId;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => {
                sound.playWoodTap(440, 0.06);
                onSetMusic({ trackId: track.id, playing: true });
              }}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-left transition-colors ${
                isCurrent
                  ? 'bg-amber-600/20 border-amber-400/60 text-[#fbf2e4]'
                  : 'bg-[#140c08] border-amber-200/10 text-amber-100/80 hover:border-amber-200/30'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{track.title}</div>
                <div className="text-[10px] text-amber-200/55 truncate">
                  {track.subtitle}
                </div>
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                  isCurrent && music.playing
                    ? 'bg-amber-500 text-[#180f0a]'
                    : 'bg-[#271810] text-amber-200/65'
                }`}
              >
                {isCurrent && music.playing ? 'Çalıyor' : track.mood}
              </span>
            </button>
          );
        })}
      </div>

      {/* Personal Volume & Local Mute */}
      <div className="pt-2 border-t border-amber-200/10 flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleLocalMute}
          title={localMuted ? 'Müziği bende aç' : 'Müziği sadece bende sustur'}
          className="w-8 h-8 rounded-lg bg-[#2a1a10] hover:bg-[#3d2517] border border-amber-200/15 flex items-center justify-center text-amber-200 shrink-0"
        >
          {localMuted || volume === 0 ? (
            <VolumeX className="w-4 h-4 text-amber-300/60" />
          ) : (
            <Volume2 className="w-4 h-4 text-amber-300" />
          )}
        </button>
        <div className="flex-1 flex flex-col gap-0.5">
          <div className="flex items-center justify-between text-[10px] text-amber-200/65">
            <span>Kişisel Ses Düzeyi</span>
            <span className="font-mono-num">
              {localMuted ? 'Sessiz' : `%${Math.round(volume * 100)}`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={localMuted ? 0 : Math.round(volume * 100)}
            onChange={(e) => {
              const next = Number(e.target.value) / 100;
              if (localMuted && next > 0) onToggleLocalMute();
              onSetVolume(next);
            }}
            className="w-full accent-amber-500 h-1.5 bg-[#2d1c12] rounded-lg cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}
