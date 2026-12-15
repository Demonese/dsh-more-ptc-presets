# 极简 PTC 模式

预设 id：`minimal-ptc`

精简的 PTC Agent 预设：不挂载大部分检索、协作和扩展工具，仅保留文件读写、Shell 和后台任务能力。模型可直接调用的工具只有 `run_code`。

## `run_code` 内的工具

| 类别 | 工具 |
|---|---|
| 文件 | `read`、`read_image`、`write`、`edit`、`apply_patch` |
| Shell | `bash`（非 Windows）或 `pwsh`（Windows） |
| 后台任务 | `job_output`、`job_list`、`job_kill` |

`read_image` 仅在宿主提供附件存储且当前模型支持图像输入时可用。

Shell 工具支持 `run_in_background` 和超时转后台，后台任务通过上述任务工具管理。

## 保留的上下文能力

- 按 `AGENTS.md` / `CLAUDE.md` 约定加载工作区指令，每条指令链上限 65536 字节。
- 自动上下文压缩和 `/compact` 手动压缩。
- 裁剪过长的工具结果：8192 字符阈值，保留头 4096、尾 1024。

## 不包含的功能

时间上下文、文件搜索（`glob`、`grep`）、Skills、计划模式、目标、定时任务、子代理委派、用户提问、Todo、Web、文档、`present`、插件管理等工具、插件及对应的命令与界面能力。Desktop 宿主层挂载的 `load_workspace_dependencies` 也会在本预设中被隐藏。即使会话开启了“使用智能体团队”，本预设也不会出现 `team_task_*` 工具或 Agent Teams 提示词。

## 使用

安装并启用本插件包后，在新建会话的预设菜单中选择“极简 PTC 模式”。它不会自动成为默认预设，也不会改动内置的 PTC 模式。

要求 DSH `^0.3.0-rc.1`。插件包包含预设声明、资源和一个仅在预设作用域内拒绝继承工具、遮蔽宿主提示词段的小插件，不发起模型请求或网络访问；文件、Shell 和后台任务等能力由 DSH 及宿主提供。预设定义的变更只对之后新建的会话生效。
