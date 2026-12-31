import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function arg(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const parserPath = arg('--lib') || process.env.DSH_PLUGIN_MARKET_INDEX;
const indexPath = arg('--index') || path.join(ROOT, 'dist', 'index.json');
const indexUrl = arg('--url') || 'https://raw.githubusercontent.com/retbca-cyber/dsh-auto-recovery/main/dsh-plugin-center/dist/index.json';
if (!parserPath) {
  console.error('请用 --lib <@deepseek-ai/dsh-plugin-market-index/lib/index.js> 或 DSH_PLUGIN_MARKET_INDEX 指定官方解析器。');
  process.exit(2);
}
if (!fs.existsSync(parserPath)) { console.error(`找不到解析器：${parserPath}`); process.exit(2); }
if (!fs.existsSync(indexPath)) { console.error(`找不到索引：${indexPath}`); process.exit(2); }
const { parseMarketIndex } = await import(pathToFileURL(path.resolve(parserPath)).href);
const raw = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
try {
  const parsed = parseMarketIndex(raw, indexUrl);
  console.log(JSON.stringify({
    ok: true,
    parser: parserPath,
    format: parsed.format,
    title: parsed.title,
    plugins: parsed.plugins.length,
    sample: parsed.plugins.slice(0, 3).map((p) => ({ name: p.name, versions: p.versions.length, category: p.metadata?.category }))
  }, null, 2));
} catch (error) {
  console.error(`官方解析器拒绝了索引：${error?.message || error}`);
  process.exit(1);
}
