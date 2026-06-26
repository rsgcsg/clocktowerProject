import { Client, Events, GatewayIntentBits } from "discord.js";
import { env } from "./env.js";

if (!env.DISCORD_BOT_TOKEN) {
  console.warn("DISCORD_BOT_TOKEN is not set. Bot skeleton will not log in.");
} else {
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });

  client.once(Events.ClientReady, (readyClient) => {
    console.log(`Clocktower bot ready as ${readyClient.user.tag}`);
  });

  await client.login(env.DISCORD_BOT_TOKEN);
}

