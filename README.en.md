# DSH Plugin Market

> Find plugins without the guesswork. Inspect before you install.

[![CI](https://github.com/retbca-cyber/dsh-mall/actions/workflows/ci.yml/badge.svg)](https://github.com/retbca-cyber/dsh-mall/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D22-5fa04e)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**English** | [简体中文](README.md)

DSH Plugin Market is a **native plugin marketplace that lives in DSH's left sidebar**. It is not a web page stuffed into an iframe: it is a native React tool panel with instant search and a compact list on the left, plugin details and a pre-install check on the right, and an Install button wired directly to DSH's plugin manager. A standalone web edition remains available as an optional extra.

It is a free, open-source community project — **not an official DeepSeek product**. Browsing, search, and preflight run locally without calling a model or spending tokens.

## Use it inside DSH (recommended)

After installation, a **“DSH插件市场” entry appears in DSH's left sidebar**, alongside “Plugins” and “Plugin Market”. One click opens a native panel in the main workspace. It is intentionally a tool, not the standalone landing page: no hero section, no decorative animation, no iframe.

- **Find first**: instant keyword filtering with Chinese synonym expansion, categories, inspection status, and sorting.
- **Check before installing**: the detail pane shows npm/Release provenance, declared compatibility, capability labels, red-line notices, and the DSH version requirement. Browsing and inspection are local and spend no model tokens.
- **Install in one click**: only **one validated install spec** (npm name+version, Release tgz, or `github:owner/repo`) is handed to DSH's own `pluginManager.installBundle`; progress, result, and Cancel appear in the panel.
- **No bypass**: DSH Plugin Market never runs an arbitrary shell. When DSH build approval, compatibility handling, or troubleshooting is required, it says so and offers “Open plugin manager” instead of pretending the install succeeded.
- **Fallbacks remain**: entries without a one-click spec still offer a copyable install command, repository link, and preflight notes.

### Install into DSH

Requires **DSH 0.4.0-rc.2 or newer** and **Node.js 22+**.

1. Download `dsh-mall-<version>.tgz` from the [latest Release](https://github.com/retbca-cyber/dsh-mall/releases/latest).
2. Add that local package or URL through DSH's plugin manager, or run:

```bash
dsh plugin --profile desktop add https://github.com/retbca-cyber/dsh-mall/releases/download/v0.3.2/dsh-mall-0.3.2.tgz
```

3. Restart DSH or let HMR recompose. Click **DSH插件市场** in the **left sidebar**; search and install directly, without going through the Plugins page or Settings first.

When developing from source, link the checkout directly (HMR reloads host and client):

```bash
dsh plugin --profile desktop add link:<path-to-dsh-mall-checkout>
```

> Verified locally on DSH 0.4.0-rc.2: the left sidebar shows a “DSH插件市场” button; the native panel lists 18,431 entries, searching “自动恢复” returns 49 results, and the first detail correctly shows `DSH 对话自动恢复 v0.1.9`, provenance, inspection, and an Install button. Install actions call DSH's `pluginManager` directly, with no iframe or external web server dependency.

### Does it update automatically?

**No background automatic upgrades.**

- **The market plugin itself** is a third-party plugin managed by DSH; DSH does not silently upgrade it to a newer Release.
- **Catalog entries** come from a local snapshot bundled with the package. The panel does not poll npm on a timer; newer versions appear only after the catalog snapshot is refreshed.
- **Installed plugins** are never upgraded without a click. When a plugin is installed from the npm registry and the catalog version is strictly newer, the button becomes “Update to vX”. Clicking it calls DSH's own `pluginManager.updateBundle`; success, failure, cancellation, and restart requirements are reported from DSH. Git, local link, and Release tgz installs stay with the DSH plugin manager.

To check every installed plugin for newer versions, use Refresh / Check again in the official DSH Plugins page, which queries the registry and asks you to confirm updates one by one.

The native panel reads its host routes under `/dsh-mall/api/*`, which are owner-only. Its UI is the React implementation in `client/client.js`; it does not load the `public/` HTML or use an iframe. The standalone web edition remains available for browser-only use or as an index source for other tools. It shares `data/catalog.json` and the HTTP API, but has its own interface and disables remote installation by default.

## Highlights

- **18,431 plugins** from a community catalog snapshot plus curated entries (snapshot date `2026-12-30`).
- **9,584 npm-installable plugins**; entries without a one-click spec can still be inspected and installed from a copied command.
- **16,699 capability-scanned entries**: file access, network, command execution, model access, and more are translated into plain language. Missing scans are shown as `Unscanned`, never as “safe”.
- **23 scenario categories**, an editor's pick, and automatic collections.
- **Official index format compatible**: `dist/index.json` currently contains 9,585 plugin versions and is validated against DSH's own `parseMarketIndex`.
- **Zero runtime dependencies**: one native React client panel, one optional web frontend, and one Node HTTP server; no database and no build step.

The following screenshots belong to the **optional standalone web edition**, not the native sidebar panel:

| Web homepage | Web detail drawer |
| --- | --- |
| ![Homepage](docs/preview-home.png) | ![Detail](docs/preview-detail.png) |

## Standalone web edition (optional)

Requires **Node.js 22+**.

On Windows, download `dsh-mall-<version>-installer.zip` from the [latest Release](https://github.com/retbca-cyber/dsh-mall/releases/latest), unzip it, and double-click `start.cmd`. The launcher finds system Node or DSH's bundled Node and opens the browser automatically.

```bash
git clone https://github.com/retbca-cyber/dsh-mall.git
cd dsh-mall
npm start
# Open http://127.0.0.1:8787
```

If you already cloned the source, you can double-click `start.cmd` on Windows, or run:

```powershell
node server.mjs --port 8787
```

The server binds to `127.0.0.1:8787` by default and is not exposed to your LAN.

## CLI

```bash
node bin/dsh-mall.mjs stats
node bin/dsh-mall.mjs search memory --limit 10
node bin/dsh-mall.mjs search automation --json
node bin/dsh-mall.mjs preflight retbca-cyber/dsh-auto-recovery
```

The `preflight` command reports whether the install spec is supported, declared compatibility, a copy-pasteable command when available, capability labels, and red-line notices.

## Data provenance

`data/catalog.json` is a slim snapshot built from [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) (18,430 entries), plus manual entries in `data/curated.json` (currently `dsh-auto-recovery` v0.1.9).

Rebuild:

```bash
node scripts/build-catalog.mjs --source /path/to/upstream-catalog.json
node scripts/build-index.mjs
node scripts/verify-official-index.mjs --lib /path/to/@deepseek-ai/dsh-plugin-market-index/lib/index.js
```

The `publishTimestamp` field is estimated from the catalog's `added` date (00:00 UTC) so offline builds can still produce an official-format index. Download and star counts are snapshot values, not live metrics.

## Safety and boundaries

- Safety levels (`clean`, `notice`, `high`, `unknown`) are derived from catalog capability fields. They are hints, not a security certification.
- `preflight` checks install-spec support, declared compatibility, and red-line notices. It does **not** download packages, audit source code, or run a sandbox.
- Inside DSH, one-click install does not bypass DSH: DSH Plugin Market hands one validated spec to `pluginManager.installBundle`. Downloading, compatibility checks, and build-script approval remain DSH's responsibility. The panel shows progress, result, and Cancel; when build approval or troubleshooting is needed it directs you to the official plugin page. Review source and version before clicking.
- `POST /api/install` is disabled by default (403). Set `DSH_PLUGIN_CENTER_ALLOW_INSTALL=1` to opt in; even then only npm specs, release tarballs, and GitHub specs are accepted, through a fixed argument array without a shell. It is still not a sandbox.
- The server has no accounts, cloud sync, or telemetry.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/stats` | Counts and snapshot metadata |
| GET | `/api/categories` | Categories with counts |
| GET | `/api/collections` | Editor's pick and collections |
| GET | `/api/plugins?q=&category=&safety=&sort=&page=&limit=` | Search/filter/sort |
| GET | `/api/plugins/:id` | Detail + safety summary + preflight |
| GET | `/api/preflight?id=&profile=` | Preflight plan |
| GET | `/api/index.json` | Official format 1 index |
| POST | `/api/install` | Optional install endpoint (off by default) |

When installed as a native DSH plugin, the same endpoints are mounted under the same-origin `/dsh-mall/` prefix (for example `/dsh-mall/api/stats`) and are owner-only.

## Development

```bash
npm test          # 23 tests: market logic, native host mount, sidebar regression, HTTP API, official index
npm run check     # syntax checks + tests
```

To run the official parser test locally:

```powershell
$env:DSH_PLUGIN_MARKET_INDEX = 'C:\path\to\dsh-plugin-market-index\lib\index.js'
npm test
```

Without the variable, that one test is skipped and the rest still run.

## License

MIT. Community project; not affiliated with DeepSeek. See [README.md](README.md) for the full Chinese documentation, security notes, and data attribution.
