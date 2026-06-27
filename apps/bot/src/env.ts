import { loadRootEnv } from "@clocktower/shared";
import { z } from "zod";

loadRootEnv(import.meta.url);

const EnvSchema = z.object({
  DISCORD_BOT_TOKEN: z.string().optional(),
  DISCORD_APPLICATION_ID: z.string().optional(),
  DISCORD_GUILD_ID: z.string().optional(),
  DISCORD_ACTIVITY_URL: z.string().url().optional()
});

export const env = EnvSchema.parse(process.env);
