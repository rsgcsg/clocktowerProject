# 完整系统与游戏逻辑

状态日期：2026-06-27

这份文档整理当前项目里「游戏如何运行」和「程序如何流转数据」。它描述的是仓库当前已经实现的 MVP，而不是完整官方《血染钟楼》规则书。项目是非官方、粉丝向工程实验，不复制官方能力原文或未授权素材。

## 1. 核心目标

项目目标是做一个 Discord Activity 上的人类说书人操作系统，然后让 AI Storyteller Agent 以后通过同一套操作接口参与主持。

当前最重要的设计原则是：

- 人类说书人必须可以独立开房、控场、看魔典、推进流程。
- UI、AI、Bot 都不能直接修改 `GameState`。
- 所有状态变化必须进入 `Storyteller Action Interface`，再由规则引擎校验。
- 普通玩家接口不能拿到完整隐藏状态。
- 数据库保存游戏快照、领域事件和审计日志。
- AI 只能提出或提交受控 action，不能绕过规则引擎。

整体链路：

```text
Discord Activity UI
  -> API
  -> Game Orchestrator
  -> Storyteller Action Interface
  -> Rules Engine
  -> GameStore
  -> PostgreSQL / InMemory
  -> Socket.IO filtered broadcast
  -> Activity UI update

AI Storyteller Agent
  -> Storyteller Action Interface
  -> Game Orchestrator
  -> Rules Engine
  -> GameStore
```

## 2. 当前 MVP 能玩到什么程度

当前已经实现的真实闭环：

1. 说书人进入 Activity。
2. 说书人选择剧本和人数，创建房间。
3. 系统生成房间码，例如 `BELL-ABCD`。
4. 多个玩家用自己的 Discord 身份或本地 debug 身份加入房间。
5. 房间满员后，说书人自动或手动分配角色。
6. 玩家只能看到自己的角色、阵营、私密消息和公开状态。
7. 说书人看到完整魔典，包括所有玩家角色和阵营。
8. 说书人开始游戏，进入第一夜。
9. 说书人请求某个玩家夜晚行动。
10. 玩家提交自己的夜晚行动目标。
11. 说书人手动发送私密结果，或发布公开公告。
12. 说书人推进到白天。
13. 玩家或说书人发起提名。
14. 玩家投票，死亡玩家可消耗一次死票。
15. 说书人关闭投票。
16. 达到票数门槛则进入处决阶段。
17. 说书人处决玩家，游戏进入下一夜。
18. 说书人可手动杀死或复活玩家。
19. 说书人调用基础胜负检查。
20. 达成基础胜负条件时游戏进入 `ended`。

当前不算完整官方游戏主持：

- 角色能力多数仍是 `manual` 或 `hybrid`，由说书人用私密消息、生死状态、状态效果等 action 结算。
- 夜晚顺序元数据、ability registry 和 Activity 说书人夜晚提示已接入。
- `rollbackEvent` 和 `overrideState` 已在 schema 和权限中声明，但 dispatcher 还没有真正实现事件重放式回滚或状态 patch。
- 胜负检查不是每次死亡后自动执行，当前需要通过 `checkVictory` action 触发。
- accepted 和 rejected action 都会进入审计持久化路径；accepted action 还会持久化状态快照和领域事件。

## 3. 代码模块职责

### `apps/activity`

React / Vite Discord Activity 前端。

主要职责：

- 通过 Discord Embedded App SDK 获取用户身份。
- 本地开发时支持 `debug_user` / `debug_name` 伪身份。
- 调用 API 建房、加入、提交 action。
- 连接 Socket.IO，接收服务端过滤后的 session view。
- 展示说书人操作台和玩家界面。

关键文件：

- `use-activity-controller.ts`：身份、session、socket、所有 action 提交流程。
- `App.tsx`：顶层布局和状态分支。
- `components/lobby.tsx`：开房和加入。
- `components/storyteller-workspace.tsx`：魔典、阶段、夜晚、私密消息、提名投票、测试工具。
- `components/player-workspace.tsx`：玩家自己的角色、私密消息、夜晚行动、提名投票。
- `api.ts`：前端 HTTP client。
- `discord.ts`：Discord SDK 和本地 fallback 身份。

### `apps/api`

Express API 和 Socket.IO 服务。

主要职责：

- 接收 Activity session bootstrap。
- 创建房间、加入房间。
- 接收 Activity action。
- 调用 orchestrator。
- 根据 viewer 生成玩家视图或说书人视图。
- 向同一房间内不同 viewer 广播各自过滤后的 session。

关键文件：

- `index.ts`：API routes、默认 GameStore 选择、Socket.IO server 创建。
- `activity-room-service.ts`：Activity 房间业务编排。
- `activity-socket-hub.ts`：房间订阅和过滤广播。
- `env.ts`：环境变量。

### `apps/bot`

Discord Bot 入口。

当前职责主要是：

- 注册 slash command。
- 提供 Discord 平台入口和 Activity 启动辅助。

