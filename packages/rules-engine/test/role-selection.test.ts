import { describe, expect, it } from "vitest";
import { troubleBrewingRoles, troubleBrewingScript } from "@clocktower/content";
import { addPlayer, buildDefaultRoleAssignments, createInitialGameState, RuleViolation } from "../src/index.js";

describe("default role selection", () => {
  it("builds a deterministic Trouble Brewing five-player assignment draft", () => {
    let state = createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" });
    for (let index = 1; index <= 5; index += 1) {
      state = addPlayer(state, {
        id: `player_${index}`,
        discordUserId: `discord_${index}`,
        displayName: `Player ${index}`
      });
    }

    const assignments = buildDefaultRoleAssignments(state, troubleBrewingRoles, troubleBrewingScript);

    expect(assignments).toEqual([
      { playerId: "player_1", roleId: "tb_washerwoman" },
      { playerId: "player_2", roleId: "tb_librarian" },
      { playerId: "player_3", roleId: "tb_investigator" },
      { playerId: "player_4", roleId: "tb_poisoner" },
      { playerId: "player_5", roleId: "tb_imp" }
    ]);
  });

  it("rejects player counts outside the script distribution table", () => {
    const state = createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" });

    expect(() => buildDefaultRoleAssignments(state, troubleBrewingRoles, troubleBrewingScript)).toThrow(RuleViolation);
  });
});
