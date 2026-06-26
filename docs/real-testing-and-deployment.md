# Real Testing And Deployment

本文档给人类开发者一条从本地到 Discord/Railway 的真实验证路径。当前项目仍是 MVP 骨架，不是完整可主持生产游戏的版本。

## 0. 前置条件

本机需要：

- Node.js 20+
- npm 10+
- PostgreSQL，或 Railway PostgreSQL
- Discord 测试服务器
- Discord Developer Portal 应用
- 可公开访问的 HTTPS tunnel，例如 cloudflared 或 ngrok

## 1. 本地安装和静态验证

```bash
npm install
npm run lint
npm run typecheck
npm run test
npm run build
```

如果这些命令失败，先不要部署。优先修：

- TypeScript error
- Vitest failure
- Vite build failure
- Prisma generate/migrate error

## 2. 配置环境变量

```bash
cp .env.example .env
```

至少填写：

```bash
DATABASE_URL=postgresql://...
DISCORD_APPLICATION_ID=...
DISCORD_CLIENT_ID=...
DISCORD_CLIENT_SECRET=...
DISCORD_PUBLIC_KEY=...
DISCORD_BOT_TOKEN=...
DISCORD_GUILD_ID=...
DISCORD_ACTIVITY_URL=...
VITE_DISCORD_CLIENT_ID=...
VITE_API_BASE_URL=http://localhost:3000
VITE_SOCKET_URL=http://localhost:3000
SESSION_SECRET=...
AGENT_MODE=manual
```

前端只能使用 `VITE_` 变量。不要把 bot token、client secret、AI key 放进 Vite 变量。

## 3. 数据库

```bash
npm run db:generate
npm run db:migrate
```

当前 API 仍使用 in-memory store 做 smoke test，Prisma schema 已准备好但 repository 尚未完全接入。部署前必须确认后续阶段已经把 GameStore 替换为数据库实现，否则服务重启会丢状态。

## 4. 本地 API Smoke Test

启动 API：

```bash
npm run dev -w @clocktower/api
```

检查健康：

```bash
curl http://localhost:3000/health
```

创建游戏：

```bash
curl -s http://localhost:3000/api/actions \
  -H 'Content-Type: application/json' \
  -d '{
    "type": "createGame",
    "actor": { "type": "human", "id": "storyteller_1" },
    "gameId": "game_local_1",
    "input": { "roomCode": "LOCAL-1", "ownerId": "storyteller_1" },
    "requestId": "req_create_1",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }'
```

加入 5 名玩家：

```bash
for i in 1 2 3 4 5; do
  curl -s http://localhost:3000/api/actions \
    -H 'Content-Type: application/json' \
    -d "{
      \"type\": \"addPlayer\",
      \"actor\": { \"type\": \"human\", \"id\": \"discord_$i\" },
      \"gameId\": \"game_local_1\",
      \"input\": { \"discordUserId\": \"discord_$i\", \"displayName\": \"Player $i\" },
      \"requestId\": \"req_join_$i\",
      \"createdAt\": \"2026-01-01T00:00:00.000Z\"
    }"
done
```

选择暗流涌动：

```bash
curl -s http://localhost:3000/api/actions \
  -H 'Content-Type: application/json' \
  -d '{
    "type": "chooseScript",
    "actor": { "type": "human", "id": "storyteller_1" },
    "gameId": "game_local_1",
    "input": { "scriptId": "trouble-brewing" },
    "requestId": "req_script_1",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }'
```

查看说书人视图，取得玩家 id：

```bash
curl -s 'http://localhost:3000/api/games/game_local_1/storyteller?actorId=storyteller_1'
```

用返回的玩家 id 分配角色。示例中的 `player_id_*` 需要替换成真实返回值：

```bash
curl -s http://localhost:3000/api/actions \
  -H 'Content-Type: application/json' \
  -d '{
    "type": "assignRoles",
    "actor": { "type": "human", "id": "storyteller_1" },
    "gameId": "game_local_1",
    "input": {
      "assignments": [
        { "playerId": "player_id_1", "roleId": "tb_washerwoman" },
        { "playerId": "player_id_2", "roleId": "tb_chef" },
        { "playerId": "player_id_3", "roleId": "tb_saint" },
        { "playerId": "player_id_4", "roleId": "tb_poisoner" },
        { "playerId": "player_id_5", "roleId": "tb_imp" }
      ]
    },
    "requestId": "req_assign_1",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }'
```

