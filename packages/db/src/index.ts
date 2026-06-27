import { Prisma, PrismaClient } from "@prisma/client";
import type { AuditLogEntry, DomainEvent, GameState } from "@clocktower/shared";

export interface DatabaseHealth {
  ok: boolean;
  provider: "postgresql";
}

export function getDatabaseHealthPlaceholder(): DatabaseHealth {
  return {
    ok: true,
    provider: "postgresql"
  };
}

export class PrismaGameStore {
  constructor(private readonly prisma: PrismaClient = getDefaultPrismaClient()) {}

  async getGame(gameId: string): Promise<GameState | undefined> {
    const row = await this.prisma.game.findUnique({
      where: { id: gameId },
      select: { snapshot: true }
    });
    return row ? decodeGameState(row.snapshot) : undefined;
  }

  async getGameByRoomCode(roomCode: string): Promise<GameState | undefined> {
    const row = await this.prisma.game.findUnique({
      where: { roomCode: roomCode.trim().toUpperCase() },
      select: { snapshot: true }
    });
    return row ? decodeGameState(row.snapshot) : undefined;
  }

  async saveGame(state: GameState, events: DomainEvent[], audit: AuditLogEntry): Promise<void> {
    const eventIds = events.map((event) => event.id);
    const snapshot: GameState = {
      ...state,
      eventIds: [...state.eventIds, ...eventIds]
    };
    const auditGameId = audit.gameId ?? state.id;

    await this.prisma.$transaction([
      this.prisma.game.upsert({
        where: { id: state.id },
        create: toGameCreate(snapshot),
        update: toGameUpdate(snapshot)
      }),
      ...(events.length
        ? [
            this.prisma.domainEvent.createMany({
              data: events.map(toDomainEventCreate),
              skipDuplicates: true
            })
          ]
        : []),
      this.prisma.auditLog.create({
        data: {
          id: audit.id,
          gameId: auditGameId,
          requestId: audit.requestId,
          actionType: audit.actionType,
          actorType: audit.actor.type,
          actorId: audit.actor.id,
          accepted: audit.accepted,
          eventIds: audit.eventIds,
          reason: audit.reason,
          createdAt: new Date(audit.createdAt)
        }
      })
    ]);
  }

  async saveAudit(audit: AuditLogEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        id: audit.id,
        gameId: audit.gameId ? await this.resolveExistingGameId(audit.gameId) : undefined,
        requestId: audit.requestId,
        actionType: audit.actionType,
        actorType: audit.actor.type,
        actorId: audit.actor.id,
        accepted: audit.accepted,
        eventIds: audit.eventIds,
        reason: audit.reason,
        createdAt: new Date(audit.createdAt)
      }
    });
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }

  private async resolveExistingGameId(gameId: string): Promise<string | undefined> {
    const row = await this.prisma.game.findUnique({
      where: { id: gameId },
      select: { id: true }
    });
    return row?.id;
  }
}

let defaultPrismaClient: PrismaClient | undefined;

export function getDefaultPrismaClient(): PrismaClient {
  defaultPrismaClient ??= new PrismaClient();
  return defaultPrismaClient;
}

function decodeGameState(value: Prisma.JsonValue): GameState {
  return value as unknown as GameState;
}

function toGameCreate(state: GameState): Prisma.GameCreateInput {
  return {
    id: state.id,
    roomCode: state.roomCode.trim().toUpperCase(),
    ownerId: state.ownerId,
    storytellerIds: state.storytellerIds,
    scriptId: state.scriptId,
    phase: state.phase,
    dayNumber: state.dayNumber,
    nightNumber: state.nightNumber,
    winner: state.winner,
    agentMode: state.agentMode,
    snapshot: state as unknown as Prisma.InputJsonValue
  };
}

function toGameUpdate(state: GameState): Prisma.GameUpdateInput {
  return {
    roomCode: state.roomCode.trim().toUpperCase(),
    ownerId: state.ownerId,
    storytellerIds: state.storytellerIds,
    scriptId: state.scriptId,
    phase: state.phase,
    dayNumber: state.dayNumber,
    nightNumber: state.nightNumber,
    winner: state.winner,
    agentMode: state.agentMode,
    snapshot: state as unknown as Prisma.InputJsonValue
  };
}

function toDomainEventCreate(event: DomainEvent): Prisma.DomainEventCreateManyInput {
  return {
    id: event.id,
    gameId: event.gameId,
    type: event.type,
    actorType: event.actor.type,
    actorId: event.actor.id,
    payload: event.payload as Prisma.InputJsonValue,
    createdAt: new Date(event.createdAt)
  };
}
