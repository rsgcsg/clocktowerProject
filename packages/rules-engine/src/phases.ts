import type { GamePhase, GameState } from "@clocktower/shared";
import { RuleViolation } from "./errors.js";

const PHASE_ORDER: Record<GamePhase, GamePhase[]> = {
  setup: ["firstNight"],
  firstNight: ["day"],
  day: ["nomination", "night", "ended"],
  nomination: ["vote", "day"],
  vote: ["execution", "day"],
  execution: ["night", "ended"],
  night: ["day"],
  ended: []
};

export function getLegalNextPhases(phase: GamePhase): GamePhase[] {
  return PHASE_ORDER[phase];
}

export function advancePhase(state: GameState, to?: GamePhase): GameState {
  const legalNext = getLegalNextPhases(state.phase);
  const next = to ?? legalNext[0];

  if (!next || !legalNext.includes(next)) {
    throw new RuleViolation(`Cannot advance phase from ${state.phase} to ${to ?? "unknown"}`);
  }

  return {
    ...state,
    phase: next,
    dayNumber: next === "day" ? state.dayNumber + 1 : state.dayNumber,
    nightNumber: next === "night" || next === "firstNight" ? state.nightNumber + 1 : state.nightNumber
  };
}

