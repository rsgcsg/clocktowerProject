import type { Alignment, GameState, RoleDefinition } from "@clocktower/shared";

export function checkBasicVictory(state: GameState, roles: RoleDefinition[] = []): Alignment | undefined {
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const executedSaint = state.nominations.some((nomination) => {
    const executed = nomination.executedPlayerId
      ? state.players.find((player) => player.id === nomination.executedPlayerId)
      : undefined;
    return executed?.roleId === "tb_saint";
  });
  if (executedSaint) {
    return "evil";
  }

  const livingPlayers = state.players.filter((player) => player.alive);
  const livingEvil = livingPlayers.filter((player) => player.alignment === "evil");
  const livingDemon = livingPlayers.some((player) => {
    if (player.team === "demon") {
      return true;
    }

    const role = player.roleId ? roleById.get(player.roleId) : undefined;
    return role?.team === "demon";
  });

  if (livingEvil.length === 0) {
    return "good";
  }

  if (livingDemon && livingPlayers.length <= 2) {
    return "evil";
  }

  return undefined;
}
