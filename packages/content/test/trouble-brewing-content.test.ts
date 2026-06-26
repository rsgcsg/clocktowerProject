import { describe, expect, it } from "vitest";
import { troubleBrewingRoles, troubleBrewingScript } from "../src/index.js";

describe("Trouble Brewing content metadata", () => {
  it("contains the expected public role set grouped by team", () => {
    const counts = troubleBrewingRoles.reduce(
      (accumulator, role) => {
        accumulator[role.team] += 1;
        return accumulator;
      },
      { townsfolk: 0, outsider: 0, minion: 0, demon: 0 }
    );

    expect(troubleBrewingRoles).toHaveLength(22);
    expect(counts).toEqual({ townsfolk: 13, outsider: 4, minion: 4, demon: 1 });
    expect(troubleBrewingScript.roleIds).toHaveLength(22);
  });

  it("keeps ability keys explicit and decoupled from UI text", () => {
    expect(troubleBrewingRoles.every((role) => role.ability.key.length > 0)).toBe(true);
    expect(troubleBrewingRoles.every((role) => role.ability.timings.length > 0)).toBe(true);
    expect(troubleBrewingRoles.every((role) => !role.reminders?.some((text) => text.length > 120))).toBe(true);
  });
});

