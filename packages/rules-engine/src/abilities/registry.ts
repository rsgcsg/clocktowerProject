import type { AbilityTiming, GameState, RoleDefinition } from "@clocktower/shared";
import type { RoleAbilityPlugin, StorytellerAbilityPrompt } from "./types.js";

export interface AbilityRegistry {
  get(key: string): RoleAbilityPlugin | undefined;
  list(): RoleAbilityPlugin[];
}

export function createAbilityRegistry(plugins: RoleAbilityPlugin[]): AbilityRegistry {
  const pluginByKey = new Map<string, RoleAbilityPlugin>();

  for (const plugin of plugins) {
    if (pluginByKey.has(plugin.key)) {
      throw new Error(`Duplicate ability plugin key: ${plugin.key}`);
    }
    pluginByKey.set(plugin.key, plugin);
  }

  return {
    get(key) {
      return pluginByKey.get(key);
    },
    list() {
      return [...pluginByKey.values()];
    }
  };
}

export function findMissingAbilityPlugins(roles: RoleDefinition[], registry: AbilityRegistry): string[] {
  return roles.flatMap((role) => (registry.get(role.ability.key) ? [] : [role.ability.key]));
}

export interface ScheduledAbility {
  playerId: string;
  roleId: string;
  abilityKey: string;
  timing: AbilityTiming;
  order: number;
  implementation: RoleDefinition["ability"]["implementation"];
  requiresStorytellerJudgment: boolean;
}

export function getScheduledAbilities(
  roles: RoleDefinition[],
  playerRoles: Array<{ playerId: string; roleId?: string; alive?: boolean }>,
  timing: AbilityTiming
): ScheduledAbility[] {
  const roleById = new Map(roles.map((role) => [role.id, role]));

  return playerRoles
    .flatMap((player) => {
      const role = player.roleId ? roleById.get(player.roleId) : undefined;
      if (!role || !role.ability.timings.includes(timing)) {
        return [];
      }
      if ((timing === "firstNight" || timing === "otherNight") && player.alive === false) {
        return [];
      }

      const order = timing === "firstNight" ? role.firstNightOrder : timing === "otherNight" ? role.otherNightOrder : 0;
      if ((timing === "firstNight" || timing === "otherNight") && order === undefined) {
        return [];
      }

      return [
        {
          playerId: player.playerId,
          roleId: role.id,
          abilityKey: role.ability.key,
          timing,
          order: order ?? 0,
          implementation: role.ability.implementation,
          requiresStorytellerJudgment: role.ability.requiresStorytellerJudgment
        }
      ];
    })
    .sort((left, right) => left.order - right.order || left.roleId.localeCompare(right.roleId));
}

export function getScheduledAbilitiesForState(
  state: GameState,
  roles: RoleDefinition[],
  timing: AbilityTiming
): ScheduledAbility[] {
  return getScheduledAbilities(
    roles,
    state.players.map((player) => ({ playerId: player.id, roleId: player.roleId, alive: player.alive })),
    timing
  );
}

export function buildAbilityPromptsForState(
  state: GameState,
  roles: RoleDefinition[],
  timing: AbilityTiming,
  registry: AbilityRegistry,
  options: { now: string; idFactory: () => string }
): StorytellerAbilityPrompt[] {
  const roleById = new Map(roles.map((role) => [role.id, role]));

  return getScheduledAbilitiesForState(state, roles, timing).flatMap((scheduled) => {
    const role = roleById.get(scheduled.roleId);
    const plugin = registry.get(scheduled.abilityKey);
    if (!role || !plugin) {
      return [];
    }

      return [
        {
          ...plugin.buildPrompt({
            state,
            role,
            playerId: scheduled.playerId,
            now: options.now,
            idFactory: options.idFactory
          }),
          timing,
          order: scheduled.order
        }
      ];
    });
}
