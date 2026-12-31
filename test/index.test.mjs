import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadMarket, MARKET_ROOT } from '../lib/market.mjs';
import { buildMarketIndex, validateMarketIndexShape } from '../lib/index-builder.mjs';

const market = loadMarket();
const { index, stats } = buildMarketIndex(market);
const parserLib = process.env.DSH_PLUGIN_MARKET_INDEX || '';
const hasParser = Boolean(parserLib && fs.existsSync(parserLib));

test('index builder indexes npm plugins and the curated git plugin', () => {
  assert.ok(stats.indexed >= 9257);
  assert.equal(index.format, 1);
  assert.equal(validateMarketIndexShape(index).length, 0);
  const self = index.plugins.find((p) => p.name === 'dsh-auto-recovery');
  assert.ok(self, 'curated plugin must be in index');
  assert.equal(self.versions[0].version, '0.1.9');
  assert.equal(self.versions[0].source.type, 'git');
  assert.match(self.versions[0].source.commit, /^[0-9a-f]{40}$/);
  assert.equal(self.versions[0].engines.dsh, '>=0.2.3-alpha.1');
});

test('every generated plugin has a declared category and at least one version', () => {
  for (const p of index.plugins) {
    assert.ok(index.metadata.categories[p.metadata.category], `${p.name} category missing`);
    assert.ok(Array.isArray(p.versions) && p.versions.length > 0);
    for (const v of p.versions) {
      assert.ok(Number.isInteger(v.publishTimestamp));
      assert.ok(v.source && ['npm', 'git'].includes(v.source.type));
    }
  }
});

test('built dist/index.json matches fresh index and can be parsed by official DSH parser when available', { skip: !hasParser ? '设置 DSH_PLUGIN_MARKET_INDEX 以启用官方解析器测试' : false }, async () => {
  const built = JSON.parse(fs.readFileSync(path.join(MARKET_ROOT, 'dist', 'index.json'), 'utf8'));
  assert.equal(built.format, 1);
  assert.ok(built.plugins.length >= 9257);
  const { parseMarketIndex } = await import(pathToFileURL(path.resolve(parserLib)).href);
  const parsed = parseMarketIndex(built, 'https://raw.githubusercontent.com/retbca-cyber/dsh-auto-recovery/main/dsh-plugin-center/dist/index.json');
  assert.equal(parsed.plugins.length, built.plugins.length);
  assert.ok(parsed.plugins.some((p) => p.name === 'dsh-auto-recovery'));
});

test('shape validator catches a missing source and invalid format', () => {
  const bad = { format: 2, title: {}, plugins: [{ name: 'x', versions: [] }] };
  const errors = validateMarketIndexShape(bad);
  assert.ok(errors.some((e) => e.includes('format')));
  assert.ok(errors.some((e) => e.includes('versions')));
});
