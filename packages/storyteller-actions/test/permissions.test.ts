import { describe, expect, it } from "vitest";
import { dispatchStorytellerAction } from "../src/index.js";
import { createInitialGameState } from "@clocktower/rules-engine";
import { troubleBrewingRoles, troubleBrewingScript } from "@clocktower/content";
import type { StorytellerActionEnvelope } from "@clocktower/shared";

describe("storyteller action permissions", () => {
  it("rejects AI actions while the agent is paused", () => {
    const state = { ...createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" }), agentMode: "paused" as const };
    const action: StorytellerActionEnvelope = {
      type: "advancePhase",
      actor: { type: "ai", id: "ai_storyteller" },
      gameId: state.id,
      input: {},
      requestId: "request_1",
      createdAt: "2026-01-01T00:00:00.000Z"
    };

    const result = dispatchStorytellerAction(action, { state });

    expect(result.accepted).toBe(false);
    expect(result.error).toContain("not allowed");
  });

  it("allows a human storyteller to advance phase through the interface", () => {
    const state = createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" });
    const action: StorytellerActionEnvelope = {
      type: "advancePhase",
      actor: { type: "human", id: "storyteller" },
      gameId: state.id,
      input: {},
      requestId: "request_2",
      createdAt: "2026-01-01T00:00:00.000Z"
    };

    const result = dispatchStorytellerAction(action, { state });

    expect(result.accepted).toBe(true);
    expect(result.state?.phase).toBe("firstNight");
  });

  it("chooses a registered script through content context", () => {
    const state = createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" });
    const action: StorytellerActionEnvelope = {
      type: "chooseScript",
      actor: { type: "human", id: "storyteller" },
      gameId: state.id,
      input: { scriptId: "trouble-brewing" },
      requestId: "request_script",
      createdAt: "2026-01-01T00:00:00.000Z"
    };

    const result = dispatchStorytellerAction(action, { state, script: troubleBrewingScript, roles: troubleBrewingRoles });

    expect(result.accepted).toBe(true);
    expect(result.state?.scriptId).toBe("trouble-brewing");
  });

  it("adds a player through the action interface", () => {
    const state = createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" });
    const action: StorytellerActionEnvelope = {
      type: "addPlayer",
      actor: { type: "human", id: "discord_player_1" },
      gameId: state.id,
      input: { discordUserId: "discord_player_1", displayName: "Player One" },
      requestId: "request_add_player",
      createdAt: "2026-01-01T00:00:00.000Z"
    };

    const result = dispatchStorytellerAction(action, { state, idFactory: () => "fixed_id" });

    expect(result.accepted).toBe(true);
    expect(result.state?.players).toHaveLength(1);
    expect(result.state?.players[0]).toMatchObject({
      id: "fixed_id",
      discordUserId: "discord_player_1",
      displayName: "Player One",
      seat: 1
    });
  });

  it("allows only the room owner to add a storyteller", () => {
    const state = createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" });
    const accepted = dispatchStorytellerAction(
      {
        type: "addStoryteller",
        actor: { type: "human", id: "storyteller" },
        gameId: state.id,
        input: { discordUserId: "assistant_storyteller" },
        requestId: "request_add_st",
        createdAt: "2026-01-01T00:00:00.000Z"
      },
      { state }
    );

    expect(accepted.accepted).toBe(true);
    expect(accepted.state?.storytellerIds).toContain("assistant_storyteller");

    const rejected = dispatchStorytellerAction(
      {
        type: "addStoryteller",
        actor: { type: "human", id: "assistant_storyteller" },
        gameId: state.id,
        input: { discordUserId: "other_storyteller" },
        requestId: "request_add_st_rejected",
        createdAt: "2026-01-01T00:00:00.000Z"
      },
      { state: accepted.state }
    );

    expect(rejected.accepted).toBe(false);
  });

  it("assigns roles only through rule-checked context", () => {
    const state = {
      ...createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" }),
      players: [
        {
          id: "player_1",
          discordUserId: "discord_1",
          displayName: "One",
          seat: 1,
          alive: true,
          deadVoteAvailable: true
        },
        {
          id: "player_2",
          discordUserId: "discord_2",
          displayName: "Two",
          seat: 2,
          alive: true,
          deadVoteAvailable: true
        },
        {
          id: "player_3",
          discordUserId: "discord_3",
          displayName: "Three",
          seat: 3,
          alive: true,
          deadVoteAvailable: true
        },
        {
          id: "player_4",
          discordUserId: "discord_4",
          displayName: "Four",
          seat: 4,
          alive: true,
          deadVoteAvailable: true
        },
        {
          id: "player_5",
          discordUserId: "discord_5",
          displayName: "Five",
          seat: 5,
          alive: true,
          deadVoteAvailable: true
        }
      ]
    };
    const action: StorytellerActionEnvelope = {
      type: "assignRoles",
      actor: { type: "human", id: "storyteller" },
      gameId: state.id,
      input: {
        assignments: [
          { playerId: "player_1", roleId: "tb_washerwoman" },
          { playerId: "player_2", roleId: "tb_chef" },
          { playerId: "player_3", roleId: "tb_saint" },
          { playerId: "player_4", roleId: "tb_poisoner" },
          { playerId: "player_5", roleId: "tb_imp" }
        ]
      },
      requestId: "request_3",
      createdAt: "2026-01-01T00:00:00.000Z"
    };

    const result = dispatchStorytellerAction(action, { state, roles: troubleBrewingRoles, script: troubleBrewingScript });

    expect(result.accepted).toBe(true);
    expect(result.state?.players.find((player) => player.id === "player_5")?.team).toBe("demon");
  });
});
