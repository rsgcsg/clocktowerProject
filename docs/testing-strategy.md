# Testing Strategy

## 测试目标

先验证规则和权限，再验证 UI。MVP 的风险不在按钮是否漂亮，而在隐藏信息泄露、规则散落、AI 越权和状态不可审计。

## 分层测试

### Rules Engine Unit Tests

不依赖 Discord、API、数据库或 AI。

覆盖：

- 暗流涌动基础角色元数据完整性
- 角色分配
- ability registry 覆盖
- 阶段推进
- 提名限制
- 投票门槛
- 平票处理
- 死亡玩家投票权
- 处决流程
- 基础胜负判断
- 角色能力插件接口

### Storyteller Action Tests

覆盖：

- input schema 校验
- 说书人权限
- 玩家权限
- AI 权限
- manual/assisted/paused 模式
- action 必须调用 rules-engine
- audit log 元数据生成

### Visibility Tests

覆盖：

- 玩家不能获取完整 GameState
- 玩家只看到自己的角色
- 私密信息只发送给指定玩家
- 说书人可以看到完整魔典
- socket event 按订阅者过滤

### API/Orchestrator Tests

覆盖：

- Activity 启动不自动创建房间
- 说书人显式创建房间、选择剧本和目标人数
- 玩家按房间码加入，同一 Discord user 刷新时保持原身份
- 房间满员和游戏开始后拒绝新玩家加入
- action request 到 event 持久化
- 事务失败不产生半状态
- WebSocket 广播 view model
- Discord user id 到 player id 绑定

### Frontend Tests

覆盖：

- 大厅只展示创建/加入房间，不展示测试工具
- 说书人 setup 流程：房间码、人数、分配角色、开局
- 玩家视图不会渲染未授权字段
- 说书人控制面板调用正确 action
- AI pause/resume 控件状态正确

## 必跑命令

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

如果某阶段命令不可用，最终说明原因，并优先补齐脚本。

## 测试数据

优先使用 `packages/content` 的暗流涌动兼容基础角色元数据和测试角色。不要导入官方未授权能力原文、图像或完整剧本文案。

## 验证清单

- 用两个玩家账号加入同一房间。
- 用隐藏浏览器参数 `?debug_user=p1`、`?debug_user=p2` 模拟多玩家，但不要把测试控件放到真实 UI。
- 玩家 A 的 API 响应不包含玩家 B 的角色。
- 玩家 socket event 不包含魔典。
- 说书人 view 包含完整角色分配。
- AI actor 在 paused 模式提交 action 会被拒绝。
- `overrideState` 被记录到 audit log。
- 暗流涌动角色都有对应 ability plugin 或 placeholder。
