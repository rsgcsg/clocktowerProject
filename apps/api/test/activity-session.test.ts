import { createServer, type Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createClocktowerApi } from "../src/index.js";

let server: Server;
let baseUrl: string;

beforeEach(async () => {
  server = createServer(createClocktowerApi());
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Could not resolve test server address");
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterEach(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe("activity room API", () => {
  it("runs the playable room flow while keeping player views private", async () => {
    const bootstrap = await postJson<ActivityBootstrapResponse>("/api/activity/session", activityUser("discord_storyteller", "Storyteller"));
    expect(bootstrap.mode).toBe("lobby");
    expect(bootstrap.session).toBeUndefined();

    const created = await postJson<RoomResponse>("/api/rooms", {
      ...activityUser("discord_storyteller", "Storyteller"),
      scriptId: "trouble-brewing",
      targetPlayerCount: 5
    });
    const storytellerSession = created.session;
    expect(storytellerSession.mode).toBe("storyteller");
    expect(storytellerSession.roomCode).toMatch(/^BELL-/);
    expect(storytellerSession.targetPlayerCount).toBe(5);
    expect(storytellerSession.view.visibility).toBe("storyteller");

    const activeBootstrap = await postJson<ActivityBootstrapResponse>(
      "/api/activity/session",
      activityUser("discord_storyteller", "Storyteller")
    );
    expect(activeBootstrap.mode).toBe("active");
    expect(activeBootstrap.session?.roomCode).toBe(storytellerSession.roomCode);

    const strangerBootstrap = await postJson<ActivityBootstrapResponse>("/api/activity/session", activityUser("discord_stranger", "Stranger"));
    expect(strangerBootstrap.mode).toBe("lobby");
    expect(strangerBootstrap.activeRoomCode).toBe(storytellerSession.roomCode);
    expect(strangerBootstrap.session).toBeUndefined();

    for (let index = 1; index <= 5; index += 1) {
      const joined = await joinRoom(storytellerSession.roomCode, `discord_player_${index}`, `Player ${index}`);
      expect(joined.session.mode).toBe("player");
      expect(joined.session.view.players).toHaveLength(index);
      expect("visibility" in joined.session.view).toBe(false);
    }

    const fullRoomAttempt = await fetch(`${baseUrl}/api/rooms/${storytellerSession.roomCode}/join`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(activityUser("discord_player_6", "Player 6"))
    });
    expect(fullRoomAttempt.status).toBe(422);

    const assigned = await postJson<ActivityActionResponse>(`/api/games/${storytellerSession.gameId}/auto-assign-roles`, {
      actorId: "discord_storyteller"
    });

    expect(assigned.session.mode).toBe("storyteller");
    expect(assigned.session.view.players.every((player) => "roleId" in player)).toBe(true);
    const playerIds = new Map(assigned.session.view.players.map((player) => [player.displayName, requireId(player.id)]));
    const player1Id = playerIds.get("Player 1")!;
    const player2Id = playerIds.get("Player 2")!;
    const player3Id = playerIds.get("Player 3")!;
    const player4Id = playerIds.get("Player 4")!;
    const player5Id = playerIds.get("Player 5")!;

    const assignedPlayerView = await joinRoom(storytellerSession.roomCode, "discord_player_1", "Player 1");
    expect(assignedPlayerView.session.view.self?.roleId).toBe("tb_washerwoman");
    expect(assignedPlayerView.session.view.players.find((player) => player.displayName === "Player 5")).not.toHaveProperty("roleId");
    expect(JSON.stringify(assignedPlayerView.session.view)).not.toContain("tb_imp");

    const addedStoryteller = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "addStoryteller",
      input: { discordUserId: "discord_assistant" }
    });
    expect(addedStoryteller.session.view.storytellerIds).toContain("discord_assistant");
    const assistantStorytellerSession = await joinRoom(storytellerSession.roomCode, "discord_assistant", "Assistant");
    expect(assistantStorytellerSession.session.mode).toBe("storyteller");

    let flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "startGame",
      input: {}
    });
    expect(flow.session.view.phase).toBe("firstNight");
    expect(flow.session.view.abilityPrompts?.map((prompt) => prompt.roleId)).toContain("tb_washerwoman");

    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "resumeAgent",
      input: { reason: "test assisted mode" }
    });
    expect(flow.session.view.agentMode).toBe("assisted");
    expect(flow.session.view.aiProposal?.proposedAction.type).toBe("checkVictory");

    const joinAfterStart = await fetch(`${baseUrl}/api/rooms/${storytellerSession.roomCode}/join`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(activityUser("discord_late", "Late Player"))
    });
    expect(joinAfterStart.status).toBe(422);

    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "requestNightAction",
      input: { playerId: player1Id, roleId: "tb_washerwoman", prompt: "Pick one player." }
    });
    const requestId = flow.session.view.nightActionRequests[0]?.id;
    expect(requestId).toBeTruthy();

    const nightPlayerSession = await joinRoom(storytellerSession.roomCode, "discord_player_1", "Player 1");
    expect(nightPlayerSession.session.view.nightActionRequests).toHaveLength(1);

    const submittedNight = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_player_1", {
      type: "submitNightAction",
      input: { requestId, targetPlayerIds: [player2Id] }
    });
    expect(submittedNight.session.view.nightActionRequests[0]?.status).toBe("submitted");

    await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "sendPrivateInfo",
      input: { recipientPlayerId: player1Id, message: "Player 2 might be safe." }
    });
    await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "publishAnnouncement",
      input: { message: "Dawn breaks." }
    });
    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "advancePhase",
      input: {}
    });
    expect(flow.session.view.phase).toBe("day");

    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_player_1", {
      type: "startNomination",
      input: { nominatorPlayerId: player1Id, nomineePlayerId: player4Id }
    });
    const nominationId = flow.session.view.nominations[0]?.id;
    expect(nominationId).toBeTruthy();

    for (const [actorId, voterPlayerId] of [
      ["discord_player_1", player1Id],
      ["discord_player_2", player2Id],
      ["discord_player_3", player3Id]
    ] as const) {
      await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, actorId, {
        type: "castVote",
        input: { nominationId, voterPlayerId, vote: true }
      });
    }
    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "closeVote",
      input: { nominationId }
    });
    expect(flow.session.view.phase).toBe("day");

    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "executePlayer",
      input: { playerId: player4Id }
    });
    expect(flow.session.view.phase).toBe("night");

    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "killPlayer",
      input: { playerId: player3Id, reason: "Imp attack" }
    });
    expect(flow.session.view.players.find((player) => player.id === player3Id)?.alive).toBe(false);

    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "checkVictory",
      input: {}
    });
    expect(flow.session.view.phase).toBe("night");
    expect(flow.session.view.winner).toBeUndefined();

    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "advancePhase",
      input: {}
    });
    expect(flow.session.view.phase).toBe("day");

    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_player_1", {
      type: "startNomination",
      input: { nominatorPlayerId: player1Id, nomineePlayerId: player5Id }
    });
    const secondNominationId = flow.session.view.nominations.at(-1)?.id;
    expect(secondNominationId).toBeTruthy();

    for (const [actorId, voterPlayerId] of [
      ["discord_player_1", player1Id],
      ["discord_player_2", player2Id]
    ] as const) {
      await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, actorId, {
        type: "castVote",
        input: { nominationId: secondNominationId, voterPlayerId, vote: true }
      });
    }
    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "closeVote",
      input: { nominationId: secondNominationId }
    });
    expect(flow.session.view.phase).toBe("day");

    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "executePlayer",
      input: { playerId: player5Id }
    });
    flow = await submitActivityAction<ActivityActionResponse>(storytellerSession.gameId, "discord_storyteller", {
      type: "checkVictory",
      input: {}
    });
    expect(flow.session.view.phase).toBe("ended");
    expect(flow.session.view.winner).toBe("good");

    const playerSession = await joinRoom(storytellerSession.roomCode, "discord_player_1", "Player 1");
    expect(playerSession.session.mode).toBe("player");
    expect(playerSession.session.playerId).toBeTruthy();
    expect("visibility" in playerSession.session.view).toBe(false);
    expect(playerSession.session.view.self?.roleId).toBe("tb_washerwoman");
    expect(playerSession.session.view.players.find((player) => player.displayName === "Player 5")).not.toHaveProperty("roleId");
    expect(JSON.stringify(playerSession.session.view)).not.toContain("tb_imp");
    expect(playerSession.session.view.privateInfo).toEqual([
      { id: expect.any(String), message: "Player 2 might be safe.", createdAt: expect.any(String) }
    ]);

    const player2Session = await joinRoom(storytellerSession.roomCode, "discord_player_2", "Player 2");
    expect(player2Session.session.view.privateInfo).toEqual([]);

    const forbidden = await fetch(`${baseUrl}/api/games/${storytellerSession.gameId}/storyteller?actorId=discord_player_1`);
    expect(forbidden.status).toBe(403);
  });

  it("does not return full state from the generic action endpoint", async () => {
    const created = await postJson<GenericActionResponse>("/api/actions", {
      type: "createGame",
      actor: { type: "human", id: "owner" },
      gameId: "game_generic",
      input: { roomCode: "ROOM", ownerId: "owner", targetPlayerCount: 5 },
      requestId: "req_generic",
      createdAt: "2026-01-01T00:00:00.000Z"
    });

    expect(created.accepted).toBe(true);
    expect(created).not.toHaveProperty("state");
  });
});

