import { Moon, Shield, Sun } from "lucide-react";
import type { GamePhase, PlayerGameView, RoleDefinition, StorytellerGameView } from "@clocktower/shared";
import type { DiscordStatus } from "../use-activity-controller";

export function allPlayersHaveRoles(view?: StorytellerGameView): boolean {
  return Boolean(view && view.players.length > 0 && view.players.every((player) => player.roleId));
}

export function isNightPhase(phase: GamePhase): boolean {
  return phase === "firstNight" || phase === "night";
}

export function storytellerPlayerName(view: StorytellerGameView, playerId: string): string {
  return view.players.find((player) => player.id === playerId)?.displayName ?? playerId;
}

export function publicPlayerName(view: PlayerGameView | undefined, playerId: string): string {
  return view?.players.find((player) => player.id === playerId)?.displayName ?? playerId;
}

export function findLastItem<T>(items: T[], predicate: (item: T) => boolean): T | undefined {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    if (predicate(items[index])) {
      return items[index];
    }
  }

  return undefined;
}

export function formatDiscordStatus(status: DiscordStatus): string {
  if (status === "connected") {
    return "Discord Connected";
  }
  if (status === "missingClientId") {
    return "Local Browser";
  }
  if (status === "browser") {
    return "Browser";
  }
  if (status === "error") {
    return "Discord Error";
  }
  return "Discord Pending";
}

export function formatPhase(phase?: GamePhase, dayNumber?: number, nightNumber?: number): string {
  if (!phase) {
    return "大厅";
  }
  if (phase === "day") {
    return `第 ${dayNumber ?? 0} 天`;
  }
  if (phase === "firstNight") {
    return "第一夜";
  }
  if (phase === "night") {
    return `第 ${nightNumber ?? 0} 夜`;
  }
  if (phase === "setup") {
    return "设置";
  }
  if (phase === "nomination") {
    return "提名";
  }
  if (phase === "vote") {
    return "投票";
  }
  if (phase === "execution") {
    return "处决";
  }
  return "结束";
}

export function phaseIcon(phase?: GamePhase) {
  if (phase === "day" || phase === "nomination" || phase === "vote" || phase === "execution") {
    return <Sun size={18} />;
  }
  if (phase === "setup") {
    return <Shield size={18} />;
  }
  return <Moon size={18} />;
}

export function roleLabel(role?: RoleDefinition, fallback?: string): string {
  if (!role) {
    return fallback ?? "未分配";
  }
  return role.localizations?.zh ? `${role.localizations.zh} / ${role.name}` : role.name;
}

export function flag(value: boolean): string {
  return value ? "yes" : "no";
}
