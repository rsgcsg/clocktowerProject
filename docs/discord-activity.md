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

## 当前 MVP 数据流

Activity 启动后：

1. Embedded App SDK `ready` 后读取 `instance_id`、`guild_id`、`channel_id`、`location_id`、`platform`。
2. Activity 调用 SDK `authorize` 请求 `identify` scope。
3. Activity 把授权 code 发给 API `/api/discord/token`，由 API 使用 Discord Client Secret 换取 access token。
4. Activity 调用 SDK `authenticate` 得到当前 Discord user。
5. Activity 调用 `/api/activity/session`。API 只返回当前 Discord scope 是否已有可见房间，不自动创建游戏。
6. 说书人通过 `/api/rooms` 创建房间，选择剧本和目标人数；玩家通过 `/api/rooms/:roomCode/join` 输入房间码加入。
7. Storyteller UI 写操作调用 `/api/activity/actions` 或受控 helper `/api/games/:gameId/auto-assign-roles`。helper 只生成 action input，最终仍通过 Storyteller Action Interface 和 Rules Engine。
8. API 返回按当前 Discord user 过滤后的 view：storyteller 得到完整魔典，player 只得到公开状态、自己的角色和自己的私密信息。

浏览器本地开发如果没有 Discord iframe 参数，会使用 local fallback identity；这只用于 UI 开发，不代表生产身份认证。
本地多用户模拟可以使用隐藏参数 `?debug_user=p1&debug_name=Player%201` 覆盖 fallback identity；测试辅助按钮只在 `?debug_tools=1` 或 `localStorage.clocktower.debugTools=1` 时显示。

## Discord Developer Portal 配置

人类开发者需要：

1. 创建 Discord Application。
2. 记录 Application ID / Client ID、Client Secret、Public Key。
3. 创建 Bot，记录 Bot Token。
4. 在 OAuth2 设置 Redirect URI。仅 Activity 内授权时可参考 Discord 官方入门文档使用 `https://127.0.0.1` 作为占位；如果加入标准 OAuth callback，则使用 API 的 HTTPS callback。
5. 启用 Activity，配置 Activity URL Mapping `/` 为可公开访问的 HTTPS 前端地址。
6. 本地 Discord iframe 测试优先使用 production preview + request logger，而不是 Vite dev server：
   `npm run build -w @clocktower/activity`、`npm run preview -w @clocktower/activity -- --host 0.0.0.0 --port 4173`、`npm run activity:log-proxy`、`cloudflared tunnel --url http://localhost:4180`。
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
