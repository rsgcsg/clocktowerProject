import { BookOpen, Brain, Check, Eye, Moon, Pause, Play, RotateCcw, Send, Shield, Shuffle, Skull, Sun, Users, Vote } from "lucide-react";
import type { GamePhase, RoleDefinition, StorytellerGameView } from "@clocktower/shared";
import {
  allPlayersHaveRoles,
  isNightPhase,
  roleLabel,
  storytellerPlayerName
} from "./view-helpers";

export function StorytellerWorkspace(props: {
  view: StorytellerGameView;
  rolesById: Map<string, RoleDefinition>;
  selectedPlayer?: StorytellerGameView["players"][number];
  selectedNominator?: StorytellerGameView["players"][number];
  selectedNominee?: StorytellerGameView["players"][number];
  selectedVoter?: StorytellerGameView["players"][number];
  manualRoleAssignments: Record<string, string>;
  privateMessage: string;
  announcementMessage: string;
  latestOpenNominationId?: string;
  latestExecutableNomineeId?: string;
  canUseControls: boolean;
  canManageStorytellers: boolean;
  debugToolsEnabled: boolean;
  onSelectedPlayerIdChange: (playerId: string) => void;
  onSelectedNominatorIdChange: (playerId: string) => void;
  onSelectedNomineeIdChange: (playerId: string) => void;
  onSelectedVoterIdChange: (playerId: string) => void;
  onManualRoleAssignmentChange: (playerId: string, roleId: string) => void;
  onPrivateMessageChange: (message: string) => void;
  onAnnouncementMessageChange: (message: string) => void;
  onAssignRoles: () => void;
  onSaveManualRoles: () => void;
  onAdvanceFlow: () => void;
  onRequestNightAction: () => void;
  onAddStoryteller: () => void;
  onSendInfo: () => void;
  onPublish: () => void;
  onStartNomination: () => void;
  onCastVote: (vote: boolean) => void;
  onCloseVote: () => void;
  onExecute: () => void;
  onWake: () => void;
  onKill: () => void;
  onRevive: () => void;
  onCheckVictory: () => void;
  onPauseAgent: () => void;
  onResumeAgent: () => void;
  onConfirmAiProposal: () => void;
  onCreateNewRoom: () => void;
  onAddMockPlayer: () => void;
}) {
  const roomFull = props.view.targetPlayerCount ? props.view.players.length === props.view.targetPlayerCount : props.view.players.length > 0;
  const rolesAssigned = allPlayersHaveRoles(props.view);
  const setupPhase = props.view.phase === "setup";

  return (
    <>
      <section className="panel grimoire" aria-label="Grimoire">
        <div className="panel-title">
          <BookOpen size={18} />
          <h2>{setupPhase ? "开局" : "魔典"}</h2>
        </div>
        {setupPhase ? (
          <div className="setup-stack">
            <div className="setup-metric">
              <span>玩家</span>
              <strong>{props.view.players.length}/{props.view.targetPlayerCount ?? "-"}</strong>
            </div>
            <div className="setup-metric">
              <span>剧本</span>
              <strong>{props.view.scriptId ?? "未选择"}</strong>
            </div>
            <div className="button-grid">
              <button type="button" disabled={!props.canUseControls || !roomFull} onClick={props.onAssignRoles}>
                <Shuffle size={17} />
                <span>自动分配</span>
              </button>
              <button type="button" disabled={!props.canUseControls || !roomFull} onClick={props.onSaveManualRoles}>
                <Check size={17} />
                <span>保存手动角色</span>
              </button>
              <button type="button" disabled={!props.canUseControls || !rolesAssigned} onClick={props.onAdvanceFlow}>
                <Play size={17} />
                <span>开始游戏</span>
              </button>
            </div>
            <div className="empty-line">流程：玩家满员，分配角色，指定说书人，开始游戏。</div>
            {props.debugToolsEnabled ? (
              <button type="button" disabled={!props.canUseControls || !setupPhase || Boolean(props.view.targetPlayerCount && props.view.players.length >= props.view.targetPlayerCount)} onClick={props.onAddMockPlayer}>
                <Users size={17} />
                <span>添加测试玩家</span>
              </button>
            ) : null}
            <ManualRoleAssignments
              players={props.view.players}
              roles={[...props.rolesById.values()]}
              assignments={props.manualRoleAssignments}
              disabled={!props.canUseControls || !roomFull}
              onChange={props.onManualRoleAssignmentChange}
            />
            {props.canManageStorytellers ? (
              <section className="inline-section" aria-label="Host controls">
                <h2>房主</h2>
                <PlayerSelect label="指定说书人" players={props.view.players} value={props.selectedPlayer?.id ?? ""} onChange={props.onSelectedPlayerIdChange} />
                <button type="button" disabled={!props.canUseControls || !props.selectedPlayer} onClick={props.onAddStoryteller}>
                  <Brain size={17} />
                  <span>设为说书人</span>
                </button>
              </section>
            ) : null}
          </div>
        ) : null}
        <TokenGrid view={props.view} rolesById={props.rolesById} />
      </section>

      <aside className="side-stack">
        <section className="panel controls" aria-label="Phase controls">
          <div className="panel-title">
            <Sun size={18} />
            <h2>流程</h2>
          </div>
          <div className="button-grid">
            <button type="button" disabled={!props.canUseControls || props.view.phase === "setup" || props.view.phase === "ended"} onClick={props.onAdvanceFlow}>
              <Play size={17} />
              <span>下一阶段</span>
            </button>
            <button type="button" disabled={!props.canUseControls} onClick={props.onCheckVictory}>
              <Check size={17} />
              <span>胜负</span>
            </button>
            <button type="button" disabled={!props.canUseControls} onClick={props.onCreateNewRoom}>
              <RotateCcw size={17} />
              <span>新开一局</span>
            </button>
          </div>
        </section>

        <section className="panel controls" aria-label="Storyteller operations">
          <div className="panel-title">
            <Eye size={18} />
            <h2>夜晚与消息</h2>
          </div>
          <div className="control-stack">
            <PlayerSelect label="目标玩家" players={props.view.players} value={props.selectedPlayer?.id ?? ""} onChange={props.onSelectedPlayerIdChange} />
            <div className="button-grid">
              <button type="button" disabled={!props.canUseControls || !props.selectedPlayer?.roleId || !isNightPhase(props.view.phase)} onClick={props.onWake}>
                <Moon size={17} />
                <span>唤醒</span>
              </button>
              <button type="button" disabled={!props.canUseControls || !props.selectedPlayer?.roleId || !isNightPhase(props.view.phase)} onClick={props.onRequestNightAction}>
                <Vote size={17} />
                <span>请求行动</span>
              </button>
              <button type="button" disabled={!props.canUseControls || !props.selectedPlayer} onClick={props.onKill}>
                <Skull size={17} />
                <span>死亡</span>
              </button>
              <button type="button" disabled={!props.canUseControls || !props.selectedPlayer} onClick={props.onRevive}>
                <Shield size={17} />
                <span>复活</span>
              </button>
            </div>
            <label>
              私密信息
              <textarea value={props.privateMessage} onChange={(event) => props.onPrivateMessageChange(event.target.value)} />
            </label>
            <button type="button" disabled={!props.canUseControls || !props.selectedPlayer || !props.privateMessage.trim()} onClick={props.onSendInfo}>
              <Send size={17} />
              <span>发送私密信息</span>
            </button>
            <label>
              公开信息
              <textarea value={props.announcementMessage} onChange={(event) => props.onAnnouncementMessageChange(event.target.value)} />
            </label>
            <button type="button" disabled={!props.canUseControls || !props.announcementMessage.trim()} onClick={props.onPublish}>
              <Sun size={17} />
              <span>公开信息</span>
            </button>
          </div>
        </section>

        <section className="panel controls" aria-label="Nomination and vote controls">
          <div className="panel-title">
            <Vote size={18} />
            <h2>提名投票</h2>
          </div>
          <div className="control-stack">
            <PlayerSelect label="提名人" players={props.view.players} value={props.selectedNominator?.id ?? ""} onChange={props.onSelectedNominatorIdChange} />
            <PlayerSelect label="被提名" players={props.view.players} value={props.selectedNominee?.id ?? ""} onChange={props.onSelectedNomineeIdChange} />
            <button type="button" disabled={!props.canUseControls || !props.selectedNominator || !props.selectedNominee || !["day", "nomination"].includes(props.view.phase)} onClick={props.onStartNomination}>
              <Vote size={17} />
              <span>开始提名</span>
            </button>
            <PlayerSelect label="投票人" players={props.view.players} value={props.selectedVoter?.id ?? ""} onChange={props.onSelectedVoterIdChange} />
            <div className="button-grid">
              <button type="button" disabled={!props.canUseControls || !props.latestOpenNominationId || !props.selectedVoter} onClick={() => props.onCastVote(true)}>
                <Check size={17} />
                <span>赞成</span>
              </button>
              <button type="button" disabled={!props.canUseControls || !props.latestOpenNominationId || !props.selectedVoter} onClick={() => props.onCastVote(false)}>
                <Pause size={17} />
                <span>反对</span>
              </button>
              <button type="button" disabled={!props.canUseControls || !props.latestOpenNominationId} onClick={props.onCloseVote}>
                <Vote size={17} />
                <span>结票</span>
              </button>
              <button type="button" disabled={!props.canUseControls || !["day", "execution"].includes(props.view.phase) || !props.latestExecutableNomineeId} onClick={props.onExecute}>
                <Skull size={17} />
                <span>处决</span>
              </button>
            </div>
          </div>
        </section>

        <StoryState view={props.view} rolesById={props.rolesById} canUseControls={props.canUseControls} onConfirmAiProposal={props.onConfirmAiProposal} />
      </aside>
    </>
  );
}

