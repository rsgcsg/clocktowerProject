import { Shield } from "lucide-react";
import { Lobby } from "./components/lobby";
import { PlayerWorkspace } from "./components/player-workspace";
import { PlayerList, RoomHeader } from "./components/room-header";
import { StorytellerWorkspace } from "./components/storyteller-workspace";
import { formatDiscordStatus, formatPhase, phaseIcon } from "./components/view-helpers";
import { useActivityController } from "./use-activity-controller";

export function App() {
  const {
    discordStatus,
    diagnostics,
    identity,
    bootstrap,
    session,
    error,
    busy,
    selectedScriptId,
    targetPlayerCount,
    joinCode,
    selectedTargetId,
    manualRoleAssignments,
    selectedNomineeId,
    privateMessage,
    announcementMessage,
    debugToolsEnabled,
    scripts,
    rolesById,
    view,
    storytellerView,
    playerView,
    visiblePlayers,
    selectedPlayer,
    selectedNominator,
    selectedNominee,
    selectedVoter,
    latestOpenNomination,
    latestExecutableNomination,
    canUseStorytellerControls,
    setSelectedScriptId,
    setTargetPlayerCount,
    setJoinCode,
    setSelectedPlayerId,
    setSelectedNominatorId,
    setSelectedNomineeId,
    setSelectedVoterId,
    setSelectedTargetId,
    setManualRoleAssignment,
    setPrivateMessage,
    setAnnouncementMessage,
    createSelectedRoom,
    joinSelectedRoom,
    refreshSession,
    addMockPlayer,
    assignRoles,
    saveManualRoles,
    advanceFlow,
    requestSelectedNightAction,
    addSelectedStoryteller,
    sendInfo,
    publish,
    startSelectedNomination,
    castSelectedVote,
    submitOwnNightAction,
    startOwnNomination,
    castOwnVote,
    copyRoomCode,
    resumeAgent,
    confirmAiProposal,
    createNewRoom,
    runAction
  } = useActivityController();

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Room {session?.roomCode ?? bootstrap?.activeRoomCode ?? "Lobby"}</p>
          <h1>Storyteller OS</h1>
        </div>
        <div className="topbar-actions">
          <div className={`sdk-status ${discordStatus}`} aria-label="Discord SDK status">
            <Shield size={16} />
            <span>{formatDiscordStatus(discordStatus)}</span>
          </div>
          <div className="phase-strip" aria-label="Current phase">
            {phaseIcon(view?.phase)}
            <span>{formatPhase(view?.phase, view?.dayNumber, view?.nightNumber)}</span>
          </div>
        </div>
      </header>

      {error ? <div className="notice error">{error}</div> : null}
      {busy ? <div className="notice">{busy}</div> : null}
      {view?.winner ? <div className="notice victory">{view.winner === "good" ? "好人阵营胜利" : "邪恶阵营胜利"}</div> : null}

      {!session ? (
        <Lobby
          identity={identity}
          bootstrap={bootstrap}
          scripts={scripts}
          selectedScriptId={selectedScriptId}
          targetPlayerCount={targetPlayerCount}
          joinCode={joinCode}
          busy={Boolean(busy)}
          onSelectedScriptIdChange={setSelectedScriptId}
          onTargetPlayerCountChange={setTargetPlayerCount}
          onJoinCodeChange={setJoinCode}
          onCreateRoom={createSelectedRoom}
          onJoinRoom={joinSelectedRoom}
        />
      ) : (
        <section className="room-workspace">
          <RoomHeader
            session={session}
            view={view}
            identity={identity}
            diagnostics={diagnostics}
            showDiagnostics={debugToolsEnabled}
            onCopyRoomCode={copyRoomCode}
            onRefresh={refreshSession}
          />

          <section className="workspace">
            <PlayerList
              players={visiblePlayers}
              targetPlayerCount={session.targetPlayerCount}
              ownerId={storytellerView?.ownerId}
              storytellerIds={storytellerView?.storytellerIds}
            />

            {session.mode === "storyteller" && storytellerView ? (
              <StorytellerWorkspace
                view={storytellerView}
                rolesById={rolesById}
                selectedPlayer={selectedPlayer}
                selectedNominator={selectedNominator}
                selectedNominee={selectedNominee}
                selectedVoter={selectedVoter}
                manualRoleAssignments={manualRoleAssignments}
                privateMessage={privateMessage}
                announcementMessage={announcementMessage}
                latestOpenNominationId={latestOpenNomination?.id}
                latestExecutableNomineeId={latestExecutableNomination?.nomineePlayerId}
                canUseControls={canUseStorytellerControls}
                canManageStorytellers={session.isOwner}
                debugToolsEnabled={debugToolsEnabled}
                onSelectedPlayerIdChange={setSelectedPlayerId}
                onSelectedNominatorIdChange={setSelectedNominatorId}
                onSelectedNomineeIdChange={setSelectedNomineeId}
                onSelectedVoterIdChange={setSelectedVoterId}
                onManualRoleAssignmentChange={setManualRoleAssignment}
                onPrivateMessageChange={setPrivateMessage}
                onAnnouncementMessageChange={setAnnouncementMessage}
                onAssignRoles={assignRoles}
                onSaveManualRoles={saveManualRoles}
                onAdvanceFlow={advanceFlow}
                onRequestNightAction={requestSelectedNightAction}
                onAddStoryteller={addSelectedStoryteller}
                onSendInfo={sendInfo}
                onPublish={publish}
                onStartNomination={startSelectedNomination}
                onCastVote={castSelectedVote}
                onCloseVote={() => runAction("关闭投票", "closeVote", { nominationId: latestOpenNomination?.id })}
                onExecute={() => runAction("处决玩家", "executePlayer", { playerId: latestExecutableNomination?.nomineePlayerId })}
                onWake={() => runAction("唤醒角色", "wakeCharacter", { roleId: selectedPlayer?.roleId })}
                onKill={() => runAction("标记死亡", "killPlayer", { playerId: selectedPlayer?.id, reason: "Storyteller ruling" })}
                onRevive={() => runAction("标记复活", "revivePlayer", { playerId: selectedPlayer?.id, reason: "Storyteller ruling" })}
                onCheckVictory={() => runAction("检查胜负", "checkVictory", {})}
                onPauseAgent={() => runAction("暂停 AI", "pauseAgent", { reason: "Manual takeover" })}
                onResumeAgent={resumeAgent}
                onConfirmAiProposal={confirmAiProposal}
                onCreateNewRoom={createNewRoom}
                onAddMockPlayer={addMockPlayer}
              />
            ) : (
              <PlayerWorkspace
                view={playerView}
                rolesById={rolesById}
                selectedTargetId={selectedTargetId}
                selectedNomineeId={selectedNomineeId}
                onSelectedTargetIdChange={setSelectedTargetId}
                onSelectedNomineeIdChange={setSelectedNomineeId}
                onSubmitNightAction={submitOwnNightAction}
                onStartNomination={startOwnNomination}
                onCastVote={castOwnVote}
              />
            )}
          </section>
        </section>
      )}
    </main>
  );
}
