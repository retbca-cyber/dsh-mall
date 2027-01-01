# DSH插件市场

> 找插件，不绕弯。装之前，先体检。

[![CI](https://github.com/retbca-cyber/dsh-mall/actions/workflows/ci.yml/badge.svg)](https://github.com/retbca-cyber/dsh-mall/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D22-5fa04e)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Community](https://img.shields.io/badge/community-open%20source-14b8a6)](#声明)

**简体中文** | [English](README.en.md)

DSH插件市场是一个**直接长在 DSH 左侧栏里的原生插件市场**。打开后不是把网页塞进 iframe，而是 DSH 内的原生 React 工具面板：顶部即时搜索、分类和体检筛选，主区域用自适应多列卡片网格一屏展示更多插件，右侧同时保留可收起的详情面板；点“安装”直接调用 DSH 的插件管理服务，不用复制命令。独立网页版仍然保留，但只是可选入口。

> 免费、开源、社区项目，不是 DeepSeek 官方产品。浏览、搜索、预检都在本机完成，**不调用模型，不花 Token**。

## 在 DSH 里直接用（推荐）

安装后，DSH **左侧栏**会出现「DSH插件市场」入口（与「插件」「插件市场」并列）；点一下就在主工作区打开原生面板。它和独立网页版不是同一套界面：原生版按“工具”设计，首屏就是可搜索、可筛选、键盘可达的插件列表，没有宣传页、没有花哨动效、没有 iframe。

- **先找**：输入关键词即时过滤，支持中文同义词、分类、体检状态和排序。目录会在后台自动更新，搜索结果的版本号也会跟着变新。
- **一屏看更多，也不用离开详情**：默认每页 **60 个**插件，自动排成多列卡片；宽屏下右侧保留常驻详情面板，列表仍占主要宽度。点卡片即可切换详情，不弹模态遮罩；点顶栏「收起详情」可让网格铺满全屏，随时再展开。
- **再核对**：右侧详情列出 npm/Release 来源、声明兼容性、能力标签、红线提示和 DSH 版本要求；数据来自自动同步的目录，浏览和体检不调用模型、不花 Token。
- **一键装**：只把一个经过安全校验的**单一安装规格**（npm 包名+版本、Release tgz 或 `github:owner/repo`）交给 DSH 自己的 `pluginManager.installBundle`，安装进度、结果和取消按钮显示在面板内。
- **手动升级**：如果已安装插件来自 npm 注册表，且目录里的版本高于已安装版本，按钮会变成「更新到 vX」；点击后调用 DSH 的 `pluginManager.updateBundle`，不绕过 DSH 的校验与构建审批。
- **不绕校验**：集市不执行任意 shell；需要 DSH 构建审批、兼容性处理或失败排查时，会明确拦截或报错，并提供「打开插件管理」进入官方页面，不会假装安装成功。
- **保留退路**：不能一键安装的条目仍可复制安装命令、打开仓库或查看预检说明。

### 安装到 DSH

环境要求：**DSH 0.4.0-rc.2 或更新版本**，以及 **Node.js 22+**。

1. 从 [最新 Release](https://github.com/retbca-cyber/dsh-mall/releases/latest) 下载 `dsh-mall-<版本>.tgz`。
2. 在 DSH 的插件管理器里添加这个本地包/安装地址；或者在终端执行：

```bash
dsh plugin --profile desktop add https://github.com/retbca-cyber/dsh-mall/releases/download/v0.3.7/dsh-mall-0.3.7.tgz
```

3. 重启 DSH，或等待 HMR 重新组合。看**左侧栏**的「DSH插件市场」入口，点开后即可搜索和安装，不必先去插件页或设置页。

从源码开发时可以直接链接本机目录（HMR 会重新加载宿主和客户端）：

```bash
dsh plugin --profile desktop add link:<本机 dsh-mall 目录>
```

> 本机已实测（DSH 0.4.0-rc.2）：左侧栏出现「DSH插件市场」按钮；点击后原生面板显示 18,557 个条目，搜索“自动恢复”得到 49 个结果，首项详情正确显示 `DSH 对话自动恢复 v0.1.9`、来源、体检和安装按钮。安装动作直接调用 DSH 的 `pluginManager`，不依赖 iframe 或外部网页服务。

### 会自动升级吗？

**搜索列表会自动更新；已安装的插件和 DSH插件市场自身不会自动升级。** 分四层说清楚：

- **目录条目（自动）**：DSH 加载插件时就启动后台同步；启动约 1.5 秒后检查一次，之后默认每 60 分钟检查上游 `plugins.json`。搜索、分类、详情里的版本号、能力和风险提示会使用最新目录；面板开着时每 5 分钟（窗口隐藏时暂停，回到窗口时立即检查）读取一次本地同步状态，发现新目录才重新拉取结果。右上角的同步按钮可随时手动检查。
- **省流与离线（自动）**：定时检查带 `ETag` / `Last-Modified`，上游没变化时返回 304，不重复解析或写盘。最新目录保存在 `%USERPROFILE%\.dsh\dsh-mall\catalog.json`，重启后优先读取；更新失败、超时或数据异常时保留上一条可用目录，页脚会显示上次成功时间和失败原因。
- **已安装的插件（手动）**：面板不会自动装新版本。只有「来自 npm 注册表、且当前目录版本确实高于已安装版本」时才会出现「更新到 vX」按钮；点击后交给 DSH 的 `pluginManager.updateBundle` 执行，成功、失败、取消和需要重启都按 DSH 的结果显示。Git、本地 link、Release tgz 安装的插件仍由 DSH 插件管理页处理。
- **DSH插件市场自身（手动）**：它和其它第三方插件一样由 DSH 管理；DSH 不会在后台替你把它升级到新 Release。要换新版时按上面的安装方式重新安装，并重启 DSH。

想全量检查已安装插件的新版，使用 DSH 官方插件管理页的「刷新/重新检查」；那里会查询注册表并让你逐个确认更新。

自动同步的调节项：设置 `DSH_MALL_REFRESH=0` 可关闭后台检查；`DSH_MALL_REFRESH_INTERVAL_MINUTES` 改检查间隔（默认 60）；`DSH_MALL_REFRESH_URL` 可换成内网镜像；`DSH_MALL_CACHE_DIR` 可换缓存目录。同步状态也可以从 `GET /api/refresh` 查看，`POST /api/refresh` 会立即强制检查一次。

### 原生工具面板与独立网页版

原生面板直接读取自己的宿主路由 `/dsh-mall/api/*`，只允许本机 owner 访问；界面是 `client/client.js` 里的原生 React 组件，不加载 `public/` 的网页版 HTML，也没有 iframe。独立网页版仍适合不装插件、想用浏览器打开或给其它工具提供索引源；它提供同一份 `data/catalog.json` 数据和同一套 HTTP API，但界面独立存在，网页默认不开放远程安装。

## 一眼看懂

- **18,557 个插件**：合并最新社区目录与人工精选，当前目录日期 `2027-01-01`，之后会由后台自动更新。
- **9,580 个 npm 可直接装**：其余条目也能看详情和安装预检；支持一键安装的会直接调用 DSH 安装器，其余可复制命令手动装。
- **16,820 个带能力扫描记录**：把“读写文件、联网、执行命令、调用模型”等能力翻译成人话；没有扫描记录的，会诚实显示“未扫描”。
- **23 个场景分类** + 编辑精选 + 自动合集：不用翻一万条也能先找到值得看的。
- **官方索引格式兼容**：`dist/index.json` 是可选的附加产物，当前 9,581 个版本，并通过本机 DSH 的 `parseMarketIndex` 校验。
- **零额外依赖**：一个原生 React 面板 + 一个可选的静态网页前端 + 一个 Node HTTP 服务，不需要装数据库，也不需要构建。

## 独立网页版（可选）

环境要求：**Node.js 22+**。运行时没有第三方依赖。

Windows 用户可以直接下载 [最新 Release](https://github.com/retbca-cyber/dsh-mall/releases/latest) 里的 `dsh-mall-<版本>-installer.zip`，解压后双击 `start.cmd`。启动器会自动寻找系统 Node 或 DSH 自带 Node，并自动打开浏览器。

```bash
git clone https://github.com/retbca-cyber/dsh-mall.git
cd dsh-mall
npm start
# 打开 http://127.0.0.1:8787
```

已经克隆源码时，Windows 也可以直接双击 `start.cmd`，或者：

```powershell
node server.mjs --port 8787
```

服务默认只监听 `127.0.0.1:8787`，不会自动暴露到局域网。需要换端口时：

```bash
node server.mjs --port 9000
# 或者 npm start -- --port 9000
```

## 命令行

```bash
node bin/dsh-mall.mjs stats
node bin/dsh-mall.mjs search 记忆 --limit 10
node bin/dsh-mall.mjs search 自动化 --json
node bin/dsh-mall.mjs preflight retbca-cyber/dsh-auto-recovery
node bin/dsh-mall.mjs preflight some-owner/some-plugin --profile web
```

`preflight` 会输出：安装规格是否可执行、声明兼容性、实际可用的安装命令（如果是 npm/Release 包）、目录里的能力标签和红线提示。

## 为什么不是“又一个换皮市场”

| 传统列表 | DSH插件市场 |
| --- | --- |
| 只展示名称、下载量、描述 | 先展示来源、版本、能力、风险提示，再给安装动作 |
| 搜不到就翻页，或者凭感觉 | 同义词扩展 + 场景分类 + 安全等级筛选 + 排序 |
| “装它”一个黑盒按钮 | 先看来源/能力/红线预检；在 DSH 内把校验后的单一规格交给官方安装器，独立网页默认不开放远程安装 |
| 能力标签散落在角落 | 能力/红线翻译成用户能看懂的话；“未扫描”不冒充“安全” |
| 插件数据锁在站点里 | 同时产出 `dist/index.json`，格式兼容 DSH 官方市场索引，可被其它工具消费 |
| 需要后端数据库/账号 | 完全本地读取静态快照，零运行时依赖，无遥测 |

## 数据是怎么来的

`data/catalog.json` 是随包发布的初始目录，也是离线兜底；实时搜索使用的是后台同步后的内存目录和本地缓存。当前初始数据包含：

- 来自 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 的社区目录（18,557 条，日期 `2027-01-01`）；
- 人工维护的 `data/curated.json`（当前 1 条：DSH 对话自动恢复 v0.1.9；同 ID 时以人工条目为准）。

运行时不会把每次刷新写回 npm 包内的 `data/catalog.json`，而是写入用户缓存目录，避免升级或只读安装目录的问题。目录日期、来源和“能力扫描不是安全认证”的提示会在页面上明确展示。

### 更新目录快照

```bash
# 1) 把上游快照 JSON 放到机器上任意位置，然后重建精简目录
node scripts/build-catalog.mjs --source /path/to/upstream-catalog.json
# 或：set DSH_MARKET_CATALOG=...（PowerShell: $env:DSH_MARKET_CATALOG=...）

# 2) 重新生成官方格式索引与构建报告
node scripts/build-index.mjs

# 3) 如果你本机装了 DSH，可以用官方解析器验证索引
node scripts/verify-official-index.mjs \
  --lib /path/to/@deepseek-ai/dsh-plugin-market-index/lib/index.js
```

`build-index.mjs` 会写出：

- `dist/index.json`：官方格式 1 索引，当前 9,581 个插件版本；
- `dist/build-report.json`：构建统计、跳过原因摘要。

**注意**：`publishTimestamp` 由目录里的 `added` 日期估算（当天 00:00 UTC），不是从 npm registry 实时拉取的发布时间；这是为了在完全离线构建时也能产出官方格式索引。页面上显示的下载量和 Star 数来自目录快照，不是实时值。

## 安全与边界

这个项目想降低踩坑概率，但**不声称能替代源码审计或安全认证**：

- `未发现红线`、`有风险提示`、`高风险提示` 来自目录里的能力扫描字段，只是提示，不是保证。
- 编辑精选由作者自述能力，卡片和详情都会标明“作者自述”。
- `未扫描` 就是没有扫描记录，不会假装成安全。
- 安装预检会检查：是否为可安装规格、声明兼容性、目录里的红线提示。**不会真的下载包、扫描源码或执行沙箱审计**。
- DSH 内的一键安装不会绕过 DSH：集市只把单一、安全的安装规格交给 `pluginManager.installBundle`，下载、兼容性校验和构建脚本审批仍由 DSH 负责；集市面板显示安装进度、结果和取消按钮，需要构建审批或失败排查时引导到官方插件页。点击前仍请核对来源与版本。
- 网页安装接口 `POST /api/install` 默认关闭（返回 403）。只有显式设置 `DSH_PLUGIN_CENTER_ALLOW_INSTALL=1` 才启用；启用后也只允许 npm 包、Release tgz、GitHub 仓库规格，并通过参数数组调用，不经过 shell。这仍不是沙箱，请只安装你信任的插件。
- 本地服务默认只绑定 `127.0.0.1`，没有账号系统和云端同步，也没有遥测。

## 官方索引兼容

`dist/index.json` 目标是 [DeepSeek Harness 插件市场索引格式 1](https://github.com/DeepSeekHarness/dsh-plugin-market-index)。当前产物：

```json
{
  "format": 1,
  "metadata": {
    "categories": { "...": {} },
    "labels": { "...": {} },
    "sortKeys": ["downloads", "stars"]
  },
  "plugins": [
    {
      "name": "dsh-auto-recovery",
      "versions": [
        {
          "version": "0.1.9",
          "source": { "type": "git", "url": "...", "commit": "..." },
          "engines": { "dsh": ">=0.2.3-alpha.1" }
        }
      ]
    }
  ]
}
```

验证命令：

```bash
node scripts/verify-official-index.mjs --lib <path-to-dsh-plugin-market-index/lib/index.js>
```

如果本机没有 DSH，这个脚本会给出清晰提示；对应测试会自动跳过，不影响其它测试。

## HTTP API

服务默认地址：`http://127.0.0.1:8787`。

作为 DSH 原生插件安装时，以下接口挂载在同一来源的 `/dsh-mall/` 前缀下（例如 `/dsh-mall/api/stats`），仅 owner 可访问。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查 |
| GET | `/api/stats` | 总数、npm 数量、扫描数量、风险数量、精选数量 |
| GET | `/api/categories` | 分类与每类数量 |
| GET | `/api/collections` | 编辑精选和自动合集 |
| GET | `/api/plugins?q=&category=&safety=&sort=&page=&limit=` | 搜索/筛选/排序 |
| GET | `/api/plugins/:id` | 详情（含安全摘要、预检计划、截图） |
| GET | `/api/preflight?id=&profile=` | 只取预检计划 |
| POST | `/api/plugins/:id/preflight` | 同上，POST 形式 |
| GET | `/api/index.json` | 官方格式索引 |
| GET | `/api/refresh` | 目录自动同步状态、上次成功/失败、当前目录版本 |
| POST | `/api/refresh` | 立即强制检查上游目录；新结果原子替换并热更新搜索 |
| POST | `/api/install` | 可选安装入口，默认关闭 |

`sort` 支持：`relevance`、`downloads`、`stars`、`updated`、`name`。`safety` 支持：`clean`、`notice`、`high`、`unknown`、`scanned`、`unscanned`。

## 项目结构

```text
dsh-mall/
├── bin/                 # 命令行入口：stats / search / preflight / serve
├── client/
│   └── client.js        # DSH 原生客户端：左侧栏入口 + main 工具面板（React，非 iframe）
├── data/
│   ├── catalog.json     # 精简后的完整目录（运行时读取）
│   ├── curated.json     # 人工精选和自述能力（唯一需要手改的数据）
├── dist/
│   ├── index.json       # 官方格式索引（供 DSH/其它工具消费）
│   └── build-report.json
├── docs/                # 截图和部署/数据说明
├── lib/
│   ├── index.js         # DSH 宿主插件：在 DSH WebServer 上挂载 /dsh-mall
│   ├── catalog-source.mjs   # 上游目录校验、精简化、人工条目合并、原子写
│   ├── catalog-updater.mjs  # 后台定时同步、ETag、本地缓存、失败保留旧版
│   ├── market.mjs       # 数据加载、搜索、预检、合集
│   └── index-builder.mjs# 官方格式 1 索引生成与形状校验
├── public/              # 零构建静态前端
├── scripts/             # 目录/索引构建与验证
├── test/                # 市场逻辑、HTTP 服务、索引测试
├── cordis.patch.yml     # 原生插件 bundle patch
├── server.mjs           # 本地 HTTP 服务
└── .github/workflows/   # GitHub Actions CI
```

## 开发与测试

```bash
npm test          # 25 个测试：市场逻辑、后台自动同步、原生插件挂载、左侧栏回归、HTTP API、官方索引
npm run check     # 语法检查 + 测试
```

想用本机 DSH 的官方解析器跑索引测试：

```powershell
$env:DSH_PLUGIN_MARKET_INDEX = 'C:\path\to\dsh-plugin-market-index\lib\index.js'
npm test
```

没有设置这个环境变量时，官方解析器测试会显示为跳过，其余测试照常运行。

## 贡献

- 想补充/修正某个插件：改 `data/curated.json`（能力标签、红线、版本、安装来源），然后重新 `build:catalog` + `build:index`。
- 想改搜索/筛选/界面：原生面板改 `client/client.js`，独立网页改 `public/`；改完加测试并跑 `npm run check`。
- 提交前请确认：没有把个人路径、真实 Token、未公开日志带进仓库。

## 声明

- 本项目是社区开源项目，**不是 DeepSeek 官方产品**，也不代表 DSH 官方立场。
- 上游目录与能力扫描数据来自 awesome-dsh-plugin 社区；具体条目的准确性以原仓库为准。
- 截图中的插件描述和数据取自当前快照，仅用于展示界面。
- 许可证：[MIT](LICENSE)。

如果这个项目帮你少踩了一个坑，欢迎 Star；也欢迎把你觉得应该被“先体检”的插件提进 `data/curated.json`。
