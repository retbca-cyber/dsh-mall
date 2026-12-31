# 数据说明与更新流程

## 当前快照

| 字段 | 值 |
| --- | --- |
| 上游来源 | https://github.com/awesome-dsh-plugin/awesome-dsh-plugin |
| 站点 | https://awesome-dsh-plugin.com |
| 快照日期 | 2026-12-26 |
| 上游条目 | 17,665 |
| 人工精选 | 1（`retbca-cyber/dsh-auto-recovery` v0.1.9） |
| 合并后总数 | 17,666 |
| npm 可直接装 | 9,256 |
| 有扫描记录 | 3,711 |
| 分类 | 23 |
| 官方索引条目 | 9,257（9,256 npm + 1 个精选 git 源） |

快照 JSON 是完整的上游目录（包含 17,665 个子代理插件条目，其中许多只提供目录引用、没有 npm 包）。`scripts/build-catalog.mjs` 会把它精简成 `data/catalog.json`，保留浏览和预检需要的字段，避免把上游原始的冗长字段全部带到运行时。

`data/catalog.json` 中 `meta.sourceCatalog` 只记录快照文件名，不记录本机绝对路径；`meta.generatedAt` 是构建时间，`meta.updated` 是上游快照日期。

## 字段映射

| 精简字段 | 来源 | 说明 |
| --- | --- | --- |
| `id` | `id` 或 `owner/name` | 唯一键 |
| `category` | `category[0]` | 主分类 |
| `categories` | `categories` / `category` | 扁平数组 |
| `capabilities` | `capabilities` | 能力 id；缺失即未扫描 |
| `capabilityRedLines` | `capabilityRedLines` | 原始红线文本 |
| `capabilityCheckedAt` | `capabilityCheckedAt` | 有值视为已扫描，决定 `safety.scanned` |
| `capabilitySource` | `capabilitySource` | `author` / `community`；决定“作者自述”显示 |
| `install` | `install` | 上游给出的安装说明，预检时会解析 |
| `npm` / `tarball` / `version` | 同名字段 | 决定安装规格和官方索引 |
| `indexSource` | `indexSource` | 精选 git 源（`type/url/commit`） |
| `featured` / `labels` | 同名字段 | 页面标签和精选标记 |

## 重建步骤

```bash
# 上游快照可以来自本地文件
node scripts/build-catalog.mjs --source /path/to/92740845580e564c.json

# 也可以用环境变量
export DSH_MARKET_CATALOG=/path/to/92740845580e564c.json
node scripts/build-catalog.mjs

# 重新生成官方格式索引
node scripts/build-index.mjs

# 可选：用 DSH 官方解析器验证
node scripts/verify-official-index.mjs --lib /path/to/dsh-plugin-market-index/lib/index.js
```

构建完成后页面上的统计、搜索、合集、官方索引都会一起更新。记得重新运行 `npm run check`。

## 编辑精选

`data/curated.json` 是唯一需要手工维护的数据文件。当前 `retbca-cyber/dsh-auto-recovery` 条目包含：

- 安装包链接（v0.1.9 tgz）；
- 作者自述能力的 `capabilitySource: "author"`；
- `capabilityCheckedAt` 和空的 `capabilityRedLines`；
- `indexSource` 指向该仓库的固定 commit（用于官方索引中的 git 源）。

新增精选条目时请补齐 `id/name/owner/url/tarball/version/install`、分类、中英文描述，以及能力标签和红线字段（没有扫描记录时不要伪造 `capabilityCheckedAt`）。

## 风险提示的边界

页面上 `未发现红线`、`有风险提示`、`高风险提示` 都是基于上游字段的静态推导。扫描时间、能力标签、红线文本都可能过时或遗漏；尤其是 `capabilitySource: "author"` 的条目属于作者自述。用户安装前仍应核对原仓库版本、发布包哈希和安装脚本。

## 离线构建注意

- `publishTimestamp` 由 `added` 估算为 `new Date(added + 'T00:00:00Z').getTime()/1000`，不是 npm 实际发布时间；如果上游没有 `added`，使用构建时间。
- 不访问 npm registry，不校验 npm 包是否存在、版本是否可下载、包是否被撤回。索引里的 `npm` 来源只代表目录字段。
- 下载量和 Star 数是快照值。
