import { BookOpen, LogIn, Play, User } from "lucide-react";
import type { GamePhase } from "@clocktower/shared";
import type { ActivityBootstrapResponse, ScriptSummary } from "../api";
import { FALLBACK_SCRIPTS } from "../activity-constants";
import type { DiscordActivityIdentity } from "../discord";
import { formatPhase } from "./view-helpers";

export function Lobby({
  identity,
  bootstrap,
  scripts,
  selectedScriptId,
  targetPlayerCount,
  joinCode,
  busy,
  onSelectedScriptIdChange,
  onTargetPlayerCountChange,
  onJoinCodeChange,
  onCreateRoom,
  onJoinRoom
}: {
  identity?: DiscordActivityIdentity;
  bootstrap?: ActivityBootstrapResponse;
  scripts: ScriptSummary[];
  selectedScriptId: string;
  targetPlayerCount: number;
  joinCode: string;
  busy: boolean;
  onSelectedScriptIdChange: (scriptId: string) => void;
  onTargetPlayerCountChange: (count: number) => void;
  onJoinCodeChange: (code: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
}) {
  const selectedScript = scripts.find((script) => script.id === selectedScriptId) ?? scripts[0] ?? FALLBACK_SCRIPTS[0];
  const playerCounts = [];
  for (let count = selectedScript.minPlayers; count <= selectedScript.maxPlayers; count += 1) {
    playerCounts.push(count);
  }

  return (
    <section className="lobby-grid">
      <section className="panel room-card" aria-label="Create room">
        <div className="panel-title">
          <BookOpen size={18} />
          <h2>开房间</h2>
        </div>
        <div className="control-stack">
          <label>
            剧本
            <select value={selectedScriptId} onChange={(event) => onSelectedScriptIdChange(event.target.value)}>
              {scripts.map((script) => (
                <option key={script.id} value={script.id}>
                  {script.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            人数
            <select value={targetPlayerCount} onChange={(event) => onTargetPlayerCountChange(Number(event.target.value))}>
              {playerCounts.map((count) => (
                <option key={count} value={count}>
                  {count} 人
                </option>
              ))}
            </select>
          </label>
          <button type="button" disabled={busy || !identity?.user} onClick={onCreateRoom}>
            <Play size={17} />
            <span>创建</span>
          </button>
        </div>
      </section>

      <section className="panel room-card" aria-label="Join room">
        <div className="panel-title">
          <LogIn size={18} />
          <h2>进房间</h2>
        </div>
        <div className="control-stack">
          <label>
            房间码
            <input value={joinCode} onChange={(event) => onJoinCodeChange(event.target.value.toUpperCase())} placeholder="BELL-ABCD" />
          </label>
          <button type="button" disabled={busy || !identity?.user || !joinCode.trim()} onClick={onJoinRoom}>
            <LogIn size={17} />
            <span>加入</span>
          </button>
          {bootstrap?.room ? (
            <div className="info-line">
              {bootstrap.room.roomCode} · {bootstrap.room.playerCount}/{bootstrap.room.targetPlayerCount ?? "-"} ·{" "}
              {formatPhase(bootstrap.room.phase as GamePhase)}
            </div>
          ) : null}
        </div>
      </section>

      <section className="panel room-card" aria-label="Viewer identity">
        <div className="panel-title">
          <User size={18} />
          <h2>当前用户</h2>
        </div>
        <div className="info-list">
          <span>{identity?.user?.displayName ?? "登录中"}</span>
          <span>{identity?.authStatus ?? "checking"}</span>
        </div>
      </section>
    </section>
  );
}
