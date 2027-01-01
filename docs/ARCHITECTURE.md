# 架构说明

## 总览

DSH插件市场分三层：

```text
data/curated.json ─┐
                   ├─ scripts/build-catalog.mjs ─▶ data/catalog.json
上游快照 JSON ─────┘                                  │
                                                     ├─ lib/market.mjs ─▶ server.mjs / bin CLI
                                                     │                     │
                                                     │                     └─ public/（静态前端）
                                                     └─ scripts/build-index.mjs ─▶ dist/index.json
```

- **数据**：随包发布的 `data/catalog.json` 是初始种子和离线兜底，已合并社区快照与 `data/curated.json`。运行时由 `CatalogUpdater`（`lib/catalog-updater.mjs`）在启动后约 1.5 秒首次联网检查，之后默认每 60 分钟检查一次；新目录写入用户缓存 `%USERPROFILE%\.dsh\dsh-mall\catalog.json`，校验后热替换内存中的 `Market`。网络失败时保留上一份好目录。
- **领域逻辑**：`lib/market.mjs` 不依赖 HTTP 或 DOM，负责规范化、统计、搜索、筛选、合集、安装预检。测试可以直接调用它。
- **传输层**：`server.mjs` 只做 HTTP 路由、静态文件、JSON 响应和安全头，支持 `basePath` 挂载；CLI 直接调用 `Market`。
- **原生宿主**：`lib/index.js` 是 DSH 宿主插件，在 DSH 自己的 WebServer 上以 `/dsh-mall` 前缀挂载同一个 `createApp()`；只有 `owner` 可访问。
- **原生客户端**：`client/client.js` 是一套独立的原生 React 工具面板。它在 `sidebar.panellist` 注册左侧入口（`id: dsh-mall`），在 `main` 注册同 key 的主工作区面板；不注册插件页/设置页标签，不嵌入 iframe，不加载 `public/` 的 HTML。它通过 `ctx.remote.pluginManager` 读取已装插件并调用 `installBundle` / `cancelInstall`。
- **独立网页前端**：`public/` 是零构建的 HTML/CSS/JS，由独立服务或宿主同源路由提供，仅作为浏览器版可选入口。它自己调用根相对（base 感知）`api/*` 路径，用 DOM API 渲染所有动态文本（不使用 `innerHTML` 注入插件描述），与原生面板不是同一套 UI。

## 目录职责

| 路径 | 职责 |
| --- | --- |
| `lib/market.mjs` | `normalizePlugin()`、`Market`、`loadMarket()`、搜索评分、同义词扩展、安全等级统计、`preflight()`、`collections()` |
| `lib/catalog-source.mjs` | 把上游原始 JSON 精简、合并精选条目并生成目录，供构建脚本和运行时同步器共用 |
| `lib/catalog-updater.mjs` | 后台定时同步、条件请求（ETag / Last-Modified）、校验、原子写缓存、失败保留、热替换、状态查询 |
| `lib/index.js` | DSH 宿主插件：挂载 `/dsh-mall`，懒加载目录，owner 访问控制 |
| `lib/index-builder.mjs` | 把精简目录转换为 DSH 官方格式 1 索引；`validateMarketIndexShape()` |
| `server.mjs` | 本地 HTTP 服务、`/api/*`、静态文件 allowlist、可选安装入口 |
| `client/client.js` | DSH 原生客户端：注册左侧栏入口和 main 面板（React，非 iframe），调用 pluginManager 安装/取消 |
| `cordis.patch.yml` | DSH bundle patch，把 `dsh-mall` 插入 profile 层栈 |
| `bin/dsh-mall.mjs` | `serve` / `search` / `preflight` / `stats` / `version` 命令 |
| `scripts/build-catalog.mjs` | 读取上游快照和 `curated.json`，生成精简目录和元数据 |
| `scripts/build-index.mjs` | 生成 `dist/index.json`、`dist/build-report.json` |
| `scripts/verify-official-index.mjs` | 可选：用 DSH 官方 `parseMarketIndex` 校验索引 |
| `public/` | 独立网页版：首页、筛选、合集、详情抽屉、复制命令、toast |
| `test/` | 市场逻辑、原生宿主挂载、左侧栏/非 iframe 回归、HTTP 服务、官方索引 |

## 自动更新流程

