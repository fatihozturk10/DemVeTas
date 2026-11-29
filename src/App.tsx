/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { useCafeSocket } from './hooks/useCafeSocket';
import { TitleScreen } from './components/TitleScreen';
import { CafeWorld } from './components/CafeWorld';
import { TableModal } from './components/TableModal';
import { cafeMusic } from './game/cafeMusic';

function readStoredVolume(): number {
  try {
    const raw = window.localStorage.getItem('demtas_music_vol');
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
    }
  } catch {
    // ignore storage errors
  }
  return 0.45;
}

function readStoredMusicMuted(): boolean {
  try {
    return window.localStorage.getItem('demtas_music_muted') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const {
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
  } = useCafeSocket();

  const [musicVolume, setMusicVolumeState] = useState<number>(readStoredVolume);
  const [musicLocalMuted, setMusicLocalMutedState] = useState<boolean>(readStoredMusicMuted);

  const inRoom = Boolean(state.roomCode && state.playerId);
  const localPlayer = state.playerId ? state.players[state.playerId] : null;
  const activeTableId = localPlayer?.seatedTableId ?? localPlayer?.spectatingTableId ?? null;
  const activeTable =
    activeTableId && state.tables[activeTableId] ? state.tables[activeTableId] : null;
  const isSpectator = Boolean(
    activeTable &&
      localPlayer &&
      localPlayer.seatedTableId !== activeTable.tableId &&
      localPlayer.spectatingTableId === activeTable.tableId
  );

  const handleSetMusicVolume = (vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setMusicVolumeState(clamped);
    try {
      window.localStorage.setItem('demtas_music_vol', String(clamped));
    } catch {
      // ignore
    }
  };

  const handleToggleMusicLocalMute = () => {
    setMusicLocalMutedState((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('demtas_music_muted', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    cafeMusic.setVolume(musicVolume);
  }, [musicVolume]);

  useEffect(() => {
    cafeMusic.setLocalMuted(musicLocalMuted);
  }, [musicLocalMuted]);

  useEffect(() => {
    cafeMusic.sync(state.music.trackId, inRoom && state.music.playing);
  }, [inRoom, state.music.trackId, state.music.playing]);

  useEffect(() => {
    const unlock = () => cafeMusic.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      cafeMusic.stop();
    };
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#16100c] text-[#f5ece1]">
      {!inRoom || !localPlayer || !state.roomCode || !state.playerId ? (
        <TitleScreen
          connected={state.connected}
          error={state.error}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
        />
      ) : (
        <>
          <CafeWorld
            roomCode={state.roomCode}
            hostId={state.hostId}
            localPlayerId={state.playerId}
            players={state.players}
            tables={state.tables}
            music={state.music}
            musicVolume={musicVolume}
            musicLocalMuted={musicLocalMuted}
            onSetMusic={setRoomMusic}
            onSetMusicVolume={handleSetMusicVolume}
            onToggleMusicLocalMute={handleToggleMusicLocalMute}
            onSendEmote={sendEmote}
            dancerTips={state.dancerTips}
            tipEvents={state.tipEvents}
            onTipDancer={tipDancer}
            cat={state.cat}
            catPetEvents={state.catPetEvents}
            onPetCat={petCat}
            halayIds={state.halayIds}
            onToggleHalay={toggleHalay}
            onLeaveHalay={leaveHalay}
            secretRoomUnlocked={state.secretRoomUnlocked}
            secretRoomPassword={state.secretRoomPassword}
            secretRoomFeedback={state.secretRoomFeedback}
            lastSlotResult={state.lastSlotResult}
            slotLeaderboard={state.slotLeaderboard}
            onUnlockSecretRoom={unlockSecretRoom}
            onSetSecretRoomPassword={setSecretRoomPassword}
            onSpinSlot={spinSlotMachine}
            onRefillChips={refillChips}
            onBuyShopItem={buyShopItem}
            onEquipShopItem={equipShopItem}
            onMove={sendMove}
            onSitAtTable={sitAtTable}
            onSpectateTable={spectateTable}
            onOrderDrink={sendDrink}
            onSendChat={sendChat}
            onKickPlayer={kickPlayer}
            onLeaveRoom={leaveRoom}
          />

          {activeTable && (
            <TableModal
              roomCode={state.roomCode}
              table={activeTable}
              localPlayer={localPlayer}
              players={state.players}
              isSpectator={isSpectator}
              music={state.music}
              musicVolume={musicVolume}
              musicLocalMuted={musicLocalMuted}
              recentEmotes={state.recentEmotes}
              onSetMusic={setRoomMusic}
              onSetMusicVolume={handleSetMusicVolume}
              onToggleMusicLocalMute={handleToggleMusicLocalMute}
              onSendEmote={sendEmote}
              onLeaveTable={leaveTable}
              onStopSpectating={stopSpectating}
              onSitAtTable={sitAtTable}
              onToggleReady={toggleReady}
              onStartPractice={startPractice}
              onTableAction={sendTableAction}
              onUpdateOptions={updateTableOptions}
              onSwitchSeat={switchTableSeat}
              onRematch={sendRematch}
              onReturnToLobby={returnToTableLobby}
              onSendChat={sendChat}
              onRefillChips={refillChips}
              onSubscribeRealtimeTick={subscribeRealtimeTick}
            />
          )}
        </>
      )}

      {/* Subtle Toast Banner */}
      {state.toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#24160e] border border-amber-300/30 text-xs sm:text-sm font-medium text-amber-100 shadow-2xl whitespace-nowrap">
          {state.toast}
        </div>
      )}
    </main>
  );
}
