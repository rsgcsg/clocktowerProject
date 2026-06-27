import { createAiStorytellerAgent } from "@clocktower/ai-agent";
import { allScriptDefinitions, getRolesForScript, getScriptDefinition, troubleBrewingScript } from "@clocktower/content";
import { GameOrchestrator } from "@clocktower/orchestrator";
import {
  buildAbilityPromptsForState,
  buildAutomaticAbilitySuggestion,
  buildDefaultRoleAssignments,
  createAbilityRegistry,
  troubleBrewingAbilityPlugins
} from "@clocktower/rules-engine";
import { toAiGameView, toPlayerGameView, toStorytellerGameView, type GameState } from "@clocktower/shared";
import { z } from "zod";

const abilityRegistry = createAbilityRegistry(troubleBrewingAbilityPlugins);

export const ActivitySessionSchema = z.object({
  discordUserId: z.string().min(1),
  displayName: z.string().min(1).max(64),
  guildId: z.string().min(1).optional(),
  channelId: z.string().min(1).optional(),
  instanceId: z.string().min(1).optional(),
  locationId: z.string().min(1).optional(),
  platform: z.string().min(1).optional()
});

export const RoomCreateSchema = ActivitySessionSchema.extend({
  scriptId: z.string().min(1).default(troubleBrewingScript.id),
  targetPlayerCount: z.number().int().min(troubleBrewingScript.minPlayers).max(troubleBrewingScript.maxPlayers)
});

export const RoomJoinSchema = ActivitySessionSchema;

export const AutoAssignSchema = z.object({
  actorId: z.string().min(1)
});

export type ActivitySessionPayload = z.infer<typeof ActivitySessionSchema>;
export type RoomCreatePayload = z.infer<typeof RoomCreateSchema>;

export class ActivityRoomService {
  private readonly activityRoomCodesByScope = new Map<string, string>();
  private readonly roomGameIdsByCode = new Map<string, string>();

  constructor(private readonly orchestrator: GameOrchestrator) {}

  async bootstrap(session: ActivitySessionPayload) {
    const scopeKey = getActivityScopeKey(session);
    const activeRoomCode = this.activityRoomCodesByScope.get(scopeKey);
    const state = activeRoomCode ? await this.getStateByRoomCode(activeRoomCode) : undefined;

    if (state && canViewerAccessRoom(state, session.discordUserId)) {
      return {
        ok: true,
        mode: "active" as const,
        activeRoomCode: state.roomCode,
        session: this.buildActivitySessionResponse(state, session.discordUserId),
        scripts: allScriptDefinitions.map(toScriptSummary)
      };
    }

    return {
      ok: true,
      mode: "lobby" as const,
      viewerDiscordUserId: session.discordUserId,
      activeRoomCode: state?.roomCode ?? activeRoomCode,
      room: state ? buildRoomSummary(state) : undefined,
      scripts: allScriptDefinitions.map(toScriptSummary)
    };
  }

  async createRoom(input: RoomCreatePayload) {
    const script = getScriptDefinition(input.scriptId);
    if (!script) {
      throw new RoomServiceError(422, `Unknown script id: ${input.scriptId}`);
    }
    if (input.targetPlayerCount < script.minPlayers || input.targetPlayerCount > script.maxPlayers) {
      throw new RoomServiceError(422, `Player count is outside script limits for ${script.id}`);
    }

    const roomCode = this.generateRoomCode();
    const gameId = `game_${crypto.randomUUID()}`;
    const created = await this.orchestrator.submitAction({
      type: "createGame",
      actor: { type: "human", id: input.discordUserId },
      gameId,
      input: {
        roomCode,
        ownerId: input.discordUserId,
        targetPlayerCount: input.targetPlayerCount
      },
      requestId: `req_${crypto.randomUUID()}`,
      createdAt: new Date().toISOString()
    });

    if (!created.accepted || !created.state) {
      throw new RoomServiceError(422, created.error ?? "Could not create room");
    }

    const chosen = await this.orchestrator.submitAction({
      type: "chooseScript",
      actor: { type: "human", id: input.discordUserId },
      gameId,
      input: {
        scriptId: input.scriptId,
        targetPlayerCount: input.targetPlayerCount
      },
      requestId: `req_${crypto.randomUUID()}`,
      createdAt: new Date().toISOString()
    });

    if (!chosen.accepted || !chosen.state) {
      throw new RoomServiceError(422, chosen.error ?? "Could not choose script");
    }

    this.roomGameIdsByCode.set(roomCode, gameId);
    this.activityRoomCodesByScope.set(getActivityScopeKey(input), roomCode);

    return {
      ok: true,
      session: this.buildActivitySessionResponse(chosen.state, input.discordUserId)
    };
  }

  async joinRoom(roomCodeInput: string, input: ActivitySessionPayload) {
    const roomCode = normalizeRoomCode(roomCodeInput);
    let state = await this.getStateByRoomCode(roomCode);
    if (!state) {
      throw new RoomServiceError(404, "Room not found");
    }

    if (!canViewerAccessRoom(state, input.discordUserId)) {
      const joined = await this.orchestrator.submitAction({
        type: "addPlayer",
        actor: { type: "human", id: input.discordUserId },
        gameId: state.id,
        input: {
          discordUserId: input.discordUserId,
          displayName: input.displayName
        },
        requestId: `req_${crypto.randomUUID()}`,
        createdAt: new Date().toISOString()
      });

      if (!joined.accepted || !joined.state) {
        throw new RoomServiceError(422, joined.error ?? "Could not join room", joined.audit);
      }

      state = joined.state;
    }

    this.activityRoomCodesByScope.set(getActivityScopeKey(input), state.roomCode);

    return {
      ok: true,
      session: this.buildActivitySessionResponse(state, input.discordUserId)
    };
  }

