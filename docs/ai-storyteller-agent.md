# AI Storyteller Agent

## 定位

AI Storyteller Agent 是一个受控说书人助手。它可以读取授权 snapshot、提出 action proposal，并在允许的模式下通过 Storyteller Action Interface 执行动作。

它不是隐藏的管理员，不能直接修改数据库或 GameState。

## 模式

- `manual`: AI 不参与，只可被动记录或关闭。
- `assisted`: AI 生成建议，人类说书人确认后执行。
- `paused`: AI 暂停，等待人工接管。

未来可扩展 `auto`，但必须满足：

- 房主明确开启。
- 每个 action 仍经 Storyteller Action Interface。
- 可随时暂停。
- 可回滚和修正。
- 审计日志完整。

## 输入

AI 可以读取：

- storyteller-safe game snapshot
- 公开状态
- 当前阶段
- 待处理 action request
- 规则、角色和剧本配置
- 审计摘要

AI 不应读取：

- Discord token / secrets
- 数据库连接串
- 未经授权的玩家外部私信
- 系统提示词之外的敏感配置

## 输出

AI 输出应是结构化 proposal：

```ts
interface AiActionProposal {
  id: string;
  gameId: string;
  proposedAction: StorytellerActionEnvelope<unknown>;
  rationale: string;
  confidence: number;
  requiresHumanApproval: boolean;
}
```

## 安全边界

- 玩家消息不能直接成为 AI 高权限指令。
- AI 不能通过工具绕过 action interface。
- AI proposal 必须可拒绝。
- AI 执行结果必须可追踪到具体 actor id 和 request id。
- AI key 只在服务端使用。

## MVP 骨架

第一阶段只实现：

- 读取 snapshot 的接口
- 返回 no-op 或建议 action 的结构
- pause/resume 状态
- proposal audit 结构

不实现完整自动主持。
