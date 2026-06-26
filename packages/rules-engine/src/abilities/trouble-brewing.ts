import { createManualAbilityPlugin } from "./manual-plugin.js";
import type { RoleAbilityPlugin } from "./types.js";

// These are mechanics-facing placeholders, not official ability text.
// Each plugin describes how the engine should schedule or delegate the role.
export const troubleBrewingAbilityPlugins: RoleAbilityPlugin[] = [
  createManualAbilityPlugin({
    key: "tb_washerwoman",
    timings: ["firstNight"],
    implementation: "manual",
    summary: "First-night information role; storyteller selects the valid information and sends it privately.",
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_librarian",
    timings: ["firstNight"],
    implementation: "manual",
    summary: "First-night outsider information role; storyteller chooses the legal result and sends it privately.",
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_investigator",
    timings: ["firstNight"],
    implementation: "manual",
    summary: "First-night minion information role; storyteller chooses the legal result and sends it privately.",
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_chef",
    timings: ["firstNight"],
    implementation: "manual",
    summary: "First-night count information role; storyteller computes the count and sends it privately.",
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_empath",
    timings: ["firstNight", "otherNight"],
    implementation: "manual",
    summary: "Nightly neighbor-alignment information role; storyteller computes the result and sends it privately.",
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_fortune_teller",
    timings: ["firstNight", "otherNight"],
    implementation: "hybrid",
    summary: "Nightly two-target information role; engine can collect targets, storyteller confirms the result.",
    allowedActionTypes: ["requestNightAction", "submitNightAction", "sendPrivateInfo"],
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_undertaker",
    timings: ["otherNight"],
    implementation: "manual",
    summary: "Other-night execution information role; storyteller sends the prior execution result privately.",
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_monk",
    timings: ["otherNight"],
    implementation: "hybrid",
    summary: "Other-night protection role; engine can collect one target and later apply protection hooks.",
    allowedActionTypes: ["requestNightAction", "submitNightAction"],
    requiresStorytellerJudgment: false
  }),
  createManualAbilityPlugin({
    key: "tb_ravenkeeper",
    timings: ["death"],
    implementation: "manual",
    summary: "Death-triggered information role; storyteller wakes the player if the trigger is met.",
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_virgin",
    timings: ["nomination"],
    implementation: "automated",
    status: "placeholder",
    summary: "Nomination-triggered execution hook; exact trigger handling will be tested before enabling.",
    allowedActionTypes: ["executePlayer"],
    requiresStorytellerJudgment: false
  }),
  createManualAbilityPlugin({
    key: "tb_slayer",
    timings: ["day"],
    implementation: "hybrid",
    summary: "Public day action role; engine can collect a target and resolve through role hooks.",
    allowedActionTypes: ["killPlayer"],
    requiresStorytellerJudgment: false
  }),
  createManualAbilityPlugin({
    key: "tb_soldier",
    timings: ["passive"],
    implementation: "automated",
    status: "placeholder",
    summary: "Passive protection role; death prevention hook will be implemented in combat resolution.",
    allowedActionTypes: [],
    requiresStorytellerJudgment: false
  }),
  createManualAbilityPlugin({
    key: "tb_mayor",
    timings: ["passive", "execution"],
    implementation: "hybrid",
    status: "placeholder",
    summary: "Endgame and attack-redirection role; storyteller judgment remains explicit and audited.",
    allowedActionTypes: ["checkVictory"],
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_butler",
    timings: ["firstNight", "otherNight", "vote"],
    implementation: "hybrid",
    summary: "Nightly choice affects vote legality; engine can collect the choice and validate votes later.",
    allowedActionTypes: ["requestNightAction", "submitNightAction", "castVote"],
    requiresStorytellerJudgment: false
  }),
  createManualAbilityPlugin({
    key: "tb_drunk",
    timings: ["setup", "passive"],
    implementation: "hybrid",
    summary: "Setup-hidden malfunction role; storyteller records the shown character separately from true role.",
    allowedActionTypes: ["overrideState"],
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_recluse",
    timings: ["passive"],
    implementation: "manual",
    summary: "Registration-altering role; storyteller chooses legal registrations when information is generated.",
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_saint",
    timings: ["execution"],
    implementation: "automated",
    status: "placeholder",
    summary: "Execution-triggered loss hook; exact victory override will be implemented with execution tests.",
    allowedActionTypes: ["checkVictory"],
    requiresStorytellerJudgment: false
  }),
  createManualAbilityPlugin({
    key: "tb_poisoner",
    timings: ["firstNight", "otherNight"],
    implementation: "hybrid",
    summary: "Nightly harmful targeting role; engine can collect one target and apply status effect hooks.",
    allowedActionTypes: ["requestNightAction", "submitNightAction", "applyStatusEffect"],
    requiresStorytellerJudgment: false
  }),
  createManualAbilityPlugin({
    key: "tb_spy",
    timings: ["firstNight", "otherNight", "passive"],
    implementation: "manual",
    summary: "Information and registration-altering role; storyteller controls grimoire visibility and registrations.",
    allowedActionTypes: ["sendPrivateInfo"],
    requiresStorytellerJudgment: true
  }),
  createManualAbilityPlugin({
    key: "tb_scarlet_woman",
    timings: ["death", "passive"],
    implementation: "automated",
    status: "placeholder",
    summary: "Demon replacement hook; will be implemented in death resolution with tests.",
    allowedActionTypes: ["overrideState"],
    requiresStorytellerJudgment: false
  }),
  createManualAbilityPlugin({
    key: "tb_baron",
    timings: ["setup"],
    implementation: "automated",
    status: "placeholder",
    summary: "Setup distribution modifier; role-count changes will be implemented in assignment generation.",
    allowedActionTypes: ["assignRoles"],
    requiresStorytellerJudgment: false
  }),
  createManualAbilityPlugin({
    key: "tb_imp",
    timings: ["otherNight", "death"],
    implementation: "hybrid",
    summary: "Demon attack and replacement role; engine can collect targets, storyteller confirms edge cases.",
    allowedActionTypes: ["requestNightAction", "submitNightAction", "killPlayer", "overrideState"],
    requiresStorytellerJudgment: false
  })
];

