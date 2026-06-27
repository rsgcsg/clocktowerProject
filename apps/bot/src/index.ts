import { Client, Events, GatewayIntentBits } from "discord.js";
import { env } from "./env.js";

if (!env.DISCORD_BOT_TOKEN) {
  console.warn("DISCORD_BOT_TOKEN is not set. Bot skeleton will not log in.");
} else {
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });

  client.once(Events.ClientReady, (readyClient) => {
    console.log(`Clocktower bot ready as ${readyClient.user.tag}`);
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand() || interaction.commandName !== "clocktower") {
      return;
    }

    const subcommand = interaction.options.getSubcommand(false);
    if (subcommand !== "start") {
      await interaction.reply({ content: "Unknown Clocktower command.", ephemeral: true });
      return;
    }

    const activityUrl = env.DISCORD_ACTIVITY_URL;
    await interaction.reply({
      content: activityUrl
        ? [
            `Storyteller OS Activity URL mapping target: ${activityUrl}`,
            "Use Discord's App Launcher / Activities shelf to launch the Activity. Opening this URL directly only loads the browser page."
          ].join("\n")
        : "Storyteller OS is configured, but DISCORD_ACTIVITY_URL is not set.",
      ephemeral: true
    });
  });

  await client.login(env.DISCORD_BOT_TOKEN);
}
