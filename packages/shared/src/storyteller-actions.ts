import { z } from "zod";
import { ActorSchema } from "./actors.js";

export const StorytellerActionTypeSchema = z.enum([
  "createGame",
  "addPlayer",
  "addStoryteller",
  "chooseScript",
  "assignRoles",
  "startGame",
  "advancePhase",
  "wakeCharacter",
  "requestNightAction",
  "submitNightAction",
  "sendPrivateInfo",
  "publishAnnouncement",
  "startNomination",
  "castVote",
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
export type StorytellerActionType = z.infer<typeof StorytellerActionTypeSchema>;

export const BaseActionEnvelopeSchema = z.object({
  type: StorytellerActionTypeSchema,
  actor: ActorSchema,
  gameId: z.string().min(1).optional(),
  input: z.unknown(),
  requestId: z.string().min(1),
  createdAt: z.string().datetime()
});

export type StorytellerActionEnvelope<TInput = unknown> = Omit<
  z.infer<typeof BaseActionEnvelopeSchema>,
  "input"
> & {
  input: TInput;
};

export const CreateGameInputSchema = z.object({
  roomCode: z.string().min(3).max(32),
  ownerId: z.string().min(1),
  targetPlayerCount: z.number().int().min(5).max(20).optional()
});

export const AddPlayerInputSchema = z.object({
  discordUserId: z.string().min(1),
  displayName: z.string().min(1).max(64)
});

export const AddStorytellerInputSchema = z.object({
  discordUserId: z.string().min(1)
});

export const ChooseScriptInputSchema = z.object({
  scriptId: z.string().min(1),
  targetPlayerCount: z.number().int().min(5).max(20).optional()
});

export const AssignRolesInputSchema = z.object({
  assignments: z.array(
    z.object({
      playerId: z.string().min(1),
      roleId: z.string().min(1)
    })
  )
});

export const AdvancePhaseInputSchema = z.object({
  to: z.string().min(1).optional()
});

export const SendPrivateInfoInputSchema = z.object({
  recipientPlayerId: z.string().min(1),
  message: z.string().min(1).max(2000)
});

export const StartNominationInputSchema = z.object({
  nominatorPlayerId: z.string().min(1),
  nomineePlayerId: z.string().min(1)
});

export const CastVoteInputSchema = z.object({
  nominationId: z.string().min(1),
  voterPlayerId: z.string().min(1),
  vote: z.boolean()
});

export const OverrideStateInputSchema = z.object({
  reason: z.string().min(8).max(500),
  patch: z.record(z.unknown())
});

export const ActionInputSchemas = {
  createGame: CreateGameInputSchema,
  addPlayer: AddPlayerInputSchema,
  addStoryteller: AddStorytellerInputSchema,
  chooseScript: ChooseScriptInputSchema,
  assignRoles: AssignRolesInputSchema,
  startGame: z.object({}),
  advancePhase: AdvancePhaseInputSchema,
  wakeCharacter: z.object({ roleId: z.string().min(1) }),
  requestNightAction: z.object({ playerId: z.string().min(1), roleId: z.string().min(1), prompt: z.string().max(500).optional() }),
  submitNightAction: z.object({ requestId: z.string().min(1), targetPlayerIds: z.array(z.string()) }),
  sendPrivateInfo: SendPrivateInfoInputSchema,
  publishAnnouncement: z.object({ message: z.string().min(1).max(2000) }),
  startNomination: StartNominationInputSchema,
  castVote: CastVoteInputSchema,
  closeVote: z.object({ nominationId: z.string().min(1) }),
  executePlayer: z.object({ playerId: z.string().min(1) }),
  killPlayer: z.object({ playerId: z.string().min(1), reason: z.string().optional() }),
  revivePlayer: z.object({ playerId: z.string().min(1), reason: z.string().optional() }),
  applyStatusEffect: z.object({ playerId: z.string().min(1), effect: z.string().min(1) }),
  checkVictory: z.object({}),
  pauseAgent: z.object({ reason: z.string().optional() }),
  resumeAgent: z.object({ reason: z.string().optional() }),
  rollbackEvent: z.object({ eventId: z.string().min(1), reason: z.string().min(8).max(500) }),
  overrideState: OverrideStateInputSchema
} satisfies Record<StorytellerActionType, z.ZodType>;

export type ActionInputMap = {
  [K in keyof typeof ActionInputSchemas]: z.infer<(typeof ActionInputSchemas)[K]>;
};
