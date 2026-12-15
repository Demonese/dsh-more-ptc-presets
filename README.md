# dsh-more-ptc-presets

为 DeepSeek Harness 提供额外 PTC Agent 预设的本地插件包。当前包含：

| 预设 | id | 模型可直接调用的工具 | `run_code` 内可用的 SDK 绑定 |
|---|---|---|---|
| 极简 PTC 模式 | `minimal-ptc` | `run_code` | `read`、`read_image`、`write`、`edit`、`apply_patch`、`job_output`、`job_list`、`job_kill`，以及当前平台的 `bash`（非 Windows）或 `pwsh`（Windows） |

「极简 PTC 模式」保留模型上下文相关的通用能力：加载 `AGENTS.md` / `CLAUDE.md` 指令（上限 65536 字节）、通过 `compaction-basic` 自动压缩、用 `/compact` 手动压缩，以及通过 `tool-result-pruner` 裁剪过长的工具结果（8192 字符阈值，保留头 4096、尾 1024）。时间上下文不挂载。

Shell 工具保留 `run_in_background` 和超时转后台能力，后台任务通过 `job_output` / `job_list` / `job_kill` 管理。它不挂载文件检索、Skills、计划模式、目标、委派、Web、文档或插件管理等插件。

## 结构与扩展

每个预设一个独立的补丁文件，新增预设不需要改动已有预设：

```text
presets/
  minimal-ptc.patch.yml   # 一个 @deepseek-ai/dsh-agent-preset 声明
locale/
  en.json
  zh.json
icon.svg
package.json
```

新增一个预设：

1. 复制 `presets/minimal-ptc.patch.yml` 为 `presets/<id>.patch.yml`。
2. 修改 Loader 行 id（`preset-<id>`）、`config.id`、`name`、`description`、`order` 和 `plugins`。`config.id` 只能包含小写字母、数字和连字符，且在全部预设中唯一。
3. 把 `./presets/<id>.patch.yml` 追加到 `package.json` 的 `dsh.bundle.patch` 数组。`files` 已用通配符收录 `presets/*.patch.yml`。
4. 让 profile 重新加载该插件包，然后在新的会话中选择新预设验证其工具列表。

注意：`dsh.bundle.patch` 是数组，数组顺序就是补丁层顺序；每个声明行的 `id` 和每个预设的 `config.id` 都不能重复。若以后要覆盖内置预设，请用 `id` 定位已有行并完整重述 `config`，而不是 `insert`。

## 安装

在 Web GUI 的 **Plugins** 页面选择 **Add plugin** 并安装此目录，或通过 `plugin_manager` 的 `install_bundle` 安装绝对路径。安装并启用后，在新建会话的预设菜单里选择 **极简 PTC 模式**。它不会自动成为默认预设，也不会改动内置的 PTC 模式。

要求：DSH `0.3.0-rc.2`（由 `engines.dsh` 限制）。文件工具和 Shell 服务由 Host 提供，本插件包不包含运行时代码，也不发起模型请求或网络访问。
