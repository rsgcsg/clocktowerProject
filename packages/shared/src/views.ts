import type {
  AbilityImplementationMode,
  AbilityTiming,
  GameState,
  NightActionRequest,
  NominationState,
  PlayerState,
  PublicAnnouncement
} from "./game-state.js";
import type { StorytellerActionEnvelope, StorytellerActionType } from "./storyteller-actions.js";

export interface PublicPlayerView {
  id: string;
  displayName: string;
  seat: number;
  alive: boolean;
  deadVoteAvailable: boolean;
  isOwner?: boolean;
  isStoryteller?: boolean;
}

export interface PlayerGameView {
  gameId: string;
  roomCode: string;
  scriptId?: string;
  targetPlayerCount?: number;
  phase: GameState["phase"];
  dayNumber: number;
  nightNumber: number;
  self?: PlayerState;
  players: PublicPlayerView[];
  nominations: NominationState[];
  nightActionRequests: NightActionRequest[];
  privateInfo: Array<{ id: string; message: string; createdAt: string }>;
  announcements: PublicAnnouncement[];
  winner?: GameState["winner"];
}

export interface StorytellerAbilityPromptView {
  id: string;
  playerId: string;
  roleId: string;
  abilityKey: string;
  timing: AbilityTiming;
  order: number;
  implementation: AbilityImplementationMode;
  status: "implemented" | "manual" | "placeholder";
  summary: string;
  allowedActionTypes: StorytellerActionType[];
  requiresStorytellerJudgment: boolean;
  suggestion?: string;
}

export interface AiGameView {
  readonly: true;
  gameId: string;
  roomCode: string;
  scriptId?: string;
  phase: GameState["phase"];
  dayNumber: number;
  nightNumber: number;
  players: PlayerState[];
  nominations: NominationState[];
  nightActionRequests: NightActionRequest[];
  announcements: PublicAnnouncement[];
  statusEffects: GameState["statusEffects"];
  winner?: GameState["winner"];
}

export interface AiActionProposalView {
  id: string;
  gameId: string;
  proposedAction: StorytellerActionEnvelope;
  rationale: string;
  confidence: number;
  requiresHumanApproval: boolean;
  view: AiGameView;
}

export interface StorytellerGameView extends GameState {
  visibility: "storyteller";
  abilityPrompts?: StorytellerAbilityPromptView[];
  aiProposal?: AiActionProposalView;
}

export function toPublicPlayerView(player: PlayerState, state?: GameState): PublicPlayerView {
  return {
    id: player.id,
    displayName: player.displayName,
    seat: player.seat,
    alive: player.alive,
    deadVoteAvailable: player.deadVoteAvailable,
    isOwner: state?.ownerId === player.discordUserId,
    isStoryteller: state?.storytellerIds.includes(player.discordUserId)
  };
}

export function toPlayerGameView(state: GameState, playerId: string): PlayerGameView {
  const self = state.players.find((player) => player.id === playerId);

  return {
    gameId: state.id,
    roomCode: state.roomCode,
    scriptId: state.scriptId,
    targetPlayerCount: state.targetPlayerCount,
    phase: state.phase,
    dayNumber: state.dayNumber,
    nightNumber: state.nightNumber,
    self,
    players: state.players.map((player) => toPublicPlayerView(player, state)),
    nominations: state.nominations ?? [],
    nightActionRequests: (state.nightActionRequests ?? []).filter((request) => request.playerId === playerId),
    privateInfo: state.privateInfo
      .filter((info) => info.recipientPlayerId === playerId)
      .map((info) => ({ id: info.id, message: info.message, createdAt: info.createdAt })),
    announcements: state.announcements ?? [],
    winner: state.winner
  };
}

export function toStorytellerGameView(state: GameState): StorytellerGameView {
  return {
    ...state,
    visibility: "storyteller"
  };
}

export function toAiGameView(state: GameState): AiGameView {
  return {
    readonly: true,
    gameId: state.id,
    roomCode: state.roomCode,
    scriptId: state.scriptId,
    phase: state.phase,
    dayNumber: state.dayNumber,
    nightNumber: state.nightNumber,
    players: state.players,
    nominations: state.nominations,
    nightActionRequests: state.nightActionRequests,
    announcements: state.announcements,
    statusEffects: state.statusEffects,
    winner: state.winner
  };
}