验证玩家视角不泄露其他角色：

```bash
curl -s http://localhost:3000/api/games/game_local_1/player/player_id_1
```

检查：

- `self.roleId` 只包含自己角色
- `players[]` 不包含其他玩家的 `roleId`
- `privateInfo[]` 只包含自己收到的信息

验证说书人视角包含完整状态：

```bash
curl -s 'http://localhost:3000/api/games/game_local_1/storyteller?actorId=storyteller_1'
```

推进阶段：

```bash
curl -s http://localhost:3000/api/actions \
  -H 'Content-Type: application/json' \
  -d '{
    "type": "advancePhase",
    "actor": { "type": "human", "id": "storyteller_1" },
    "gameId": "game_local_1",
    "input": {},
    "requestId": "req_phase_1",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }'
```

## 5. Activity 本地验证

启动 Activity：

```bash
npm run dev -w @clocktower/activity
```

启动 API：

```bash
npm run dev -w @clocktower/api
```

用 HTTPS tunnel 暴露 Activity，例如：

```bash
cloudflared tunnel --url http://localhost:5173
```

把 tunnel URL 填到 Discord Developer Portal 的 Activity URL。

## 6. Discord Developer Portal 配置

1. 创建 Application。
2. Installation contexts 至少启用 Guild Install；如果要 DM/Group DM 使用，也启用 User Install。
3. OAuth2 Redirects 添加 Activity 占位 redirect，例如 `https://127.0.0.1`。如果后续使用标准 Web OAuth callback，则添加 API 的 HTTPS callback。
4. 复制 Client ID、Client Secret、Public Key、Application ID。
5. 创建 Bot 并复制 Bot Token。
6. Activity URL 填 HTTPS 前端地址。
7. 邀请应用到测试服务器，scope 包含 `applications.commands`，需要 bot 时也包含 `bot`。

注册 slash commands：

```bash
npm run register:commands
```

本地测试建议使用 `DISCORD_GUILD_ID` 注册 guild command，生效更快。

## 7. Railway 部署

推荐 Railway 服务：

- `api`: `apps/api`
- `activity`: `apps/activity`
- `bot`: `apps/bot`，也可先与 API 合并
- `postgres`: Railway PostgreSQL

API 服务：

```bash
npm install
npm run build
npm run start -w @clocktower/api
```

Activity 服务：

```bash
npm install
npm run build -w @clocktower/activity
npm run preview -w @clocktower/activity -- --host 0.0.0.0 --port $PORT
```

Bot 服务：

```bash
npm install
npm run build -w @clocktower/bot
npm run start -w @clocktower/bot
```

Railway variables：

- API: server-side `.env.example` values
- Activity: only `VITE_` values
- Bot: Discord bot values
- `DATABASE_URL`: reference Railway Postgres, commonly `${{Postgres.DATABASE_URL}}`

## 8. 部署后验证

1. 打开 API `/health`。
2. 运行 API smoke test。
3. 注册 slash commands。
4. 在 Discord 测试服务器启动 Activity。
5. 用两个 Discord 账号加入。
6. 验证普通玩家无法拿到完整魔典。
7. 验证说书人能看到完整魔典。
8. 验证 AI actor 在 `paused`/`manual` 下不能改状态。
9. 重启 Railway API 后确认状态是否还在。当前 in-memory store 会丢状态，这是数据库接入前的已知限制。

## 当前限制

- Discord OAuth / session 验证还只是骨架。
- API smoke test 使用 in-memory store。
- Bot 只注册入口命令，还没完整启动 Activity interaction flow。
- Activity UI 仍是静态操作台骨架，尚未接真实 API/WebSocket。
- 暗流涌动多数角色能力是 manual 或 placeholder，系统负责调度，不负责完整自动裁定。

