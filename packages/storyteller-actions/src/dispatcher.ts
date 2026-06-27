import {
  ActionInputSchemas,
  BaseActionEnvelopeSchema,
  type AuditLogEntry,
  type DomainEvent,
  type GameState,
  type RoleDefinition,
  type ScriptDefinition,
  type StorytellerActionEnvelope
} from "@clocktower/shared";
import {
  addPlayer,
  advancePhase,
  applyStatusEffect,
  assignRolesById,
  castVote,
  checkBasicVictory,
  closeVote,
  createInitialGameState,
  executePlayer,
  killPlayer,
  publishAnnouncement,
  requestNightAction,
  revivePlayer,
  sendPrivateInfo,
  startNomination,
  submitNightAction,
  wakeCharacter
} from "@clocktower/rules-engine";
import { canActorSubmitAction } from "./permissions.js";

export interface DispatchContext {
  state?: GameState;
  roles?: RoleDefinition[];
  script?: ScriptDefinition;
  now?: () => Date;
  idFactory?: () => string;
}

export interface DispatchResult {
  accepted: boolean;
  state?: GameState;
  events: DomainEvent[];
  audit: AuditLogEntry;
  error?: string;
}

function defaultIdFactory(): string {
  return crypto.randomUUID();
}

function makeAudit(
  envelope: StorytellerActionEnvelope,
  accepted: boolean,
  eventIds: string[],
  createdAt: string,
  idFactory: () => string,
  reason?: string
): AuditLogEntry {
  return {
    id: idFactory(),
    gameId: envelope.gameId,
    requestId: envelope.requestId,
    actionType: envelope.type,
    actor: envelope.actor,
    accepted,
    eventIds,
    reason,
    createdAt
  };
}

function reject(
  envelope: StorytellerActionEnvelope,
  message: string,
  createdAt: string,
  idFactory: () => string = defaultIdFactory
): DispatchResult {
  return {
    accepted: false,
    events: [],
    audit: makeAudit(envelope, false, [], createdAt, idFactory, message),
    error: message
  };
}

