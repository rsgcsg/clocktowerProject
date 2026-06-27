import type { GameState, NominationState } from "@clocktower/shared";
import { RuleViolation } from "./errors.js";

export function wakeCharacter(state: GameState, roleId: string): GameState {
  assertNightPhase(state);
  if (!state.players.some((player) => player.roleId === roleId)) {
    throw new RuleViolation(`No player has role ${roleId}`);
  }

  return state;
}

export function requestNightAction(
  state: GameState,
  input: { id: string; playerId: string; roleId: string; prompt?: string; createdAt: string }
): GameState {
  assertNightPhase(state);
  const player = requirePlayer(state, input.playerId);
  if (!player.alive) {
    throw new RuleViolation("Only living players can receive night action requests");
  }
  if (player.roleId !== input.roleId) {
    throw new RuleViolation(`Player ${input.playerId} does not have role ${input.roleId}`);
  }

  return {
    ...state,
    nightActionRequests: [
      ...state.nightActionRequests,
      {
        id: input.id,
        night: state.nightNumber,
        playerId: input.playerId,
        roleId: input.roleId,
        prompt: input.prompt,
        targetPlayerIds: [],
        status: "requested",
        createdAt: input.createdAt
      }
    ]
  };
}

export function submitNightAction(
  state: GameState,
  input: { requestId: string; targetPlayerIds: string[]; actorDiscordUserId: string; submittedAt: string }
): GameState {
  assertNightPhase(state);
  const request = state.nightActionRequests.find((candidate) => candidate.id === input.requestId);
  if (!request) {
    throw new RuleViolation(`Unknown night action request ${input.requestId}`);
  }
  const player = requirePlayer(state, request.playerId);
  if (player.discordUserId !== input.actorDiscordUserId) {
    throw new RuleViolation("Players can only submit their own night actions");
  }
  for (const targetId of input.targetPlayerIds) {
    requirePlayer(state, targetId);
  }

  return {
    ...state,
    nightActionRequests: state.nightActionRequests.map((candidate) =>
      candidate.id === input.requestId
        ? {
            ...candidate,
            targetPlayerIds: input.targetPlayerIds,
            status: "submitted",
            submittedAt: input.submittedAt
          }
        : candidate
    )
  };
}

export function sendPrivateInfo(
  state: GameState,
  input: { id: string; recipientPlayerId: string; message: string; createdAt: string }
): GameState {
  requirePlayer(state, input.recipientPlayerId);
  return {
    ...state,
    privateInfo: [...state.privateInfo, input]
  };
}

export function publishAnnouncement(state: GameState, input: { id: string; message: string; createdAt: string }): GameState {
  return {
    ...state,
    announcements: [...state.announcements, input]
  };
}

export function startNomination(
  state: GameState,
  input: { id: string; nominatorPlayerId: string; nomineePlayerId: string; actorDiscordUserId: string }
): GameState {
  if (state.phase !== "day" && state.phase !== "nomination") {
    throw new RuleViolation(`Cannot start nomination during ${state.phase}`);
  }
  const nominator = requirePlayer(state, input.nominatorPlayerId);
  const nominee = requirePlayer(state, input.nomineePlayerId);
  if (nominator.discordUserId !== input.actorDiscordUserId && !isStorytellerActor(state, input.actorDiscordUserId)) {
    throw new RuleViolation("Players can only start their own nominations");
  }
  if (!nominator.alive) {
    throw new RuleViolation("Only living players can nominate");
  }
  if (!nominee.alive) {
    throw new RuleViolation("Only living players can be nominated");
  }
  if (input.nominatorPlayerId === input.nomineePlayerId) {
    throw new RuleViolation("A player cannot nominate themselves");
  }
  if (
    state.nominations.some(
      (nomination) => nomination.day === state.dayNumber && nomination.nominatorPlayerId === input.nominatorPlayerId
    )
  ) {
    throw new RuleViolation("A player can nominate only once per day");
  }
  if (
    state.nominations.some(
      (nomination) => nomination.day === state.dayNumber && nomination.nomineePlayerId === input.nomineePlayerId
    )
  ) {
    throw new RuleViolation("A player can be nominated only once per day");
  }

  const nomination: NominationState = {
    id: input.id,
    day: state.dayNumber,
    nominatorPlayerId: input.nominatorPlayerId,
    nomineePlayerId: input.nomineePlayerId,
    votes: {},
    closed: false
  };

  return {
    ...state,
    phase: "nomination",
    nominations: [...state.nominations, nomination]
  };
}

