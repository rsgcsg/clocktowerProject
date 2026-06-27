import { describe, expect, it } from "vitest";
import { troubleBrewingRoles } from "@clocktower/content";
import {
  createAbilityRegistry,
  createInitialGameState,
  findMissingAbilityPlugins,
  buildAutomaticAbilitySuggestion,
  getScheduledAbilitiesForState,
  troubleBrewingAbilityPlugins
} from "../src/index.js";
import type { GameState } from "@clocktower/shared";

function withRoles(): GameState {
  return {
    ...createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" }),
    players: [
      {
        id: "washerwoman",
        discordUserId: "discord_1",
        displayName: "Washerwoman",
        seat: 1,
        alive: true,
        roleId: "tb_washerwoman",
        team: "townsfolk",
        alignment: "good",
        deadVoteAvailable: true
      },
      {
        id: "chef",
        discordUserId: "discord_2",
        displayName: "Chef",
        seat: 2,
        alive: true,
        roleId: "tb_chef",
        team: "townsfolk",
        alignment: "good",
        deadVoteAvailable: true
      },
      {
        id: "poisoner",
        discordUserId: "discord_3",
        displayName: "Poisoner",
        seat: 3,
        alive: true,
        roleId: "tb_poisoner",
        team: "minion",
        alignment: "evil",
        deadVoteAvailable: true
      }
    ]
  };
}

describe("ability registry", () => {
  it("has a plugin entry for every Trouble Brewing role ability", () => {
    const registry = createAbilityRegistry(troubleBrewingAbilityPlugins);

    expect(findMissingAbilityPlugins(troubleBrewingRoles, registry)).toEqual([]);
  });

  it("schedules night abilities by content metadata instead of UI logic", () => {
    const scheduled = getScheduledAbilitiesForState(withRoles(), troubleBrewingRoles, "firstNight");

    expect(scheduled.map((item) => item.roleId)).toEqual(["tb_washerwoman", "tb_chef", "tb_poisoner"]);
  });

  it("does not schedule dead players for regular night abilities", () => {
    const state = {
      ...withRoles(),
      players: withRoles().players.map((player) => (player.id === "poisoner" ? { ...player, alive: false } : player))
    };
    const scheduled = getScheduledAbilitiesForState(state, troubleBrewingRoles, "firstNight");

    expect(scheduled.map((item) => item.roleId)).toEqual(["tb_washerwoman", "tb_chef"]);
  });

  it("builds low-risk automatic suggestions for count information roles", () => {
    const suggestion = buildAutomaticAbilitySuggestion(withRoles(), "chef", "tb_chef");

    expect(suggestion).toContain("相邻邪恶对数");
  });
});
