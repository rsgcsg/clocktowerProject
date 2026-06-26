# Roadmap

## Phase 0: 文档和骨架

- README、AGENTS.md 和 docs 完成
- npm workspaces 项目结构
- 基础类型、schema、规则引擎接口
- 暗流涌动基础角色元数据和 ability registry
- API、Activity、Bot、AI agent 入口骨架
- `.env.example` 和 Railway 部署说明

## Phase 1: MVP 状态闭环

- 创建房间
- 玩家加入
- 选择暗流涌动兼容基础剧本
- 分配暗流涌动基础角色
- 玩家/说书人 view model
- 阶段推进
- 夜晚行动 request/submission 骨架
- 私密信息发送
- 提名、投票、处决
- 基础胜负判断
- event log 和 audit log

## Phase 2: Discord 集成

- OAuth / Embedded App SDK 完整接入
- slash command 注册
- Bot 启动 Activity
- WebSocket 实时同步
- 多 Discord 账号验证隐私隔离

## Phase 3: AI Assisted

- AI snapshot
- action proposal
- 人类确认执行
- pause/resume/takeover
- proposal audit

## Phase 4: 内容和规则扩展

- 更多角色能力插件实现
- 剧本配置校验
- 状态效果框架
- 更完整夜晚顺序

## Phase 5: Production Hardening

- 回滚和快照重放
- 管理员工具
- 观测和错误告警
- 数据库备份
- 安全审计
