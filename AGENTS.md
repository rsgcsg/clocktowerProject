# AGENTS.md

本文件是后续 AI coding agent 维护本项目的核心规范。任何自动化修改都应先读本文件，再读相关模块文档。

## 项目身份

本项目是 Discord Activity 上的非官方血染钟楼说书人操作系统。目标是让人类说书人可以独立完成一局 MVP 游戏，并为 AI Storyteller Agent 预留同一套受控操作接口。

必须遵守：

- 不冒充官方项目。
- 不提交官方未授权素材、图像、能力原文、剧本文案或付费内容。
- MVP 以暗流涌动 / Trouble Brewing 的基础角色集合做兼容目标，但只保存结构化元数据和自写工程摘要。
- 优先保证人类说书人可以正常使用，再增加 AI 自动化。

## 核心原则

- Human Storyteller UI 和 AI Storyteller Agent 都只能通过 Storyteller Action Interface 操作游戏。
- AI agent 不能绕过规则引擎直接改 GameState、数据库或事件日志。
- Rules Engine 负责硬规则、合法性校验、阶段、投票、死亡、胜负和权限相关判定。
- Game Orchestrator 负责连接 UI、AI、规则引擎、Discord、WebSocket 和数据库。
- 所有关键状态变化必须写入事件日志和审计日志。
- 普通玩家不能拿到完整 GameState、角色分配、魔典或其他玩家私密信息。
- 玩家私密信息必须按接收者过滤，不能只靠前端隐藏。
- 核心规则必须可测试，规则引擎不能依赖 Discord、数据库、API 或 AI provider。

## 推荐目录结构

```text
apps/
  api/                 HTTP API、WebSocket、Discord OAuth 回调
  activity/            React/Vite Discord Activity 前端
  bot/                 Discord Bot、slash command 注册、Discord 事件入口
packages/
  shared/              共享类型、Zod schema、可见性模型
  rules-engine/        纯规则引擎
  storyteller-actions/ 统一操作接口、权限和输入校验
  orchestrator/        UI/Bot/AI/DB/Rules Engine 编排
  ai-agent/            AI agent 状态读取和 action proposal
  db/                  Prisma schema、repository 边界
  content/             暗流涌动兼容角色元数据、测试角色、剧本、内容加载器
docs/                  架构、部署、测试、协作说明
```

可以调整目录，但必须保持这些边界清晰。

## 工程原则

- TypeScript 优先，公共边界使用明确类型和 Zod schema。
- 不要把规则写死在 UI、Bot 或 API route 里。
- 不要在 React 组件里直接推导隐藏信息或胜负。
- 不要让数据库 schema 成为唯一领域模型；核心规则先以纯对象测试。
- 保持模块小而清晰，先实现 MVP 闭环，再抽象复杂能力。
- 新增共享类型时同步更新相关 schema、测试和文档。
- 遇到不确定规则，先用 TODO 和测试占位描述，不要编造官方规则。

## 规则引擎原则

`packages/rules-engine` 必须满足：

- 纯 TypeScript、确定性、无 I/O。
- 不引用 Discord SDK、Express、Prisma、WebSocket、AI SDK。
- 输入是 GameState 和明确 command/action payload。
- 输出是 validation result、domain events、下一状态或错误。
- 同一输入必须得到同一输出。
- 角色能力通过插件接口注册，不要把复杂能力散在状态机中。
- 角色内容和角色能力必须分离：`packages/content` 放元数据，`packages/rules-engine/src/abilities` 放能力插件。
- 所有硬规则变化必须有测试。

规则引擎负责：

- 游戏状态机和阶段推进
- 玩家存活、死亡、处决、复活
- 角色分配合法性
- 夜晚行动合法性框架
- 提名限制、投票门槛、平票处理
- 死亡玩家投票权消耗
- 基础胜负判断
- 事件生成

## Storyteller Action Interface 原则

`packages/storyteller-actions` 是人类 UI 和 AI agent 的唯一写入口。

每个 action 必须包含：

- action type
- actor type: `human` | `ai` | `system`
- actor id
- permission check
- input schema
- validation result
- resulting events
- audit log entry
- public/private visibility rules

新增 action 时：

1. 在 shared action schema 中定义输入。
2. 在 storyteller-actions 中实现权限和 schema 校验。
3. 调用 rules-engine 完成硬规则判断。
4. 由 orchestrator 持久化事件和审计日志。
5. 添加权限测试、私密信息隔离测试和规则测试。
6. 更新 docs/storyteller-action-interface.md。

禁止：

- UI 直接写 GameState。
- AI agent 直接写 GameState。
- API route 绕过 Storyteller Action Interface 调 rules-engine 改状态。
- 为了演示临时暴露完整状态给普通玩家。

## AI Agent 原则

AI Storyteller Agent 是受控参与者，不是最高权限管理员。

