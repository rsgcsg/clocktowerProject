import type { RoleDefinition, ScriptDefinition } from "@clocktower/shared";
import { troubleBrewingRoles } from "./roles/trouble-brewing.js";
import { troubleBrewingScript } from "./scripts/trouble-brewing.js";
import { testRoles } from "./test-roles.js";
import { testScript } from "./test-script.js";

export const allRoleDefinitions: RoleDefinition[] = [...troubleBrewingRoles, ...testRoles];
export const allScriptDefinitions: ScriptDefinition[] = [troubleBrewingScript, testScript];

export function getRoleDefinition(roleId: string): RoleDefinition | undefined {
  return allRoleDefinitions.find((role) => role.id === roleId);
}

export function getScriptDefinition(scriptId: string): ScriptDefinition | undefined {
  return allScriptDefinitions.find((script) => script.id === scriptId);
}

export function getRolesForScript(scriptId: string): RoleDefinition[] {
  const script = getScriptDefinition(scriptId);
  if (!script) {
    return [];
  }

  const roleById = new Map(allRoleDefinitions.map((role) => [role.id, role]));
  return script.roleIds.flatMap((roleId) => {
    const role = roleById.get(roleId);
    return role ? [role] : [];
  });
}

