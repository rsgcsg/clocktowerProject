import { describe, expect, it } from "vitest";
import { GameOrchestrator, InMemoryGameStore } from "../src/index.js";

describe("GameOrchestrator audit persistence", () => {
  it("persists rejected action audits", async () => {
    const store = new InMemoryGameStore();
    const orchestrator = new GameOrchestrator(store);

    const result = await orchestrator.submitAction({
      type: "advancePhase",
      actor: { type: "human", id: "not_storyteller" },
      gameId: "missing_game",
      input: {},
      requestId: "request_rejected",
      createdAt: "2026-01-01T00:00:00.000Z"
    });

    expect(result.accepted).toBe(false);
    expect(store.getAuditLog()).toEqual([
      expect.objectContaining({
        requestId: "request_rejected",
        actionType: "advancePhase",
        accepted: false
      })
    ]);
  });
});
