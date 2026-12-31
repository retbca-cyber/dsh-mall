# 架构说明

## 总览

DSH 插件中心分三层：

```text
data/curated.json ─┐
                   ├─ scripts/build-catalog.mjs ─▶ data/catalog.json
上游快照 JSON ─────┘                                  │
                                                     ├─ lib/market.mjs ─▶ server.mjs / bin CLI
                                                     │                     │
                                                     │                     └─ public/（静态前端）
                                                     └─ scripts/build-index.mjs ─▶ dist/index.json
```

- **数据**：`data/catalog.json` 是运行时的唯一数据源，已合并社区快照与 `data/curated.json`。它是静态文件，启动时一次性加载到内存（当前约 23.8 MB）。
- **领域逻辑**：`lib/market.mjs` 不依赖 HTTP 或 DOM，负责规范化、统计、搜索、筛选、合集、安装预检。测试可以直接调用它。
- **传输层**：`server.mjs` 只做 HTTP 路由、静态文件、JSON 响应和安全头；CLI 直接调用 `Market`。
- **前端**：`public/` 是零构建的 HTML/CSS/JS，通过 `fetch` 调用 `/api/*`，用 DOM API 渲染所有动态文本（不使用 `innerHTML` 注入插件描述）。

## 目录职责

| 路径 | 职责 |
| --- | --- |
| `lib/market.mjs` | `normalizePlugin()`、`Market`、`loadMarket()`、搜索评分、同义词扩展、安全等级统计、`preflight()`、`collections()` |
| `lib/index-builder.mjs` | 把精简目录转换为 DSH 官方格式 1 索引；`validateMarketIndexShape()` |
| `server.mjs` | 本地 HTTP 服务、`/api/*`、静态文件 allowlist、可选安装入口 |
| `bin/dsh-plugin-center.mjs` | `serve` / `search` / `preflight` / `stats` / `version` 命令 |
| `scripts/build-catalog.mjs` | 读取上游快照和 `curated.json`，生成精简目录和元数据 |
| `scripts/build-index.mjs` | 生成 `dist/index.json`、`dist/build-report.json` |
| `scripts/verify-official-index.mjs` | 可选：用 DSH 官方 `parseMarketIndex` 校验索引 |
| `public/` | 静态前端：首页、筛选、合集、详情抽屉、复制命令、toast |
| `test/` | 市场逻辑、HTTP 服务、官方索引三组测试 |

## 搜索与筛选

`Market.search({ q, category, safety, sort, page, limit })`：

1. 用 `q` 做归一化（小写、去空白），再拆词；内置同义词组（例如“记忆 / memory / 上下文 / context / recall”，“浏览器 / browser / web / playwright”）。
2. 对每个插件打分：名称 > 分类 > 描述 > owner/npm；命中多个词有加权；没有命中任何词的插件不返回。
3. 应用 `category`（属于该分类）和 `safety`（`clean` / `notice` / `high` / `unknown` / `scanned` / `unscanned`）。
4. 排序：`relevance`、`downloads`、`stars`、`updated`（按 `added` 字符串倒序）、`name`。
5. 分页返回 `{ total, page, pages, limit, items }`。

没有搜索词时默认按“精选 > 下载量”展示；任何插件都不会因为未被扫描而被隐藏，只是标注为未扫描。

## 安全等级

`normalizePlugin()` 会计算 `safety`：

- `scanned = Boolean(capabilityCheckedAt)`；
- 有 `capabilityRedLines` 时默认 `notice`；
- 命中特定危险组合（如凭据/密钥读写 + 网络外发、访问云元数据地址 `169.254.169.254`、安装时执行代码）时提升为 `high`；
- 扫描过且没有红线：`clean`；
- 没有扫描时间：`unknown`。

这完全是基于目录数据的**提示**，不是动态分析。来源为 `capabilitySource === 'author'` 的条目会显示“作者自述”。

## 安装预检

`Market.preflight(id, { profile = 'web' })` 返回：

```json
{
  "id": "...",
  "profile": "web",
  "installable": true,
  "command": "dsh plugin --profile web add ...",
  "checks": [
    { "id": "spec", "ok": true, "label": { "zh": "安装规格", "en": "Install spec" }, "detail": "npm 包名" },
    { "id": "safety", "ok": false, "label": { "zh": "安全提示", "en": "Safety notices" }, "detail": "..." },
    { "id": "compatibility", "ok": true, "detail": "声明支持 DSH >=0.2.3-alpha.1" },
    { "id": "scan", "ok": true, "detail": "..." }
  ],
  "safety": { "level": "high", "redlines": ["..."] },
  "warning": "..."
}
```

可安装规格：

- `npm` 字段且是合法包名（支持 scoped 包）；
- `tarball` 字段且为 `https://` 的 `.tgz/.tar.gz`；
- `indexSource.type === 'git'` 且 `url` 为 `https://`，并生成 `github:<owner>/<repo>` 形式（仅 GitHub 仓库）；
- `install` 字段中直接写死的 `dsh plugin ... add <spec>` 会被解析，但只有上述三类 spec 会被视为可执行。

预检**不会**下载包或查询 npm registry，因此“兼容性”检查只代表“目录/作者声明支持”，不代表当前机器实测。

## 可选安装入口

`POST /api/install`：

- 默认 `DSH_PLUGIN_CENTER_ALLOW_INSTALL` 未设置为 `1` 时返回 `403 INSTALL_DISABLED`；
- 启用后也只接受 `plan.installable` 的插件，且把参数以数组形式传给 `spawn()`，`shell: false`；
- 运行 `dsh plugin --profile <profile> add <spec>`，5 分钟超时，输出上限 200 KB；
- 没有 `allowInstall` 时不会在 UI 中显示安装按钮。这是刻意的安全默认值；即便启用，也不是沙箱。

## 官方索引

`buildMarketIndex()` 只收录有可用版本来源的插件：

- `npm` + 合法 SemVer：生成 `source: { type: 'npm', package, registry? }`；
- 精选条目 `indexSource.type === 'git'`：生成 `{ type: 'git', url, commit }`；
- 未收录 8,409 条非 npm 条目（详情里仍可浏览），原因写入 `dist/build-report.json`。

`metadata.categories` 来自目录分类，`metadata.labels` 固定提供 `npm`、`git`、`capability-scanned`、`redline-notice`、`editor-pick`，`metadata.sortKeys` 为 `downloads`、`stars`。每个版本包含 `publishTimestamp`（由 `added` 估算）、`source`、可选 `engines`、`capabilities`、`redLines`、`labels`。

## 安全头与静态服务

- 只提供 allowlist 中的静态文件：`index.html`、`styles.css`、`app.js`、`favicon.svg`；
- CSP：`default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'`；
- 所有动态文本经 `textContent` 写入 DOM；链接只接受 `https://`/`http://`；
- 查询参数上限：`limit` 最大 48，`q` 最大 120 字符，`page` 最大 100000；`id` 用 `decodeURIComponent` 并限制长度，防止异常路由。
