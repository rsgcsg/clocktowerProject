import { BookOpen, Check, Eye, Moon, Pause, Play, Shield, Skull, Sun, Vote } from "lucide-react";
import type { GameState } from "@clocktower/shared";

const mockGame: GameState = {
  id: "game_mock",
  roomCode: "BELL-01",
  ownerId: "storyteller",
  storytellerIds: ["storyteller"],
  scriptId: "trouble-brewing",
  phase: "day",
  dayNumber: 1,
  nightNumber: 1,
  agentMode: "manual",
  players: [
    {
      id: "p1",
      discordUserId: "d1",
      displayName: "River",
      seat: 1,
      alive: true,
      roleId: "tb_washerwoman",
      team: "townsfolk",
      alignment: "good",
      deadVoteAvailable: true
    },
    {
      id: "p2",
      discordUserId: "d2",
      displayName: "Mira",
      seat: 2,
      alive: true,
      roleId: "tb_imp",
      team: "demon",
      alignment: "evil",
      deadVoteAvailable: true
    },
    {
      id: "p3",
      discordUserId: "d3",
      displayName: "Jules",
      seat: 3,
      alive: false,
      roleId: "tb_saint",
      team: "outsider",
      alignment: "good",
      deadVoteAvailable: true
    }
  ],
  nominations: [],
  privateInfo: [{ id: "i1", recipientPlayerId: "p1", message: "Seat 2 registered as suspicious.", createdAt: "2026-01-01T00:00:00.000Z" }],
  eventIds: []
};

export function App() {
  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Room {mockGame.roomCode}</p>
          <h1>Storyteller OS</h1>
        </div>
        <div className="phase-strip" aria-label="Current phase">
          <Sun size={18} />
          <span>Day {mockGame.dayNumber}</span>
        </div>
      </header>

      <section className="workspace">
        <aside className="panel player-list" aria-label="Players">
          <div className="panel-title">
            <Shield size={18} />
            <h2>Players</h2>
          </div>
          <div className="seat-grid">
            {mockGame.players.map((player) => (
              <div className="seat-row" key={player.id}>
                <span className="seat-number">{player.seat}</span>
                <span className="player-name">{player.displayName}</span>
                <span className={player.alive ? "status alive" : "status dead"}>{player.alive ? "Alive" : "Dead"}</span>
              </div>
            ))}
          </div>
        </aside>

        <section className="panel grimoire" aria-label="Grimoire">
          <div className="panel-title">
            <BookOpen size={18} />
            <h2>Grimoire</h2>
          </div>
          <div className="token-grid">
            {mockGame.players.map((player) => (
              <button className="token" key={player.id} type="button" title={`${player.displayName}: ${player.roleId}`}>
                <span className="token-seat">{player.seat}</span>
                <span className="token-name">{player.displayName}</span>
                <span className="token-role">{player.roleId ?? "unassigned"}</span>
              </button>
            ))}
          </div>
        </section>

        <aside className="side-stack">
          <section className="panel controls" aria-label="Phase controls">
            <div className="panel-title">
              <Moon size={18} />
              <h2>Flow</h2>
            </div>
            <div className="button-grid">
              <button type="button" title="Advance phase">
                <Play size={17} />
                <span>Advance</span>
              </button>
              <button type="button" title="Open vote">
                <Vote size={17} />
                <span>Vote</span>
              </button>
              <button type="button" title="Execute player">
                <Skull size={17} />
                <span>Execute</span>
              </button>
              <button type="button" title="Check victory">
                <Check size={17} />
                <span>Victory</span>
              </button>
            </div>
          </section>

          <section className="panel" aria-label="Private info">
            <div className="panel-title">
              <Eye size={18} />
              <h2>Private</h2>
            </div>
            <div className="info-line">River: Seat 2 registered as suspicious.</div>
          </section>

          <section className="panel agent" aria-label="AI agent">
            <div className="panel-title">
              <Pause size={18} />
              <h2>AI Agent</h2>
            </div>
            <div className="agent-row">
              <span>{mockGame.agentMode}</span>
              <button type="button" title="Pause AI agent">
                <Pause size={16} />
              </button>
            </div>
          </section>
        </aside>
      </section>
    </main>
  );
}
