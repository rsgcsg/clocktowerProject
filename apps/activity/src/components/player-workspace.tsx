import { Check, Eye, Moon, Pause, Send, Vote } from "lucide-react";
import type { PlayerGameView, RoleDefinition } from "@clocktower/shared";
import { findLastItem, publicPlayerName, roleLabel } from "./view-helpers";

export function PlayerWorkspace({
  view,
  rolesById,
  selectedTargetId,
  selectedNomineeId,
  onSelectedTargetIdChange,
  onSelectedNomineeIdChange,
  onSubmitNightAction,
  onStartNomination,
  onCastVote
}: {
  view?: PlayerGameView;
  rolesById: Map<string, RoleDefinition>;
  selectedTargetId: string;
  selectedNomineeId: string;
  onSelectedTargetIdChange: (playerId: string) => void;
  onSelectedNomineeIdChange: (playerId: string) => void;
  onSubmitNightAction: () => void;
  onStartNomination: (nomineeId: string) => void;
  onCastVote: (vote: boolean) => void;
}) {
  const role = view?.self?.roleId ? rolesById.get(view.self.roleId) : undefined;
  const nightRequest = findLastItem(view?.nightActionRequests ?? [], (request) => request.status === "requested");
  const openNomination = findLastItem(view?.nominations ?? [], (nomination) => !nomination.closed);
  const nomineeOptions = (view?.players ?? []).filter((player) => player.id !== view?.self?.id && player.alive);
  const nomineeId = selectedNomineeId || nomineeOptions[0]?.id || "";
  const canVoteYes = Boolean(openNomination && view?.self && (view.self.alive || view.self.deadVoteAvailable));

  return (
    <>
      <section className="panel grimoire" aria-label="Player role">
        <div className="panel-title">
          <Eye size={18} />
          <h2>你的信息</h2>
        </div>
        <div className="self-role">
          <span><strong>角色</strong>{roleLabel(role, view?.self?.roleId)}</span>
          <span><strong>类型</strong>{view?.self?.team ?? "等待分配"}</span>
          <span><strong>阵营</strong>{view?.self?.alignment ?? "等待分配"}</span>
          <span><strong>状态</strong>{view?.self?.alive ? "存活" : view?.self?.deadVoteAvailable ? "死亡，可投一次" : "死亡，死票已用"}</span>
        </div>
        <div className="private-stack">
          <h2>私密信息</h2>
          {view?.privateInfo.length ? view.privateInfo.map((info) => <div className="info-line" key={info.id}>{info.message}</div>) : <div className="empty-line">暂无私密信息。</div>}
          <h2>公开信息</h2>
          {view?.announcements.length ? (
            view.announcements.map((announcement) => <div className="info-line" key={announcement.id}>{announcement.message}</div>)
          ) : (
            <div className="empty-line">暂无公开信息。</div>
          )}
        </div>
      </section>

      <aside className="side-stack">
        <section className="panel controls" aria-label="Player night action">
          <div className="panel-title">
            <Moon size={18} />
            <h2>当前操作</h2>
          </div>
          {nightRequest ? (
            <div className="control-stack">
              <div className="info-line">{nightRequest.prompt ?? "请选择目标。"}</div>
              <select value={selectedTargetId} onChange={(event) => onSelectedTargetIdChange(event.target.value)}>
                <option value="">无目标</option>
                {view?.players.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.seat}. {player.displayName}
                  </option>
                ))}
              </select>
              <button type="button" onClick={onSubmitNightAction}>
                <Send size={17} />
                <span>提交</span>
              </button>
            </div>
          ) : (
            <div className="empty-line">现在没有需要你处理的夜晚行动。</div>
          )}
        </section>

        <section className="panel controls" aria-label="Player nomination">
          <div className="panel-title">
            <Vote size={18} />
            <h2>提名投票</h2>
          </div>
          <div className="control-stack">
            <label>
              被提名
              <select value={nomineeId} onChange={(event) => onSelectedNomineeIdChange(event.target.value)}>
                {nomineeOptions.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.seat}. {player.displayName}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" disabled={!view?.self?.alive || !nomineeId || !["day", "nomination"].includes(view?.phase ?? "setup")} onClick={() => onStartNomination(nomineeId)}>
              <Vote size={17} />
              <span>提名</span>
            </button>
            {openNomination ? (
              <div className="info-line">
                {publicPlayerName(view, openNomination.nominatorPlayerId)} 提名 {publicPlayerName(view, openNomination.nomineePlayerId)}
              </div>
            ) : (
              <div className="empty-line">当前没有开放投票。</div>
            )}
            <div className="button-grid">
              <button type="button" disabled={!canVoteYes} onClick={() => onCastVote(true)}>
                <Check size={17} />
                <span>赞成</span>
              </button>
              <button type="button" disabled={!openNomination || !view?.self} onClick={() => onCastVote(false)}>
                <Pause size={17} />
                <span>反对</span>
              </button>
            </div>
          </div>
        </section>
      </aside>
    </>
  );
}
