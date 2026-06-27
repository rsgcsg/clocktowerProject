import { DiscordSDK } from "@discord/embedded-app-sdk";
import { getApiBaseUrl } from "./api";

let sdk: DiscordSDK | undefined;

export interface DiscordLaunchContext {
  frameId?: string;
  instanceId?: string;
  guildId?: string;
  channelId?: string;
  locationId?: string;
  platform?: string;
}

export interface DiscordActivityUser {
  id: string;
  displayName: string;
  username?: string;
}

export interface DiscordActivityIdentity {
  user?: DiscordActivityUser;
  context: DiscordLaunchContext;
  authStatus: "authenticated" | "local" | "error";
  errorMessage?: string;
}

export interface DiscordSdkDiagnostics {
  hasClientId: boolean;
  hasFrameId: boolean;
  hasInstanceId: boolean;
  hasPlatform: boolean;
  referrerHost?: string;
  errorMessage?: string;
}

export function getDiscordSdkDiagnostics(error?: unknown): DiscordSdkDiagnostics {
  const context = getDiscordLaunchContext();
  const referrerHost = document.referrer ? safeHost(document.referrer) : undefined;

  return {
    hasClientId: Boolean(import.meta.env.VITE_DISCORD_CLIENT_ID),
    hasFrameId: Boolean(context.frameId),
    hasInstanceId: Boolean(context.instanceId),
    hasPlatform: Boolean(context.platform),
    referrerHost,
    errorMessage: error instanceof Error ? error.message : undefined
  };
}

export async function getDiscordSdk(): Promise<DiscordSDK | undefined> {
  const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID;
  if (!clientId) {
    reportClientEvent("discord-sdk-missing-client-id");
    return undefined;
  }

  reportClientEvent("discord-sdk-constructing");
  sdk ??= new DiscordSDK(clientId);
  reportClientEvent("discord-sdk-ready-wait");
  await sdk.ready();
  reportClientEvent("discord-sdk-ready");
  return sdk;
}

export async function getDiscordActivityIdentity(): Promise<DiscordActivityIdentity> {
  const context = getDiscordLaunchContext();
  const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID;
  if (!clientId || !context.frameId) {
    return {
      user: getLocalActivityUser(),
      context,
      authStatus: "local"
    };
  }

  try {
    const discordSdk = await getDiscordSdk();
    if (!discordSdk) {
      return {
        user: getLocalActivityUser(),
        context,
        authStatus: "local"
      };
    }

    const sdkContext: DiscordLaunchContext = {
      frameId: context.frameId,
      instanceId: discordSdk.instanceId,
      guildId: discordSdk.guildId ?? undefined,
      channelId: discordSdk.channelId ?? undefined,
      locationId: discordSdk.locationId ?? undefined,
      platform: String(discordSdk.platform ?? context.platform)
    };
    const authorization = await discordSdk.commands.authorize({
      client_id: clientId,
      response_type: "code",
      state: crypto.randomUUID(),
      prompt: "none",
      scope: ["identify"]
    });
    const token = await exchangeDiscordCode(authorization.code);
    const auth = await discordSdk.commands.authenticate({ access_token: token.access_token });

    return {
      user: {
        id: auth.user.id,
        username: auth.user.username,
        displayName: auth.user.global_name ?? auth.user.username
      },
      context: sdkContext,
      authStatus: "authenticated"
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    reportClientEvent("discord-auth-error", message);
    return {
      context,
      authStatus: "error",
      errorMessage: message
    };
  }
}

export function getDiscordLaunchContext(): DiscordLaunchContext {
  const params = new URLSearchParams(window.location.search);
  return {
    frameId: params.get("frame_id") ?? undefined,
    instanceId: params.get("instance_id") ?? undefined,
    guildId: params.get("guild_id") ?? undefined,
    channelId: params.get("channel_id") ?? undefined,
    locationId: params.get("location_id") ?? undefined,
    platform: params.get("platform") ?? undefined
  };
}

export function reportClientEvent(event: string, detail = ""): void {
  if (!clientTelemetryEnabled()) {
    return;
  }

  try {
    const url = `/__client-log?event=${encodeURIComponent(event)}&detail=${encodeURIComponent(detail)}`;
    void fetch(url, { cache: "no-store", keepalive: true });
  } catch {
    // Local debug telemetry must never affect the Activity runtime.
  }
}

function clientTelemetryEnabled(): boolean {
  const params = new URLSearchParams(window.location.search);
  const hostname = window.location.hostname;
  return (
    params.get("debug_boot") === "1" ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".trycloudflare.com")
  );
}

interface DiscordTokenResponse {
  access_token: string;
}

async function exchangeDiscordCode(code: string): Promise<DiscordTokenResponse> {
  const response = await fetch(`${getApiBaseUrl()}/api/discord/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code })
  });
  const data = (await response.json()) as unknown;

  if (!response.ok) {
    const error = data && typeof data === "object" && "error" in data ? String(data.error) : "Discord token exchange failed";
    throw new Error(error);
  }

  if (!data || typeof data !== "object" || !("access_token" in data) || typeof data.access_token !== "string") {
    throw new Error("Discord token response did not include an access token");
  }

  return { access_token: data.access_token };
}

function getLocalActivityUser(): DiscordActivityUser {
  const params = new URLSearchParams(window.location.search);
  const debugUser = params.get("debug_user")?.trim();
  if (debugUser) {
    return {
      id: `local_${debugUser}`,
      displayName: params.get("debug_name")?.trim() || debugUser
    };
  }

  const key = "clocktower.localUserId";
  const existing = window.localStorage.getItem(key);
  const id = existing ?? `local_${crypto.randomUUID()}`;
  if (!existing) {
    window.localStorage.setItem(key, id);
  }

  return {
    id,
    displayName: "Local Storyteller"
  };
}

function safeHost(value: string): string | undefined {
  try {
    return new URL(value).host;
  } catch {
    return undefined;
  }
}
