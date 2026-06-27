import { loadRootEnv } from "@clocktower/shared";
import { z } from "zod";

loadRootEnv(import.meta.url);

const EnvSchema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().optional(),
  DISCORD_CLIENT_ID: z.string().optional(),
  DISCORD_CLIENT_SECRET: z.string().optional(),
  DISCORD_PUBLIC_KEY: z.string().optional(),
  DISCORD_BOT_TOKEN: z.string().optional(),
  SESSION_SECRET: z.string().optional(),
  AGENT_MODE: z.enum(["manual", "assisted", "paused"]).default("manual")
});

export const env = EnvSchema.parse(process.env);