```
plugins.json ──If-None-Match/If-Modified-Since──▶ 上游
       │ 200 新内容（或 304 未变）
       ▼
buildCatalogFromSource()：校验、精简、并入 curated.json 覆盖项
       │ 条目 >= 100、JSON 合法
       ▼
new Market()（一次性构建内存索引）──成功──▶ 热替换 updater.market（dataVersion 递增）
       │
       └─ 写 %USERPROFILE%\.dsh\dsh-mall\catalog.json（临时文件 + rename）

失败（超时/网络/非法 JSON/条目过少/写缓存失败）──▶ 保留旧 Market，并记录 lastError
```

- 默认上游 `https://awesome-dsh-plugin.com/plugins.json`，超时 120 秒，响应上限 128 MB，最少 100 条。
- `GET /api/refresh` 返回状态；`POST /api/refresh` 强制立即检查；原生面板最右刷新按钮调用后者，并每 5 分钟读取一次本地状态（窗口隐藏时暂停，恢复可见时立即检查），仅在 `dataVersion` 变化时重新请求当前搜索结果或详情。
- 定时器 `unref()`，不阻止进程退出；`app.stopRefresh()` 在宿主插件卸载或服务关闭时清理。
- 不因刷新而升级已安装插件，也不升级市场插件自身。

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
  "nativeInstall": true,
  "spec": "dshmarket@1.89.3",
  "installSpec": "dshmarket@1.89.3",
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

可交给 DSH 的一键安装规格由 `installSpecForPlugin()` 统一解析，只接受单个安全参数：

- `npm` 字段且是合法包名（支持 scoped 包），按 `npm@version` 下发；
- `tarball` 字段（`https://`）；
- `install` 的 `add` 后只有一个参数时：`github:<owner>/<repo>`、单个 npm 包/作用域包规格，或 `https://...tgz`；
- 带 `-w`/其它 flag、空格、引号、分号等复杂参数一律不生成一键安装规格，只保留手动复制命令。

预检**不会**下载包或查询 npm registry，因此“兼容性”检查只代表“目录/作者声明支持”，不代表当前机器实测。

## 可选安装入口

在 DSH 内，原生面板不调用这个 HTTP 安装接口。用户点“安装”后，React 客户端用 `installSpecForPlugin()` 派生的 `spec` 再经 `isSafeInstallSpec()` 校验，然后直接调用 `remote.installBundle(spec, { enabled: true, requestId })`。下载、取消、兼容性校验和构建脚本审批仍由 DSH 自己的插件管理器执行；面板显示安装中/完成/取消/错误状态，必要时引导用户“打开插件管理”。这条路径不经过 iframe、`postMessage` 或 `ownerProps.install`。

独立网页的 `POST /api/install`：

- 默认 `DSH_PLUGIN_CENTER_ALLOW_INSTALL` 未设置为 `1` 时返回 `403 INSTALL_DISABLED`；
- 启用后也只接受 `plan.installable` 的插件，且把参数以数组形式传给 `spawn()`，`shell: false`；
- 运行 `dsh plugin --profile <profile> add <spec>`，5 分钟超时，输出上限 200 KB；
- 没有 `allowInstall` 时不会在 UI 中显示安装按钮。这是刻意的安全默认值；即便启用，也不是沙箱。

## 官方索引

`buildMarketIndex()` 只收录有可用版本来源的插件：

- `npm` + 合法 SemVer：生成 `source: { type: 'npm', package, registry? }`；
- 精选条目 `indexSource.type === 'git'`：生成 `{ type: 'git', url, commit }`；
- 当前构造收录 9,581 条、跳过 8,976 条没有可索引来源的条目（仍可在独立搜索里浏览），原因写入 `dist/build-report.json`。

`metadata.categories` 来自目录分类，`metadata.labels` 固定提供 `npm`、`git`、`capability-scanned`、`redline-notice`、`editor-pick`，`metadata.sortKeys` 为 `downloads`、`stars`。每个版本包含 `publishTimestamp`（由 `added` 估算）、`source`、可选 `engines`、`capabilities`、`redLines`、`labels`。

## 安全头与静态服务

- 只提供 allowlist 中的静态文件：`index.html`、`styles.css`、`app.js`、`favicon.svg`；
- CSP：独立服务为 `frame-ancestors 'none'` 且 `X-Frame-Options: DENY`；原生挂载为 `frame-ancestors 'self'` 且 `X-Frame-Options: SAMEORIGIN`，允许同源 DSH 页面嵌入；
- 所有动态文本经 `textContent` 写入 DOM；链接只接受 `https://`/`http://`；
- 查询参数上限：`limit` 最大 48，`q` 最大 120 字符，`page` 最大 100000；`id` 用 `decodeURIComponent` 并限制长度，防止异常路由。
