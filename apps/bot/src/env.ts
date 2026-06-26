import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  DISCORD_BOT_TOKEN: z.string().optional(),
  DISCORD_APPLICATION_ID: z.string().optional(),
  DISCORD_GUILD_ID: z.string().optional(),
  DISCORD_ACTIVITY_URL: z.string().url().optional()
});

export const env = EnvSchema.parse(process.env);

