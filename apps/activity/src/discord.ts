import { DiscordSDK } from "@discord/embedded-app-sdk";

let sdk: DiscordSDK | undefined;

export async function getDiscordSdk(): Promise<DiscordSDK | undefined> {
  const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID;
  if (!clientId) {
    return undefined;
  }

  sdk ??= new DiscordSDK(clientId);
  await sdk.ready();
  return sdk;
}

