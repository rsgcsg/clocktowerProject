import { Check, Copy, Users } from "lucide-react";
import type { PlayerGameView, PublicPlayerView, StorytellerGameView } from "@clocktower/shared";
import type { ActivitySessionResponse } from "../api";
import type { DiscordActivityIdentity, DiscordSdkDiagnostics } from "../discord";
import { flag, formatPhase } from "./view-helpers";

export function RoomHeader({
  session,
  view,
  identity,
  diagnostics,
  showDiagnostics,
  onCopyRoomCode,
  onRefresh
}: {
  session: ActivitySessionResponse;
  view?: StorytellerGameView | PlayerGameView;
  identity?: DiscordActivityIdentity;
  diagnostics: DiscordSdkDiagnostics;
  showDiagnostics: boolean;
  onCopyRoomCode: () => void;
  onRefresh: () => void;
}) {
  const roleLabel = session.isOwner ? "房主" : session.isStoryteller ? "说书人" : "玩家";

  return (
    <section className="room-header panel" aria-label="Room status">
      <div className="room-code-block">
        <span className="eyebrow">房间码</span>
        <strong>{session.roomCode}</strong>
        <button type="button" title="复制房间码" onClick={onCopyRoomCode}>
          <Copy size={17} />
        </button>
      </div>
      <div className="room-status-grid">
        <span>{session.script?.name ?? view?.scriptId ?? "未选剧本"}</span>
        <span>你是：{roleLabel}</span>
        <span>{formatPhase(view?.phase, view?.dayNumber, view?.nightNumber)}</span>
        <span>{identity?.user?.displayName ?? "Unknown"}</span>
      </div>
      <button type="button" title="刷新房间" onClick={onRefresh}>
        <Check size={17} />
        <span>刷新</span>
      </button>
      {showDiagnostics ? (
        <div className="diagnostics compact" aria-label="Discord diagnostics">
          <span>client:{flag(diagnostics.hasClientId)}</span>
          <span>frame:{flag(diagnostics.hasFrameId)}</span>
          <span>instance:{flag(diagnostics.hasInstanceId)}</span>
          <span>platform:{flag(diagnostics.hasPlatform)}</span>
          {diagnostics.errorMessage ? <span>err:{diagnostics.errorMessage}</span> : null}
        </div>
      ) : null}
    </section>
  );
}

export function PlayerList({
  players,
  targetPlayerCount,
  ownerId,
  storytellerIds = []
}: {
  players: Array<PublicPlayerView & { discordUserId?: string }>;
  targetPlayerCount?: number;
  ownerId?: string;
  storytellerIds?: string[];
}) {
  return (
    <aside className="panel player-list" aria-label="Players">
      <div className="panel-title">
        <Users size={18} />
        <h2>玩家 {targetPlayerCount ? `${players.length}/${targetPlayerCount}` : players.length}</h2>
      </div>
      <div className="seat-grid">
        {players.length === 0 ? <div className="empty-line">等待玩家加入。</div> : null}
        {players.map((player) => {
          const isOwner = player.isOwner || (player.discordUserId ? ownerId === player.discordUserId : false);
          const isStoryteller =
            player.isStoryteller || (player.discordUserId ? storytellerIds.includes(player.discordUserId) : false);
          return (
            <div className="seat-row" key={player.id}>
              <span className="seat-number">{player.seat}</span>
              <span className="player-name">{player.displayName}</span>
              <span className="player-badges">
                {isOwner ? <span className="status owner">房主</span> : null}
                {isStoryteller ? <span className="status storyteller">说书人</span> : null}
                <span className={player.alive ? "status alive" : "status dead"}>{player.alive ? "存活" : "死亡"}</span>
              </span>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
