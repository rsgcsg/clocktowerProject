import type { AuditLogEntry, DomainEvent, GameState } from "@clocktower/shared";

export interface GameStore {
  getGame(gameId: string): Promise<GameState | undefined>;
  getGameByRoomCode(roomCode: string): Promise<GameState | undefined>;
  saveGame(state: GameState, events: DomainEvent[], audit: AuditLogEntry): Promise<void>;
  saveAudit(audit: AuditLogEntry): Promise<void>;
}

export class InMemoryGameStore implements GameStore {
  private readonly games = new Map<string, GameState>();
  private readonly events: DomainEvent[] = [];
  private readonly audits: AuditLogEntry[] = [];

  async getGame(gameId: string): Promise<GameState | undefined> {
    return this.games.get(gameId);
  }

  async getGameByRoomCode(roomCode: string): Promise<GameState | undefined> {
    const normalized = roomCode.trim().toUpperCase();
    return [...this.games.values()].find((game) => game.roomCode.toUpperCase() === normalized);
  }

  async saveGame(state: GameState, events: DomainEvent[], audit: AuditLogEntry): Promise<void> {
    this.games.set(state.id, { ...state, eventIds: [...state.eventIds, ...events.map((event) => event.id)] });
    this.events.push(...events);
    this.audits.push(audit);
  }

  async saveAudit(audit: AuditLogEntry): Promise<void> {
    this.audits.push(audit);
  }

  getAuditLog(): AuditLogEntry[] {
    return [...this.audits];
  }
}
