# Real Testing And Deployment

本文档给人类开发者一条从本地到 Discord/Railway 的真实验证路径。当前项目是可玩 MVP，已具备 PostgreSQL 持久化和 Socket.IO 按身份过滤广播；完整角色自动化仍需要后续阶段补齐。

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
npm run test:e2e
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

API 在 `NODE_ENV !== "test"` 且存在 `DATABASE_URL` 时默认使用 `PrismaGameStore`。Vitest 和 Playwright 的 API webServer 使用 `NODE_ENV=test`，因此默认走 in-memory store，避免测试依赖本机数据库。

验证真实 PostgreSQL store：

```bash
npm run db:migrate
```

然后启动 API：

```bash
npm run dev -w @clocktower/api
```

创建房间后重启 API，再用房间码加入；只要 `DATABASE_URL` 指向同一数据库，房间应能恢复。

## 4. 本地 API Smoke Test

启动 API：

```bash
npm run dev -w @clocktower/api
```

检查健康：

```bash
curl http://localhost:3000/health
```

启动 Activity session 不应自动创建游戏：

```bash
curl -s http://localhost:3000/api/activity/session \
  -H 'Content-Type: application/json' \
  -d '{
    "discordUserId": "storyteller_1",
    "displayName": "Storyteller",
    "guildId": "guild_1",
    "channelId": "channel_1",
    "instanceId": "instance_storyteller",
    "platform": "desktop"
  }'
```

返回应为 `mode: "lobby"` 且没有 `session`。

创建房间：

```bash
curl -s http://localhost:3000/api/rooms \
  -H 'Content-Type: application/json' \
  -d '{
    "discordUserId": "storyteller_1",
    "displayName": "Storyteller",
    "guildId": "guild_1",
    "channelId": "channel_1",
    "instanceId": "instance_storyteller",
    "platform": "desktop",
    "scriptId": "trouble-brewing",
    "targetPlayerCount": 5
  }'
```

记下返回的 `session.roomCode` 和 `session.gameId`。让 5 名玩家按房间码加入，把下面的 `BELL-ABCD` 换成真实房间码：

```bash
for i in 1 2 3 4 5; do
  curl -s http://localhost:3000/api/rooms/BELL-ABCD/join \
    -H 'Content-Type: application/json' \
    -d "{
      \"discordUserId\": \"discord_$i\",
      \"displayName\": \"Player $i\",
      \"guildId\": \"guild_1\",
      \"channelId\": \"channel_1\",
      \"instanceId\": \"instance_$i\",
      \"platform\": \"desktop\"
    }"
done
```

自动分配角色，把 `game_id` 换成真实返回值：

```bash
curl -s http://localhost:3000/api/games/game_id/auto-assign-roles \
  -H 'Content-Type: application/json' \
  -d '{ "actorId": "storyteller_1" }'
```

玩家刷新自己的房间视图：

```bash
curl -s http://localhost:3000/api/rooms/BELL-ABCD/join \
  -H 'Content-Type: application/json' \
  -d '{
    "discordUserId": "discord_1",
    "displayName": "Player 1",
    "guildId": "guild_1",
    "channelId": "channel_1",
    "instanceId": "instance_1",
    "platform": "desktop"
  }'
```

检查：

- `self.roleId` 只包含自己角色
- `players[]` 不包含其他玩家的 `roleId`
- `privateInfo[]` 只包含自己收到的信息

验证说书人视角包含完整状态：

```bash
curl -s 'http://localhost:3000/api/games/game_id/storyteller?actorId=storyteller_1'
```

后续推进阶段、请求夜晚行动、提名、投票、处决都应通过 `/api/activity/actions` 提交，并带上当前 actor 的 Discord user id。

```bash
curl -s http://localhost:3000/api/activity/actions \
  -H 'Content-Type: application/json' \
  -d '{
    "viewerDiscordUserId": "storyteller_1",
    "action": {
      "type": "startGame",
      "actor": { "type": "human", "id": "storyteller_1" },
      "gameId": "game_id",
      "input": {},
      "requestId": "req_start_1",
      "createdAt": "2026-01-01T00:00:00.000Z"
    }
  }'
```

## 5. Activity 本地验证

普通 UI 开发可以启动 Vite dev server：

```bash
npm run dev -w @clocktower/activity
```

启动 API：

```bash
npm run dev -w @clocktower/api
```

Discord iframe 真实测试建议使用 production preview，避免 Vite dev client/HMR 干扰：

```bash
npm run build -w @clocktower/activity
npm run preview -w @clocktower/activity -- --host 0.0.0.0 --port 4173
```

如果需要确认 Discord 是否真的请求了当前 URL Mapping，启动 request logger：

```bash
npm run activity:log-proxy
cloudflared tunnel --url http://localhost:4180
```

