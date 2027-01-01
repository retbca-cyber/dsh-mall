# DSH 集市

> 找插件，不绕弯。装之前，先体检。

[![CI](https://github.com/retbca-cyber/dsh-mall/actions/workflows/ci.yml/badge.svg)](https://github.com/retbca-cyber/dsh-mall/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D22-5fa04e)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Community](https://img.shields.io/badge/community-open%20source-14b8a6)](#声明)

**简体中文** | [English](README.en.md)

DSH 集市是一个**能直接装进 DSH 的原生插件市场**，同时也保留独立网页版。它把“插件多”变成“知道怎么选”：每张卡片先告诉你来源、能做什么、有没有红线提示；装进 DSH 后，点一下“一键安装”就交给 DSH 官方安装流程，不用再复制命令。

> 免费、开源、社区项目，不是 DeepSeek 官方产品。浏览、搜索、预检都在本机完成，**不调用模型，不花 Token**。

![DSH 集市首页](docs/preview-home.png)

## 在 DSH 里直接用（推荐）

DSH 集市本身就是一个 DSH 原生插件。安装后，DSH 的**插件页**会出现「DSH 集市」标签，**设置页**也有一个入口；打开后和独立网页版是同一套界面，但卡片上的“一键安装”是真的：

- 点击“一键安装”后，页面只把一个**经过安全校验的单一安装规格**交给 DSH 官方的 `ownerProps.install`；
- 进度、结果、取消、构建脚本批准和兼容性检查都走 DSH 自己的插件管理器；
- 集市不执行任意 shell，也不会绕过 DSH 的安装校验；
- 不支持一键安装的条目仍保留“复制安装命令”/“复制命令”的退路。

### 安装到 DSH

环境要求：**DSH 0.4.0-rc.2 或更新版本**，以及 **Node.js 22+**。

1. 从 [最新 Release](https://github.com/retbca-cyber/dsh-mall/releases/latest) 下载 `dsh-mall-<版本>.tgz`。
2. 在 DSH 的插件管理器里添加这个本地包/安装地址；或者在终端执行：

```bash
dsh plugin --profile desktop add https://github.com/retbca-cyber/dsh-mall/releases/download/v0.3.0/dsh-mall-0.3.0.tgz
```

3. 重启 DSH，或等待 HMR 重新组合。打开**插件**页，在“我的”右边就能看到「DSH 集市」；在**设置**页也可以打开同一个集市。

从源码开发时可以直接链接本机目录（HMR 会重新加载宿主和客户端）：

```bash
dsh plugin --profile desktop add link:<本机 dsh-mall 目录>
```

> 本机已实测：在 DSH 0.4.0-rc.2 的插件页出现「DSH 集市」标签，页面统计、搜索、详情和“一键安装”均可用；一键安装会直接启动 DSH 官方安装窗口并显示 `插件名@版本` 与进度。

### 两个入口共用同一份数据

原生插件通过 DSH 自己的 WebServer 挂载在 `/dsh-mall/`，只允许本机 owner 访问；它和独立网页服务读取同一份 `data/catalog.json`、使用同一套 API 和界面。独立网页版仍适合不装插件、想用浏览器打开或给其它工具提供索引源的场景。

## 一眼看懂

- **18,431 个插件**：合并社区目录快照与人工精选，当前快照日期 `2026-12-30`。
- **9,584 个 npm 可直接装**：其余条目也能看详情和安装预检；支持一键安装的会直接调用 DSH 安装器，其余可复制命令手动装。
- **16,699 个带能力扫描记录**：把“读写文件、联网、执行命令、调用模型”等能力翻译成人话；没有扫描记录的，会诚实显示“未扫描”。
- **23 个场景分类** + 编辑精选 + 自动合集：不用翻一万条也能先找到值得看的。
- **官方索引格式兼容**：`dist/index.json` 是可选的附加产物，当前 9,585 个版本，并通过本机 DSH 的 `parseMarketIndex` 校验。
- **零运行时依赖**：一个静态前端 + 一个 Node HTTP 服务，不需要装数据库，也不需要构建。

## 界面

首页是浏览与决策，详情抽屉是“安装前体检”。

| 首页：搜索、合集、场景筛选 | 详情：来源、能力、预检、安装命令 |
| --- | --- |
| ![首页](docs/preview-home.png) | ![详情](docs/preview-detail.png) |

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

| 传统列表 | DSH 集市 |
| --- | --- |
| 只展示名称、下载量、描述 | 先展示来源、版本、能力、风险提示，再给安装动作 |
| 搜不到就翻页，或者凭感觉 | 同义词扩展 + 场景分类 + 安全等级筛选 + 排序 |
| “装它”一个黑盒按钮 | 先看来源/能力/红线预检；在 DSH 内把校验后的单一规格交给官方安装器，独立网页默认不开放远程安装 |
| 能力标签散落在角落 | 能力/红线翻译成用户能看懂的话；“未扫描”不冒充“安全” |
| 插件数据锁在站点里 | 同时产出 `dist/index.json`，格式兼容 DSH 官方市场索引，可被其它工具消费 |
| 需要后端数据库/账号 | 完全本地读取静态快照，零运行时依赖，无遥测 |

## 数据是怎么来的

`data/catalog.json` 是基于社区目录快照整理出的精简目录，当前包含：

- 来自 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 的社区快照（18,430 条）；
- 人工维护的 `data/curated.json`（当前 1 条：DSH 对话自动恢复 v0.1.9）。

目录不是实时抓取，而是一次构建、一个清晰标注的快照。快照日期、来源和“能力扫描不是安全认证”的提示都会在页面上明确展示。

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

- `dist/index.json`：官方格式 1 索引，当前 9,585 个插件版本；
- `dist/build-report.json`：构建统计、跳过原因摘要。

**注意**：`publishTimestamp` 由目录里的 `added` 日期估算（当天 00:00 UTC），不是从 npm registry 实时拉取的发布时间；这是为了在完全离线构建时也能产出官方格式索引。页面上显示的下载量和 Star 数来自目录快照，不是实时值。

## 安全与边界

这个项目想降低踩坑概率，但**不声称能替代源码审计或安全认证**：

- `未发现红线`、`有风险提示`、`高风险提示` 来自目录里的能力扫描字段，只是提示，不是保证。
- 编辑精选由作者自述能力，卡片和详情都会标明“作者自述”。
- `未扫描` 就是没有扫描记录，不会假装成安全。
- 安装预检会检查：是否为可安装规格、声明兼容性、目录里的红线提示。**不会真的下载包、扫描源码或执行沙箱审计**。
- DSH 内的一键安装不会绕过 DSH：集市只把单一、安全的安装规格交给 `ownerProps.install`，真正的进度、取消、兼容性校验、构建脚本批准和失败提示都由 DSH 官方插件管理器负责。点击前仍请核对来源与版本。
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
| POST | `/api/install` | 可选安装入口，默认关闭 |

`sort` 支持：`relevance`、`downloads`、`stars`、`updated`、`name`。`safety` 支持：`clean`、`notice`、`high`、`unknown`、`scanned`、`unscanned`。

## 项目结构

```text
dsh-mall/
├── bin/                 # 命令行入口：stats / search / preflight / serve
├── client/
│   └── client.js        # DSH 客户端：注册插件页/设置页标签，嵌入界面并转发安装
├── data/
│   ├── catalog.json     # 精简后的完整目录（运行时读取）
│   ├── curated.json     # 人工精选和自述能力（唯一需要手改的数据）
├── dist/
│   ├── index.json       # 官方格式索引（供 DSH/其它工具消费）
│   └── build-report.json
├── docs/                # 截图和部署/数据说明
├── lib/
│   ├── index.js         # DSH 宿主插件：在 DSH WebServer 上挂载 /dsh-mall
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
npm test          # 22 个测试：市场逻辑、原生插件挂载、HTTP API、官方索引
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
- 想改搜索/筛选/界面：直接改 `lib/market.mjs` 或 `public/`，加测试，跑 `npm run check`。
- 提交前请确认：没有把个人路径、真实 Token、未公开日志带进仓库。

## 声明

- 本项目是社区开源项目，**不是 DeepSeek 官方产品**，也不代表 DSH 官方立场。
- 上游目录与能力扫描数据来自 awesome-dsh-plugin 社区；具体条目的准确性以原仓库为准。
- 截图中的插件描述和数据取自当前快照，仅用于展示界面。
- 许可证：[MIT](LICENSE)。

如果这个项目帮你少踩了一个坑，欢迎 Star；也欢迎把你觉得应该被“先体检”的插件提进 `data/curated.json`。
