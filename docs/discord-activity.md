# Discord Activity

## 职责

Discord Activity 是玩家和说书人的主要可视化界面。它是运行在 Discord iframe 中的 Web App，通过 Discord Embedded App SDK 与 Discord 客户端通信。

官方文档说明 Activities 是 iframe web apps，并通过 Embedded App SDK 与 Discord client 通信；本项目 Activity 前端只负责展示和交互，不负责硬规则。

## 玩家视角

玩家可以看到：

- 当前房间和公开阶段
- 公开玩家列表和生死状态
- 自己的角色、阵营、私密信息
- 当前可提交的夜晚行动
- 提名和投票界面
- 公开公告和处决结果

玩家不能看到：

- 完整角色分配
- 其他玩家角色
- 魔典
- AI 内部推理
- 审计详情
- 未发送给自己的私密信息

## 说书人视角

说书人可以看到：

- 完整魔典
- 玩家状态和座位
- 角色分配
- 阶段控制
- 夜晚唤醒和行动请求
- 私密信息发送
- 提名、投票、处决控制
- AI 模式：manual / assisted / paused
- pause、resume、takeover、rollback、override 入口
- 审计日志

## 前端原则

- 前端不保存权威 GameState。
- 前端不直接判断胜负。
- 前端不隐藏后端泄露的完整状态；服务端必须先过滤。
- 所有写操作调用 Storyteller Action Interface。
- WebSocket event 也必须是按身份过滤后的 view model。

## Discord Developer Portal 配置

人类开发者需要：

1. 创建 Discord Application。
2. 记录 Application ID / Client ID、Client Secret、Public Key。
3. 创建 Bot，记录 Bot Token。
4. 在 OAuth2 设置 Redirect URI。仅 Activity 内授权时可参考 Discord 官方入门文档使用 `https://127.0.0.1` 作为占位；如果加入标准 OAuth callback，则使用 API 的 HTTPS callback。
5. 启用 Activity，配置 Activity URL 为可公开访问的 HTTPS 前端地址。
6. 本地开发时使用 cloudflared/ngrok 等 tunnel 指向 Vite dev server。
7. 邀请 Bot 到测试服务器，scope 包含 `bot` 和 `applications.commands`。
8. 注册或重新注册 slash commands。

## Bot 与 Activity 分工

Bot：

- slash command 入口
- 启动 Activity
- 基础通知
- Discord interaction 验证

Activity：

- 游戏操作界面
- 玩家与说书人视图
- 操作表单
- 实时状态展示

API/orchestrator：

- 权限、状态、规则、日志和广播

