import type { AgentMode, GameState, StorytellerActionEnvelope } from "@clocktower/shared";

export interface AiActionProposal {
  id: string;
  gameId: string;
  proposedAction: StorytellerActionEnvelope;
  rationale: string;
  confidence: number;
  requiresHumanApproval: boolean;
}

export interface AiStorytellerAgent {
  mode: AgentMode;
  proposeNextAction(state: GameState): AiActionProposal | undefined;
}

export function createAiStorytellerAgent(mode: AgentMode = "manual"): AiStorytellerAgent {
  return {
    mode,
    proposeNextAction(state) {
      if (mode !== "assisted") {
        return undefined;
      }

      return {
        id: crypto.randomUUID(),
        gameId: state.id,
        proposedAction: {
          type: "checkVictory",
          actor: { type: "ai", id: "ai_storyteller" },
          gameId: state.id,
          input: {},
          requestId: crypto.randomUUID(),
          createdAt: new Date().toISOString()
        },
        rationale: "MVP skeleton proposal: check whether the current state has a basic victory condition.",
        confidence: 0.2,
        requiresHumanApproval: true
      };
    }
  };
}

