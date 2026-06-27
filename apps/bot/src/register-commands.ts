import {
  ApplicationCommandType,
  EntryPointCommandHandlerType,
  REST,
  Routes,
  SlashCommandBuilder,
  type RESTGetAPIApplicationCommandsResult,
  type RESTPostAPIApplicationCommandsJSONBody
} from "discord.js";
import { env } from "./env.js";

if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_APPLICATION_ID) {
  throw new Error("DISCORD_BOT_TOKEN and DISCORD_APPLICATION_ID are required to register commands.");
}

const chatInputCommands = [
  new SlashCommandBuilder()
    .setName("clocktower")
    .setDescription("Open or manage a Clocktower Storyteller OS room")
    .addSubcommand((subcommand) =>
      subcommand.setName("start").setDescription("Start a new Storyteller OS Activity session")
    )
].map((command) => command.toJSON());

const activityEntryPointCommand: RESTPostAPIApplicationCommandsJSONBody = {
  name: "launch",
  type: ApplicationCommandType.PrimaryEntryPoint,
  handler: EntryPointCommandHandlerType.DiscordLaunchActivity
};

const rest = new REST({ version: "10" }).setToken(env.DISCORD_BOT_TOKEN);

if (env.DISCORD_GUILD_ID) {
  await rest.put(Routes.applicationGuildCommands(env.DISCORD_APPLICATION_ID, env.DISCORD_GUILD_ID), {
    body: chatInputCommands
  });
  console.log(`Registered guild commands for ${env.DISCORD_GUILD_ID}`);
} else {
  await rest.put(Routes.applicationCommands(env.DISCORD_APPLICATION_ID), { body: chatInputCommands });
  console.log("Registered global chat input commands");
}

const globalCommands = (await rest.get(
  Routes.applicationCommands(env.DISCORD_APPLICATION_ID)
)) as RESTGetAPIApplicationCommandsResult;
const existingEntryPoint = globalCommands.find(
  (command) => command.type === ApplicationCommandType.PrimaryEntryPoint || command.name === activityEntryPointCommand.name
);

if (existingEntryPoint) {
  await rest.patch(Routes.applicationCommand(env.DISCORD_APPLICATION_ID, existingEntryPoint.id), {
    body: activityEntryPointCommand
  });
  console.log(`Updated Activity entry point command: ${activityEntryPointCommand.name}`);
} else {
  await rest.post(Routes.applicationCommands(env.DISCORD_APPLICATION_ID), {
    body: activityEntryPointCommand
  });
  console.log(`Registered Activity entry point command: ${activityEntryPointCommand.name}`);
}