Bot 不拥有游戏规则，不直接修改状态。后续即使加 Bot 消息交互，也应该通过 `Storyteller Action Interface` 提交 action。

### `packages/shared`

共享类型、Zod schema、actor、事件、视图过滤逻辑。

主要职责：

- 定义 `GameState`、`PlayerState`、`NominationState` 等领域类型。
- 定义所有 `StorytellerAction` 的 input schema。
- 定义 `Actor` 类型：`human`、`ai`、`system`。
- 提供 `toPlayerGameView` 和 `toStorytellerGameView`。

### `packages/storyteller-actions`

统一操作接口。

主要职责：

- 校验 action envelope。
- 校验 action input schema。
- 校验 actor 权限。
- 调用 rules engine。
- 生成 domain events 和 audit log entry。

这里是 UI 和 AI 的共同入口。未来 AI 自动主持也必须走这里。

### `packages/rules-engine`

纯 TypeScript 规则引擎。

主要职责：

- 创建初始游戏状态。
- 玩家加入。
- 角色分配合法性。
- 阶段推进。
- 夜晚行动请求和提交。
- 私密信息、公开公告。
- 提名、投票、处决。
- 生死状态和状态效果。
- 基础胜负判断。
- 角色能力插件接口和夜晚顺序元数据。

规则引擎不能依赖 Discord、HTTP、React、数据库或 AI。

### `packages/orchestrator`

应用编排层。

主要职责：

- 根据 `gameId` 从 GameStore 读取当前状态。
- 根据剧本选择角色定义。
- 调用 `dispatchStorytellerAction`。
- accepted 后保存状态、事件和审计日志。

### `packages/db`

Prisma/PostgreSQL 存储层。

主要职责：

- 保存 `Game` 快照。
- 保存 `DomainEvent`。
- 保存 `AuditLog`。
- 支持按 `gameId` 或 `roomCode` 读取游戏。

### `packages/content`

内容配置层。

主要职责：

- 暗流涌动兼容角色元数据。
- 剧本定义。
- 人数对应的角色分布规则。

这里只保存结构化工程元数据和自写摘要，不放官方能力原文。

### `packages/ai-agent`

AI Storyteller Agent 骨架。

当前只实现了最小 proposal：

- `manual` 模式不提 action。
- `assisted` 模式可提出 `checkVictory` 建议。
- proposal 标记 `requiresHumanApproval: true`。

## 4. 核心数据模型

### `GameState`

`GameState` 是规则引擎的核心状态。

主要字段：

- `id`：游戏 id。
- `roomCode`：人类使用的房间码。
- `ownerId`：房主 Discord user id。
- `storytellerIds`：拥有完整魔典权限的 Discord user id。
- `scriptId`：当前剧本。
- `targetPlayerCount`：目标玩家数。
- `phase`：当前阶段。
- `dayNumber`：白天计数。
- `nightNumber`：夜晚计数。
- `players`：玩家状态列表。
- `nominations`：提名和投票记录。
- `nightActionRequests`：夜晚行动请求。
- `privateInfo`：玩家私密消息。
- `announcements`：公开公告。
- `statusEffects`：状态效果。
- `eventIds`：已保存领域事件 id。
- `winner`：胜利阵营。
- `agentMode`：`manual`、`assisted` 或 `paused`。

### `PlayerState`

每个玩家包含：

- `id`：系统内部 player id。
- `discordUserId`：Discord user id。
- `displayName`：显示名。
- `seat`：座位序号。
- `alive`：是否存活。
- `roleId`：角色 id。
- `team`：角色类型，`townsfolk`、`outsider`、`minion`、`demon`。
- `alignment`：阵营，`good` 或 `evil`。
- `deadVoteAvailable`：死亡后是否还有一次可用死票。

注意：说书人建房后默认是 storyteller，不默认作为玩家加入 `players`。

### `NightActionRequest`

夜晚行动请求包含：

- `id`：请求 id。
- `night`：第几夜。
- `playerId`：接收行动请求的玩家。
- `roleId`：对应角色。
- `prompt`：给玩家看的提示。
- `targetPlayerIds`：玩家提交的目标。
- `status`：`requested`、`submitted` 或 `resolved`。
- `createdAt` / `submittedAt`。

当前 MVP 支持请求和提交，但大多数角色结果仍由说书人手动结算。

### `NominationState`

提名包含：

- `id`：提名 id。
- `day`：第几天。
- `nominatorPlayerId`：提名者。
- `nomineePlayerId`：被提名者。
- `votes`：玩家 id 到 yes/no 的映射。
- `closed`：投票是否关闭。
- `voteCount`：最终 yes 票数。
- `requiredVotes`：处决所需票数。
- `executedPlayerId`：已处决玩家。

## 5. 身份识别和 Activity 启动逻辑

### Discord 内启动

Activity 前端启动后，`discord.ts` 会尝试：

