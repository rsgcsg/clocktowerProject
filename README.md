# Clocktower Storyteller OS

Discord Activity 上的「血染钟楼说书人操作系统」骨架项目。

本项目是非官方、粉丝向的工程实验，不隶属于、代表或冒充 Blood on the Clocktower、The Pandemonium Institute、Discord 或 Railway。不要提交官方未授权素材、图像、能力原文或付费内容。MVP 以暗流涌动 / Trouble Brewing 的基础角色集合做兼容目标，但只保存结构化元数据和自写工程摘要。

## 项目理解

目标不是先做一个 AI 黑盒主持，而是先做完整、可审计、可测试的人类说书人操作系统，再让 AI Storyteller Agent 通过同一套 Storyteller Action Interface 读取状态、提出操作、执行被规则引擎校验过的操作。

核心流向：

```text
Human Storyteller UI -> Storyteller Action Interface -> Game Orchestrator -> Rules Engine -> Game State
AI Storyteller Agent -> Storyteller Action Interface -> Game Orchestrator -> Rules Engine -> Game State
```

## MVP 范围

第一阶段只做最小可运行闭环：

- Discord 用户身份识别和 Activity 入口骨架
- 创建房间、玩家加入、选择暗流涌动兼容基础剧本
- 自动或半自动分配暗流涌动基础角色
- 玩家仅看到自己的角色、阵营和私密信息
- 说书人看到完整魔典
- 日夜阶段推进、夜晚行动框架、私密结果发送
- 白天、提名、投票、处决、进入下一夜
- 死亡状态和死亡玩家一次性投票权
- 基础胜负判断
- Storyteller Action Interface 骨架
- AI agent 读取状态和提出 action 的骨架
- 操作日志 / 审计日志
- Railway 部署方案

暂不做：

- 官方能力原文、图像素材和完整官方剧本文案
- 复杂角色能力、旅行者、寓言、疯狂、醉酒/中毒的完整体系
- 语音主持、自动私聊全部流程、AI 自动裁决争议
- 公开目录上架、付费、跨服务器长期排行榜

## 技术选择

当前骨架使用 npm workspaces monorepo：

- `apps/api`: Node.js API + WebSocket 入口
- `apps/activity`: React / Vite Discord Activity 前端
- `apps/bot`: Discord Bot 和 slash command 注册入口
- `packages/shared`: 共享类型、Zod schema、可见性模型
- `packages/rules-engine`: 纯 TypeScript 规则引擎
- `packages/storyteller-actions`: 统一说书人操作接口
- `packages/orchestrator`: UI、Bot、AI、规则引擎、数据库之间的编排层
- `packages/ai-agent`: AI Storyteller Agent 骨架
- `packages/db`: Prisma schema 与数据库访问边界
- `packages/content`: 暗流涌动兼容角色元数据、测试角色和剧本配置

选择 monorepo 的原因：MVP 需要共享类型和规则逻辑，同时保持 Activity、API、Bot 的部署入口清晰。npm workspaces 足够简单，后续可以迁移到 pnpm/turbo，但现在不引入额外复杂度。

## 文档入口

- [产品愿景](./docs/product-vision.md)
- [架构](./docs/architecture.md)
- [架构评审](./docs/architecture-review.md)
- [完整系统与游戏逻辑](./docs/system-game-flow.md)
- [规则与现有工具差距评审](./docs/rules-and-tool-gap-review.md)
- [规则引擎](./docs/game-rules-engine.md)
- [角色和内容系统](./docs/role-content-system.md)
- [Storyteller Action Interface](./docs/storyteller-action-interface.md)
- [Discord Activity](./docs/discord-activity.md)
- [AI Storyteller Agent](./docs/ai-storyteller-agent.md)
- [测试策略](./docs/testing-strategy.md)
- [真实测试和部署](./docs/real-testing-and-deployment.md)
- [Railway 部署](./docs/deployment-railway.md)
- [路线图](./docs/roadmap.md)
- [AI coding agent 维护规范](./AGENTS.md)

## 本地开发

```bash
npm install
npm run typecheck
npm run test
npm run build
```

启动开发服务：

```bash
npm run dev
```

这会并行启动 API、Activity 和 Bot 的开发入口。实际接入 Discord 前，需要先复制环境变量：

```bash
cp .env.example .env
```

然后填写 Discord、数据库和可选 AI provider 配置。

## 人类开发者第一阶段要做什么

1. 在 Discord Developer Portal 创建应用。
2. 获取 Application ID / Client ID、Client Secret、Public Key、Bot Token。
3. 配置 OAuth2 Redirect URI。只在 Activity 内授权时，Discord 官方入门文档使用 `https://127.0.0.1` 作为占位 Redirect URI；如果后续加入标准 Web OAuth 回调，则改为自己的 API 回调地址。
4. 启用 Activity，配置 Activity URL 为本地 tunnel 或 Railway 生产前端 URL。
5. 邀请 Bot 到测试服务器，并包含 `bot` 与 `applications.commands` scope。
6. 在 Railway 创建项目，添加 API 服务、Activity 静态/前端服务和 PostgreSQL 服务。
7. 在 Railway 服务变量中配置 `.env.example` 里的变量，`DATABASE_URL` 可引用 Postgres 服务变量。
8. 运行数据库迁移，再注册 slash commands。
9. 用两个以上 Discord 账号验证玩家视角不会返回完整隐藏状态。
10. 用说书人账号验证魔典、阶段推进、提名、投票、处决和日志链路。

## 当前状态

当前仓库是可玩 MVP：

- 已完成真实 Activity 房间流：说书人创建房间、玩家按房间码加入、选择剧本和目标人数。
- 已完成最小游戏闭环：分配角色、玩家私密视图、说书人魔典、夜晚行动请求、私密信息、白天提名、投票、处决、基础胜负。
- 已接 PostgreSQL-backed GameStore：非 test 环境配置 `DATABASE_URL` 时，API 默认持久化游戏快照、事件和审计日志。
- 已接 Socket.IO 房间广播：每个 viewer 收到服务端过滤后的 session view。
- 已拆分 API room service、Activity controller 和 Activity display components，降低 route/UI 里的业务编排耦合。

## 参考官方文档

- Discord Activities Overview: https://docs.discord.com/developers/activities/overview
- Discord Embedded App SDK: https://docs.discord.com/developers/developer-tools/embedded-app-sdk
- Discord OAuth2: https://docs.discord.com/developers/topics/oauth2
- Discord Application Commands: https://docs.discord.com/developers/interactions/application-commands
- Railway Variables: https://docs.railway.com/variables
- Railway Express deployment: https://docs.railway.com/guides/express
- Railway PostgreSQL: https://docs.railway.com/databases/postgresql