function ManualRoleAssignments({
  players,
  roles,
  assignments,
  disabled,
  onChange
}: {
  players: StorytellerGameView["players"];
  roles: RoleDefinition[];
  assignments: Record<string, string>;
  disabled: boolean;
  onChange: (playerId: string, roleId: string) => void;
}) {
  if (!players.length) {
    return null;
  }

  return (
    <div className="manual-role-grid" aria-label="Manual role assignments">
      {players.map((player) => (
        <label key={player.id}>
          <span>{player.seat}. {player.displayName}</span>
          <select value={assignments[player.id] ?? ""} disabled={disabled} onChange={(event) => onChange(player.id, event.target.value)}>
            <option value="">选择角色</option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {roleLabel(role, role.id)}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

function TokenGrid({ view, rolesById }: { view: StorytellerGameView; rolesById: Map<string, RoleDefinition> }) {
  return (
    <div className="token-grid">
      {view.players.length === 0 ? <div className="empty-line">等待玩家加入。</div> : null}
      {view.players.map((player) => {
        const role = player.roleId ? rolesById.get(player.roleId) : undefined;
        return (
          <button className="token" key={player.id} type="button" title={`${player.displayName}: ${roleLabel(role, player.roleId)}`}>
            <span className="token-seat">{player.seat}</span>
            <span className="token-name">{player.displayName}</span>
            <span className="token-role">{roleLabel(role, player.roleId)}</span>
            <span className="token-team">{player.team ?? "未分配"}</span>
          </button>
        );
      })}
    </div>
  );
}

function StoryState({
  view,
  rolesById,
  canUseControls,
  onConfirmAiProposal
}: {
  view: StorytellerGameView;
  rolesById: Map<string, RoleDefinition>;
  canUseControls: boolean;
  onConfirmAiProposal: () => void;
}) {
  return (
    <section className="panel state-stack" aria-label="Game state">
      <div className="panel-title">
        <BookOpen size={18} />
        <h2>记录</h2>
      </div>
      <h2>夜晚顺序</h2>
      {view.abilityPrompts?.length ? (
        view.abilityPrompts.map((prompt) => (
          <div className="info-line" key={prompt.id}>
            {prompt.order}. {storytellerPlayerName(view, prompt.playerId)} · {roleLabel(rolesById.get(prompt.roleId), prompt.roleId)}
            <br />
            {prompt.summary}
            {prompt.suggestion ? (
              <>
                <br />
                {prompt.suggestion}
              </>
            ) : null}
          </div>
        ))
      ) : (
        <div className="empty-line">当前阶段没有夜晚顺序提示。</div>
      )}
      <h2>夜晚行动</h2>
      {view.nightActionRequests.length ? (
        view.nightActionRequests.map((request) => (
          <div className="info-line" key={request.id}>
            {storytellerPlayerName(view, request.playerId)} · {request.roleId} · {request.status}
            {request.targetPlayerIds.length ? ` -> ${request.targetPlayerIds.map((targetId) => storytellerPlayerName(view, targetId)).join(", ")}` : ""}
          </div>
        ))
      ) : (
        <div className="empty-line">暂无夜晚行动。</div>
      )}
      <h2>提名</h2>
      {view.nominations.length ? (
        view.nominations.map((nomination) => (
          <div className="info-line" key={nomination.id}>
            {storytellerPlayerName(view, nomination.nominatorPlayerId)} 提名 {storytellerPlayerName(view, nomination.nomineePlayerId)} ·{" "}
            {nomination.closed ? `${nomination.voteCount ?? 0}/${nomination.requiredVotes ?? 0}` : "进行中"}
            {nomination.executedPlayerId ? ` · 已处决 ${storytellerPlayerName(view, nomination.executedPlayerId)}` : ""}
          </div>
        ))
      ) : (
        <div className="empty-line">暂无提名。</div>
      )}
      <h2>公开信息</h2>
      {view.announcements.length ? (
        view.announcements.map((announcement) => <div className="info-line" key={announcement.id}>{announcement.message}</div>)
      ) : (
        <div className="empty-line">暂无公开信息。</div>
      )}
      <h2>AI</h2>
      <div className="info-line">当前：{view.agentMode}</div>
      {view.aiProposal ? (
        <div className="info-line">
          建议：{view.aiProposal.proposedAction.type} · 置信度 {Math.round(view.aiProposal.confidence * 100)}%
          <br />
          {view.aiProposal.rationale}
          <br />
          <button type="button" disabled={!canUseControls} onClick={onConfirmAiProposal}>
            <Brain size={17} />
            <span>确认 AI 建议</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}

function PlayerSelect({
  label,
  players,
  value,
  onChange
}: {
  label: string;
  players: StorytellerGameView["players"];
  value: string;
  onChange: (playerId: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {players.map((player) => (
          <option key={player.id} value={player.id}>
            {player.seat}. {player.displayName}
          </option>
        ))}
      </select>
    </label>
  );
}