1. 初始化 Discord Embedded App SDK。
2. 等待 SDK ready。
3. 通过 SDK authorize 获取授权 code。
4. 调用 API 的 `/api/discord/token` 交换 token。
5. 调用 SDK authenticate 得到 Discord user。
6. 收集 Activity context，例如 guild、channel、instance、location、platform。
7. 调用 `/api/activity/session` 进入 lobby 或 active room。

### 浏览器本地启动

本地开发时，如果不在 Discord iframe 内，可以用 query 参数模拟身份：

```text
/?debug_user=st&debug_name=Storyteller
/?debug_user=p1&debug_name=Player%201
```

如果加上：

```text
&debug_tools=1
```

说书人界面会显示隐藏测试工具，例如添加 mock 玩家。这个能力用于 E2E 和本地测试，不是面向真实玩家的主流程。

### Activity session payload

前端会向 API 提交：

- `discordUserId`
- `displayName`
- `guildId`
- `channelId`
- `instanceId`
- `locationId`
- `platform`

API 用这些字段决定当前 viewer 是否已经在某个 Activity scope 的房间里。

## 6. 房间创建和加入逻辑

### Activity scope

`ActivityRoomService` 用以下优先级生成 scope key：

1. 有 `locationId` 时用 `location:{locationId}`。
2. 否则有 `guildId` 和 `channelId` 时用 `channel:{guildId}:{channelId}`。
3. 否则有 `instanceId` 时用 `instance:{instanceId}`。
4. 否则本地 fallback 用 `local:{discordUserId}`。

这个 scope 用来判断一个 Activity 位置当前对应哪个房间。

注意：scope 到 room code 的映射目前在 API 进程内存里。PostgreSQL 会保存房间本身，所以服务重启后仍可用房间码重新加入，但 Activity scope 自动恢复可能丢失。

### 进入页面后的 bootstrap

前端调用：

```text
POST /api/activity/session
```

服务端逻辑：

1. 根据 Activity scope 查找当前 room code。
2. 如果找到房间，且 viewer 是 owner、storyteller 或已加入玩家，则返回 `mode: "active"` 和过滤后的 `session`。
3. 如果找到房间，但 viewer 还不是成员，则返回 `mode: "lobby"`、`activeRoomCode` 和房间摘要，让用户手动加入。
4. 如果没有房间，则返回 `mode: "lobby"` 和可选剧本列表。

bootstrap 不会自动创建房间，也不会自动把陌生 viewer 加入玩家列表。

### 创建房间

说书人从 lobby 创建房间时调用：

```text
POST /api/rooms
```

输入包含：

- Discord identity。
- `scriptId`，当前默认 `trouble-brewing`。
- `targetPlayerCount`，必须在剧本人数范围内。

服务端流程：

1. 校验剧本存在。
2. 校验人数在剧本范围内。
3. 生成 room code，例如 `BELL-ABCD`。
4. 生成 game id，例如 `game_{uuid}`。
5. 提交 `createGame` action。
6. 提交 `chooseScript` action。
7. 保存 room code 到 game id 的映射。
8. 保存 Activity scope 到 room code 的映射。
9. 返回说书人 session。

创建者成为：

- `ownerId`
- `storytellerIds[0]`
- `mode: "storyteller"`

创建者不会自动成为玩家。

### 加入房间

玩家输入房间码后调用：

```text
POST /api/rooms/:roomCode/join
```

服务端流程：

1. 将房间码 trim 并转大写。
2. 先用内存 room map 找 game id。
3. 找不到则按 room code 从 GameStore 查询。
4. 如果 viewer 已经是 owner、storyteller 或玩家，则只刷新 session。
5. 如果 viewer 不是成员，则提交 `addPlayer` action。
6. `addPlayer` 由规则引擎校验：
   - 只能在 `setup` 阶段加入。
   - 同一个 Discord user 重复加入是幂等操作。
   - 人数达到 `targetPlayerCount` 后拒绝加入。
7. 返回玩家 session。

因此：

- 开局后新玩家不能加入。
- 满员后新玩家不能加入。
- 已加入玩家刷新页面或重新加入不会重复占座。

## 7. 可见性和隐私逻辑

项目最重要的隐私边界是：服务端生成过滤后的 view，不能把完整 `GameState` 发给普通玩家后让浏览器自己过滤。

### 说书人视图

说书人调用 `toStorytellerGameView(state)`。

返回完整状态：

- 所有玩家角色。
- 所有阵营。
- 所有私密消息。
- 所有夜晚行动请求。
- 所有状态效果。
- 完整提名和投票记录。
- 第一夜 / 其他夜能力顺序提示。
- AI assisted 模式下的只读 proposal。

返回对象带：

```text
visibility: "storyteller"
```

### 玩家视图

玩家调用 `toPlayerGameView(state, playerId)`。

返回：

- `self`：自己的完整 `PlayerState`，包含自己的角色、team、alignment。
- `players`：公开玩家列表，只包含 `id`、`displayName`、`seat`、`alive`、`deadVoteAvailable`。
- `nominations`：公开提名投票状态。
- `nightActionRequests`：只包含自己的夜晚行动请求。
- `privateInfo`：只包含发给自己的私密信息。
- `announcements`：公开公告。
- `winner`。

