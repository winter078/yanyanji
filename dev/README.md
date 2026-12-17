# dev 临时区

这里放开发期的探针页、预览图、旧测试副本、日志和本地脚本，方便以后找，不影响 `phone.html` 主入口。

- `probes/`：`_*.html` 探针和组件预览页
- `previews/`：组件预览截图、取样图
- `old-tests/`：旧版 `phone-safe-test*`、`phone-test*`、`manifest*` 备份和旧整页副本
- `logs/`：本地服务日志、运行日志
- `scripts/`：本地测试脚本、临时部署脚本
- `snapshots/`：本地验收截图、变体截图
- `local-state/`：浏览器测试配置、远程快照等本地状态
- `design/`：设计样例目录
- `misc/`：零散文件

主入口仍留在根目录：`index.html`、`phone.html`、`app.html`、`pc-app.html`、`pc-home.html`、`pc-xhs.html`。

`full.html`、`preview.html`、`manifest-full.json` 也留在根目录，因为 `.github/workflows/deploy.yml` 会把它们同步到 `_deploy`。
