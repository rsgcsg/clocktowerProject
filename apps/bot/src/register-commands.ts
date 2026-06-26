import { REST, Routes, SlashCommandBuilder } from "discord.js";
import { env } from "./env.js";

if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_APPLICATION_ID) {
  throw new Error("DISCORD_BOT_TOKEN and DISCORD_APPLICATION_ID are required to register commands.");
}

const commands = [
  new SlashCommandBuilder()
    .setName("clocktower")
    .setDescription("Open or manage a Clocktower Storyteller OS room")
    .addSubcommand((subcommand) =>
      subcommand.setName("start").setDescription("Start a new Storyteller OS Activity session")
    )
].map((command) => command.toJSON());

const rest = new REST({ version: "10" }).setToken(env.DISCORD_BOT_TOKEN);

if (env.DISCORD_GUILD_ID) {
  await rest.put(Routes.applicationGuildCommands(env.DISCORD_APPLICATION_ID, env.DISCORD_GUILD_ID), {
    body: commands
  });
  console.log(`Registered guild commands for ${env.DISCORD_GUILD_ID}`);
} else {
  await rest.put(Routes.applicationCommands(env.DISCORD_APPLICATION_ID), { body: commands });
  console.log("Registered global commands");
}

