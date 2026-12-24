# 项目约定（AGENTS.md）

## 禁止手写版本号，仅允许文件时间戳

- 严禁使用手写或语义化版本号（如 `?v=1.0`、手写日期编号等）。
- 严禁在 `sw.js` 中使用带日期或数字的版本化 `CACHE_NAME`（保持固定名称，如 `archer-duel-3d-assets-live`）。
- **唯一允许的防缓存参数**：在 HTML / `importmap` 引用静态资源时，使用目标文件的**真实修改时间戳（Unix mtime，即 `stat -c %Y <file>`）**作为 `?v=<文件时间戳>` 查询参数；每次修改目标文件后同步刷新其对应的文件时间戳。
- 配合 `_headers` 中的 `Cache-Control: no-cache` 与 Service Worker 的 `network-first` 策略共同防缓存。
