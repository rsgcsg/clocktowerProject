import type { GameState, PlayerState, RoleDefinition, ScriptDefinition } from "@clocktower/shared";
import { RuleViolation } from "./errors.js";

export interface CreateGameStateInput {
  id: string;
  roomCode: string;
  ownerId: string;
  targetPlayerCount?: number;
}

export function createInitialGameState(input: CreateGameStateInput): GameState {
  return {
    id: input.id,
    roomCode: input.roomCode,
    ownerId: input.ownerId,
    storytellerIds: [input.ownerId],
    targetPlayerCount: input.targetPlayerCount,
    phase: "setup",
    dayNumber: 0,
    nightNumber: 0,
    players: [],
    nominations: [],
    nightActionRequests: [],
    privateInfo: [],
    announcements: [],
    statusEffects: [],
    eventIds: [],
    agentMode: "manual"
  };
}

export function addPlayer(state: GameState, player: Omit<PlayerState, "seat" | "alive" | "deadVoteAvailable">): GameState {
  if (state.phase !== "setup") {
    throw new RuleViolation("Players can only join during setup");
  }
  if (state.players.some((existing) => existing.discordUserId === player.discordUserId)) {
    return state;
  }
  if (state.targetPlayerCount && state.players.length >= state.targetPlayerCount) {
    throw new RuleViolation(`Room is full at ${state.targetPlayerCount} players`);
  }

  return {
    ...state,
    players: [
      ...state.players,
      {
        ...player,
        seat: state.players.length + 1,
        alive: true,
        deadVoteAvailable: true
      }
    ]
  };
}

export function assignRolesById(
  state: GameState,
  assignments: Array<{ playerId: string; roleId: string }>,
  roles: RoleDefinition[],
  script?: ScriptDefinition
): GameState {
  validateRoleAssignments(state, assignments, roles, script);
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const assignmentByPlayerId = new Map(assignments.map((assignment) => [assignment.playerId, assignment]));

  return {
    ...state,
    players: state.players.map((player) => {
      const assignment = assignmentByPlayerId.get(player.id);
      if (!assignment) {
        return player;
      }

      const role = roleById.get(assignment.roleId);
      if (!role) {
        throw new Error(`Unknown role id: ${assignment.roleId}`);
      }

      return {
        ...player,
        roleId: role.id,
        team: role.team,
        alignment: role.alignment
      };
    })
  };
}

export function validateRoleAssignments(
  state: GameState,
  assignments: Array<{ playerId: string; roleId: string }>,
  roles: RoleDefinition[],
  script?: ScriptDefinition
): void {
  if (state.phase !== "setup") {
    throw new RuleViolation("Roles can only be assigned during setup");
  }

  if (assignments.length !== state.players.length) {
    throw new RuleViolation("Each player must receive exactly one role assignment");
  }
  if (state.targetPlayerCount && state.players.length !== state.targetPlayerCount) {
    throw new RuleViolation(`Room needs exactly ${state.targetPlayerCount} players before assigning roles`);
  }

  if (script && (state.players.length < script.minPlayers || state.players.length > script.maxPlayers)) {
    throw new RuleViolation(`Player count is outside script limits for ${script.id}`);
  }

  const playerIds = new Set(state.players.map((player) => player.id));
  const roleIds = new Set(roles.map((role) => role.id));
  const scriptRoleIds = script ? new Set(script.roleIds) : undefined;
  const scriptId = script?.id;
  const assignedPlayerIds = new Set<string>();
  const assignedRoleIds = new Set<string>();

  for (const assignment of assignments) {
    if (!playerIds.has(assignment.playerId)) {
      throw new RuleViolation(`Unknown player id: ${assignment.playerId}`);
    }

    if (assignedPlayerIds.has(assignment.playerId)) {
      throw new RuleViolation(`Duplicate role assignment for player id: ${assignment.playerId}`);
    }
    assignedPlayerIds.add(assignment.playerId);

    if (!roleIds.has(assignment.roleId)) {
      throw new RuleViolation(`Unknown role id: ${assignment.roleId}`);
    }

    if (scriptRoleIds && scriptId && !scriptRoleIds.has(assignment.roleId)) {
      throw new RuleViolation(`Role ${assignment.roleId} is not part of script ${scriptId}`);
    }

    if (assignedRoleIds.has(assignment.roleId)) {
      throw new RuleViolation(`Duplicate assigned role id: ${assignment.roleId}`);
    }
    assignedRoleIds.add(assignment.roleId);
  }
}
