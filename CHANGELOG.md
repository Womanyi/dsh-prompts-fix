# 更新日志

本文件记录 `dsh-prompt-editor` 的每一次改动。每次更新都要在顶部追加一节。

## 1.0.1 — 2026-12-27

开源发布：仓库迁至 <https://github.com/Womanyi/dsh-prompts-fix>（公开）。

- 仓库根目录即插件包目录，`package.json` 补齐 `repository` / `homepage` / `bugs` / `keywords`，移除 `private` 标记，并声明 `dsh-plugin`、`deepseek-harness` 等关键字。
- 许可证保持 MIT（`LICENSE`、`package.json`、README、DETAIL 同步确认）。
- README 重写安装说明：支持 `dsh plugin --profile <profile> add github:Womanyi/dsh-prompts-fix`，并补充权限说明、插件库收录说明与 Release 下载入口。
- 插件内部版本号同步升到 1.0.1；功能与上一版一致。
- Release 附件更新为 1.0.1 的 `.tgz` / `.zip` / `.7z` 与 `SHA256SUMS.txt`。

## 1.0.0 — 2026-12-13

首个版本。

- 设置页「系统提示词」：启用开关、追加 / 完全替换两种模式、正文编辑、保存 / 还原 / 清空。
- 保存后热更新：先摘掉旧 section 再挂新的，下一轮对话即生效，无需重启。
- 「查看当前提示词」：只读列出当前装配好的 section 与 context。
- 状态落盘到 `$DSH_HOME/prompt-editor.json`，临时文件 + rename 原子写入，`rev` 乐观锁防多窗口覆盖。
- 正文 `interpolate: false`，用户文本里的 `{{ }}` 原样保留。
- 中文 / 英文插件元数据、自绘图标、详情文档。
- 分发包：`dist/` 下提供 `.tgz`（install_bundle 直装）、`.zip` 与 `.7z`（解压后选目录），附 SHA256 校验与安装说明。
- 内置用户协议与免责声明（设置页「关于」区、README、DETAIL.md）。
