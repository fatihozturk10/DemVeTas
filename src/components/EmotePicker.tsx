import { useEffect, useState } from 'react';
import { CAFE_EMOTES, type CafeEmoteId, type CafePlayer } from '../shared/types';
import { sound } from '../game/sound';

export interface EmoteEvent {
  id: string;
  playerId: string;
  emoteId: CafeEmoteId;
  at: number;
}

interface EmotePickerProps {
  onSelect: (emoteId: CafeEmoteId) => void;
}

export function EmotePicker({ onSelect }: EmotePickerProps) {
  return (
    <div className="w-64 sm:w-72 p-2.5 rounded-2xl bg-[#1c120c]/98 border border-amber-300/25 shadow-2xl">
      <div className="text-[11px] font-semibold text-amber-200/75 px-1 pb-2">
        Canlı Tepki Gönder
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {CAFE_EMOTES.map((em) => (
          <button
            key={em.id}
            type="button"
            title={em.label}
            onClick={() => {
              sound.playEmotePop();
              onSelect(em.id);
            }}
            className="flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-xl bg-[#2a1a10] hover:bg-amber-600/30 border border-amber-200/12 hover:border-amber-300/45 transition-transform active:scale-90"
          >
            <span className="text-xl leading-none">{em.emoji}</span>
            <span className="text-[9px] text-amber-200/70 truncate max-w-full">
              {em.label.split(' ')[0]}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Floating non-blocking animated Emote Burst overlay shown inside TableModal
 * whenever a seated player or spectator at the table fires an emote.
 */
export function TableEmoteOverlay({
  emotes,
  players,
  participantIds,
}: {
  emotes: EmoteEvent[];
  players: Record<string, CafePlayer>;
  participantIds: Set<string>;
}) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (emotes.length === 0) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [emotes.length]);

  const active = emotes.filter(
    (e) => participantIds.has(e.playerId) && now - e.at < 2600
  );

  if (active.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-6 right-5 z-50 flex flex-col items-end gap-2">
      {active.slice(-4).map((ev) => {
        const def = CAFE_EMOTES.find((c) => c.id === ev.emoteId);
        if (!def) return null;
        const senderName = players[ev.playerId]?.name ?? 'Oyuncu';
        return (
          <div
            key={ev.id}
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#24160e]/95 border border-amber-300/35 shadow-2xl animate-[emoteFloat_2.5s_ease-out_forwards]"
          >
            <span className="text-2xl leading-none">{def.emoji}</span>
            <div className="text-left leading-tight">
              <div className="text-xs font-bold text-amber-300">{senderName}</div>
              <div className="text-[10px] text-amber-100/75">{def.label}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
