import type { GameState, RoleDefinition, ScriptDefinition, Team } from "@clocktower/shared";
import { RuleViolation } from "./errors.js";

export interface RoleAssignmentDraft {
  playerId: string;
  roleId: string;
}

export function buildDefaultRoleAssignments(
  state: GameState,
  roles: RoleDefinition[],
  script: ScriptDefinition
): RoleAssignmentDraft[] {
  const countRule = script.playerCounts?.find((rule) => rule.players === state.players.length);
  if (!countRule) {
    throw new RuleViolation(`No role distribution rule for ${state.players.length} players in script ${script.id}`);
  }

  const selectedRoles = [
    ...takeRolesByTeam(roles, "townsfolk", countRule.townsfolk),
    ...takeRolesByTeam(roles, "outsider", countRule.outsiders),
    ...takeRolesByTeam(roles, "minion", countRule.minions),
    ...takeRolesByTeam(roles, "demon", countRule.demons)
  ];

  if (selectedRoles.length !== state.players.length) {
    throw new RuleViolation(`Could not select ${state.players.length} roles for script ${script.id}`);
  }

  const playersBySeat = [...state.players].sort((left, right) => left.seat - right.seat);
  return playersBySeat.map((player, index) => ({
    playerId: player.id,
    roleId: selectedRoles[index].id
  }));
}

function takeRolesByTeam(roles: RoleDefinition[], team: Team, count: number): RoleDefinition[] {
  const teamRoles = roles.filter((role) => role.team === team);
  if (teamRoles.length < count) {
    throw new RuleViolation(`Not enough ${team} roles available`);
  }

  return teamRoles.slice(0, count);
}
