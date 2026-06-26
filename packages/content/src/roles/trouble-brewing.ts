import type { RoleDefinition } from "@clocktower/shared";

const EDITION = "trouble-brewing";

function role(input: Omit<RoleDefinition, "edition">): RoleDefinition {
  return {
    ...input,
    edition: EDITION
  };
}

// Compatibility metadata for the public Trouble Brewing role set.
// Do not copy official ability text into this file; mechanics live in tested plugins.
export const troubleBrewingRoles: RoleDefinition[] = [
  role({
    id: "tb_washerwoman",
    name: "Washerwoman",
    localizations: { zh: "洗衣妇" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_washerwoman",
      timings: ["firstNight"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 10
  }),
  role({
    id: "tb_librarian",
    name: "Librarian",
    localizations: { zh: "图书管理员" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_librarian",
      timings: ["firstNight"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 20
  }),
  role({
    id: "tb_investigator",
    name: "Investigator",
    localizations: { zh: "调查员" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_investigator",
      timings: ["firstNight"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 30
  }),
  role({
    id: "tb_chef",
    name: "Chef",
    localizations: { zh: "厨师" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_chef",
      timings: ["firstNight"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 40
  }),
  role({
    id: "tb_empath",
    name: "Empath",
    localizations: { zh: "共情者" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_empath",
      timings: ["firstNight", "otherNight"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 50,
    otherNightOrder: 20
  }),
  role({
    id: "tb_fortune_teller",
    name: "Fortune Teller",
    localizations: { zh: "占卜师" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_fortune_teller",
      timings: ["firstNight", "otherNight"],
      implementation: "hybrid",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 60,
    otherNightOrder: 30
  }),
  role({
    id: "tb_undertaker",
    name: "Undertaker",
    localizations: { zh: "掘墓人" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_undertaker",
      timings: ["otherNight"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    otherNightOrder: 40
  }),
  role({
    id: "tb_monk",
    name: "Monk",
    localizations: { zh: "僧侣" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_monk",
      timings: ["otherNight"],
      implementation: "hybrid",
      requiresStorytellerJudgment: false
    },
    otherNightOrder: 50
  }),
  role({
    id: "tb_ravenkeeper",
    name: "Ravenkeeper",
    localizations: { zh: "渡鸦守护者" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_ravenkeeper",
      timings: ["death"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    }
  }),
  role({
    id: "tb_virgin",
    name: "Virgin",
    localizations: { zh: "处女" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_virgin",
      timings: ["nomination"],
      implementation: "automated",
      requiresStorytellerJudgment: false
    }
  }),
  role({
    id: "tb_slayer",
    name: "Slayer",
    localizations: { zh: "杀手" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_slayer",
      timings: ["day"],
      implementation: "hybrid",
      requiresStorytellerJudgment: false
    }
  }),
  role({
    id: "tb_soldier",
    name: "Soldier",
    localizations: { zh: "士兵" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_soldier",
      timings: ["passive"],
      implementation: "automated",
      requiresStorytellerJudgment: false
    }
  }),
  role({
    id: "tb_mayor",
    name: "Mayor",
    localizations: { zh: "市长" },
    team: "townsfolk",
    alignment: "good",
    ability: {
      key: "tb_mayor",
      timings: ["passive", "execution"],
      implementation: "hybrid",
      requiresStorytellerJudgment: true
    }
  }),
  role({
    id: "tb_butler",
    name: "Butler",
    localizations: { zh: "管家" },
    team: "outsider",
    alignment: "good",
    ability: {
      key: "tb_butler",
      timings: ["firstNight", "otherNight", "vote"],
      implementation: "hybrid",
      requiresStorytellerJudgment: false
    },
    firstNightOrder: 70,
    otherNightOrder: 60
  }),
  role({
    id: "tb_drunk",
    name: "Drunk",
    localizations: { zh: "酒鬼" },
    team: "outsider",
    alignment: "good",
    ability: {
      key: "tb_drunk",
      timings: ["setup", "passive"],
      implementation: "hybrid",
      requiresStorytellerJudgment: true
    },
    setupImpact: "characterDrunk"
  }),
  role({
    id: "tb_recluse",
    name: "Recluse",
    localizations: { zh: "隐士" },
    team: "outsider",
    alignment: "good",
    ability: {
      key: "tb_recluse",
      timings: ["passive"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    setupImpact: "alignmentRegistration"
  }),
  role({
    id: "tb_saint",
    name: "Saint",
    localizations: { zh: "圣徒" },
    team: "outsider",
    alignment: "good",
    ability: {
      key: "tb_saint",
      timings: ["execution"],
      implementation: "automated",
      requiresStorytellerJudgment: false
    }
  }),
  role({
    id: "tb_poisoner",
    name: "Poisoner",
    localizations: { zh: "投毒者" },
    team: "minion",
    alignment: "evil",
    ability: {
      key: "tb_poisoner",
      timings: ["firstNight", "otherNight"],
      implementation: "hybrid",
      requiresStorytellerJudgment: false
    },
    firstNightOrder: 80,
    otherNightOrder: 10
  }),
  role({
    id: "tb_spy",
    name: "Spy",
    localizations: { zh: "间谍" },
    team: "minion",
    alignment: "evil",
    ability: {
      key: "tb_spy",
      timings: ["firstNight", "otherNight", "passive"],
      implementation: "manual",
      requiresStorytellerJudgment: true
    },
    firstNightOrder: 90,
    otherNightOrder: 70,
    setupImpact: "alignmentRegistration"
  }),
  role({
    id: "tb_scarlet_woman",
    name: "Scarlet Woman",
    localizations: { zh: "猩红女郎" },
    team: "minion",
    alignment: "evil",
    ability: {
      key: "tb_scarlet_woman",
      timings: ["death", "passive"],
      implementation: "automated",
      requiresStorytellerJudgment: false
    }
  }),
  role({
    id: "tb_baron",
    name: "Baron",
    localizations: { zh: "男爵" },
    team: "minion",
    alignment: "evil",
    ability: {
      key: "tb_baron",
      timings: ["setup"],
      implementation: "automated",
      requiresStorytellerJudgment: false
    },
    setupImpact: "roleDistribution"
  }),
  role({
    id: "tb_imp",
    name: "Imp",
    localizations: { zh: "小恶魔" },
    team: "demon",
    alignment: "evil",
    ability: {
      key: "tb_imp",
      timings: ["otherNight", "death"],
      implementation: "hybrid",
      requiresStorytellerJudgment: false
    },
    otherNightOrder: 80
  })
];

export function getTroubleBrewingRole(roleId: string): RoleDefinition | undefined {
  return troubleBrewingRoles.find((candidate) => candidate.id === roleId);
}