玩家视图不会返回其他玩家的 `roleId`、`team`、`alignment`。

### `roles` 列表和隐藏身份的区别

Activity session 会返回当前剧本的 `roles` 定义列表，用于 UI 显示角色名称。这不是角色分配结果。

普通玩家可以知道剧本里有哪些角色，但不能知道哪个玩家拿到了哪个角色。

### Socket.IO 广播隐私

Socket 订阅 payload：

```json
{
  "roomCode": "BELL-ABCD",
  "viewerDiscordUserId": "123"
}
```

服务端广播时不是向房间发同一份状态，而是：

1. 找到每个 socket 对应的 `viewerDiscordUserId`。
2. 对每个 viewer 单独调用 `buildActivitySessionResponse(state, viewerDiscordUserId)`。
3. 发出各自过滤后的 `activity:session`。

这保证同一个房间里的说书人和玩家收到不同数据。

### 通用 action endpoint

`POST /api/actions` 是底层 action endpoint。它只返回：

- accepted
- events
- audit
- error

它不会返回完整 `state`。这是为了避免普通客户端通过通用 action endpoint 拿到隐藏信息。

## 8. Storyteller Action Interface

所有状态变化都用 action envelope 表达。

基本结构：

```ts
{
  type: "advancePhase",
  actor: { type: "human", id: "discord_user_id" },
  gameId: "game_id",
  input: {},
  requestId: "req_uuid",
  createdAt: "2026-06-27T00:00:00.000Z"
}
```

字段含义：

- `type`：操作类型。
- `actor.type`：`human`、`ai` 或 `system`。
- `actor.id`：操作者 id。
- `gameId`：目标游戏。
- `input`：操作输入。
- `requestId`：幂等、审计和追踪用请求 id。
- `createdAt`：客户端创建时间。

Dispatcher 当前执行顺序：

1. 校验 envelope schema。
2. 根据 `type` 取对应 input schema。
3. 校验 input。
4. 读取当前 `agentMode`。
5. 调用 `canActorSubmitAction` 做权限校验。
6. 调用 rules-engine 函数。
7. 生成 domain events。
8. 生成 audit log entry。
9. 返回 accepted 或 rejected。

### 已实现 action

当前 dispatcher 已实现：

- `createGame`
- `addPlayer`
- `addStoryteller`
- `chooseScript`
- `assignRoles`
- `startGame`
- `advancePhase`
- `wakeCharacter`
- `requestNightAction`
- `submitNightAction`
- `sendPrivateInfo`
- `publishAnnouncement`
- `startNomination`
- `castVote`
- `closeVote`
- `executePlayer`
- `killPlayer`
- `revivePlayer`
- `applyStatusEffect`
- `checkVictory`
- `pauseAgent`
- `resumeAgent`

### 已声明但未实现 action

当前 schema 和权限里有，但 dispatcher 会返回未实现：

- `rollbackEvent`
- `overrideState`

后续要实现时，必须保证：

- 只有房主或说书人能用。
- 必须记录原因。
- 必须有审计。
- 不允许无记录直接改数据库。
- 最好基于事件重放或快照恢复，而不是随意 patch。

### 权限规则

`system` actor：

- 当前可以提交所有 action。
- 应只用于内部定时、迁移或可信服务。

`ai` actor：

- 只有 `agentMode === "assisted"` 时可以提交 action。
- 只能提交说书人类 action。
- 不能作为普通玩家提交自己的夜晚行动或投票。

`human` actor：

- `createGame` 任何人可提交。
- 房主和 storyteller 可以提交说书人 action。
- 普通玩家可以提交：
  - `addPlayer`
  - `submitNightAction`
  - `castVote`
  - `startNomination`

更细的“玩家只能操作自己”的规则在 rules-engine 内校验。例如玩家不能替别人提交夜晚行动，也不能替别人提名或投票，除非 actor 是说书人。

## 9. 阶段机和玩法流程

当前阶段枚举：

- `setup`
- `firstNight`
- `day`
- `nomination`
- `vote`
- `execution`
- `night`
- `ended`

合法阶段推进：

```text
setup       -> firstNight
firstNight  -> day
day         -> nomination | night | ended
nomination  -> vote | day
vote        -> execution | day
execution   -> night | ended
night       -> day
ended       -> none
```

`advancePhase(state, to?)` 如果不传 `to`，会使用当前阶段的第一个合法下一阶段。

UI 上：

- `setup` 阶段的主按钮会提交 `startGame`，不是普通 `advancePhase`。
- 其他阶段的推进按钮提交 `advancePhase`。
- 提名、投票、处决也有专门 action 控制，不依赖一个万能推进按钮。

### setup

房间创建后进入 `setup`。

可做的事：