interface ActivityBootstrapResponse {
  mode: "lobby" | "active";
  activeRoomCode?: string;
  session?: ActivitySessionResponse;
}

interface RoomResponse {
  session: ActivitySessionResponse;
}

interface ActivitySessionResponse {
  gameId: string;
  roomCode: string;
  playerId?: string;
  targetPlayerCount?: number;
  mode: "storyteller" | "player";
  view: {
    visibility?: "storyteller";
    phase: string;
    winner?: "good" | "evil";
    self?: { roleId?: string };
    players: Array<{ id?: string; displayName: string; roleId?: string; alive?: boolean }>;
    nominations: Array<{ id: string }>;
    nightActionRequests: Array<{ id: string; status: string }>;
    privateInfo: Array<{ id: string; message: string; createdAt: string }>;
    storytellerIds?: string[];
    agentMode?: string;
    abilityPrompts?: Array<{ roleId: string }>;
    aiProposal?: { proposedAction: { type: string } };
  };
}

interface ActivityActionResponse {
  session: ActivitySessionResponse;
}

interface GenericActionResponse {
  accepted: boolean;
}

function activityUser(discordUserId: string, displayName: string) {
  return {
    discordUserId,
    displayName,
    guildId: "guild_1",
    channelId: "channel_1",
    instanceId: `instance_${discordUserId}`,
    platform: "desktop"
  };
}

function joinRoom(roomCode: string, discordUserId: string, displayName: string): Promise<RoomResponse> {
  return postJson<RoomResponse>(`/api/rooms/${roomCode}/join`, activityUser(discordUserId, displayName));
}

async function postJson<TResponse>(path: string, body: unknown): Promise<TResponse> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = (await response.json()) as unknown;
  if (!response.ok) {
    throw new Error(JSON.stringify(data));
  }
  return data as TResponse;
}

async function submitActivityAction<TResponse>(
  gameId: string,
  actorId: string,
  action: { type: string; input: unknown }
): Promise<TResponse> {
  return postJson<TResponse>("/api/activity/actions", {
    viewerDiscordUserId: actorId,
    action: {
      type: action.type,
      actor: { type: "human", id: actorId },
      gameId,
      input: action.input,
      requestId: `req_${action.type}_${crypto.randomUUID()}`,
      createdAt: "2026-01-01T00:00:00.000Z"
    }
  });
}

function requireId(value: string | undefined): string {
  if (!value) {
    throw new Error("Expected player id");
  }
  return value;
}