export function dispatchStorytellerAction(envelope: StorytellerActionEnvelope, context: DispatchContext = {}): DispatchResult {
  const now = context.now ?? (() => new Date());
  const idFactory = context.idFactory ?? defaultIdFactory;
  const createdAt = now().toISOString();

  const envelopeResult = BaseActionEnvelopeSchema.safeParse(envelope);
  if (!envelopeResult.success) {
    return reject(envelope, "Invalid action envelope", createdAt, idFactory);
  }

  const schema = ActionInputSchemas[envelope.type];
  const inputResult = schema.safeParse(envelope.input);
  if (!inputResult.success) {
    return reject(envelope, "Invalid action input", createdAt, idFactory);
  }

  const agentMode = context.state?.agentMode ?? "manual";
  if (!canActorSubmitAction(envelope.type, { actor: envelope.actor, state: context.state, agentMode })) {
    return reject(envelope, "Actor is not allowed to submit this action", createdAt, idFactory);
  }

  try {
    const events: DomainEvent[] = [];
    let nextState = context.state;

    if (envelope.type === "createGame") {
      const input = inputResult.data as { roomCode: string; ownerId: string; targetPlayerCount?: number };
      nextState = createInitialGameState({
        id: envelope.gameId ?? idFactory(),
        roomCode: input.roomCode,
        ownerId: input.ownerId,
        targetPlayerCount: input.targetPlayerCount
      });
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "GameCreated",
        actor: envelope.actor,
        payload: { roomCode: input.roomCode, ownerId: input.ownerId, targetPlayerCount: input.targetPlayerCount },
        createdAt
      });
    } else if (!nextState) {
      return reject(envelope, "Game state is required for this action", createdAt, idFactory);
    } else if (envelope.type === "addPlayer") {
      const input = inputResult.data as { discordUserId: string; displayName: string };
      const existingPlayer = nextState.players.find((player) => player.discordUserId === input.discordUserId);
      nextState = addPlayer(nextState, {
        id: idFactory(),
        discordUserId: input.discordUserId,
        displayName: input.displayName
      });
      const joinedPlayer = existingPlayer ?? nextState.players.at(-1);
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "PlayerJoined",
        actor: envelope.actor,
        payload: {
          playerId: joinedPlayer?.id,
          discordUserId: input.discordUserId,
          displayName: input.displayName,
          alreadyJoined: Boolean(existingPlayer)
        },
        createdAt
      });
    } else if (envelope.type === "addStoryteller") {
      const input = inputResult.data as { discordUserId: string };
      if (nextState.ownerId !== envelope.actor.id && envelope.actor.type !== "system") {
        return reject(envelope, "Only the room owner can add storytellers", createdAt, idFactory);
      }
      nextState = {
        ...nextState,
        storytellerIds: nextState.storytellerIds.includes(input.discordUserId)
          ? nextState.storytellerIds
          : [...nextState.storytellerIds, input.discordUserId]
      };
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "StorytellerAdded",
        actor: envelope.actor,
        payload: input,
        createdAt
      });
    } else if (envelope.type === "chooseScript") {
      const input = inputResult.data as { scriptId: string; targetPlayerCount?: number };
      if (!context.script || context.script.id !== input.scriptId) {
        return reject(envelope, `Unknown script id: ${input.scriptId}`, createdAt, idFactory);
      }
      if (
        input.targetPlayerCount &&
        (input.targetPlayerCount < context.script.minPlayers || input.targetPlayerCount > context.script.maxPlayers)
      ) {
        return reject(envelope, `Player count is outside script limits for ${context.script.id}`, createdAt, idFactory);
      }
      if (input.targetPlayerCount && nextState.players.length > input.targetPlayerCount) {
        return reject(envelope, `Room already has more than ${input.targetPlayerCount} players`, createdAt, idFactory);
      }
      nextState = { ...nextState, scriptId: input.scriptId, targetPlayerCount: input.targetPlayerCount ?? nextState.targetPlayerCount };
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "ScriptChosen",
        actor: envelope.actor,
        payload: { scriptId: input.scriptId, targetPlayerCount: nextState.targetPlayerCount },
        createdAt
      });
    } else if (envelope.type === "assignRoles") {
      if (!context.roles) {
        return reject(envelope, "Role definitions are required to assign roles", createdAt, idFactory);
      }

      const input = inputResult.data as { assignments: Array<{ playerId: string; roleId: string }> };
      nextState = assignRolesById(nextState, input.assignments, context.roles, context.script);
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "RolesAssigned",
        actor: envelope.actor,
        payload: {
          players: nextState.players.map((player) => ({
            id: player.id,
            roleId: player.roleId,
            team: player.team,
            alignment: player.alignment
          }))
        },
        createdAt
      });
    } else if (envelope.type === "startGame") {
      if (nextState.phase !== "setup") {
        return reject(envelope, `Cannot start game during ${nextState.phase}`, createdAt, idFactory);
      }
      if (nextState.players.length === 0 || !nextState.players.every((player) => player.roleId)) {
        return reject(envelope, "All players must have roles before starting the game", createdAt, idFactory);
      }
      if (nextState.targetPlayerCount && nextState.players.length !== nextState.targetPlayerCount) {
        return reject(envelope, `Room needs exactly ${nextState.targetPlayerCount} players before starting the game`, createdAt, idFactory);
      }
      nextState = advancePhase(nextState, "firstNight");
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "GameStarted",
        actor: envelope.actor,
        payload: { phase: nextState.phase },
        createdAt
      });
    } else if (envelope.type === "advancePhase") {
      const input = inputResult.data as { to?: GameState["phase"] };
      const previous = nextState.phase;
      nextState = advancePhase(nextState, input.to);
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "PhaseAdvanced",
        actor: envelope.actor,
        payload: { from: previous, to: nextState.phase },
        createdAt
      });
    } else if (envelope.type === "wakeCharacter") {
      const input = inputResult.data as { roleId: string };
      nextState = wakeCharacter(nextState, input.roleId);
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "CharacterWoken",
        actor: envelope.actor,
        payload: { roleId: input.roleId },
        createdAt
      });
    } else if (envelope.type === "requestNightAction") {
      const input = inputResult.data as { playerId: string; roleId: string; prompt?: string };
      const requestId = idFactory();
      nextState = requestNightAction(nextState, { ...input, id: requestId, createdAt });
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "NightActionRequested",
        actor: envelope.actor,
        payload: { requestId, playerId: input.playerId, roleId: input.roleId },
        createdAt
      });
    } else if (envelope.type === "submitNightAction") {
      const input = inputResult.data as { requestId: string; targetPlayerIds: string[] };
      nextState = submitNightAction(nextState, { ...input, actorDiscordUserId: envelope.actor.id, submittedAt: createdAt });
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "NightActionSubmitted",
        actor: envelope.actor,
        payload: input,
        createdAt
      });
    } else if (envelope.type === "sendPrivateInfo") {
      const input = inputResult.data as { recipientPlayerId: string; message: string };
      const infoId = idFactory();
      nextState = sendPrivateInfo(nextState, { ...input, id: infoId, createdAt });
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "PrivateInfoSent",
        actor: envelope.actor,
        payload: { id: infoId, recipientPlayerId: input.recipientPlayerId },
        createdAt
      });
    } else if (envelope.type === "publishAnnouncement") {
      const input = inputResult.data as { message: string };
      const announcementId = idFactory();
      nextState = publishAnnouncement(nextState, { id: announcementId, message: input.message, createdAt });
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "AnnouncementPublished",
        actor: envelope.actor,
        payload: { id: announcementId, message: input.message },
        createdAt
      });
    } else if (envelope.type === "startNomination") {
      const input = inputResult.data as { nominatorPlayerId: string; nomineePlayerId: string };
      const nominationId = idFactory();
      nextState = startNomination(nextState, { ...input, id: nominationId, actorDiscordUserId: envelope.actor.id });
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "NominationStarted",
        actor: envelope.actor,
        payload: { nominationId, ...input },
        createdAt
      });
    } else if (envelope.type === "castVote") {
      const input = inputResult.data as { nominationId: string; voterPlayerId: string; vote: boolean };
      nextState = castVote(nextState, { ...input, actorDiscordUserId: envelope.actor.id });
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "VoteCast",
        actor: envelope.actor,
        payload: input,
        createdAt
      });
    } else if (envelope.type === "closeVote") {
      const input = inputResult.data as { nominationId: string };
      nextState = closeVote(nextState, input.nominationId);
      const nomination = nextState.nominations.find((candidate) => candidate.id === input.nominationId);
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "VoteClosed",
        actor: envelope.actor,
        payload: { nominationId: input.nominationId, voteCount: nomination?.voteCount, requiredVotes: nomination?.requiredVotes },
        createdAt
      });
    } else if (envelope.type === "executePlayer") {
      const input = inputResult.data as { playerId: string };
      nextState = executePlayer(nextState, input.playerId);
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "PlayerExecuted",
        actor: envelope.actor,
        payload: input,
        createdAt
      });
    } else if (envelope.type === "killPlayer") {
      const input = inputResult.data as { playerId: string; reason?: string };
      nextState = killPlayer(nextState, input.playerId);
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "PlayerKilled",
        actor: envelope.actor,
        payload: input,
        createdAt
      });
    } else if (envelope.type === "revivePlayer") {
      const input = inputResult.data as { playerId: string; reason?: string };
      nextState = revivePlayer(nextState, input.playerId);
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "PlayerRevived",
        actor: envelope.actor,
        payload: input,
        createdAt
      });
    } else if (envelope.type === "applyStatusEffect") {
      const input = inputResult.data as { playerId: string; effect: string };
      const statusEffectId = idFactory();
      nextState = applyStatusEffect(nextState, { ...input, id: statusEffectId, createdAt });
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "StatusEffectApplied",
        actor: envelope.actor,
        payload: { id: statusEffectId, ...input },
        createdAt
      });
    } else if (envelope.type === "checkVictory") {
      const winner = checkBasicVictory(nextState, context.roles);
      nextState = winner ? { ...nextState, phase: "ended", winner } : nextState;
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "VictoryChecked",
        actor: envelope.actor,
        payload: { winner },
        createdAt
      });
    } else if (envelope.type === "pauseAgent") {
      nextState = { ...nextState, agentMode: "paused" };
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "AgentPaused",
        actor: envelope.actor,
        payload: {},
        createdAt
      });
    } else if (envelope.type === "resumeAgent") {
      nextState = { ...nextState, agentMode: "assisted" };
      events.push({
        id: idFactory(),
        gameId: nextState.id,
        type: "AgentResumed",
        actor: envelope.actor,
        payload: {},
        createdAt
      });
    } else {
      return reject(envelope, `Action ${envelope.type} is declared but not implemented yet`, createdAt, idFactory);
    }

    return {
      accepted: true,
      state: nextState,
      events,
      audit: makeAudit(
        envelope,
        true,
        events.map((event) => event.id),
        createdAt,
        idFactory
      )
    };
  } catch (error) {
    return reject(envelope, error instanceof Error ? error.message : "Unknown action error", createdAt, idFactory);
  }
}
