# 系统提示词编辑器（dsh-prompt-editor）

一个 DeepSeek Harness 插件：在 **设置 → 系统提示词** 里直接编辑、追加或替换系统提示词，
保存后从下一轮对话起立刻生效，不需要改配置文件，也不需要重启 Harness。

- 作者：ManYi（LuLu）· womanyi2023@outlook.com
- 版本：1.0.1
- 许可：[MIT](LICENSE)
- 仓库：<https://github.com/Womanyi/dsh-prompts-fix>
- 下载：[最新 Release](https://github.com/Womanyi/dsh-prompts-fix/releases/latest)

## 功能

| 模式 | 行为 | 适合谁 |
| --- | --- | --- |
| **追加到末尾**（默认） | 保留内置提示词，把你写的内容接在后面 | 大多数人；安全，不影响工具调用 |
| **完全替换**（高级） | 用你写的内容作为整份系统提示词 | 明确知道自己要覆盖什么的人 |
| **关闭** | 不挂载任何东西，完全回到原生行为 | 临时停用 |

另外提供「查看当前提示词」：只读列出当前装配好的各段提示词（名字 + 内容），
方便确认自己写的那段在哪、有没有把别的段挤掉。

## 使用

1. 打开 **设置**（侧栏左下角），进入 **系统提示词** 页。
2. 打开「启用系统提示词修改」。
3. 选模式，写下内容。
4. 点 **保存** —— 从下一轮对话开始生效。

保存后不需要重启；「还原」会丢弃未保存的修改并重新读取已保存内容；
「清空」只清空输入框，仍需点保存才写入。

## 安装

### 方式一：从 GitHub 安装（推荐）

在终端执行（需要可用的 `dsh` CLI，`<profile>` 换成你的 profile 名，例如 `desktop`）：

```sh
dsh plugin --profile <profile> add github:Womanyi/dsh-prompts-fix
```

或在 DSH 的 **插件 → 添加插件** 里填入同一个安装来源 `github:Womanyi/dsh-prompts-fix`。
安装完成后刷新页面即可。

### 方式二：用 Release 安装包

到 [最新 Release](https://github.com/Womanyi/dsh-prompts-fix/releases/latest) 下载：

| 文件 | 用途 |
| --- | --- |
| `dsh-prompt-editor-1.0.1.tgz` | npm 包格式，交给 `plugin_manager` 的 `install_bundle` 直接安装 |
| `dsh-prompt-editor-1.0.1.zip` | 解压后得到 `dsh-prompt-editor/` 目录，用「插件 → 添加插件」选择该目录 |
| `dsh-prompt-editor-1.0.1.7z` | 同 zip，体积更小 |
| `SHA256SUMS.txt` | 三个包的 SHA-256 校验值 |

### 方式三：从源码目录

克隆本仓库后，在 DSH 的 **插件 → 添加插件** 中选择仓库根目录（里面直接有 `package.json`）。

安装完成后刷新页面（Ctrl+R）。

## 插件库收录

本仓库已添加 GitHub 主题 `dsh-plugin`，会被按 [topic:dsh-plugin](https://github.com/topics/dsh-plugin) 抓取的 DSH 插件库收录。
收录由社区或平台自动抓取，**不代表 DeepSeek 官方审核或背书**；本插件是第三方社区插件。

## 数据存在哪

`$DSH_HOME/prompt-editor.json`（没有 `DSH_HOME` 时是 `~/.dsh/prompt-editor.json`），UTF-8 编码。
写入采用「临时文件 + rename」，断电不会写坏；多窗口同时编辑用 `rev` 版本号保护，后保存的一方会被提示重新编辑。

## 限制与注意

- **完全替换会盖掉内置工具说明**，模型可能无法正确调用工具。界面里对替换模式有红色警告。
- 提示词正文按原样保存，`{{ }}` 之类的花括号不会被当作变量展开。
- 正文上限 200000 字符。
- 修改作用于当前 profile 的所有会话（包括子 agent）；已存在的会话从下一轮起看到新内容。
- 插件卸载后设置页消失，提示词回到原生。

## 权限说明

- 本地文件：读写 `$DSH_HOME/prompt-editor.json`（仅此一个状态文件）。
- 网络：不发起任何外部网络请求，不上传数据。
- 会话：通过宿主提供的 `systemPrompt` 服务挂载提示词段落；不读取会话记录，不执行命令，不访问 API Key。

## 用户协议

1. 本插件按「现状」提供，仅用于在你自己的 DeepSeek Harness 实例中编辑本机系统提示词。
2. 你对自己写入的提示词内容负责，不得用于生成违法违规内容。
3. 插件只把文本保存在本机，不上传任何数据。
4. 作者保留更新、调整或停止维护的权利。

## 免责声明

1. 修改系统提示词会改变模型行为，可能出现工具说明丢失、回答质量下降等情况，风险由使用者自行承担。
2. 「完全替换」模式会覆盖内置提示词，可能导致模型无法正确使用工具，请自行评估后再开启。
3. 因使用本插件产生的任何直接或间接损失，作者不承担责任。
4. 本插件与 DeepSeek 官方无关。

## 更新日志

见 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

本项目以 [MIT](LICENSE) 许可发布。Copyright (c) 2026 ManYi（LuLu）· womanyi2023@outlook.com。
