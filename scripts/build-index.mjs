import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadMarket } from '../lib/market.mjs';
import { buildMarketIndex, validateMarketIndexShape } from '../lib/index-builder.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function arg(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const catalogPath = arg('--catalog') || path.join(ROOT, 'data', 'catalog.json');
const outPath = arg('--out') || path.join(ROOT, 'dist', 'index.json');
const reportPath = arg('--report') || path.join(ROOT, 'dist', 'build-report.json');
if (!fs.existsSync(catalogPath)) {
  console.error(`找不到归一化目录：${catalogPath}；请先运行 npm run build:catalog -- --source <snapshot.json>`);
  process.exit(2);
}
const market = loadMarket(catalogPath);
const generatedAt = new Date().toISOString();
const { index, skipped, stats } = buildMarketIndex(market, { generatedAt });
const errors = validateMarketIndexShape(index);
if (errors.length) {
  console.error('索引结构校验失败：');
  for (const e of errors.slice(0, 30)) console.error(`- ${e}`);
  process.exit(1);
}
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(index), 'utf8');
fs.writeFileSync(reportPath, JSON.stringify({ generatedAt, catalog: catalogPath, stats, skipped: skipped.slice(0, 300) }, null, 2), 'utf8');
console.log(JSON.stringify({
  output: outPath,
  bytes: fs.statSync(outPath).size,
  indexed: stats.indexed,
  skipped: stats.skipped,
  categories: Object.keys(index.metadata.categories).length,
  report: reportPath
}, null, 2));
