import type { GameState } from "@clocktower/shared";

export function buildAutomaticAbilitySuggestion(state: GameState, playerId: string, roleId: string): string | undefined {
  if (roleId === "tb_chef") {
    return `自动建议：当前相邻邪恶对数为 ${countAdjacentEvilPairs(state)}。若存在醉酒、中毒或异常注册，请以说书人裁定为准。`;
  }

  if (roleId === "tb_empath") {
    return `自动建议：当前存活邻座邪恶数量为 ${countLivingEvilNeighbors(state, playerId)}。若存在醉酒、中毒或异常注册，请以说书人裁定为准。`;
  }

  return undefined;
}

function countAdjacentEvilPairs(state: GameState): number {
  const seatedPlayers = [...state.players].sort((left, right) => left.seat - right.seat);
  if (seatedPlayers.length < 2) {
    return 0;
  }

  return seatedPlayers.reduce((count, player, index) => {
    const next = seatedPlayers[(index + 1) % seatedPlayers.length];
    return player.alignment === "evil" && next.alignment === "evil" ? count + 1 : count;
  }, 0);
}

function countLivingEvilNeighbors(state: GameState, playerId: string): number {
  const seatedPlayers = [...state.players].sort((left, right) => left.seat - right.seat);
  const index = seatedPlayers.findIndex((player) => player.id === playerId);
  if (index < 0 || seatedPlayers.length < 2) {
    return 0;
  }

  const neighbors = [findLivingNeighbor(seatedPlayers, index, -1), findLivingNeighbor(seatedPlayers, index, 1)].filter(
    Boolean
  );
  return neighbors.filter((player) => player?.alignment === "evil").length;
}

function findLivingNeighbor(players: GameState["players"], index: number, direction: -1 | 1) {
  for (let offset = 1; offset < players.length; offset += 1) {
    const candidate = players[(index + direction * offset + players.length) % players.length];
    if (candidate.alive) {
      return candidate;
    }
  }

  return undefined;
}
