import type { RoleDefinition } from "@clocktower/shared";

export const testRoles: RoleDefinition[] = [
  {
    id: "test_keeper",
    name: "Test Keeper",
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "test_keeper",
      timings: ["firstNight"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 10
  },
  {
    id: "test_neighbor",
    name: "Test Neighbor",
    team: "outsider",
    alignment: "good",
    ability: {
      key: "test_neighbor",
      timings: ["passive"],
      implementation: "manual",
      requiresStorytellerJudgment: false
    }
  },
  {
    id: "test_trickster",
    name: "Test Trickster",
    team: "minion",
    alignment: "evil",
    ability: {
      key: "test_trickster",
      timings: ["firstNight"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 20
  },
  {
    id: "test_demon",
    name: "Test Demon",
    team: "demon",
    alignment: "evil",
    ability: {
      key: "test_demon",
      timings: ["firstNight", "otherNight"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 30,
    otherNightOrder: 30
  }
];

export function getTestRole(roleId: string): RoleDefinition | undefined {
  return testRoles.find((role) => role.id === roleId);
}
