# Railway Deployment

## 目标

Railway 上建议至少创建：

- API 服务：Node.js HTTP/WebSocket、orchestrator、AI agent server-side 调用
- Activity 前端服务：Vite build 后静态服务，或由 API 服务托管静态文件
- PostgreSQL 服务：游戏房间、事件日志、审计日志、快照
- 可选 Bot worker：如果 Bot 和 API 不同进程，单独服务运行

MVP 可以先把 API 和 Bot 放同一个 Node 服务，前端单独部署或由 API 托管。

## 环境变量

复制 `.env.example` 并配置：

- `PORT`
- `DATABASE_URL`
- `DISCORD_CLIENT_ID`
- `DISCORD_CLIENT_SECRET`
- `DISCORD_PUBLIC_KEY`
- `DISCORD_BOT_TOKEN`
- `DISCORD_APPLICATION_ID`
- `DISCORD_GUILD_ID`
- `DISCORD_ACTIVITY_URL`
- `SESSION_SECRET`
- `AI_PROVIDER`
- `AI_API_KEY`
- `AGENT_MODE`

Vite 前端只能使用：

- `VITE_DISCORD_CLIENT_ID`
- `VITE_API_BASE_URL`
- `VITE_SOCKET_URL`

## Railway 配置

根据 Railway 官方文档：

- 服务变量会在 build 和 runtime 中作为环境变量提供。
- Postgres 服务会暴露 `DATABASE_URL` 等连接变量。
- Node 服务需要有 start script 或在 Railway 服务设置中指定 Start Command。
- API 必须监听 `process.env.PORT`。

推荐：

```bash
npm run build
npm run start -w @clocktower/api
```

如果拆分 Bot worker：

```bash
npm run start -w @clocktower/bot
```

## 数据库迁移

初始阶段：

```bash
npm run db:migrate
```

生产部署中可放到 Railway pre-deploy command，或由人工在部署前运行。迁移前确认 `DATABASE_URL` 指向目标环境。API 在非 test 环境检测到 `DATABASE_URL` 后会使用 `PrismaGameStore`，服务重启后可通过房间码恢复游戏。

## Discord 配置

1. Developer Portal 创建 Application。
2. OAuth2 页面复制 Client ID / Client Secret。
3. General Information 复制 Public Key。
4. Bot 页面创建 Bot 并复制 Bot Token。
5. OAuth2 Redirects 添加 Activity 授权所需 Redirect URI。
6. Activities/Embedded App 设置 Activity URL。
7. Installation/Scopes 中按需要启用 `bot`、`applications.commands`、`identify`。
8. 部署后重新注册 slash commands。

## 本地开发

1. `npm install`
2. `cp .env.example .env`
3. 填写 Discord 和数据库变量。
4. `npm run dev`
5. 使用 tunnel 暴露 Activity 前端。
6. 在 Discord Developer Portal 把 Activity URL 指向 tunnel HTTPS URL。
7. 在测试服务器启动 Activity。

## 生产注意事项

- 不要把 `.env` 提交到仓库。
- Railway sealed variables 可用于敏感变量。
- 数据库定期备份。
- CORS 只允许 Activity/API 需要的域名。
- AI provider key 只放 API 服务，不放 Activity 前端。
- 每次部署后检查 health endpoint、socket 连接、slash commands 和 Activity 启动。

## 部署 smoke test

部署后可以在本地或 Railway shell 中运行：

```bash
npm run smoke:railway
```

脚本会读取当前环境变量：

- `RAILWAY_API_URL` 或 `PUBLIC_BASE_URL` 或 `VITE_API_BASE_URL`
- `RAILWAY_ACTIVITY_URL` 或 `DISCORD_ACTIVITY_URL`

然后检查：

- API `/health` 是否返回 `{ ok: true }`
- Activity URL 是否返回包含 `Storyteller OS` 的页面
- 生产运行需要的 Discord、数据库、session 和 Vite 变量是否存在

如果 API 和 Activity 是 Railway 的不同服务，推荐在本地 shell 中这样跑：

```bash
RAILWAY_API_URL=https://your-api.up.railway.app \
RAILWAY_ACTIVITY_URL=https://your-activity.up.railway.app \
npm run smoke:railway
```
