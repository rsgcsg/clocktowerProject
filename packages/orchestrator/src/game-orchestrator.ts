import { getRolesForScript, getScriptDefinition } from "@clocktower/content";
import { dispatchStorytellerAction } from "@clocktower/storyteller-actions";
import type { DispatchResult } from "@clocktower/storyteller-actions";
import type { GameState, ScriptDefinition, StorytellerActionEnvelope } from "@clocktower/shared";
import type { GameStore } from "./in-memory-game-store.js";

export class GameOrchestrator {
  constructor(private readonly store: GameStore) {}

  async submitAction(envelope: StorytellerActionEnvelope): Promise<DispatchResult> {
    const state = envelope.gameId ? await this.store.getGame(envelope.gameId) : undefined;
    const script = resolveScript(envelope, state);
    const roles = script ? getRolesForScript(script.id) : undefined;
    const result = dispatchStorytellerAction(envelope, { state, script, roles });

    if (result.accepted && result.state) {
      await this.store.saveGame(result.state, result.events, result.audit);
    } else {
      await this.store.saveAudit(result.audit);
    }

    return result;
  }

  async getGame(gameId: string): Promise<GameState | undefined> {
    return this.store.getGame(gameId);
  }

  async getGameByRoomCode(roomCode: string): Promise<GameState | undefined> {
    return this.store.getGameByRoomCode(roomCode);
  }
}

function resolveScript(envelope: StorytellerActionEnvelope, state?: GameState): ScriptDefinition | undefined {
  if (envelope.type === "chooseScript") {
    const input = envelope.input as { scriptId?: string };
    return input.scriptId ? getScriptDefinition(input.scriptId) : undefined;
  }

  return state?.scriptId ? getScriptDefinition(state.scriptId) : undefined;
}
