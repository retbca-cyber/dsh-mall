# DSH Mall

> Find plugins without the guesswork. Inspect before you install.

[![CI](https://github.com/retbca-cyber/dsh-mall/actions/workflows/ci.yml/badge.svg)](https://github.com/retbca-cyber/dsh-mall/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D22-5fa04e)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**English** | [简体中文](README.md)

DSH Mall is a **native DSH plugin marketplace** with a standalone web edition as well. Instead of another long list, each card shows the source, capabilities, red-line notices, and a preflight check. Inside DSH, one click hands a validated install spec to DSH's official installer — no copy-pasting required.

It is a free, open-source community project — **not an official DeepSeek product**. Browsing, search, and preflight run locally without calling a model or spending tokens.

![Homepage](docs/preview-home.png)

## Use it inside DSH (recommended)

DSH Mall is itself a native DSH plugin. After installation, the **Plugins** page gets a “DSH 集市” tab (and the Settings page gets an entry). It renders the same UI as the standalone edition, but the “一键安装” button is real:

- the page sends only **one validated install spec** to DSH's official `ownerProps.install`;
- progress, results, cancellation, build-script approval, and compatibility checks stay inside DSH's plugin manager;
- DSH Mall never runs an arbitrary shell and never bypasses DSH's own checks;
- entries without a one-click spec still offer “copy install command”.

### Install into DSH

Requires **DSH 0.4.0-rc.2 or newer** and **Node.js 22+**.

1. Download `dsh-mall-<version>.tgz` from the [latest Release](https://github.com/retbca-cyber/dsh-mall/releases/latest).
2. Add that local package or URL through DSH's plugin manager, or run:

```bash
dsh plugin --profile desktop add https://github.com/retbca-cyber/dsh-mall/releases/download/v0.3.0/dsh-mall-0.3.0.tgz
```

3. Restart DSH or let HMR recompose. Open **Plugins** and select the “DSH 集市” tab right after **My plugins**; it is also available from **Settings**.

When developing from source, link the checkout directly (HMR reloads host and client):

```bash
dsh plugin --profile desktop add link:<path-to-dsh-mall-checkout>
```

> Verified locally on DSH 0.4.0-rc.2: the Plugins page shows the “DSH 集市” tab, catalog stats/search/details render, and “one-click install” starts DSH's official install window with `package@version` and live progress.

The native plugin is mounted on DSH's own authenticated WebServer at `/dsh-mall/` and is owner-only. It reads the same `data/catalog.json` and uses the same API and UI as the standalone edition. Keep the standalone edition for browser-only use or as an index source for other tools.

## Highlights

- **18,431 plugins** from a community catalog snapshot plus curated entries (snapshot date `2026-12-30`).
- **9,584 npm-installable plugins**; entries without a one-click spec can still be inspected and installed from a copied command.
- **16,699 capability-scanned entries**: file access, network, command execution, model access, and more are translated into plain language. Missing scans are shown as `Unscanned`, never as “safe”.
- **23 scenario categories**, an editor's pick, and automatic collections.
- **Official index format compatible**: `dist/index.json` currently contains 9,585 plugin versions and is validated against DSH's own `parseMarketIndex`.
- **Zero runtime dependencies**: static frontend + one Node HTTP server, no database and no build step.

| Homepage | Detail drawer |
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
- Inside DSH, one-click install does not bypass DSH: DSH Mall only hands one validated spec to `ownerProps.install`. Progress, cancellation, compatibility checks, build-script approval, and failure messages are handled by DSH's official plugin manager. Review source and version before clicking.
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
npm test          # 22 tests: market logic, native host mount, HTTP API, official index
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
