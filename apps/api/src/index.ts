import express, { type Express } from "express";
import cors from "cors";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { Server } from "socket.io";
import { PrismaGameStore } from "@clocktower/db";
import { GameOrchestrator, InMemoryGameStore } from "@clocktower/orchestrator";
import {
  BaseActionEnvelopeSchema,
  toPlayerGameView,
  toStorytellerGameView,
  type StorytellerActionEnvelope
} from "@clocktower/shared";
import { z } from "zod";
import {
  ActivityRoomService,
  ActivitySessionSchema,
  AutoAssignSchema,
  RoomCreateSchema,
  RoomJoinSchema,
  RoomServiceError
} from "./activity-room-service.js";
import { ActivitySocketHub, type ActivityStateBroadcaster } from "./activity-socket-hub.js";
import { env } from "./env.js";

const DiscordTokenSchema = z.object({
  code: z.string().min(1)
});

const ActivityActionSchema = z.object({
  viewerDiscordUserId: z.string().min(1),
  action: BaseActionEnvelopeSchema
});

export interface ClocktowerApiOptions {
  orchestrator?: GameOrchestrator;
  broadcaster?: ActivityStateBroadcaster;
}

export function createClocktowerApi(options: ClocktowerApiOptions = {}): Express {
  const app = express();
  const orchestrator = options.orchestrator ?? createDefaultOrchestrator();
  const roomService = new ActivityRoomService(orchestrator);
  const broadcaster = options.broadcaster;

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json());

  app.get("/health", (_request, response) => {
    response.json({ ok: true, service: "clocktower-api" });
  });

  app.get("/api/meta", (_request, response) => {
    response.json({
      name: "Clocktower Storyteller OS",
      mvp: true,
      agentMode: env.AGENT_MODE
    });
  });

  app.post("/api/discord/token", async (request, response) => {
    const parsed = DiscordTokenSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ ok: false, error: "Invalid Discord authorization code payload" });
      return;
    }

    if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
      response.status(500).json({ ok: false, error: "Discord OAuth credentials are not configured" });
      return;
    }

    const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.DISCORD_CLIENT_ID,
        client_secret: env.DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code: parsed.data.code
      })
    });

    const tokenBody = (await tokenResponse.json()) as unknown;
    if (!tokenResponse.ok) {
      response.status(502).json({ ok: false, error: "Discord token exchange failed" });
      return;
    }

    response.json(tokenBody);
  });

  app.post("/api/activity/session", async (request, response) => {
    const parsed = ActivitySessionSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ ok: false, error: "Invalid activity session payload" });
      return;
    }

    response.json(await roomService.bootstrap(parsed.data));
  });

  app.post("/api/rooms", async (request, response) => {
    const parsed = RoomCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ ok: false, error: "Invalid room creation payload" });
      return;
    }

    const result = await sendRoomServiceResponse(response, () => roomService.createRoom(parsed.data));
    if (result) {
      void broadcastGameById(orchestrator, roomService, broadcaster, result.session.gameId);
    }
  });

  app.post("/api/rooms/:roomCode/join", async (request, response) => {
    const parsed = RoomJoinSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ ok: false, error: "Invalid room join payload" });
      return;
    }

    const result = await sendRoomServiceResponse(response, () => roomService.joinRoom(request.params.roomCode, parsed.data));
    if (result) {
      void broadcastGameById(orchestrator, roomService, broadcaster, result.session.gameId);
    }
  });

  app.post("/api/activity/actions", async (request, response) => {
    const parsed = ActivityActionSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ ok: false, error: "Invalid activity action payload" });
      return;
    }

    const action: StorytellerActionEnvelope = {
      ...parsed.data.action,
      input: parsed.data.action.input
    };
    const result = await orchestrator.submitAction(action);
    if (!result.accepted || !result.state) {
      response.status(422).json({ ok: false, error: result.error ?? "Action rejected", audit: result.audit });
      return;
    }

    response.json({
      ok: true,
      events: result.events,
      audit: result.audit,
      session: roomService.buildActivitySessionResponse(result.state, parsed.data.viewerDiscordUserId)
    });
    void broadcaster?.broadcastGameState(result.state, roomService.buildActivitySessionResponse.bind(roomService));
  });

  app.post("/api/games/:gameId/auto-assign-roles", async (request, response) => {
    const parsed = AutoAssignSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ ok: false, error: "Invalid auto assignment payload" });
      return;
    }

    const result = await sendRoomServiceResponse(response, () => roomService.autoAssignRoles(request.params.gameId, parsed.data.actorId));
    if (result) {
      void broadcastGameById(orchestrator, roomService, broadcaster, result.session.gameId);
    }
  });

  app.post("/api/actions", async (request, response) => {
    const parsed = BaseActionEnvelopeSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ ok: false, error: "Invalid action envelope" });
      return;
    }

    const envelope: StorytellerActionEnvelope = {
      ...parsed.data,
      input: parsed.data.input
    };
    const result = await orchestrator.submitAction(envelope);
    response.status(result.accepted ? 200 : 422).json({
      accepted: result.accepted,
      events: result.events,
      audit: result.audit,
      error: result.error
    });
    if (result.accepted && result.state) {
      void broadcaster?.broadcastGameState(result.state, roomService.buildActivitySessionResponse.bind(roomService));
    }
  });

  app.get("/api/games/:gameId/player/:playerId", async (request, response) => {
    const state = await orchestrator.getGame(request.params.gameId);
    if (!state) {
      response.status(404).json({ ok: false, error: "Game not found" });
      return;
    }

    response.json(toPlayerGameView(state, request.params.playerId));
  });

  app.get("/api/games/:gameId/storyteller", async (request, response) => {
    const state = await orchestrator.getGame(request.params.gameId);
    const actorId = typeof request.query.actorId === "string" ? request.query.actorId : undefined;
    if (!state) {
      response.status(404).json({ ok: false, error: "Game not found" });
      return;
    }

    if (!actorId || (state.ownerId !== actorId && !state.storytellerIds.includes(actorId))) {
      response.status(403).json({ ok: false, error: "Storyteller access required" });
      return;
    }

    response.json(toStorytellerGameView(state));
  });

  return app;
}

function createDefaultOrchestrator(): GameOrchestrator {
  if (env.DATABASE_URL && env.NODE_ENV !== "test") {
    return new GameOrchestrator(new PrismaGameStore());
  }

  return new GameOrchestrator(new InMemoryGameStore());
}

async function sendRoomServiceResponse<TResponse>(
  response: express.Response,
  action: () => Promise<TResponse>
): Promise<TResponse | undefined> {
  try {
    const result = await action();
    response.json(result);
    return result;
  } catch (error) {
    if (error instanceof RoomServiceError) {
      response.status(error.status).json({ ok: false, error: error.message, audit: error.audit });
      return undefined;
    }

    throw error;
  }
}

async function broadcastGameById(
  orchestrator: GameOrchestrator,
  roomService: ActivityRoomService,
  broadcaster: ActivityStateBroadcaster | undefined,
  gameId: string
): Promise<void> {
  if (!broadcaster) {
    return;
  }

  const state = await orchestrator.getGame(gameId);
  if (state) {
    await broadcaster.broadcastGameState(state, roomService.buildActivitySessionResponse.bind(roomService));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const broadcaster = new ActivitySocketHub();
  const app = createClocktowerApi({ broadcaster });
  const server = createServer(app);
  const io = new Server(server, {
    cors: {
      origin: true,
      credentials: true
    }
  });

  broadcaster.attach(io);

  server.listen(env.PORT, () => {
    console.log(`Clocktower API listening on port ${env.PORT}`);
  });
}
