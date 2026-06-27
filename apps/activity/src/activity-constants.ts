import type { ScriptSummary } from "./api";

export const DEFAULT_SCRIPT_ID = "trouble-brewing";
export const MOCK_NAMES = ["River", "Mira", "Jules", "Noa", "Vale", "Tess", "Ash", "Lin", "Kai", "Rowan", "June", "Ren"];
export const FALLBACK_SCRIPTS: ScriptSummary[] = [{ id: DEFAULT_SCRIPT_ID, name: "Trouble Brewing", minPlayers: 5, maxPlayers: 15 }];