把 `cloudflared` 输出的 HTTPS tunnel URL 填到 Discord Developer Portal 的 Activity URL Mapping `/`。在 Discord 语音频道启动 Activity 后：

- 如果 logger 没有 `GET /` 和 `GET /assets/...`，说明 Discord 没有打到当前 URL Mapping，检查 Developer Portal 保存状态、Application URL Override、Supported Platforms 和客户端缓存。
- 如果 logger 有 `GET /`、`GET /assets/...` 且为 `200`/`304`，但 Discord 仍白屏，说明问题在 iframe 内前端运行或 Discord SDK 初始化。
- Activity HTML 内置 boot fallback 和诊断；只要 iframe 拿到 HTML，应该至少看到 `Storyteller OS` 或 boot error 信息。
- request logger 会把 `/api/*` 和 `/socket.io/*` 都转发到 API；如果玩家页面不自动更新，检查 logger 是否看到 `/socket.io/` 请求。

### Playwright E2E

```bash
npm run test:e2e
```

该测试会在独立端口启动 API 和 Activity，模拟 1 名说书人和 5 名玩家：

- 说书人创建房间。
- 5 名玩家输入房间码加入。
- 说书人分配角色并开始游戏。
- 玩家 1 只能看到自己的角色。
- 玩家 1 看不到小恶魔角色和魔典。
- 说书人发送私密信息后，只有玩家 1 能看到。

### 可玩 MVP 验证脚本

在 Discord 语音频道启动 Activity 后：

1. 说书人点击 `创建`，选择暗流涌动和人数。
2. 把房间码发给玩家。
3. 玩家在同一个 Activity 中输入房间码，点击 `加入`。
4. 满员后说书人点击 `分配角色`，玩家界面只能看到自己的角色。
5. 说书人点击 `开始游戏` 进入第一夜。
6. 说书人选择一名玩家，点击 `唤醒` 和 `请求行动`。
7. 对应玩家在自己的界面提交夜晚目标。
8. 说书人通过 `发送私密信息` 把结果推到该玩家屏幕，通过 `公开信息` 发布天亮信息。
9. 说书人点击 `推进` 进入白天。
10. 玩家或说书人发起提名，玩家可在自己界面投票；说书人也可代为记录投票。
11. 达到门槛后说书人 `结票`、`处决`，系统进入下一夜。
12. 说书人用 `死亡` 模拟夜杀，继续推进下一天。
13. 处决恶魔后点击 `胜负`，应显示好人胜利；若恶魔存活且存活人数小于等于 2，应显示邪恶胜利。

本地浏览器多用户测试可开多个标签页：

- 说书人：`http://localhost:5173/?debug_user=st&debug_name=Storyteller&debug_tools=1`
- 玩家 1：`http://localhost:5173/?debug_user=p1&debug_name=Player%201`
- 玩家 2：`http://localhost:5173/?debug_user=p2&debug_name=Player%202`

`debug_tools=1` 只用于本地快速填满测试房间；真实 UI 默认不显示测试玩家按钮。

测试时必须确认普通玩家界面只显示自己的角色、自己的私密信息、公开玩家列表、公开公告和自己的夜晚行动请求，不显示完整魔典或其他玩家角色。

## 6. Discord Developer Portal 配置

1. 创建 Application。
2. Installation contexts 至少启用 Guild Install；如果要 DM/Group DM 使用，也启用 User Install。
3. OAuth2 Redirects 添加 Activity 占位 redirect，例如 `https://127.0.0.1`。如果后续使用标准 Web OAuth callback，则添加 API 的 HTTPS callback。
4. 复制 Client ID、Client Secret、Public Key、Application ID。
5. 创建 Bot 并复制 Bot Token。
6. Activity URL Mapping `/` 填 HTTPS 前端地址；本地 Discord iframe 测试优先填 request logger 对应的 tunnel。
7. 邀请应用到测试服务器，scope 包含 `applications.commands`，需要 bot 时也包含 `bot`。
8. Activities 的 Supported Platforms 至少勾选当前测试平台；本地测试不要启用 Application URL Override。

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
9. 重启 Railway API 后用原房间码加入，确认状态仍在。

## 当前限制

- Discord OAuth / session 验证还只是 MVP 骨架，生产前需要签名 session 和更严格来源校验。
- Vitest/API E2E 默认使用 in-memory store；真实持久化通过 `PrismaGameStore` smoke 和部署环境验证。
- Bot 只注册入口命令，还没完整启动 Activity interaction flow。
- Activity UI 已接真实 API 和 Socket.IO；复杂断线重连/冲突提示仍可加强。
- 暗流涌动多数角色能力是 manual 或 placeholder，系统负责调度，不负责完整自动裁定。
