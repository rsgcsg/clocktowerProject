# 规则与现有工具差距评审

状态日期：2026-06-27

本评审基于当前 MVP、官方规则说明和现有说书人工具公开资料。项目仍是非官方、粉丝向工程实验，不复制官方能力原文或未授权素材。

## 参考来源

- 官方规则说明：https://wiki.bloodontheclocktower.com/Rules_Explanation
- 官方 Online App release notes / app ability metadata：https://release.botc.app/
- Town Square：https://github.com/bra1n/townsquare
- Pocket Grimoire：https://github.com/Skateside/pocket-grimoire
- Grimoire app：https://github.com/ddbrown30/Grimoire
- Blocktower App Store 页面：https://apps.apple.com/us/app/blocktower-botc-toolkit/id6758778915
- BOTC.app 玩家说明：https://beardytas.com/botc-app-instructions/

## 规则侧要点

当前 MVP 已覆盖：

- 善良目标：找出并处决 Demon。
- 邪恶目标：让 Demon 存活到两名存活玩家。
- 昼夜循环。
- 玩家秘密身份和阵营。
- 死亡玩家仍保留讨论参与权。
- 死亡玩家只有一次可用 yes 票。
- 白天提名、投票、处决。
- 玩家不能查看魔典。
- 说书人最终裁定模糊信息。

本轮补齐：

- 服务端禁止死亡玩家提名。
- 投票结算后回到白天，允许同一天继续提名。
- 当天最高且唯一、并达到门槛的候选人才可被处决。
- 最高票打平时无可处决候选人。
- Saint 类低风险执行胜负钩子进入规则引擎。
- Chef / Empath 类计数信息提供自动建议，但不自动发给玩家。

仍需后续实现：

- Demon bluffs 和邪恶阵营第一夜互认的完整 UI。
- 角色 reminder token 和公开/私密 reminder。
- 醉酒、中毒、异常注册、红鲱鱼等信息污染模型。
- 完整 Trouble Brewing 自动角色能力。
- Traveller / Fabled。
- 每天最多一次处决、无人处决时如何结束白天的更明确 UI。
- 投票顺序动画或逐座位投票引导。

## 现有工具能力对照

### 官方 Online App

公开 release notes 显示官方 app 的能力元数据覆盖多类行为：

- Storyteller ability。
- Player ability。
- Signal / private information。
- Vote modifier。
- Reveal modifier。
- Reminder visibility。

当前项目对应：

- 已有 `Storyteller Action Interface`。
- 已有私密信息和公开公告。
- 已有 AI proposal skeleton。
- 已有 ability registry 和 scheduled prompts。

缺口：

- vote modifier 还没有插件化。
- reveal modifier 还没有插件化。
- reminder token 还没有持久模型。
- player special action 还没有独立 UI。

### Town Square

Town Square 的定位是线上 town square + grimoire，帮助 Discord 等线上游戏快速开局、跑投票。

当前项目对应：

- Discord Activity 内嵌。
- 房间码加入。
- Socket.IO 房间广播。
- 说书人和玩家视图隔离。
- 提名和投票。

缺口：

- 私聊/whisper 管理。
- 座位拖拽和 town square 圆桌布局。
- 视频/语音能力依赖 Discord，不在应用内实现。

### Pocket Grimoire

Pocket Grimoire 强调：

- 选择 edition / custom script。
- 角色抽取。
- 玩家扫码查看角色表。
- 魔典整理。
- reminder tokens。
- demon bluffs。

当前项目对应：

- 剧本选择。
- 自动和手动角色分配。
- 玩家通过 Discord 身份查看自己的角色。
- 说书人魔典。

缺口：

- custom script import。
- 真正随机抽角色和抽取动画。
- demon bluffs。
- reminder tokens。
- 魔典座位拖拽。

### Grimoire App

该工具公开说明包括：

- 选择角色和数量统计。
- 选择 bluffs。
- 第一夜顺序。
- 其他夜顺序。
- 死亡后从夜晚列表移除。
- 魔典中切换生死。

当前项目对应：

- 手动角色分配 UI。
- 角色 team 和数量基础。
- 第一夜 / 其他夜 scheduled prompts。
- 死亡玩家不进入常规夜晚队列。
- 说书人手动死亡/复活。

缺口：

- 角色数量统计更清晰的 UI。
- bluffs UI。
- reminder token 操作。
- 角色能力自动结算。

### Blocktower

Blocktower 强调 in-person 辅助：

- 提名和投票跟踪。
- 自动计算处决门槛。
- 讨论计时。
- notes。
- grim reveal。

当前项目对应：

- 提名、投票、处决门槛。
- 审计日志和领域事件。
- 胜负检查。

缺口：

- 讨论计时器。
- 说书人阶段 notes。
- 游戏结束 reveal 页面。
- 历史对局查看。

## 本轮已补齐的产品能力

- accepted 和 rejected action 都进入 audit 持久化路径。
- 房主可以添加副说书人。
- 说书人可以在 UI 手动选择每个玩家角色。
- 说书人可以自动分配角色，也可以在 setup 反复调整。
- 第一夜和其他夜自动列出角色顺序提示。
- 部分低风险能力自动化：Saint 胜负钩子、Chef / Empath 计数建议。
- AI 使用只读 `AiGameView` 产生 proposal。
- AI proposal 在说书人 UI 中显示，必须由人类确认后提交。
- 说书人可以新开一局。
- Railway smoke test 脚本可以检查 API 和 Activity 服务。

## 下一阶段建议

1. Demon bluffs UI：分配后给说书人选择 0-3 个 bluff，并能私密发送给 Demon。
2. Evil info UI：第一夜自动生成“恶魔/爪牙互认”提示，由说书人确认发送。
3. Reminder token model：支持私密/公开标记、状态效果、投毒、保护、红鲱鱼等。
4. Night runner：按 scheduled prompts 一项项推进，记录已处理/跳过。
5. Vote runner：按座位顺序点名投票，支持倒计时和最终锁票。
6. Endgame reveal：结束后给所有玩家展示最终角色、阵营、关键日志。
7. Custom script import：导入公开 script JSON，但继续避免存放官方能力原文。
