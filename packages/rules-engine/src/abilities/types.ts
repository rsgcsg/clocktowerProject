import type {
  AbilityImplementationMode,
  AbilityTiming,
  DomainEvent,
  GameState,
  RoleDefinition,
  StorytellerActionType
} from "@clocktower/shared";

export type AbilityPluginStatus = "implemented" | "manual" | "placeholder";

export interface AbilityExecutionContext {
  state: GameState;
  role: RoleDefinition;
  playerId: string;
  now: string;
  idFactory: () => string;
}

export interface AbilityExecutionResult {
  state: GameState;
  events: DomainEvent[];
}

export interface StorytellerAbilityPrompt {
  id: string;
  playerId: string;
  roleId: string;
  abilityKey: string;
  timing: AbilityTiming;
  order: number;
  implementation: AbilityImplementationMode;
  status: AbilityPluginStatus;
  summary: string;
  allowedActionTypes: StorytellerActionType[];
  requiresStorytellerJudgment: boolean;
}

export interface RoleAbilityPlugin {
  key: string;
  timings: AbilityTiming[];
  implementation: AbilityImplementationMode;
  status: AbilityPluginStatus;
  buildPrompt(context: AbilityExecutionContext): StorytellerAbilityPrompt;
  apply?: (context: AbilityExecutionContext, input: unknown) => AbilityExecutionResult;
}
