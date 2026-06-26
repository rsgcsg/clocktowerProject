import { describe, expect, it } from "vitest";
import { checkBasicVictory, createInitialGameState } from "../src/index.js";
import type { GameState } from "@clocktower/shared";

function withPlayers(state: GameState): GameState {
  return {
    ...state,
    players: [
      {
        id: "good_1",
        discordUserId: "discord_good",
        displayName: "Good",
        seat: 1,
        alive: true,
        roleId: "test_keeper",
        team: "townsfolk",
        alignment: "good",
        deadVoteAvailable: true
      },
      {
        id: "evil_1",
        discordUserId: "discord_evil",
        displayName: "Evil",
        seat: 2,
        alive: true,
        roleId: "test_demon",
        team: "demon",
        alignment: "evil",
        deadVoteAvailable: true
      }
    ]
  };
}

describe("basic victory", () => {
  it("gives evil victory when a living demon reaches two living players", () => {
    const state = withPlayers(createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" }));

    expect(checkBasicVictory(state)).toBe("evil");
  });

  it("gives good victory when no evil players remain alive", () => {
    const state = withPlayers(createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" }));
    const next = {
      ...state,
      players: state.players.map((player) => (player.alignment === "evil" ? { ...player, alive: false } : player))
    };

    expect(checkBasicVictory(next)).toBe("good");
  });
});
