#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadMarket, DEFAULT_CATALOG_PATH } from '../lib/market.mjs';
import { startServer } from '../server.mjs';

const self = fileURLToPath(import.meta.url);
const pkg = JSON.parse(await (await import('node:fs/promises')).readFile(path.join(path.dirname(self), '..', 'package.json'), 'utf8'));
const args = process.argv.slice(2);
const command = args[0] || 'help';
const rest = args.slice(1);

function option(name, fallback = '') {
  const i = rest.indexOf(name);
  return i >= 0 ? (rest[i + 1] ?? fallback) : fallback;
}
function positional() {
  const out = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith('--')) { i++; continue; }
    out.push(rest[i]);
  }
  return out;
}
function has(name) { return rest.includes(name); }
function market() { return loadMarket(process.env.DSH_PLUGIN_CENTER_CATALOG || DEFAULT_CATALOG_PATH); }
function help() {
  console.log([
    'DSH 插件中心 CLI',
    '',
    '用法：dsh-plugin-center <命令> [参数]',
    '',
    '命令：',
    '  serve [--port 8787] [--host 127.0.0.1]   启动本地市场网页',
    '  search <关键词> [--category <分类>] [--safety clean|scanned|notice|unknown]',
    '                  [--sort relevance|downloads|stars|updated|name] [--limit 20] [--json]',
    '  preflight <插件 id / npm 名 / 名称> [--profile web] [--json]',
    '  stats [--json]                           查看目录统计',
    '  version                                  查看版本',
    '',
    '示例：',
    '  dsh-plugin-center serve',
    '  dsh-plugin-center search "记忆" --limit 5',
    '  dsh-plugin-center preflight dsh-auto-recovery',
    '  dsh-plugin-center preflight retbca-cyber/dsh-auto-recovery --json',
    '',
    '环境变量：',
    '  DSH_PLUGIN_CENTER_CATALOG   指定 data/catalog.json',
    '  DSH_PLUGIN_CENTER_ALLOW_INSTALL=1 允许网页 POST /api/install 调用 dsh plugin add（默认关闭）',
    '  DSH_CLI                      指定 dsh 可执行文件名，默认 dsh',
    '',
    '注意：市场只做目录与预检，不会上传遥测，也不会调用模型。'
  ].join('\n'));
}

if (command === 'version' || command === '--version' || command === '-v') {
  console.log(pkg.version);
} else if (command === 'help' || command === '--help' || command === '-h') {
  help();
} else if (command === 'serve') {
  const port = Number(option('--port', process.env.PORT || 8787));
  const host = option('--host', process.env.HOST || '127.0.0.1');
  const instance = await startServer({ port, host });
  console.log(`DSH 插件中心已启动：${instance.url}`);
  console.log('按 Ctrl+C 停止。');
} else if (command === 'stats') {
  const m = market();
  const stats = m.stats();
  if (has('--json')) console.log(JSON.stringify(stats, null, 2));
  else {
    console.log(`DSH 插件中心 · ${stats.total} 个插件 · ${stats.npm} 个 npm 包 · ${stats.scanned} 个已做能力扫描`);
    console.log(`目录快照：${stats.snapshotUpdated || '未知'}（${stats.source || '未知来源'}）`);
  }
} else if (command === 'search') {
  const m = market();
  const q = positional().join(' ');
  const result = m.search({
    q,
    category: option('--category'),
    safety: option('--safety'),
    sort: option('--sort', 'relevance'),
    page: Number(option('--page', 1)),
    limit: Number(option('--limit', 20))
  });
  if (has('--json')) { console.log(JSON.stringify(result, null, 2)); }
  else {
    console.log(`共 ${result.total} 个结果，第 ${result.page}/${result.pages} 页`);
    for (const p of result.items) {
      const safety = p.safety.label.zh;
      console.log(`${p.id}  ${p.version || '-'}  ${p.safety.label.zh}`);
      console.log(`  ${p.description.zh || p.description.en}`);
      console.log(`  npm: ${p.npm || '-'} · ★ ${p.stars} · ↓ ${p.downloads} · ${p.sourceType}`);
    }
  }
} else if (command === 'preflight') {
  const id = positional()[0];
  if (!id) { console.error('请给一个插件 id、npm 名或名称。'); process.exit(2); }
  const m = market();
  const plan = m.preflight(id, { profile: option('--profile', 'web') });
  if (!plan) { console.error(`没有找到插件：${id}`); process.exit(1); }
  if (has('--json')) console.log(JSON.stringify(plan, null, 2));
  else {
    console.log(`插件：${plan.id} @ ${plan.version || '-'}`);
    console.log(`安装命令：${plan.command || '（暂不可安装）'}`);
    console.log('体检结果：');
    for (const c of plan.checks) {
      const mark = c.ok === true ? 'OK ' : c.ok === false ? '!! ' : '?? ';
      console.log(`  [${mark}] ${c.label.zh}：${c.detail}`);
    }
    console.log(`提示：${plan.warning}`);
  }
} else {
  console.error(`未知命令：${command}\n`);
  help();
  process.exit(2);
}
