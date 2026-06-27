# Architecture

## 总览

```text
Discord Client
  -> Discord Activity Frontend
  -> API / WebSocket
  -> Game Orchestrator
  -> Storyteller Action Interface
  -> Rules Engine
  -> Game State + Domain Events
  -> Database + Audit Log

Discord Bot
  -> API / Game Orchestrator

AI Storyteller Agent
  -> Storyteller Action Interface
```

## 模块边界

### Human Storyteller UI

位于 Activity 前端。负责展示魔典、流程控制、夜晚行动、私密信息发送、提名投票、AI 控制和审计日志。它不能直接修改 GameState，只能提交 action。

当前 Activity 前端分为：

- `useActivityController`: Discord identity、session bootstrap、room create/join/refresh、action 提交。
- 展示组件：Lobby、RoomHeader、PlayerList、StorytellerWorkspace、PlayerWorkspace。
- `api.ts`: HTTP client，不包含领域规则。

### Player UI

位于同一个 Activity 前端，但使用玩家 view model。只能看到公开状态、自己的角色、自己的私密信息和当前可执行操作。

### Storyteller Action Interface

统一写入口。负责 action schema、权限校验、actor 标识、可见性规则、调用 rules-engine、生成审计元数据。

### Game Orchestrator

应用编排层。负责加载/保存状态、连接数据库、发送 socket event、调用 Discord Bot、调用 AI agent、持久化事件和审计日志。

API 层的 Activity room 编排位于 `apps/api/src/activity-room-service.ts`。Express route 只做 HTTP 输入输出，room service 再通过 orchestrator 提交受控 action。

### Rules Engine

纯规则层。负责状态机、投票、死亡、胜负、角色能力插件和硬规则合法性。不能依赖 Discord、数据库、AI 或 HTTP。

角色能力通过 `ability.key` 接入 rules-engine 的 ability registry；角色元数据在 `packages/content`，能力执行逻辑在 `packages/rules-engine/src/abilities`。

### Database Layer

保存房间、玩家、事件日志、审计日志、私密消息、AI proposal 和快照。数据库层不承载规则判断。

### Discord Bot

提供 slash command 和 Discord 平台入口，例如创建 Activity session、发送启动链接或必要提醒。Bot 不直接执行业务规则。

### AI Storyteller Agent

读取受控 snapshot，输出 action proposal。manual/paused 模式不执行状态变化；assisted 模式只建议；未来 auto 模式也必须经过 Storyteller Action Interface。

## 身份和权限

- Discord user id 是玩家身份基础。
- room owner / storyteller 拥有完整魔典权限。
- 普通玩家拥有自己的私密信息权限。
- AI actor 是单独 actor，不继承人类账号权限。
- system actor 只用于内部定时或迁移类事件，必须最小化。

## 可见性模型

服务端生成 view model：

- `public`: 所有人可见。
- `private:player:{id}`: 指定玩家可见。
- `storyteller`: 说书人可见。
- `audit`: 房主/说书人和系统管理员可见。

不要把完整 GameState 发给前端后在浏览器里过滤。

## 数据流

1. UI/Bot/AI 提交 action。
2. Orchestrator 加载当前 GameState。
3. Storyteller Action Interface 校验 actor、schema、权限。
4. Rules Engine 校验硬规则并返回 events。
5. Orchestrator 事务性保存 events、audit log、snapshot。
6. Orchestrator 广播按身份过滤后的 view update。

## 回滚和修正

回滚优先基于事件日志重放或快照恢复。`overrideState` 是强操作，只允许房主/说书人使用，必须记录修改前后摘要、原因、actor 和时间。
