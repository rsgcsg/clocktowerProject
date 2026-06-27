import { z } from "zod";

export const AlignmentSchema = z.enum(["good", "evil"]);
export type Alignment = z.infer<typeof AlignmentSchema>;

export const TeamSchema = z.enum(["townsfolk", "outsider", "minion", "demon"]);
export type Team = z.infer<typeof TeamSchema>;

export const AbilityTimingSchema = z.enum([
  "setup",
  "firstNight",
  "otherNight",
  "day",
  "nomination",
  "vote",
  "execution",
  "death",
  "passive"
]);
export type AbilityTiming = z.infer<typeof AbilityTimingSchema>;

export const AbilityImplementationModeSchema = z.enum(["manual", "automated", "hybrid"]);
export type AbilityImplementationMode = z.infer<typeof AbilityImplementationModeSchema>;

export const GamePhaseSchema = z.enum([
  "setup",
  "firstNight",
  "day",
  "nomination",
  "vote",
  "execution",
  "night",
  "ended"
]);
export type GamePhase = z.infer<typeof GamePhaseSchema>;

export interface RoleAbilityRef {
  key: string;
  timings: AbilityTiming[];
  implementation: AbilityImplementationMode;
  requiresStorytellerJudgment: boolean;
}

export interface RoleDefinition {
  id: string;
  name: string;
  edition?: string;
  localizations?: Record<string, string>;
  team: Team;
  alignment: Alignment;
  ability: RoleAbilityRef;
  firstNightOrder?: number;
  otherNightOrder?: number;
  setupImpact?: "none" | "roleDistribution" | "characterDrunk" | "alignmentRegistration";
  reminders?: string[];
}

export interface ScriptDefinition {
  id: string;
  name: string;
  edition?: string;
  roleIds: string[];
  minPlayers: number;
  maxPlayers: number;
  playerCounts?: ScriptPlayerCountRule[];
}

export interface ScriptPlayerCountRule {
  players: number;
  townsfolk: number;
  outsiders: number;
  minions: number;
  demons: number;
}

export interface PlayerState {
  id: string;
  discordUserId: string;
  displayName: string;
  seat: number;
  alive: boolean;
  roleId?: string;
  team?: Team;
  alignment?: Alignment;
  deadVoteAvailable: boolean;
}

export interface NominationState {
  id: string;
  day: number;
  nominatorPlayerId: string;
  nomineePlayerId: string;
  votes: Record<string, boolean>;
  closed: boolean;
  voteCount?: number;
  requiredVotes?: number;
  executedPlayerId?: string;
}

export interface PrivateInfoMessage {
  id: string;
  recipientPlayerId: string;
  message: string;
  createdAt: string;
}

export interface NightActionRequest {
  id: string;
  night: number;
  playerId: string;
  roleId: string;
  prompt?: string;
  targetPlayerIds: string[];
  status: "requested" | "submitted" | "resolved";
  createdAt: string;
  submittedAt?: string;
}

export interface PublicAnnouncement {
  id: string;
  message: string;
  createdAt: string;
}

export interface StatusEffectState {
  id: string;
  playerId: string;
  effect: string;
  createdAt: string;
}

export interface GameState {
  id: string;
  roomCode: string;
  ownerId: string;
  storytellerIds: string[];
  scriptId?: string;
  targetPlayerCount?: number;
  phase: GamePhase;
  dayNumber: number;
  nightNumber: number;
  players: PlayerState[];
  nominations: NominationState[];
  nightActionRequests: NightActionRequest[];
  privateInfo: PrivateInfoMessage[];
  announcements: PublicAnnouncement[];
  statusEffects: StatusEffectState[];
  eventIds: string[];
  winner?: Alignment;
  agentMode: "manual" | "assisted" | "paused";
}

export const DEFAULT_AGENT_MODE = "manual" satisfies GameState["agentMode"];