- AI 只能读取被授权的 storyteller-safe snapshot。
- AI 只能提出或提交 Storyteller Action Interface 支持的 action。
- assisted 模式下，AI 只能给建议，必须人类确认。
- manual/paused 模式下，AI 不应执行任何状态变化。
- AI 的每个 proposal、被接受/拒绝的原因、执行结果都要审计。
- AI 不能被玩家私聊或外部消息提示词诱导越权。
- AI provider key 只能在服务端环境变量中使用，不能进前端 bundle。

## Discord Activity 原则

Activity 前端负责交互，不负责硬规则。

玩家视角可以显示：

- 当前房间、公开阶段、公开状态
- 自己的角色、阵营、私密信息
- 自己可执行的夜晚行动、提名、投票 UI

说书人视角可以显示：

- 完整魔典
- 玩家状态
- 阶段控制
- 夜晚行动控制
- 私密信息发送
- 提名、投票、处决控制
- AI agent 状态和暂停/继续/接管/回滚入口
- 审计日志

服务端必须按身份返回 view model。不要返回完整 GameState 后让前端过滤。

## Discord Bot 原则

Bot 负责 Discord 平台入口，不负责核心规则：

- 注册 slash commands。
- 提供启动 Activity、创建/加入房间的入口。
- 接收必要的 Discord interaction。
- 将请求转给 API/orchestrator。

Bot 不应保存核心游戏状态，不应私自判断胜负或处理投票结果。

## 安全和隐私

- `.env`、token、client secret、AI key、database URL 不得提交。
- 普通玩家 endpoint 和 socket event 必须做服务端可见性过滤。
- 审计日志可以记录 action 元数据，但不要把敏感 token 或 AI prompt secret 写入日志。
- 所有使用 Discord 用户身份的请求都要验证来源和 session。
- 回滚和 overrideState 只能给房主/说书人，并必须强审计。
- 生产环境启用 HTTPS、受控 CORS、最小 OAuth scopes。

## 测试要求

每个阶段至少运行可用命令：

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

如果某个命令尚未实现或因环境缺失不能运行，最终回复必须说明原因。

核心测试优先级：

- 角色分配
- 阶段推进
- 私密信息隔离
- 说书人权限
- AI agent 权限
- Storyteller Action Interface 权限和 schema 校验
- 提名限制
- 投票门槛
- 平票处理
- 死亡玩家投票权
- 处决流程
- 基础胜负判断
- AI action 必须经过规则引擎校验
- 规则引擎不依赖 Discord/API/数据库

## 代码风格

- 使用 TypeScript strict。
- 公共输入用 Zod schema。
- 领域事件命名使用过去式或清晰的事件名，例如 `PlayerJoined`、`PhaseAdvanced`。
- action 命名使用祈使/意图式，例如 `advancePhase`、`castVote`。
- 文件名用 kebab-case 或现有目录风格。
- 注释只解释不明显的领域约束，不写空泛注释。
- 不做无关重构。

## 新增角色流程

1. 在 `packages/content` 添加角色定义，使用结构化元数据，不复制官方能力原文。
2. 定义 alignment、team、night order、`ability.key`、timing 和 implementation mode。
3. 在 `packages/rules-engine/src/abilities` 注册角色能力插件。
4. 若能力是 automated，必须先写确定性单元测试。
5. 更新剧本配置和内容 registry。
6. 更新 `docs/role-content-system.md` 或相关规则文档。

不要直接在 UI 中写角色能力逻辑。

## 新增剧本流程

1. 在 `packages/content` 添加 script definition。
2. 验证人数、角色池和阵营分布。
3. 添加角色分配测试。
4. 确认玩家视角不泄露剧本外隐藏信息。
5. 更新 docs/game-rules-engine.md。

## 部署注意事项

- Railway API 服务必须监听 `process.env.PORT`。
- `DATABASE_URL` 使用 Railway Postgres 服务变量引用，例如 `${{Postgres.DATABASE_URL}}`。
- Activity URL 需要是 Discord 可访问的 HTTPS 地址。本地开发通常需要 tunnel。
- Discord Client Secret、Bot Token、Public Key 只放服务端变量。
- Vite 前端只暴露 `VITE_` 前缀的公共配置，例如 `VITE_DISCORD_CLIENT_ID`。
- 数据库迁移应在部署前或 Railway pre-deploy command 中运行。
- slash commands 需要在 Discord 应用配置和部署后重新注册。

## 可以自由发挥

- Activity UI 的交互布局和视觉设计。
- AI assisted 模式的建议呈现方式。
- 测试角色和测试剧本的命名与轻量能力。
- 暗流涌动角色的 UI 呈现、说书人辅助提示和自动化拆分节奏。
- 事件日志检索和审计面板体验。
- 本地开发脚本和 mock 工具。

## 不能随意改

- AI 和 UI 必须共用 Storyteller Action Interface。
- AI 不能绕过 rules-engine。
- 普通玩家不能拿到完整 GameState。
- 规则引擎不能依赖 Discord/API/DB/AI。
- 关键状态变化必须可审计。
- 未授权官方内容不能进入仓库。
- 角色能力不能绕过 ability registry 散落到 UI、API 或 action dispatcher。