- 玩家加入。
- 选择剧本。
- 设置目标人数。
- 自动分配角色。
- 手动为每个玩家选择角色。
- 房主添加副说书人。
- 开始游戏。

限制：

- 加入玩家只能在 `setup`。
- 分配角色只能在 `setup`。
- 如果有 `targetPlayerCount`，必须正好满员才能分配角色和开始游戏。

### 角色分配

自动分配由：

```text
POST /api/games/:gameId/auto-assign-roles
```

触发。内部流程：

1. 读取游戏。
2. 读取剧本。
3. 调用 `buildDefaultRoleAssignments`。
4. 提交 `assignRoles` action。

`buildDefaultRoleAssignments` 当前是确定性的，不是随机洗牌：

1. 根据玩家人数找到剧本的人数分布规则。
2. 按 team 选取所需数量的角色：
   - townsfolk
   - outsider
   - minion
   - demon
3. 按座位顺序把选中的角色分配给玩家。

例如 5 人暗流涌动分布是：

```text
3 townsfolk, 0 outsiders, 1 minion, 1 demon
```

这种确定性有利于测试。当前 UI 也支持说书人在 `setup` 阶段手动为每个玩家选择角色，并通过同一个 `assignRoles` action 保存。真实游玩前后续仍建议加入更好的随机、换位和确认锁定体验。

分配校验：

- 每个玩家必须恰好一个角色。
- 不能给未知 player id。
- 不能给未知 role id。
- 同一角色不能重复分配。
- 角色必须属于当前剧本。
- 人数必须满足剧本范围和目标人数。

### startGame

`startGame` 要求：

- 当前 phase 是 `setup`。
- 至少有一个玩家。
- 所有玩家都有角色。
- 如果有目标人数，玩家数必须等于目标人数。

成功后进入 `firstNight`，并增加夜晚计数。

### firstNight / night

夜晚阶段支持：

- `wakeCharacter`
- `requestNightAction`
- `submitNightAction`
- `sendPrivateInfo`
- `publishAnnouncement`
- `killPlayer`
- `revivePlayer`
- `applyStatusEffect`
- `checkVictory`
- `advancePhase`

夜晚行动框架：

1. 说书人选择一个已有角色的玩家。
2. 说书人提交 `requestNightAction`。
3. 规则引擎校验：
   - 当前必须是 `firstNight` 或 `night`。
   - 玩家必须存在。
   - 玩家必须存活。
   - 玩家实际角色必须等于请求中的 `roleId`。
4. 玩家视图出现自己的行动请求。
5. 玩家提交 `submitNightAction`。
6. 规则引擎校验：
   - 当前必须是夜晚。
   - request 必须存在。
   - actor 必须是该 request 对应玩家的 Discord user，除非说书人代操作。
   - 目标 player id 必须存在。
7. request 状态变为 `submitted`。
8. 说书人根据结果手动发送私密信息或修改状态。

当前没有自动执行复杂角色能力。比如信息类角色的真假结果、醉酒/中毒干扰、恶魔击杀是否成功，都由说书人通过受控 action 表达。

### day

白天阶段支持：

- 公开讨论由 Discord 语音或现实桌面完成。
- 系统可发布公开公告。
- 玩家或说书人可发起提名。
- 说书人可以直接推进到夜晚或结束，但正常流程应走提名和投票。

### nomination

发起提名调用 `startNomination`。

规则：

- 当前 phase 必须是 `day` 或 `nomination`。
- 提名者必须存在。
- 被提名者必须存在。
- 普通玩家只能用自己的 player id 提名。
- 说书人可以代操作。
- 提名者必须存活。
- 被提名者必须存活。
- 不能提名自己。
- 同一天同一玩家最多提名一次。
- 同一天同一玩家最多被提名一次。

成功后 phase 变为 `nomination`。

### vote

投票调用 `castVote`。

规则：

- 当前 phase 必须是 `nomination` 或 `vote`。
- nomination 必须存在且未关闭。
- 普通玩家只能用自己的 player id 投票。
- 说书人可以代操作。
- 存活玩家可以投票。
- 死亡玩家如果投 yes，会消耗 `deadVoteAvailable`。
- 死亡玩家如果死票已用完，不能再投 yes。
- 投票记录以 player id 为 key，后投会覆盖之前同一玩家的记录。

成功后 phase 变为 `vote`。

### closeVote

说书人调用 `closeVote` 关闭当前提名投票。

规则：

- 当前 phase 必须是 `nomination` 或 `vote`。
- nomination 必须存在且未关闭。
- yes 票数为 `votes` 中值为 `true` 的数量。
- 处决门槛为存活人数的一半向上取整：

```text
requiredVotes = ceil(livingPlayers / 2)
```

关闭投票后：

- phase 回到 `day`。
- nomination 记录 `voteCount` 和 `requiredVotes`。
- 当天可以继续发起后续提名。
- 规则引擎会用当天所有已关闭投票计算当前可处决候选人。

当前可处决候选人规则：