export function castVote(
  state: GameState,
  input: { nominationId: string; voterPlayerId: string; vote: boolean; actorDiscordUserId: string }
): GameState {
  if (state.phase !== "nomination" && state.phase !== "vote") {
    throw new RuleViolation(`Cannot vote during ${state.phase}`);
  }
  const nomination = requireOpenNomination(state, input.nominationId);
  const voter = requirePlayer(state, input.voterPlayerId);
  if (voter.discordUserId !== input.actorDiscordUserId && !isStorytellerActor(state, input.actorDiscordUserId)) {
    throw new RuleViolation("Players can only cast their own vote");
  }
  if (!voter.alive && !voter.deadVoteAvailable && input.vote) {
    throw new RuleViolation("Dead vote is no longer available");
  }

  return {
    ...state,
    phase: "vote",
    players: state.players.map((player) =>
      player.id === input.voterPlayerId && !player.alive && input.vote ? { ...player, deadVoteAvailable: false } : player
    ),
    nominations: state.nominations.map((candidate) =>
      candidate.id === nomination.id
        ? {
            ...candidate,
            votes: {
              ...candidate.votes,
              [input.voterPlayerId]: input.vote
            }
          }
        : candidate
    )
  };
}

export function closeVote(state: GameState, nominationId: string): GameState {
  if (state.phase !== "vote" && state.phase !== "nomination") {
    throw new RuleViolation(`Cannot close vote during ${state.phase}`);
  }
  const nomination = requireOpenNomination(state, nominationId);
  const voteCount = countVotes(nomination);
  const requiredVotes = getExecutionThreshold(state);

  return {
    ...state,
    phase: "day",
    nominations: state.nominations.map((candidate) =>
      candidate.id === nomination.id
        ? {
            ...candidate,
            closed: true,
            voteCount,
            requiredVotes
          }
        : candidate
    )
  };
}

export function executePlayer(state: GameState, playerId: string): GameState {
  if (state.phase !== "execution" && state.phase !== "day") {
    throw new RuleViolation(`Cannot execute during ${state.phase}`);
  }
  const player = requirePlayer(state, playerId);
  if (!player.alive) {
    throw new RuleViolation("Cannot execute a dead player");
  }
  const executable = getCurrentExecutionCandidate(state);
  if (!executable || executable.nomineePlayerId !== playerId) {
    throw new RuleViolation("Player is not the current executable nominee");
  }

  return {
    ...state,
    phase: "night",
    players: state.players.map((candidate) => (candidate.id === playerId ? { ...candidate, alive: false } : candidate)),
    nominations: state.nominations.map((nomination) =>
      nomination.id === executable.id ? { ...nomination, executedPlayerId: playerId } : nomination
    )
  };
}

export function getCurrentExecutionCandidate(state: GameState): NominationState | undefined {
  const closedToday = state.nominations.filter(
    (nomination) =>
      nomination.day === state.dayNumber &&
      nomination.closed &&
      !nomination.executedPlayerId &&
      (nomination.voteCount ?? 0) >= (nomination.requiredVotes ?? 0)
  );
  const highestVoteCount = Math.max(0, ...closedToday.map((nomination) => nomination.voteCount ?? 0));
  const leaders = closedToday.filter((nomination) => (nomination.voteCount ?? 0) === highestVoteCount);

  return leaders.length === 1 ? leaders[0] : undefined;
}

export function killPlayer(state: GameState, playerId: string): GameState {
  requirePlayer(state, playerId);
  return {
    ...state,
    players: state.players.map((player) => (player.id === playerId ? { ...player, alive: false } : player))
  };
}

export function revivePlayer(state: GameState, playerId: string): GameState {
  requirePlayer(state, playerId);
  return {
    ...state,
    players: state.players.map((player) => (player.id === playerId ? { ...player, alive: true } : player))
  };
}

export function applyStatusEffect(
  state: GameState,
  input: { id: string; playerId: string; effect: string; createdAt: string }
): GameState {
  requirePlayer(state, input.playerId);
  return {
    ...state,
    statusEffects: [...state.statusEffects, input]
  };
}

export function getExecutionThreshold(state: GameState): number {
  return Math.ceil(state.players.filter((player) => player.alive).length / 2);
}

function assertNightPhase(state: GameState): void {
  if (state.phase !== "firstNight" && state.phase !== "night") {
    throw new RuleViolation(`Night action is not allowed during ${state.phase}`);
  }
}

function requirePlayer(state: GameState, playerId: string) {
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player) {
    throw new RuleViolation(`Unknown player id: ${playerId}`);
  }
  return player;
}

function requireOpenNomination(state: GameState, nominationId: string): NominationState {
  const nomination = state.nominations.find((candidate) => candidate.id === nominationId);
  if (!nomination) {
    throw new RuleViolation(`Unknown nomination id: ${nominationId}`);
  }
  if (nomination.closed) {
    throw new RuleViolation("Nomination is already closed");
  }
  return nomination;
}

function countVotes(nomination: NominationState): number {
  return Object.values(nomination.votes).filter(Boolean).length;
}

function isStorytellerActor(state: GameState, actorId: string): boolean {
  return state.ownerId === actorId || state.storytellerIds.includes(actorId);
}
