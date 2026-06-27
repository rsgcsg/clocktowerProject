import type { AgentMode, AiGameView, StorytellerActionEnvelope } from "@clocktower/shared";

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
  proposeNextAction(view: AiGameView): AiActionProposal | undefined;
}

export function createAiStorytellerAgent(mode: AgentMode = "manual"): AiStorytellerAgent {
  return {
    mode,
    proposeNextAction(view) {
      if (mode !== "assisted") {
        return undefined;
      }

      return {
        id: crypto.randomUUID(),
        gameId: view.gameId,
        proposedAction: {
          type: "checkVictory",
          actor: { type: "ai", id: "ai_storyteller" },
          gameId: view.gameId,
          input: {},
          requestId: crypto.randomUUID(),
          createdAt: new Date().toISOString()
        },
        rationale: "Read-only proposal: check whether the current state has a basic victory condition.",
        confidence: 0.2,
        requiresHumanApproval: true
      };
    }
  };
}