- 必须达到当时记录的 `requiredVotes`。
- 必须是当天最高票。
- 如果最高票打平，则没有可处决候选人。

### execution

说书人调用 `executePlayer`。

规则：

- 当前 phase 必须是 `day` 或 `execution`。
- 目标玩家必须存在且存活。
- 目标必须是当天最高、唯一且达到门槛的 nomination 的 nominee。

成功后：

- 目标玩家 `alive = false`。
- nomination 记录 `executedPlayerId`。
- phase 进入 `night`。

### 死亡和复活

说书人可以提交：

- `killPlayer`
- `revivePlayer`

当前规则：

- `killPlayer` 只把 `alive` 设为 false。
- `revivePlayer` 只把 `alive` 设为 true。
- 这两个 action 不自动改变 `deadVoteAvailable`。

因此，死票如何恢复或消耗是后续更完整规则中需要明确的部分。目前默认玩家初始有一次死票，死亡后投 yes 才消耗。

### 胜负检查

说书人调用 `checkVictory`。

当前基础规则：

- 如果没有存活邪恶阵营玩家，善良阵营胜利。
- 如果有存活 demon，且存活玩家数小于等于 2，邪恶阵营胜利。
- 否则没有胜者。

如果有胜者：

- `winner` 设为 `good` 或 `evil`。
- phase 设为 `ended`。

当前不实现特殊角色胜负覆盖，例如特殊处决失败、替换恶魔、特殊市长胜利等。这些要在角色能力插件成熟后加入。

## 10. 暗流涌动角色和能力系统

当前 `packages/content` 已有暗流涌动兼容角色元数据：

- townsfolk
- outsider
- minion
- demon

每个角色定义包含：

- `id`
- `name`
- `localizations`
- `team`
- `alignment`
- `ability.key`
- `ability.timings`
- `ability.implementation`
- `requiresStorytellerJudgment`
- `firstNightOrder`
- `otherNightOrder`
- `setupImpact`

能力实现模式：

- `manual`：系统只提供结构，说书人裁决结果。
- `hybrid`：系统可辅助收集目标或提示，但需要说书人确认。
- `automated`：由规则插件或规则引擎钩子自动执行。

当前 ability registry 已支持：

- 注册插件。
- 检查缺失插件。
- 根据 phase/timing 和夜晚顺序生成 scheduled abilities。
- 构建给说书人的 ability prompt。
- 在 Activity 说书人 UI 中展示第一夜和其他夜顺序。
- 为 Chef / Empath 类计数能力生成自动建议。
- 为 Saint 类执行胜负钩子提供自动胜负判断。

当前夜晚操作仍由说书人最终点击请求行动、发送结果或修改状态；系统提供顺序和部分自动建议，但不会把复杂角色结果直接发给玩家。

新增角色的建议流程：

1. 在 `packages/content` 添加角色元数据。
2. 不复制官方能力原文，只写结构化字段和自写摘要。
3. 为角色设定 `ability.key`。
4. 在 `packages/rules-engine/src/abilities` 添加插件。
5. 补内容完整性测试。
6. 补规则引擎测试。
7. 补玩家视图隐私测试。
8. 如果是自动能力，再接入 Storyteller Action Interface 或 ability resolution pipeline。

## 11. API 数据流

### `GET /health`

返回 API 健康状态。

### `GET /api/meta`

返回应用元信息，例如 MVP 标记和默认 agent mode。

### `POST /api/discord/token`

Discord OAuth code exchange。

输入：

- `code`

要求环境变量中配置：

- `DISCORD_CLIENT_ID`
- `DISCORD_CLIENT_SECRET`

### `POST /api/activity/session`

Activity bootstrap。

返回 lobby 或 active session。

### `POST /api/rooms`

创建房间。

内部提交：

1. `createGame`
2. `chooseScript`

返回说书人 session。

### `POST /api/rooms/:roomCode/join`

加入或刷新房间。

内部可能提交：

- `addPlayer`

返回当前 viewer 的过滤 session。

### `POST /api/activity/actions`

Activity UI 的主要 action endpoint。

输入：

- `viewerDiscordUserId`
- `action`

内部：

1. 提交 action 到 orchestrator。
2. 如果 accepted，返回事件、审计和当前 viewer 的过滤 session。
3. 触发 Socket.IO filtered broadcast。

### `POST /api/games/:gameId/auto-assign-roles`

说书人自动分配角色 helper。

内部生成 assignments 后提交：

- `assignRoles`

### `POST /api/actions`

通用 action endpoint。

用于底层测试或未来 Bot/AI 调用，不返回完整 state。

### `GET /api/games/:gameId/player/:playerId`

返回指定 player id 的玩家视图。

### `GET /api/games/:gameId/storyteller?actorId=...`

返回说书人视图。

要求：

- `actorId` 是 owner 或 storyteller。

否则返回 403。

## 12. 持久化逻辑

API 默认 GameStore 选择：

```text
if DATABASE_URL exists and NODE_ENV !== "test":
  PrismaGameStore
else:
  InMemoryGameStore
```