  async autoAssignRoles(gameId: string, actorId: string) {
    const state = await this.orchestrator.getGame(gameId);
    if (!state) {
      throw new RoomServiceError(404, "Game not found");
    }
    if (!state.scriptId) {
      throw new RoomServiceError(422, "Choose a script before assigning roles");
    }

    const script = getScriptDefinition(state.scriptId);
    if (!script) {
      throw new RoomServiceError(422, `Unknown script id: ${state.scriptId}`);
    }

    let assignments: ReturnType<typeof buildDefaultRoleAssignments>;
    try {
      assignments = buildDefaultRoleAssignments(state, getRolesForScript(script.id), script);
    } catch (error) {
      throw new RoomServiceError(422, error instanceof Error ? error.message : "Could not build role assignments");
    }

    const result = await this.orchestrator.submitAction({
      type: "assignRoles",
      actor: { type: "human", id: actorId },
      gameId: state.id,
      input: { assignments },
      requestId: `req_${crypto.randomUUID()}`,
      createdAt: new Date().toISOString()
    });

    if (!result.accepted || !result.state) {
      throw new RoomServiceError(422, result.error ?? "Role assignment rejected", result.audit);
    }

    return {
      ok: true,
      assignments,
      events: result.events,
      audit: result.audit,
      session: this.buildActivitySessionResponse(result.state, actorId)
    };
  }

  buildActivitySessionResponse(state: GameState, viewerDiscordUserId: string) {
    const player = state.players.find((candidate) => candidate.discordUserId === viewerDiscordUserId);
    const isStoryteller = state.ownerId === viewerDiscordUserId || state.storytellerIds.includes(viewerDiscordUserId);
    const script = state.scriptId ? getScriptDefinition(state.scriptId) : troubleBrewingScript;

    return {
      gameId: state.id,
      roomCode: state.roomCode,
      playerId: player?.id,
      viewerDiscordUserId,
      isOwner: state.ownerId === viewerDiscordUserId,
      isStoryteller,
      mode: isStoryteller ? "storyteller" as const : "player" as const,
      targetPlayerCount: state.targetPlayerCount,
      script,
      roles: script ? getRolesForScript(script.id) : [],
      view: isStoryteller ? this.buildStorytellerView(state) : toPlayerGameView(state, player?.id ?? "")
    };
  }

  private buildStorytellerView(state: GameState) {
    const view = toStorytellerGameView(state);
    const roles = state.scriptId ? getRolesForScript(state.scriptId) : [];
    const timing = state.phase === "firstNight" ? "firstNight" : state.phase === "night" ? "otherNight" : undefined;
    let promptIndex = 0;
    const abilityPrompts = timing
      ? buildAbilityPromptsForState(state, roles, timing, abilityRegistry, {
          now: new Date().toISOString(),
          idFactory: () => `prompt_${state.id}_${state.nightNumber}_${promptIndex++}`
        }).map((prompt) => ({
          ...prompt,
          suggestion: buildAutomaticAbilitySuggestion(state, prompt.playerId, prompt.roleId)
        }))
      : [];
    const aiView = toAiGameView(state);
    const proposal = createAiStorytellerAgent(state.agentMode).proposeNextAction(aiView);

    return {
      ...view,
      abilityPrompts,
      aiProposal: proposal ? { ...proposal, view: aiView } : undefined
    };
  }

  private async getStateByRoomCode(roomCode: string): Promise<GameState | undefined> {
    const gameId = this.roomGameIdsByCode.get(normalizeRoomCode(roomCode));
    if (gameId) {
      const state = await this.orchestrator.getGame(gameId);
      if (state) {
        return state;
      }
    }

    const state = await this.orchestrator.getGameByRoomCode(roomCode);
    if (state) {
      this.roomGameIdsByCode.set(normalizeRoomCode(state.roomCode), state.id);
    }
    return state;
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const code = `BELL-${crypto.randomUUID().replace(/-/g, "").slice(0, 4).toUpperCase()}`;
      if (!this.roomGameIdsByCode.has(code)) {
        return code;
      }
    }

    return `BELL-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }
}

export class RoomServiceError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly audit?: unknown
  ) {
    super(message);
  }
}

function getActivityScopeKey(session: ActivitySessionPayload): string {
  if (session.locationId) {
    return `location:${session.locationId}`;
  }

  if (session.guildId && session.channelId) {
    return `channel:${session.guildId}:${session.channelId}`;
  }

  if (session.instanceId) {
    return `instance:${session.instanceId}`;
  }

  return `local:${session.discordUserId}`;
}

function normalizeRoomCode(roomCode: string): string {
  return roomCode.trim().toUpperCase();
}

function canViewerAccessRoom(state: GameState, discordUserId: string): boolean {
  return (
    state.ownerId === discordUserId ||
    state.storytellerIds.includes(discordUserId) ||
    state.players.some((player) => player.discordUserId === discordUserId)
  );
}

function buildRoomSummary(state: GameState) {
  return {
    roomCode: state.roomCode,
    scriptId: state.scriptId,
    phase: state.phase,
    playerCount: state.players.length,
    targetPlayerCount: state.targetPlayerCount
  };
}

function toScriptSummary(script: typeof allScriptDefinitions[number]) {
  return {
    id: script.id,
    name: script.name,
    minPlayers: script.minPlayers,
    maxPlayers: script.maxPlayers
  };
}
