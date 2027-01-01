import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalogFromSource, DEFAULT_CURATED_PATH, loadCurated } from '../lib/catalog-source.mjs';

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
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const catalog = buildCatalogFromSource(raw, {
  curated: loadCurated(DEFAULT_CURATED_PATH),
  marketVersion: pkg.version,
  sourceCatalog: path.basename(sourcePath),
  generatedAt: new Date()
});
const out = path.join(ROOT, 'data', 'catalog.json');
fs.writeFileSync(out, JSON.stringify(catalog), 'utf8');
console.log(JSON.stringify({
  output: out,
  plugins: catalog.meta.count,
  curated: catalog.meta.curatedCount,
  categories: Object.keys(catalog.meta.categories).length,
  bytes: fs.statSync(out).size,
  updated: catalog.meta.updated
}, null, 2));