### PostgreSQL schema

当前 Prisma 模型：

- `Game`
  - `id`
  - `roomCode`
  - `ownerId`
  - `storytellerIds`
  - `scriptId`
  - `phase`
  - `dayNumber`
  - `nightNumber`
  - `winner`
  - `agentMode`
  - `snapshot`

- `DomainEvent`
  - `id`
  - `gameId`
  - `type`
  - `actorType`
  - `actorId`
  - `payload`
  - `createdAt`

- `AuditLog`
  - `id`
  - `gameId`
  - `requestId`
  - `actionType`
  - `actorType`
  - `actorId`
  - `accepted`
  - `eventIds`
  - `reason`
  - `createdAt`

### 保存动作

accepted action 保存时：

1. 生成新的 `snapshot`。
2. 把本次 domain event id 加入 `state.eventIds`。
3. upsert `Game`。
4. createMany `DomainEvent`。
5. create `AuditLog`。

这些操作在 Prisma transaction 中执行。

## 13. 前端 UI 数据流

`useActivityController` 是 Activity 前端的状态中心。

启动时：

1. 设置 `window.__clocktowerBooted = true`。
2. 初始化 Discord SDK 状态。
3. 获取 identity。
4. 调用 `startActivitySession`。
5. 如果返回 active session，进入房间。
6. 如果返回 lobby，显示开房/加入界面。

有 session 后：

1. 连接 Socket.IO。
2. 发送 `activity:subscribe`。
3. 收到 `activity:session` 时替换本地 session。
4. 用户点击按钮时提交 action。
5. action response 也会立即更新本地 session。

UI 根据 `session.mode` 分流：

- `storyteller` 显示说书人工作台。
- `player` 显示玩家工作台。

UI 不保存核心规则判断，不直接改 `GameState`。

## 14. AI Agent 边界

AI agent 当前是 assisted 骨架，但边界已经定好：

- AI 读取的是只读 `AiGameView`。
- AI 输出 `AiActionProposal`。
- proposal 内是标准 `StorytellerActionEnvelope`。
- AI actor 为 `{ type: "ai", id: "ai_storyteller" }`。
- `manual` 和 `paused` 模式下 AI 不能提交 action。
- `assisted` 模式下 AI 可以提交说书人类 action，但仍会过权限、schema 和规则引擎。
- 当前 proposal 会显示在说书人 UI，必须由人类确认后才提交。

AI 永远不应该：

- 直接写数据库。
- 直接 patch `GameState`。
- 绕过 rules-engine 判定硬规则。
- 读取普通玩家不该看的隐藏信息并发给玩家。

未来自动主持应先做 assisted：

1. AI 读取只读 AI view。
2. AI 生成 action proposal。
3. UI 展示原因、风险和建议。
4. 人类确认。
5. Orchestrator 提交 action。
6. 事件和审计落库。

## 15. 一局游戏的真实序列

下面是一局 5 人 MVP 游戏的典型真实数据流。

### 说书人开房

1. 说书人打开 Discord Activity。
2. 前端拿到 Discord user。
3. 前端调用 `/api/activity/session`。
4. API 返回 lobby。
5. 说书人选择 `Trouble Brewing` 和 5 人。
6. 前端调用 `/api/rooms`。
7. API 提交 `createGame`。
8. dispatcher 创建 `GameState`。
9. store 保存 `GameCreated` 和 audit。
10. API 提交 `chooseScript`。
11. store 保存 `ScriptChosen` 和 audit。
12. 前端显示房间码。

### 玩家加入

1. 玩家打开同一个 Activity 或浏览器测试页。
2. 玩家输入房间码。
3. 前端调用 `/api/rooms/:roomCode/join`。
4. API 找到 game。
5. 如果玩家未加入，提交 `addPlayer`。
6. 规则引擎确认 `phase === "setup"` 且房间未满。
7. 玩家被加入 `players`，seat 按加入顺序递增。
8. API 返回 player session。
9. Socket 广播说书人和其他玩家的过滤视图。

### 分配角色

1. 房间达到目标人数。
2. 说书人点击分配角色。
3. 前端调用 `/api/games/:gameId/auto-assign-roles`。
4. 服务端生成 assignments。
5. 提交 `assignRoles`。
6. 规则引擎校验角色和人数。
7. 玩家状态写入 `roleId`、`team`、`alignment`。
8. 说书人看到完整魔典。
9. 每个玩家只看到自己的角色。

### 第一夜

1. 说书人点击开始游戏。
2. 前端提交 `startGame`。
3. dispatcher 校验所有玩家有角色。
4. phase 变为 `firstNight`。
5. 说书人选择某玩家，请求夜晚行动。
6. 前端提交 `requestNightAction`。
7. 玩家界面出现行动请求。
8. 玩家选择目标并提交 `submitNightAction`。
9. 说书人查看提交结果。
10. 说书人发送私密信息 `sendPrivateInfo`。
11. 只有目标玩家收到该私密信息。

