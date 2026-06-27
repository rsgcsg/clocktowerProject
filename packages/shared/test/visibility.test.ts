import { describe, expect, it } from "vitest";
import { toPlayerGameView, type GameState } from "../src/index.js";

describe("player view visibility", () => {
  it("only includes the current player's private info and role details", () => {
    const state: GameState = {
      id: "game_1",
      roomCode: "ROOM",
      ownerId: "human_storyteller",
      storytellerIds: ["human_storyteller"],
      phase: "day",
      dayNumber: 1,
      nightNumber: 0,
      agentMode: "manual",
      players: [
        {
          id: "player_a",
          discordUserId: "discord_a",
          displayName: "A",
          seat: 1,
          alive: true,
          roleId: "test_keeper",
          team: "townsfolk",
          alignment: "good",
          deadVoteAvailable: true
        },
        {
          id: "player_b",
          discordUserId: "discord_b",
          displayName: "B",
          seat: 2,
          alive: true,
          roleId: "test_demon",
          team: "demon",
          alignment: "evil",
          deadVoteAvailable: true
        }
      ],
      nominations: [],
      nightActionRequests: [
        {
          id: "night_a",
          night: 1,
          playerId: "player_a",
          roleId: "test_keeper",
          targetPlayerIds: [],
          status: "requested",
          createdAt: "2026-01-01T00:00:00.000Z"
        },
        {
          id: "night_b",
          night: 1,
          playerId: "player_b",
          roleId: "test_demon",
          targetPlayerIds: ["player_a"],
          status: "submitted",
          createdAt: "2026-01-01T00:00:00.000Z",
          submittedAt: "2026-01-01T00:01:00.000Z"
        }
      ],
      privateInfo: [
        { id: "info_a", recipientPlayerId: "player_a", message: "Your clue", createdAt: "2026-01-01T00:00:00.000Z" },
        { id: "info_b", recipientPlayerId: "player_b", message: "Their clue", createdAt: "2026-01-01T00:00:00.000Z" }
      ],
      announcements: [],
      statusEffects: [],
      eventIds: []
    };

    const view = toPlayerGameView(state, "player_a");

    expect(view.self?.roleId).toBe("test_keeper");
    expect(view.players.find((player) => player.id === "player_b")).not.toHaveProperty("roleId");
    expect(view.nightActionRequests).toHaveLength(1);
    expect(view.nightActionRequests[0]?.id).toBe("night_a");
    expect(JSON.stringify(view)).not.toContain("night_b");
    expect(view.privateInfo).toEqual([{ id: "info_a", message: "Your clue", createdAt: "2026-01-01T00:00:00.000Z" }]);
  });
});
