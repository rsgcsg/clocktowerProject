import type {
  AuditLogEntry,
  DomainEvent,
  RoleDefinition,
  ScriptDefinition,
  StorytellerActionEnvelope,
  StorytellerGameView,
  PlayerGameView
} from "@clocktower/shared";

export interface ActivitySessionRequest {
  discordUserId: string;
  displayName: string;
  guildId?: string;
  channelId?: string;
  instanceId?: string;
  locationId?: string;
  platform?: string;
}

export interface ScriptSummary {
  id: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
}

export interface RoomSummary {
  roomCode: string;
  scriptId?: string;
  phase: string;
  playerCount: number;
  targetPlayerCount?: number;
}

export interface ActivityBootstrapResponse {
  ok: true;
  mode: "lobby" | "active";
  viewerDiscordUserId?: string;
  activeRoomCode?: string;
  room?: RoomSummary;
  session?: ActivitySessionResponse;
  scripts: ScriptSummary[];
}

export interface CreateRoomRequest extends ActivitySessionRequest {
  scriptId: string;
  targetPlayerCount: number;
}

export interface ActivitySessionResponse {
  gameId: string;
  roomCode: string;
  playerId?: string;
  viewerDiscordUserId: string;
  isOwner: boolean;
  isStoryteller: boolean;
  mode: "storyteller" | "player";
  targetPlayerCount?: number;
  script?: ScriptDefinition;
  roles: RoleDefinition[];
  view: StorytellerGameView | PlayerGameView;
}

export interface ActivityActionResponse {
  ok: true;
  events: DomainEvent[];
  audit: AuditLogEntry;
  session: ActivitySessionResponse;
}

export async function startActivitySession(input: ActivitySessionRequest): Promise<ActivityBootstrapResponse> {
  return postJson("/api/activity/session", input);
}

export async function createRoom(input: CreateRoomRequest): Promise<{ ok: true; session: ActivitySessionResponse }> {
  return postJson("/api/rooms", input);
}

export async function joinRoom(
  roomCode: string,
  input: ActivitySessionRequest
): Promise<{ ok: true; session: ActivitySessionResponse }> {
  return postJson(`/api/rooms/${encodeURIComponent(roomCode.trim().toUpperCase())}/join`, input);
}

export async function submitActivityAction(
  viewerDiscordUserId: string,
  action: StorytellerActionEnvelope
): Promise<ActivityActionResponse> {
  return postJson("/api/activity/actions", { viewerDiscordUserId, action });
}

export async function autoAssignRoles(gameId: string, actorId: string): Promise<ActivityActionResponse> {
  return postJson(`/api/games/${encodeURIComponent(gameId)}/auto-assign-roles`, { actorId });
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (window.location.hostname.endsWith(".trycloudflare.com")) {
    return "";
  }

  return configured ?? "";
}

export function getSocketBaseUrl(): string {
  const configured = import.meta.env.VITE_SOCKET_URL;
  if (configured) {
    return configured;
  }

  return getApiBaseUrl();
}

async function postJson<TResponse>(path: string, body: unknown): Promise<TResponse> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });

  const data = (await response.json()) as unknown;
  if (!response.ok) {
    const error = data && typeof data === "object" && "error" in data ? String(data.error) : "Request failed";
    throw new Error(error);
  }

  return data as TResponse;
}
