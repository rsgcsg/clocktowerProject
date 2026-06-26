import type { ScriptDefinition } from "@clocktower/shared";
import { testRoles } from "./test-roles.js";

export const testScript: ScriptDefinition = {
  id: "test-script-alpha",
  name: "Test Script Alpha",
  roleIds: testRoles.map((role) => role.id),
  minPlayers: 4,
  maxPlayers: 4,
  playerCounts: [{ players: 4, townsfolk: 1, outsiders: 1, minions: 1, demons: 1 }]
};

export const testScripts = [testScript];

export function getTestScript(scriptId: string): ScriptDefinition | undefined {
  return testScripts.find((script) => script.id === scriptId);
}
