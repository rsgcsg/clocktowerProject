import { describe, expect, it } from "vitest";
import { advancePhase, createInitialGameState, RuleViolation } from "../src/index.js";

describe("phase advancement", () => {
  it("advances setup into first night", () => {
    const state = createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" });

    const next = advancePhase(state);

    expect(next.phase).toBe("firstNight");
    expect(next.nightNumber).toBe(1);
  });

  it("rejects illegal jumps", () => {
    const state = createInitialGameState({ id: "game_1", roomCode: "ROOM", ownerId: "storyteller" });

    expect(() => advancePhase(state, "execution")).toThrow(RuleViolation);
  });
});

