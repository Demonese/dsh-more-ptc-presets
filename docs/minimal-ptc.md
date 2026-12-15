# 极简 PTC 模式

预设 id：`minimal-ptc`

精简的 PTC Agent 预设：保留文件读写、Shell 和后台任务能力，移除大部分检索、协作和扩展工具。模型的顶层工具只有 `run_code`。

## `run_code` 内的工具

| 类别 | 工具 |
|---|---|
| 文件 | `read`、`read_image`、`write`、`edit`、`apply_patch` |
| Shell | `bash`（非 Windows）或 `pwsh`（Windows） |
| 后台任务 | `job_output`、`job_list`、`job_kill` |

Shell 工具支持 `run_in_background` 和超时转后台，后台任务通过上述任务工具管理。

## 保留的上下文能力

- 加载 `AGENTS.md` / `CLAUDE.md` 指令，上限 65536 字节。
- 自动上下文压缩和 `/compact` 手动压缩。
- 裁剪过长的工具结果：8192 字符阈值，保留头 4096、尾 1024。
- 不挂载时间上下文。

## 不包含的功能

文件搜索（`glob`、`grep`）、Skills、计划模式、目标、定时任务、子代理委派、用户提问、Todo、Web、文档、`present`、插件管理等工具和插件，以及它们对应的命令与界面能力。

## 使用

安装并启用本插件包后，在新建会话的预设菜单中选择“极简 PTC 模式”。它不会自动成为默认预设，也不会改动内置的 PTC 模式。

要求 DSH `0.3.0-rc.2`。本插件包不包含运行时代码，也不发起模型请求或网络访问。
