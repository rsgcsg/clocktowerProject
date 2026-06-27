import type { Server } from "socket.io";
import { z } from "zod";
import type { GameState } from "@clocktower/shared";

const SubscribeSchema = z.object({
  roomCode: z.string().min(3).max(32),
  viewerDiscordUserId: z.string().min(1)
});

export interface ActivityStateBroadcaster {
  broadcastGameState(
    state: GameState,
    buildSession: (state: GameState, viewerDiscordUserId: string) => unknown
  ): Promise<void> | void;
}

export class ActivitySocketHub implements ActivityStateBroadcaster {
  private io?: Server;
  private readonly subscriptionsBySocketId = new Map<string, ActivitySocketSubscription>();
  private readonly socketIdsByRoomCode = new Map<string, Set<string>>();

  attach(io: Server): void {
    this.io = io;

    io.on("connection", (socket) => {
      socket.emit("system:ready", { ok: true });

      socket.on("activity:subscribe", (payload) => {
        const parsed = SubscribeSchema.safeParse(payload);
        if (!parsed.success) {
          socket.emit("activity:error", { error: "Invalid activity socket subscription" });
          return;
        }

        this.removeSubscription(socket.id);
        const subscription = {
          roomCode: normalizeRoomCode(parsed.data.roomCode),
          viewerDiscordUserId: parsed.data.viewerDiscordUserId
        };
        this.subscriptionsBySocketId.set(socket.id, subscription);
        getOrCreateRoomSet(this.socketIdsByRoomCode, subscription.roomCode).add(socket.id);
        socket.join(activityRoomName(subscription.roomCode));
        socket.emit("activity:subscribed", { ok: true, roomCode: subscription.roomCode });
      });

      socket.on("disconnect", () => {
        this.removeSubscription(socket.id);
      });
    });
  }

  async broadcastGameState(
    state: GameState,
    buildSession: (state: GameState, viewerDiscordUserId: string) => unknown
  ): Promise<void> {
    const io = this.io;
    if (!io) {
      return;
    }

    const roomCode = normalizeRoomCode(state.roomCode);
    const socketIds = this.socketIdsByRoomCode.get(roomCode);
    if (!socketIds?.size) {
      return;
    }

    for (const socketId of socketIds) {
      const socket = io.sockets.sockets.get(socketId);
      const subscription = this.subscriptionsBySocketId.get(socketId);
      if (!socket || !subscription) {
        this.removeSubscription(socketId);
        continue;
      }

      socket.emit("activity:session", buildSession(state, subscription.viewerDiscordUserId));
    }
  }

  private removeSubscription(socketId: string): void {
    const subscription = this.subscriptionsBySocketId.get(socketId);
    if (!subscription) {
      return;
    }

    this.subscriptionsBySocketId.delete(socketId);
    const socketIds = this.socketIdsByRoomCode.get(subscription.roomCode);
    socketIds?.delete(socketId);
    if (socketIds?.size === 0) {
      this.socketIdsByRoomCode.delete(subscription.roomCode);
    }
  }
}

interface ActivitySocketSubscription {
  roomCode: string;
  viewerDiscordUserId: string;
}

function normalizeRoomCode(roomCode: string): string {
  return roomCode.trim().toUpperCase();
}

function activityRoomName(roomCode: string): string {
  return `activity:${normalizeRoomCode(roomCode)}`;
}

function getOrCreateRoomSet(map: Map<string, Set<string>>, roomCode: string): Set<string> {
  const existing = map.get(roomCode);
  if (existing) {
    return existing;
  }

  const created = new Set<string>();
  map.set(roomCode, created);
  return created;
}
