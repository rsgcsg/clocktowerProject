# Architecture Review

本文档记录 2026-06-27 对同类产品和本项目架构的复盘。结论偏工程维护视角：哪些边界已经健康，哪些边界需要继续守住。

## Market Notes

### Townsquare / clocktower.online

- URL: https://github.com/bra1n/townsquare
- 定位：非官方在线 town square 和魔典，可用于 Discord 或其他数字方式跑局。
- 可见技术栈：Vue 2、Vuex、SCSS、`ws`。
- 架构启发：它更像实时共享 UI 工具，而不是可审计规则引擎。对我们有参考价值的是在线房间、实时同步和投票体验；不应照搬其 UI 与规则耦合方式。

### Pocket Grimoire

- URL: https://github.com/Skateside/pocket-grimoire
- 定位：面向线下游戏的移动魔典。
- 可见技术栈：Symfony Webpack Encore、Stimulus、Sass。
- 架构启发：设置、选剧本、玩家扫码/抽角色、魔典整理是清晰的说书人工作流。它不解决 Discord 多玩家身份、隐藏状态权限和 AI 接管。

### BotC Party PWA

- URL: https://github.com/xafron-bv/botc-party
- 定位：离线 PWA 魔典。
- 可见技术栈：vanilla HTML/CSS/JavaScript、service worker、manifest、Cypress。
- 架构启发：离线缓存、脚本配置、UI 模块拆分和 E2E 测试值得借鉴。它不是服务端权威状态模型。

### Bot on the Clocktower

- URL: https://github.com/lilserf/bot-on-the-clocktower
- 定位：Discord bot 通过 server roles、categories、channels 建 town。
- 架构启发：Discord bot 最适合做入口、频道/权限编排和通知，不适合承载核心规则状态。我们的 Bot 也应保持薄。

### Official App Release Repository

- URL: https://github.com/ThePandemoniumInstitute/botc-release
- 定位：官方 App release 仓库。
- 可见信息：公开 release notes 和二进制资产；源码架构不可见。
- 架构启发：只作为功能/体验参照，不作为源码架构依据。

## Current Architecture Verdict

当前项目的核心方向是对的：

- Rules Engine 独立于 Discord、API、数据库和 AI。
- Storyteller Action Interface 是统一写入口，人类和 AI 共用。
- API 返回 server-side filtered view，普通玩家不拿完整 `GameState`。
- Activity 已从自动演示流改成真实房间流。
- AI agent 当前只是骨架，没有绕过规则引擎。

本轮发现并修复的主要问题：

- `apps/api/src/index.ts` 直接持有 room maps、房间码生成和 create/join 编排。
- `apps/activity/src/App.tsx` 同时负责 Discord SDK 登录、session 轮询、action 提交和 UI 渲染。
- 修复前 API 尚未使用 PostgreSQL-backed GameStore，Railway 重启会丢状态。
- 修复前 Activity 尚未使用 Socket.IO 广播，只能靠轮询刷新。

## Refactor Applied

### API

新增：

- `apps/api/src/activity-room-service.ts`
- `apps/api/src/activity-socket-hub.ts`
- `packages/db/src/index.ts` 中的 `PrismaGameStore`

职责：

- Activity scope 到 room code 的映射。
- 生成 room code。
- 创建房间。
- 玩家按 room code 加入。
- 自动分配角色 helper。
- 构造 Activity session response。
- Socket.IO 对每个订阅者推送按身份过滤后的 session view。
- `DATABASE_URL` 存在且 `NODE_ENV !== "test"` 时，API 默认使用 PostgreSQL 持久化。

保留在 route 中：

- HTTP schema parse。
- Discord OAuth token exchange。
- Storyteller Action Interface endpoint。
- legacy/generic action endpoint。
- 只读 player/storyteller view endpoint。

### Activity

新增：

- `apps/activity/src/use-activity-controller.ts`
- `apps/activity/src/activity-constants.ts`
- `apps/activity/src/components/*`

`useActivityController` 负责：

- Discord SDK 状态。
- Discord/local identity。
- session bootstrap。
- 创建/加入/刷新房间。
- 调用 Storyteller Action Interface。
- 订阅 Socket.IO session update。
- 说书人与玩家常用 action 回调。

`App.tsx` 现在主要负责：

- 页面框架。
- 装配 controller 和展示组件。
- 顶层 notice、phase strip 和 workspace 切换。

## SOLID Check

### Single Responsibility

- Rules Engine：较好，负责纯规则。
- Storyteller Actions：可接受，集中校验权限和把 action 派发到 rules engine。
- API route：本轮后改善，主要负责 HTTP。
- Activity controller：负责 client-side orchestration；仍偏大，但已从展示层抽出。
- Activity display components：已拆到 `components/`，主要负责渲染。

### Open/Closed

- 新角色：通过 `packages/content` 角色定义和 `rules-engine/src/abilities` 插件扩展，方向正确。
- 新剧本：通过 script definition 扩展，方向正确。
- 新 action：仍需改 shared schema、dispatcher 和权限表，这是可接受的集中式 command registry。后续 action 数量明显变多时再拆 handler registry。

### Liskov / Interface Segregation

- 目前没有复杂继承，风险低。
- View model 已区分 `StorytellerGameView` 和 `PlayerGameView`，这是正确方向。
- 后续应继续避免前端拿完整 `GameState` 后自行过滤。

### Dependency Inversion

- Rules Engine 不依赖外层，良好。
- Orchestrator 依赖 `GameStore` interface，良好。
- API 默认 store 由环境决定：test 使用 `InMemoryGameStore`，配置 `DATABASE_URL` 的非 test 环境使用 `PrismaGameStore`。

## Remaining Architecture Gaps

必须继续做：

- 生产 session/CSRF/Discord 来源校验硬化。
- Socket.IO 断线重连提示、冲突提示和更细的 presence 状态。
- 更多 Playwright E2E：投票、处决、胜负和 API 重启后恢复。
- Storyteller action dispatcher 后续可拆成 handler registry，但现在不急。

暂时不建议做：

- 把复杂角色能力写进 React。
- 让 AI agent 直接写数据库或 `GameState`。
- 为了“一步到位”引入过重 CQRS/event-sourcing 框架。
- 复制官方未授权素材或能力原文。

## Architecture Guardrails

- 所有写操作必须走 Storyteller Action Interface。
- API/helper 可以生成 action input，但最终状态变化必须经过 orchestrator 和 rules engine。
- 普通玩家 endpoint 和 socket event 永远返回 player-safe view。
- UI 可以展示按钮可用/不可用，但不能成为硬规则唯一执行者。
- Debug/test affordance 必须隐藏在 `debug_tools` 或本地测试通道，不放真实页面默认路径。
