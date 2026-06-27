import { describe, expect, it } from "vitest";
import type { GameState } from "@clocktower/shared";
import {
  castVote,
  closeVote,
  createInitialGameState,
  executePlayer,
  getCurrentExecutionCandidate,
  killPlayer,
  requestNightAction,
  RuleViolation,
  sendPrivateInfo,
  startNomination,
  submitNightAction
} from "../src/index.js";

describe("gameplay rules", () => {
  it("handles night action requests, player submission, and private info", () => {
    let state = makeRunningState("firstNight");

    state = requestNightAction(state, {
      id: "night_request_1",
      playerId: "player_1",
      roleId: "tb_washerwoman",
      createdAt: "2026-01-01T00:00:00.000Z"
    });
    state = submitNightAction(state, {
      requestId: "night_request_1",
      targetPlayerIds: ["player_2"],
      actorDiscordUserId: "discord_1",
      submittedAt: "2026-01-01T00:01:00.000Z"
    });
    state = sendPrivateInfo(state, {
      id: "info_1",
      recipientPlayerId: "player_1",
      message: "Your clue resolves.",
      createdAt: "2026-01-01T00:02:00.000Z"
    });

    expect(state.nightActionRequests[0]).toMatchObject({ status: "submitted", targetPlayerIds: ["player_2"] });
    expect(state.privateInfo).toHaveLength(1);
  });

  it("requires players to submit only their own night action", () => {
    let state = makeRunningState("firstNight");
    state = requestNightAction(state, {
      id: "night_request_1",
      playerId: "player_1",
      roleId: "tb_washerwoman",
      createdAt: "2026-01-01T00:00:00.000Z"
    });

    expect(() =>
      submitNightAction(state, {
        requestId: "night_request_1",
        targetPlayerIds: ["player_2"],
        actorDiscordUserId: "discord_2",
        submittedAt: "2026-01-01T00:01:00.000Z"
      })
    ).toThrow(RuleViolation);
  });

  it("runs nomination, voting, execution, and consumes a dead vote", () => {
    let state = makeRunningState("day");
    state = killPlayer(state, "player_3");
    state = startNomination(state, {
      id: "nomination_1",
      nominatorPlayerId: "player_1",
      nomineePlayerId: "player_5",
      actorDiscordUserId: "storyteller"
    });
    state = castVote(state, { nominationId: "nomination_1", voterPlayerId: "player_1", vote: true, actorDiscordUserId: "storyteller" });
    state = castVote(state, { nominationId: "nomination_1", voterPlayerId: "player_2", vote: true, actorDiscordUserId: "storyteller" });
    state = castVote(state, { nominationId: "nomination_1", voterPlayerId: "player_3", vote: true, actorDiscordUserId: "storyteller" });
    state = closeVote(state, "nomination_1");

    expect(state.phase).toBe("day");
    expect(state.players.find((player) => player.id === "player_3")?.deadVoteAvailable).toBe(false);

    state = executePlayer(state, "player_5");

    expect(state.phase).toBe("night");
    expect(state.players.find((player) => player.id === "player_5")?.alive).toBe(false);
  });

  it("rejects nominations from dead players", () => {
    let state = makeRunningState("day");
    state = killPlayer(state, "player_1");

    expect(() =>
      startNomination(state, {
        id: "nomination_dead",
        nominatorPlayerId: "player_1",
        nomineePlayerId: "player_5",
        actorDiscordUserId: "discord_1"
      })
    ).toThrow(RuleViolation);
  });

  it("has no execution candidate when the highest closed nominations are tied", () => {
    let state = makeRunningState("day");
    state = startNomination(state, {
      id: "nomination_1",
      nominatorPlayerId: "player_1",
      nomineePlayerId: "player_4",
      actorDiscordUserId: "discord_1"
    });
    state = castVote(state, { nominationId: "nomination_1", voterPlayerId: "player_1", vote: true, actorDiscordUserId: "discord_1" });
    state = castVote(state, { nominationId: "nomination_1", voterPlayerId: "player_2", vote: true, actorDiscordUserId: "storyteller" });
    state = castVote(state, { nominationId: "nomination_1", voterPlayerId: "player_3", vote: true, actorDiscordUserId: "storyteller" });
    state = closeVote(state, "nomination_1");

    state = startNomination(state, {
      id: "nomination_2",
      nominatorPlayerId: "player_2",
      nomineePlayerId: "player_5",
      actorDiscordUserId: "discord_2"
    });
    state = castVote(state, { nominationId: "nomination_2", voterPlayerId: "player_1", vote: true, actorDiscordUserId: "storyteller" });
    state = castVote(state, { nominationId: "nomination_2", voterPlayerId: "player_2", vote: true, actorDiscordUserId: "discord_2" });
    state = castVote(state, { nominationId: "nomination_2", voterPlayerId: "player_3", vote: true, actorDiscordUserId: "storyteller" });
    state = closeVote(state, "nomination_2");

    expect(getCurrentExecutionCandidate(state)).toBeUndefined();
    expect(() => executePlayer(state, "player_5")).toThrow(RuleViolation);
  });
});

function makeRunningState(phase: GameState["phase"]): GameState {
  return {
    ...createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" }),
    phase,
    dayNumber: phase === "day" ? 1 : 0,
    nightNumber: phase === "firstNight" ? 1 : 0,
    scriptId: "trouble-brewing",
    players: [
      makePlayer("player_1", "discord_1", 1, "tb_washerwoman", "townsfolk", "good"),
      makePlayer("player_2", "discord_2", 2, "tb_librarian", "townsfolk", "good"),
      makePlayer("player_3", "discord_3", 3, "tb_investigator", "townsfolk", "good"),
      makePlayer("player_4", "discord_4", 4, "tb_poisoner", "minion", "evil"),
      makePlayer("player_5", "discord_5", 5, "tb_imp", "demon", "evil")
    ]
  };
}

function makePlayer(
  id: string,
  discordUserId: string,
  seat: number,
  roleId: string,
  team: "townsfolk" | "outsider" | "minion" | "demon",
  alignment: "good" | "evil"
) {
  return {
    id,
    discordUserId,
    displayName: id,
    seat,
    alive: true,
    roleId,
    team,
    alignment,
    deadVoteAvailable: true
  };
}
