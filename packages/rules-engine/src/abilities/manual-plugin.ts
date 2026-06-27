import type {
  AbilityExecutionContext,
  AbilityPluginStatus,
  RoleAbilityPlugin,
  StorytellerAbilityPrompt
} from "./types.js";
import type { AbilityImplementationMode, AbilityTiming, StorytellerActionType } from "@clocktower/shared";

export interface ManualAbilityPluginInput {
  key: string;
  timings: AbilityTiming[];
  implementation: AbilityImplementationMode;
  status?: AbilityPluginStatus;
  summary: string;
  allowedActionTypes?: StorytellerActionType[];
  requiresStorytellerJudgment: boolean;
}

export function createManualAbilityPlugin(input: ManualAbilityPluginInput): RoleAbilityPlugin {
  return {
    key: input.key,
    timings: input.timings,
    implementation: input.implementation,
    status: input.status ?? "manual",
    buildPrompt(context: AbilityExecutionContext): StorytellerAbilityPrompt {
      return {
        id: context.idFactory(),
        playerId: context.playerId,
        roleId: context.role.id,
        abilityKey: input.key,
        timing: input.timings[0] ?? "passive",
        order: 0,
        implementation: input.implementation,
        status: input.status ?? "manual",
        summary: input.summary,
        allowedActionTypes: input.allowedActionTypes ?? ["sendPrivateInfo"],
        requiresStorytellerJudgment: input.requiresStorytellerJudgment
      };
    }
  };
}
