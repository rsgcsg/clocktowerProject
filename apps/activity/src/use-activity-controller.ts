import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import type { PlayerGameView, RoleDefinition, StorytellerActionEnvelope, StorytellerGameView } from "@clocktower/shared";
import {
  autoAssignRoles,
  createRoom,
  getSocketBaseUrl,
  joinRoom,
  startActivitySession,
  submitActivityAction,
  type ActivityBootstrapResponse,
  type ActivitySessionRequest,
  type ActivitySessionResponse
} from "./api";
import { DEFAULT_SCRIPT_ID, FALLBACK_SCRIPTS, MOCK_NAMES } from "./activity-constants";
import {
  getDiscordActivityIdentity,
  getDiscordSdk,
  getDiscordSdkDiagnostics,
  reportClientEvent,
  type DiscordActivityIdentity,
  type DiscordSdkDiagnostics
} from "./discord";

export type DiscordStatus = "checking" | "connected" | "browser" | "error" | "missingClientId";

export function useActivityController() {
  const [discordStatus, setDiscordStatus] = useState<DiscordStatus>("checking");
  const [diagnostics, setDiagnostics] = useState<DiscordSdkDiagnostics>(() => getDiscordSdkDiagnostics());
  const [identity, setIdentity] = useState<DiscordActivityIdentity>();
  const [bootstrap, setBootstrap] = useState<ActivityBootstrapResponse>();
  const [session, setSession] = useState<ActivitySessionResponse>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [selectedScriptId, setSelectedScriptId] = useState(DEFAULT_SCRIPT_ID);
  const [targetPlayerCount, setTargetPlayerCount] = useState(5);
  const [joinCode, setJoinCode] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [selectedNominatorId, setSelectedNominatorId] = useState("");
  const [selectedNomineeId, setSelectedNomineeId] = useState("");
  const [selectedVoterId, setSelectedVoterId] = useState("");
  const [selectedTargetId, setSelectedTargetId] = useState("");
  const [manualRoleAssignments, setManualRoleAssignments] = useState<Record<string, string>>({});
  const [privateMessage, setPrivateMessage] = useState("今晚你获得了一条私密信息。");
  const [announcementMessage, setAnnouncementMessage] = useState("天亮了，请开始讨论。");
  const debugToolsEnabled = useMemo(() => isDebugToolsEnabled(), []);

  useEffect(() => {
    window.__clocktowerBooted = true;
    reportClientEvent("app-mounted");
  }, []);

  useEffect(() => {
    let active = true;
    if (!import.meta.env.VITE_DISCORD_CLIENT_ID) {
      setDiscordStatus("missingClientId");
      return () => {
        active = false;
      };
    }

    const timeout = new Promise<"browser">((resolve) => {
      window.setTimeout(() => resolve("browser"), 5000);
    });

    const ready = getDiscordSdk()
      .then((sdk) => {
        const status = sdk ? "connected" : "browser";
        reportClientEvent("discord-sdk-status", status);
        return status;
      })
      .catch((caught) => {
        if (active) {
          setDiagnostics(getDiscordSdkDiagnostics(caught));
        }
        reportClientEvent("discord-sdk-error", caught instanceof Error ? caught.message : String(caught));
        return "error" as const;
      });

    Promise.race([ready, timeout]).then((status) => {
      if (active) {
        reportClientEvent("discord-status-set", status);
        setDiscordStatus(status);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function boot() {
      setBusy("登录中");
      setError(undefined);
      const resolvedIdentity = await getDiscordActivityIdentity();
      if (!active) {
        return;
      }

      setIdentity(resolvedIdentity);
      if (!resolvedIdentity.user) {
        setError(resolvedIdentity.errorMessage ?? "Discord 登录没有返回用户。");
        setBusy(undefined);
        return;
      }

      const nextBootstrap = await startActivitySession(toActivityRequest(resolvedIdentity));
      if (!active) {
        return;
      }

      setBootstrap(nextBootstrap);
      if (nextBootstrap.session) {
        setSession(nextBootstrap.session);
        setJoinCode(nextBootstrap.session.roomCode);
        window.localStorage.setItem("clocktower.lastRoomCode", nextBootstrap.session.roomCode);
      } else {
        setJoinCode(nextBootstrap.activeRoomCode ?? window.localStorage.getItem("clocktower.lastRoomCode") ?? "");
      }
      setBusy(undefined);
    }

    boot().catch((caught) => {
      if (active) {
        setError(caught instanceof Error ? caught.message : String(caught));
        setBusy(undefined);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session || !identity?.user) {
      return;
    }

    const socket = io(getSocketBaseUrl() || undefined, {
      transports: ["websocket", "polling"],
      withCredentials: true
    });

    socket.on("connect", () => {
      socket.emit("activity:subscribe", {
        roomCode: session.roomCode,
        viewerDiscordUserId: identity.user?.id
      });
    });

    socket.on("activity:session", (nextSession: ActivitySessionResponse) => {
      setSession(nextSession);
    });

    socket.on("activity:error", (payload: { error?: string }) => {
      setError(payload.error ?? "Socket update failed");
    });

    socket.on("connect_error", (caught) => {
      reportClientEvent("socket-connect-error", caught.message);
    });

    return () => {
      socket.disconnect();
    };
  }, [session?.roomCode, identity?.user?.id]);

  const scripts = bootstrap?.scripts.length ? bootstrap.scripts : FALLBACK_SCRIPTS;
  const selectedScript = scripts.find((script) => script.id === selectedScriptId) ?? scripts[0] ?? FALLBACK_SCRIPTS[0];
  const rolesById = useMemo(() => new Map(session?.roles.map((role) => [role.id, role]) ?? []), [session]);
  const view = session?.view;
  const storytellerView = view && isStorytellerView(view) ? view : undefined;
  const playerView = view && !isStorytellerView(view) ? view : undefined;
  const visiblePlayers = storytellerView?.players ?? playerView?.players ?? [];
  const selectedPlayer = storytellerView?.players.find((player) => player.id === selectedPlayerId) ?? storytellerView?.players[0];
  const selectedNominator = storytellerView?.players.find((player) => player.id === selectedNominatorId) ?? storytellerView?.players[0];
  const selectedNominee =
    storytellerView?.players.find((player) => player.id === selectedNomineeId) ??
    storytellerView?.players.find((player) => player.id !== selectedNominator?.id && player.alive) ??
    storytellerView?.players[0];
  const selectedVoter = storytellerView?.players.find((player) => player.id === selectedVoterId) ?? storytellerView?.players[0];
  const latestOpenNomination = findLastItem(storytellerView?.nominations ?? [], (nomination) => !nomination.closed);
  const latestExecutableNomination = getExecutionNomination(storytellerView);
  const canUseStorytellerControls = Boolean(session && identity?.user && session.mode === "storyteller");
  const roleAssignmentFingerprint =
    storytellerView?.players.map((player) => `${player.id}:${player.roleId ?? ""}`).join("|") ?? "";

  useEffect(() => {
    if (targetPlayerCount < selectedScript.minPlayers || targetPlayerCount > selectedScript.maxPlayers) {
      setTargetPlayerCount(selectedScript.minPlayers);
    }
  }, [selectedScript.maxPlayers, selectedScript.minPlayers, targetPlayerCount]);

  useEffect(() => {
    if (!storytellerView) {
      return;
    }

    setManualRoleAssignments((previous) => {
      const next: Record<string, string> = {};
      for (const player of storytellerView.players) {
        next[player.id] = previous[player.id] ?? player.roleId ?? "";
      }
      return next;
    });
  }, [roleAssignmentFingerprint, storytellerView]);

  async function createSelectedRoom() {
    if (!identity?.user) {
      return;
    }

    setBusy("创建房间中");
    setError(undefined);
    try {
      const response = await createRoom({
        ...toActivityRequest(identity),
        scriptId: selectedScript.id,
        targetPlayerCount
      });
      setSession(response.session);
      setJoinCode(response.session.roomCode);
      window.localStorage.setItem("clocktower.lastRoomCode", response.session.roomCode);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(undefined);
    }
  }

  async function joinSelectedRoom() {
    if (!identity?.user || !joinCode.trim()) {
      return;
    }

    setBusy("加入房间中");
    setError(undefined);
    try {
      const response = await joinRoom(joinCode, toActivityRequest(identity));
      setSession(response.session);
      setJoinCode(response.session.roomCode);
      window.localStorage.setItem("clocktower.lastRoomCode", response.session.roomCode);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(undefined);
    }
  }

  async function refreshSession() {
    if (!session || !identity?.user) {
      return;
    }

    const response = await joinRoom(session.roomCode, toActivityRequest(identity));
    setSession(response.session);
  }

  async function runAction(label: string, type: StorytellerActionEnvelope["type"], input: unknown) {
    if (!session || !identity?.user) {
      return;
    }

    setBusy(label);
    setError(undefined);
    try {
      const response = await submitActivityAction(identity.user.id, {
        type,
        actor: { type: "human", id: identity.user.id },
        gameId: session.gameId,
        input,
        requestId: `req_${crypto.randomUUID()}`,
        createdAt: new Date().toISOString()
      });
      setSession(response.session);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(undefined);
    }
  }

  async function addMockPlayer() {
    if (!session) {
      return;
    }

    const nextIndex = visiblePlayers.length + 1;
    const name = MOCK_NAMES[(nextIndex - 1) % MOCK_NAMES.length];
    await runAction("添加测试玩家", "addPlayer", {
      discordUserId: `mock_${session.gameId}_${nextIndex}`,
      displayName: `${name} ${nextIndex}`
    });
  }

  async function assignRoles() {
    if (!session || !identity?.user) {
      return;
    }

    setBusy("分配角色中");
    setError(undefined);
    try {
      const response = await autoAssignRoles(session.gameId, identity.user.id);
      setSession(response.session);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(undefined);
    }
  }

  async function saveManualRoles() {
    if (!storytellerView) {
      return;
    }

    const assignments = storytellerView.players.map((player) => ({
      playerId: player.id,
      roleId: manualRoleAssignments[player.id]
    }));
    if (assignments.some((assignment) => !assignment.roleId)) {
      setError("请先给每个玩家选择角色。");
      return;
    }

    await runAction("保存角色", "assignRoles", { assignments });
  }

  function setManualRoleAssignment(playerId: string, roleId: string) {
    setManualRoleAssignments((previous) => ({ ...previous, [playerId]: roleId }));
  }

  async function advanceFlow() {
    if (storytellerView?.phase === "setup") {
      await runAction("开始游戏", "startGame", {});
      return;
    }

    await runAction("推进阶段", "advancePhase", {});
  }

  async function requestSelectedNightAction() {
    if (!selectedPlayer?.roleId) {
      setError("请先选择一个已分配角色的玩家。");
      return;
    }

    await runAction("请求夜晚行动", "requestNightAction", {
      playerId: selectedPlayer.id,
      roleId: selectedPlayer.roleId,
      prompt: "请选择目标，然后等待说书人结算。"
    });
  }

  async function addSelectedStoryteller() {
    if (!selectedPlayer) {
      return;
    }

    await runAction("设置说书人", "addStoryteller", {
      discordUserId: selectedPlayer.discordUserId
    });
  }

  async function sendInfo() {
    if (!selectedPlayer || !privateMessage.trim()) {
      return;
    }

    await runAction("发送私密信息", "sendPrivateInfo", {
      recipientPlayerId: selectedPlayer.id,
      message: privateMessage.trim()
    });
  }

  async function publish() {
    if (!announcementMessage.trim()) {
      return;
    }

    await runAction("发布公开信息", "publishAnnouncement", { message: announcementMessage.trim() });
  }

  async function startSelectedNomination() {
    if (!selectedNominator || !selectedNominee) {
      return;
    }

    await runAction("开始提名", "startNomination", {
      nominatorPlayerId: selectedNominator.id,
      nomineePlayerId: selectedNominee.id
    });
  }

  async function castSelectedVote(vote: boolean) {
    if (!latestOpenNomination || !selectedVoter) {
      return;
    }

    await runAction("记录投票", "castVote", {
      nominationId: latestOpenNomination.id,
      voterPlayerId: selectedVoter.id,
      vote
    });
  }

  async function submitOwnNightAction() {
    const nightRequest = findLastItem(playerView?.nightActionRequests ?? [], (request) => request.status === "requested");
    if (!nightRequest) {
      return;
    }

    await runAction("提交夜晚行动", "submitNightAction", {
      requestId: nightRequest.id,
      targetPlayerIds: selectedTargetId ? [selectedTargetId] : []
    });
  }

  async function startOwnNomination(nomineeId: string) {
    if (!playerView?.self || !nomineeId) {
      return;
    }

    await runAction("提交提名", "startNomination", {
      nominatorPlayerId: playerView.self.id,
      nomineePlayerId: nomineeId
    });
  }

  async function castOwnVote(vote: boolean) {
    const openNomination = findLastItem(playerView?.nominations ?? [], (nomination) => !nomination.closed);
    if (!playerView?.self || !openNomination) {
      return;
    }

    await runAction("提交投票", "castVote", {
      nominationId: openNomination.id,
      voterPlayerId: playerView.self.id,
      vote
    });
  }

  async function copyRoomCode() {
    if (!session?.roomCode) {
      return;
    }

    try {
      await navigator.clipboard.writeText(session.roomCode);
      setBusy("房间码已复制");
      window.setTimeout(() => setBusy(undefined), 900);
    } catch {
      setError("当前浏览器不允许复制，请手动复制房间码。");
    }
  }

  async function resumeAgent() {
    await runAction("继续 AI", "resumeAgent", { reason: "Human approved assisted mode" });
  }

  async function confirmAiProposal() {
    if (!session || !identity?.user || !storytellerView?.aiProposal) {
      return;
    }

    setBusy("执行 AI 建议");
    setError(undefined);
    try {
      const response = await submitActivityAction(identity.user.id, storytellerView.aiProposal.proposedAction);
      setSession(response.session);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(undefined);
    }
  }

  async function createNewRoom() {
    if (!identity?.user || !session) {
      return;
    }

    setBusy("新开一局中");
    setError(undefined);
    try {
      const response = await createRoom({
        ...toActivityRequest(identity),
        scriptId: session.script?.id ?? selectedScript.id,
        targetPlayerCount: session.targetPlayerCount ?? targetPlayerCount
      });
      setSession(response.session);
      setJoinCode(response.session.roomCode);
      window.localStorage.setItem("clocktower.lastRoomCode", response.session.roomCode);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(undefined);
    }
  }

  return {
    discordStatus,
    diagnostics,
    identity,
    bootstrap,
    session,
    error,
    busy,
    selectedScriptId,
    targetPlayerCount,
    joinCode,
    selectedTargetId,
    manualRoleAssignments,
    selectedNomineeId,
    privateMessage,
    announcementMessage,
    debugToolsEnabled,
    scripts,
    rolesById: rolesById as Map<string, RoleDefinition>,
    view,
    storytellerView,
    playerView,
    visiblePlayers,
    selectedPlayer,
    selectedNominator,
    selectedNominee,
    selectedVoter,
    latestOpenNomination,
    latestExecutableNomination,
    canUseStorytellerControls,
    setSelectedScriptId,
    setTargetPlayerCount,
    setJoinCode,
    setSelectedPlayerId,
    setSelectedNominatorId,
    setSelectedNomineeId,
    setSelectedVoterId,
    setSelectedTargetId,
    setManualRoleAssignment,
    setPrivateMessage,
    setAnnouncementMessage,
    createSelectedRoom,
    joinSelectedRoom,
    refreshSession,
    addMockPlayer,
    assignRoles,
    saveManualRoles,
    advanceFlow,
    requestSelectedNightAction,
    addSelectedStoryteller,
    sendInfo,
    publish,
    startSelectedNomination,
    castSelectedVote,
    submitOwnNightAction,
    startOwnNomination,
    castOwnVote,
    copyRoomCode,
    resumeAgent,
    confirmAiProposal,
    createNewRoom,
    runAction
  };
}

function toActivityRequest(identity: DiscordActivityIdentity): ActivitySessionRequest {
  if (!identity.user) {
    throw new Error("Discord user is not available");
  }

  return {
    discordUserId: identity.user.id,
    displayName: identity.user.displayName,
    guildId: identity.context.guildId,
    channelId: identity.context.channelId,
    instanceId: identity.context.instanceId,
    locationId: identity.context.locationId,
    platform: identity.context.platform
  };
}

function isStorytellerView(view: StorytellerGameView | PlayerGameView): view is StorytellerGameView {
  return "visibility" in view && view.visibility === "storyteller";
}

function findLastItem<T>(items: T[], predicate: (item: T) => boolean): T | undefined {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    if (predicate(items[index])) {
      return items[index];
    }
  }

  return undefined;
}

function getExecutionNomination(view?: StorytellerGameView) {
  const closedToday =
    view?.nominations.filter(
      (nomination) =>
        nomination.day === view.dayNumber &&
        nomination.closed &&
        !nomination.executedPlayerId &&
        (nomination.voteCount ?? 0) >= (nomination.requiredVotes ?? 0)
    ) ?? [];
  const highestVoteCount = Math.max(0, ...closedToday.map((nomination) => nomination.voteCount ?? 0));
  const leaders = closedToday.filter((nomination) => (nomination.voteCount ?? 0) === highestVoteCount);

  return leaders.length === 1 ? leaders[0] : undefined;
}

function isDebugToolsEnabled(): boolean {
  const params = new URLSearchParams(window.location.search);
  return params.get("debug_tools") === "1" || window.localStorage.getItem("clocktower.debugTools") === "1";
}
