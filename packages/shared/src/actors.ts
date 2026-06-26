import { z } from "zod";

export const ActorTypeSchema = z.enum(["human", "ai", "system"]);
export type ActorType = z.infer<typeof ActorTypeSchema>;

export const ActorSchema = z.object({
  type: ActorTypeSchema,
  id: z.string().min(1)
});
export type Actor = z.infer<typeof ActorSchema>;

export const AgentModeSchema = z.enum(["manual", "assisted", "paused"]);
export type AgentMode = z.infer<typeof AgentModeSchema>;