### 白天、提名、投票和处决

1. 说书人提交 `advancePhase`，从 `firstNight` 到 `day`。
2. 玩家讨论。
3. 玩家或说书人提交 `startNomination`。
4. phase 变为 `nomination`。
5. 玩家提交 `castVote`。
6. phase 变为 `vote`。
7. 说书人提交 `closeVote`。
8. phase 回到 `day`，当天仍可继续提名。
9. 如果当前最高且唯一的提名达到门槛，说书人可以提交 `executePlayer`。
10. 被处决玩家死亡。
11. phase 变为 `night`。

### 下一夜和胜负

1. 说书人夜晚请求行动或直接手动结算。
2. 说书人可用 `killPlayer` 表示夜间死亡。
3. 说书人提交 `checkVictory`。
4. 如果没有胜者，继续 `advancePhase` 到白天。
5. 如果满足胜负条件，phase 变为 `ended`。

## 16. 当前测试覆盖

常用命令：

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
npm audit --audit-level=moderate
```

当前测试重点：

- 角色分配合法性。
- 阶段推进。
- 夜晚行动请求和提交。
- 私密信息隔离。
- 玩家视图不泄露其他人角色。
- 说书人权限。
- AI 权限。
- 提名限制。
- 投票门槛。
- 死亡玩家死票。
- 处决流程。
- 基础胜负判断。
- 通用 action endpoint 不返回完整 state。
- Playwright E2E 验证说书人创建房间、5 个玩家加入、分配角色、玩家看不到魔典、私密信息只发给指定玩家。

## 17. 人类真实测试清单

### 本地浏览器测试

1. 启动 API 和 Activity。
2. 打开说书人页面：

```text
/?debug_user=st&debug_name=Storyteller&debug_tools=1
```

3. 创建 5 人房间。
4. 复制房间码。
5. 打开 5 个不同浏览器 context 或无痕窗口：

```text
/?debug_user=p1&debug_name=Player%201
/?debug_user=p2&debug_name=Player%202
/?debug_user=p3&debug_name=Player%203
/?debug_user=p4&debug_name=Player%204
/?debug_user=p5&debug_name=Player%205
```

6. 每个玩家加入房间。
7. 说书人分配角色。
8. 检查玩家页面：
   - 能看到自己的角色。
   - 看不到其他玩家角色。
   - 看不到魔典标题。
9. 说书人开始游戏。
10. 说书人发送私密信息给玩家 1。
11. 检查玩家 1 能看到，玩家 2 看不到。
12. 推进白天、提名、投票、处决。
13. 杀死 demon 或满足两人残局，调用胜负检查。

### Discord Activity 测试

1. 在 Discord Developer Portal 确认 Activity URL 指向当前前端或 tunnel。
2. 在语音频道启动 Activity。
3. 说书人创建房间。
4. 其他真实 Discord 账号加入同一个 Activity。
5. 复制或输入房间码。
6. 重复本地浏览器测试的隐私检查。

### PostgreSQL 持久化测试

1. 配置 `DATABASE_URL`。
2. 运行迁移：

```bash
npm run db:migrate
```

3. 启动 API。
4. 创建房间并加入玩家。
5. 重启 API。
6. 用房间码重新加入。
7. 确认房间快照从数据库恢复。

注意：服务重启后 Activity scope 内存映射可能丢失，所以应通过房间码验证恢复。

### Socket.IO 测试

1. 说书人和玩家同时停留在同一房间。
2. 说书人分配角色或发送私密信息。
3. 不刷新玩家页面，确认玩家界面自动更新。
4. 确认非目标玩家没有收到目标玩家私密信息。

## 18. 当前限制和下一步建议

最重要的技术债：

- `rollbackEvent` 和 `overrideState` 需要真实实现或从 UI 完全隐藏。
- 角色分配需要真实随机、换位、确认锁定和 demon bluffs。
- 邪恶阵营互认、恶魔伪装角色和结束 reveal 需要 UI 支持。
- 角色能力需要继续逐个插件化实现，不能散落在 UI。
- reminder token、醉酒/中毒、异常注册和保护/攻击结算还没有完整模型。
- 胜负检查可考虑在关键死亡 action 后给说书人提示，但仍要保留人工确认。
- Socket.IO 多实例部署时需要 Redis adapter 或 Railway 单实例约束。
- Activity scope 映射需要持久化或可从 Discord context 恢复。
- E2E 应补断线重连、数据库重启恢复、AI 建议确认和完整 endgame reveal。

建议下一阶段：

1. 做 demon bluffs 和邪恶阵营第一夜互认 UI。
2. 做 reminder token / 状态效果模型。
3. 做 Night Runner，一项项处理夜晚顺序并记录已处理/跳过。
4. 做 Vote Runner，按座位顺序点名投票和锁票。
5. 做结束 reveal 和历史对局查看。
6. 为 Railway 多实例 Socket.IO 加 Redis adapter 或明确单实例部署约束。
