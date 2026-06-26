# Role And Content System

## 目标

第一阶段以暗流涌动 / Trouble Brewing 的基础角色集合做兼容目标，但仓库只保存结构化元数据和自写的工程摘要，不复制官方能力原文、图像或素材。

角色系统必须可扩展、解耦、可测试。后续添加角色时，不应修改 UI 来实现能力，也不应在 action dispatcher 里写角色专属分支。

## 三层结构

### Content Metadata

位置：`packages/content`

负责：

- 角色 id、名称、队伍、阵营
- 夜晚顺序
- 能力 key
- 能力触发 timing
- manual / automated / hybrid 实现模式
- 剧本角色池
- 人数分布表

不负责：

- 执行能力
- 判断胜负
- 写私密消息
- 调用 Discord 或数据库

### Ability Plugins

位置：`packages/rules-engine/src/abilities`

负责：

- 用 `ability.key` 注册能力插件
- 生成说书人待办 / 夜晚唤醒 prompt
- 校验能力输入
- 在测试通过后应用自动能力效果

第一阶段很多暗流涌动角色先是 `manual` 或 `placeholder`，意思是系统会正确调度它们，但最终信息由人类说书人确认和发送。

### Storyteller Actions

位置：`packages/storyteller-actions`

负责：

- 权限和 schema 校验
- 调用 rules-engine
- 生成事件和审计记录

它不应该知道“某个角色怎么计算信息”或“某个角色怎么保护”。角色能力只能通过 rules-engine 插件进入。

## Ability Timing

当前支持：

- `setup`
- `firstNight`
- `otherNight`
- `day`
- `nomination`
- `vote`
- `execution`
- `death`
- `passive`

## Implementation Mode

- `manual`: 系统调度，最终结果由说书人输入。
- `hybrid`: 系统可收集目标或做部分校验，说书人确认边界情况。
- `automated`: 系统可自动应用，但必须有测试。

## 添加新角色

1. 在 `packages/content/src/roles/...` 添加 `RoleDefinition`。
2. 给角色一个稳定的 `ability.key`。
3. 在 `packages/rules-engine/src/abilities/...` 添加 `RoleAbilityPlugin`。
4. 把插件加入对应 registry。
5. 如果角色属于某剧本，更新 script 的 `roleIds`。
6. 添加内容完整性测试。
7. 添加规则或能力测试。
8. 确认玩家 view 不泄露隐藏状态。

## 禁止事项

- 不要把角色能力写在 React 组件里。
- 不要让 API route 直接判断角色效果。
- 不要让 AI agent 自己决定硬规则。
- 不要在 metadata 中复制官方能力长文本。
- 不要添加无测试的 automated 复杂能力。

