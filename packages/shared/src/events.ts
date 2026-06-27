import type { Actor } from "./actors.js";
import type { Alignment, GamePhase, PlayerState } from "./game-state.js";

export type DomainEventType =
  | "GameCreated"
  | "PlayerJoined"
  | "StorytellerAdded"
  | "ScriptChosen"
  | "RolesAssigned"
  | "GameStarted"
  | "PhaseAdvanced"
  | "CharacterWoken"
  | "NightActionRequested"
  | "NightActionSubmitted"
  | "AnnouncementPublished"
  | "PrivateInfoSent"
  | "NominationStarted"
  | "VoteCast"
  | "VoteClosed"
  | "PlayerExecuted"
  | "PlayerKilled"
  | "PlayerRevived"
  | "StatusEffectApplied"
  | "VictoryChecked"
  | "AgentPaused"
  | "AgentResumed"
  | "StateOverridden";

export interface DomainEvent<TPayload = unknown> {
  id: string;
  gameId: string;
  type: DomainEventType;
  actor: Actor;
  payload: TPayload;
  createdAt: string;
}

export interface PhaseAdvancedPayload {
  from: GamePhase;
  to: GamePhase;
}

export interface RolesAssignedPayload {
  players: Array<Pick<PlayerState, "id" | "roleId" | "team" | "alignment">>;
}

export interface VictoryCheckedPayload {
  winner?: Alignment;
}

export interface AuditLogEntry {
  id: string;
  gameId?: string;
  requestId: string;
  actionType: string;
  actor: Actor;
  accepted: boolean;
  eventIds: string[];
  reason?: string;
  createdAt: string;
}
