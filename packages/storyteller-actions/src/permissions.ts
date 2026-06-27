import type { Actor, AgentMode, GameState, StorytellerActionType } from "@clocktower/shared";

export interface PermissionContext {
  actor: Actor;
  state?: GameState;
  agentMode: AgentMode;
}

const PLAYER_ACTIONS = new Set<StorytellerActionType>(["addPlayer", "submitNightAction", "castVote", "startNomination"]);

const STORYTELLER_ACTIONS = new Set<StorytellerActionType>([
  "addStoryteller",
  "chooseScript",
  "assignRoles",
  "startGame",
  "advancePhase",
  "wakeCharacter",
  "requestNightAction",
  "sendPrivateInfo",
  "publishAnnouncement",
  "closeVote",
  "executePlayer",
  "killPlayer",
  "revivePlayer",
  "applyStatusEffect",
  "checkVictory",
  "pauseAgent",
  "resumeAgent",
  "rollbackEvent",
  "overrideState"
]);

export function canActorSubmitAction(actionType: StorytellerActionType, context: PermissionContext): boolean {
  if (context.actor.type === "system") {
    return true;
  }

  if (context.actor.type === "ai") {
    if (context.agentMode !== "assisted") {
      return false;
    }

    return STORYTELLER_ACTIONS.has(actionType);
  }

  if (actionType === "createGame") {
    return true;
  }

  const isStoryteller =
    context.state?.ownerId === context.actor.id || context.state?.storytellerIds.includes(context.actor.id) === true;

  if (isStoryteller && STORYTELLER_ACTIONS.has(actionType)) {
    return true;
  }

  return PLAYER_ACTIONS.has(actionType);
}
