import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { GameOrchestrator, InMemoryGameStore } from "@clocktower/orchestrator";
import {
  BaseActionEnvelopeSchema,
  toPlayerGameView,
  toStorytellerGameView,
  type StorytellerActionEnvelope
} from "@clocktower/shared";
import { env } from "./env.js";

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    credentials: true
  }
});

const orchestrator = new GameOrchestrator(new InMemoryGameStore());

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
  response.status(result.accepted ? 200 : 422).json(result);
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

io.on("connection", (socket) => {
  socket.emit("system:ready", { ok: true });
});

server.listen(env.PORT, () => {
  console.log(`Clocktower API listening on port ${env.PORT}`);
});
