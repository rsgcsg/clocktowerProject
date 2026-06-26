import { describe, expect, it } from "vitest";
import { troubleBrewingRoles, troubleBrewingScript } from "@clocktower/content";
import { addPlayer, assignRolesById, createInitialGameState, RuleViolation } from "../src/index.js";
import type { GameState } from "@clocktower/shared";

function stateWithPlayers(count: number): GameState {
  let state = createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" });

  for (let index = 0; index < count; index += 1) {
    state = addPlayer(state, {
      id: `player_${index + 1}`,
      discordUserId: `discord_${index + 1}`,
      displayName: `Player ${index + 1}`
    });
  }

  return state;
}

describe("role assignment", () => {
  it("assigns role, team, and alignment from role definitions", () => {
    const state = stateWithPlayers(5);
    const assignments = [
      { playerId: "player_1", roleId: "tb_washerwoman" },
      { playerId: "player_2", roleId: "tb_chef" },
      { playerId: "player_3", roleId: "tb_saint" },
      { playerId: "player_4", roleId: "tb_poisoner" },
      { playerId: "player_5", roleId: "tb_imp" }
    ];

    const next = assignRolesById(state, assignments, troubleBrewingRoles, troubleBrewingScript);

    expect(next.players.find((player) => player.id === "player_5")).toMatchObject({
      roleId: "tb_imp",
      team: "demon",
      alignment: "evil"
    });
  });

  it("rejects duplicate roles", () => {
    const state = stateWithPlayers(5);
    const assignments = [
      { playerId: "player_1", roleId: "tb_washerwoman" },
      { playerId: "player_2", roleId: "tb_washerwoman" },
      { playerId: "player_3", roleId: "tb_saint" },
      { playerId: "player_4", roleId: "tb_poisoner" },
      { playerId: "player_5", roleId: "tb_imp" }
    ];

    expect(() => assignRolesById(state, assignments, troubleBrewingRoles, troubleBrewingScript)).toThrow(RuleViolation);
  });
});

