# Game Rules Engine

## 目标

规则引擎是独立、确定性、可测试的核心。它只处理规则，不处理 Discord、HTTP、数据库、React、AI provider。

## 输入和输出

输入：

- 当前 `GameState`
- 已通过 schema 校验的 action payload
- actor 权限上下文
- 内容配置：暗流涌动兼容角色元数据、测试角色、剧本、角色能力插件

输出：

- validation result
- domain events
- next state
- public/private visibility hints
- rule errors

## MVP 状态

MVP GameState 至少包含：

- game id、room id、script id
- phase: setup / firstNight / day / nomination / vote / execution / night / ended
- players: Discord user id、seat、alive、role、team、alignment、deadVoteAvailable
- storyteller id / owner id
- nominations and votes
- night action requests and submissions
- private info messages
- event log cursor
- winner when ended

## 阶段推进

阶段推进必须由 rules-engine 校验：

- setup -> firstNight
- firstNight -> day
- day -> nomination
- nomination -> vote
- vote -> execution 或 day
- execution -> night 或 ended
- night -> day

MVP 可以允许说书人手动 override 阶段，但必须走 `overrideState` 并审计。

## 提名和投票

MVP 规则：

- 白天阶段才能开始提名。
- 每轮每名玩家最多提名一次。
- 每轮每名玩家最多被提名一次。
- 存活玩家可投票。
- 死亡玩家如果 `deadVoteAvailable` 为 true，可投一次，投后消耗。
- 票数达到活人数半数向上取整才可处决。
- 平票默认无人处决，后续可扩展为说书人裁定或规则配置。

## 胜负判断

MVP 基础判断：

- 邪恶阵营全部死亡时，善良阵营胜利。
- demon team 或等价邪恶核心存活且存活人数小于等于 2 时，邪恶阵营胜利。
- 特殊角色胜负暂不实现。

胜负判断不能依赖具体角色 id。角色分配时应把 `team` 写入玩家状态，或把 `RoleDefinition[]` 传入 rules-engine。

## 角色能力插件

角色能力不写在 UI 中。第一阶段使用暗流涌动基础角色元数据和 ability registry。插件接口应支持：

- role id
- team / alignment
- first night order
- other night order
- action request schema
- validate action
- apply action events
- visibility rules for results

MVP 可以先把复杂角色标为 `manual` 或 `placeholder`，由系统调度、人类说书人确认结果。只有经过测试的能力才能标为 `automated` 并自动修改状态。

当前可玩 MVP 已支持完整游戏循环，但暗流涌动角色能力仍以 `manual` / `hybrid` 为主：系统负责阶段、夜晚行动请求、玩家提交目标、私密信息、提名、投票、处决、生死和胜负；具体角色信息结果由说书人通过 `sendPrivateInfo`、`killPlayer`、`applyStatusEffect` 等受控 action 表达。

## 添加新角色

1. 在 `packages/content` 添加角色定义，不复制官方能力原文。
2. 定义 `ability.key`、timing、night order、implementation mode。
3. 在 `packages/rules-engine/src/abilities` 为角色能力实现插件。
4. 写内容完整性测试和规则引擎测试。
5. 加入剧本和内容 registry。
6. 确认玩家视角只显示自己的角色和结果。

## 禁止事项

- UI 直接判断角色能力结果。
- AI 自由决定硬规则。
- API route 直接修改玩家死亡、投票或胜负。
- 未测试复杂角色进入主流程。
