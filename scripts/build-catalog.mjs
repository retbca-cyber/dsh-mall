import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function arg(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const sourcePath = arg('--source') || process.env.DSH_MARKET_CATALOG;
if (!sourcePath) {
  console.error('缺少 --source <dshmarket-catalog.json>，或设置 DSH_MARKET_CATALOG。');
  process.exit(2);
}
if (!fs.existsSync(sourcePath)) {
  console.error(`找不到目录快照：${sourcePath}`);
  process.exit(2);
}
const raw = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
const data = raw.data || raw;
const sourcePlugins = Array.isArray(data.plugins) ? data.plugins : [];
const categories = { ...(data.categories || {}) };
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

function slim(p) {
  const cats = Array.isArray(p.categories) ? p.categories : Array.isArray(p.category) ? p.category : [];
  return {
    id: String(p.id || `${p.owner || ''}/${p.name || ''}`),
    name: String(p.name || ''),
    title: String(p.title || p.name || ''),
    owner: String(p.owner || ''),
    url: p.url || '',
    page: p.page || p.url || '',
    category: cats.length ? cats[0] : 'tools',
    categories: cats.length ? [...new Set(cats.map(String))] : ['tools'],
    description: p.description && typeof p.description === 'object' ? p.description : { zh: String(p.description || ''), en: String(p.description || '') },
    npm: p.npm || null,
    tarball: p.tarball || null,
    version: p.version === undefined ? null : p.version,
    stars: Number.isFinite(Number(p.stars)) ? Number(p.stars) : 0,
    downloads: Number.isFinite(Number(p.downloads)) ? Number(p.downloads) : 0,
    install: String(p.install || ''),
    added: String(p.added || ''),
    icon: p.icon || null,
    screenshots: Array.isArray(p.screenshots) ? p.screenshots.slice(0, 8) : [],
    capabilities: Array.isArray(p.capabilities) ? p.capabilities : [],
    capabilityRedLines: Array.isArray(p.capabilityRedLines) ? p.capabilityRedLines : [],
    capabilityCheckedAt: p.capabilityCheckedAt || null,
    capabilitySource: p.capabilitySource || (p.capabilityCheckedAt ? 'community' : null),
    featured: Boolean(p.featured),
    labels: Array.isArray(p.labels) ? p.labels : [],
    engines: p.engines && typeof p.engines === 'object' ? p.engines : {},
    indexSource: p.indexSource && typeof p.indexSource === 'object' ? p.indexSource : null
  };
}

const byId = new Map();
for (const p of sourcePlugins) {
  const item = slim(p);
  if (item.id && item.name) byId.set(item.id, item);
}
let curatedCount = 0;
const curatedPath = path.join(ROOT, 'data', 'curated.json');
let curated = { plugins: [], picks: [] };
if (fs.existsSync(curatedPath)) {
  curated = JSON.parse(fs.readFileSync(curatedPath, 'utf8'));
  for (const p of curated.plugins || []) {
    const item = slim(p);
    if (item.id && item.name) {
      byId.set(item.id, item);
      curatedCount++;
      for (const c of item.categories) {
        if (!categories[c]) categories[c] = { zh: c, en: c };
      }
    }
  }
}

const meta = {
  name: 'DSH 插件中心',
  slug: 'dsh-plugin-center',
  marketVersion: pkg.version,
  source: data.source || 'awesome-dsh-plugin',
  url: data.url || 'https://awesome-dsh-plugin.com',
  sourceCatalog: path.basename(sourcePath),
  updated: data.updated || data.modified || '',
  generatedAt: new Date().toISOString(),
  categories,
  curatedCount,
  featured: curated.picks || [],
  count: byId.size
};

const out = path.join(ROOT, 'data', 'catalog.json');
fs.writeFileSync(out, JSON.stringify({ meta, plugins: [...byId.values()] }), 'utf8');
console.log(JSON.stringify({
  output: out,
  plugins: byId.size,
  curated: curatedCount,
  categories: Object.keys(categories).length,
  bytes: fs.statSync(out).size,
  updated: meta.updated
}, null, 2));
