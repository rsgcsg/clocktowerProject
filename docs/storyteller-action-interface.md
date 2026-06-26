# Storyteller Action Interface

## 定位

Storyteller Action Interface 是所有游戏写操作的唯一入口。Human Storyteller UI、Discord Bot、AI Storyteller Agent 和 system job 都必须通过它提交 action。

## Action Envelope

每个 action 使用统一 envelope：

```ts
type ActorType = "human" | "ai" | "system";

interface StorytellerActionEnvelope<TInput> {
  type: string;
  actor: {
    type: ActorType;
    id: string;
  };
  gameId?: string;
  input: TInput;
  requestId: string;
  createdAt: string;
}
```

## MVP Action

- `createGame`
- `addPlayer`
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
- `rollbackEvent`
- `overrideState`

## 处理流程

1. 校验 envelope 结构。
2. 验证 actor 身份和 session。
3. 根据 action type 选择 input schema。
4. 做权限检查。
5. 调用 rules-engine 做硬规则校验。
6. 生成 domain events 和 audit log。
7. 由 orchestrator 持久化并广播过滤后的 view model。

## 权限原则

- 普通玩家可以 `addPlayer`、`submitNightAction`、`castVote`，以及在规则允许时发起提名。
- 说书人可以执行流程、魔典和修正操作。
- AI 在 manual/paused 模式下不能执行状态变化。
- AI 在 assisted 模式下只能创建 proposal，不能直接执行，除非 action 明确标记为 human-approved。
- `rollbackEvent` 和 `overrideState` 只能由房主/说书人执行，并必须记录原因。

## Audit Log

审计日志至少记录：

- action type
- actor type / actor id
- game id
- request id
- validation result
- resulting event ids
- visibility classification
- created at
- optional human-readable reason

不要记录 token、secret、完整 AI provider request 或未经脱敏的敏感内容。

## 可见性

action 结果不能默认广播完整 state。每个 action 生成事件后，由 orchestrator 为不同订阅者生成 view model：

- player self view
- storyteller view
- public room view
- audit view

