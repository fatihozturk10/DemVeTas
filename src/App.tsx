/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCafeSocket } from './hooks/useCafeSocket';
import { TitleScreen } from './components/TitleScreen';
import { CafeWorld } from './components/CafeWorld';
import { TableModal } from './components/TableModal';

export default function App() {
  const {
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
  } = useCafeSocket();

  const inRoom = Boolean(state.roomCode && state.playerId);
  const localPlayer = state.playerId ? state.players[state.playerId] : null;
  const activeTable =
    localPlayer?.seatedTableId && state.tables[localPlayer.seatedTableId]
      ? state.tables[localPlayer.seatedTableId]
      : null;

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
            localPlayerId={state.playerId}
            players={state.players}
            tables={state.tables}
            onMove={sendMove}
            onSitAtTable={sitAtTable}
            onOrderDrink={sendDrink}
            onSendChat={sendChat}
            onLeaveRoom={leaveRoom}
          />

          {activeTable && (
            <TableModal
              roomCode={state.roomCode}
              table={activeTable}
              localPlayer={localPlayer}
              players={state.players}
              onLeaveTable={leaveTable}
              onToggleReady={toggleReady}
              onStartPractice={startPractice}
              onTableAction={sendTableAction}
              onUpdateOptions={updateTableOptions}
              onRematch={sendRematch}
              onReturnToLobby={returnToTableLobby}
              onSendChat={sendChat}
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
