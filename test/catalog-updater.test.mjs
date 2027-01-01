import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CatalogUpdater } from '../lib/catalog-updater.mjs';
import { buildCatalogFromSource } from '../lib/catalog-source.mjs';

function upstream(version, updated = '2027-01-01') {
  return {
    name: 'awesome-dsh-plugin',
    url: 'https://awesome-dsh-plugin.com',
    updated,
    categories: { tools: { zh: '工具', en: 'Tools' } },
    plugins: [{
      id: 'acme/demo', name: 'demo', title: 'Demo 工具', owner: 'acme', url: 'https://github.com/acme/demo',
      npm: 'demo', version, stars: 1, downloads: 2, added: '2027-01-01', category: 'tools',
      description: { zh: '一个测试插件', en: 'A test plugin' },
      install: `dsh plugin --profile web add demo@${version}`
    }]
  };
}

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-mall-updater-'));
  const curatedPath = path.join(root, 'curated.json');
  fs.writeFileSync(curatedPath, JSON.stringify({ plugins: [], picks: [] }), 'utf8');
  const bundledPath = path.join(root, 'bundled.json');
  fs.writeFileSync(bundledPath, JSON.stringify(buildCatalogFromSource(upstream('0.1.0'), { curated: { plugins: [], picks: [] }, marketVersion: '0.3.4' })), 'utf8');
  return { root, curatedPath, bundledPath, cacheDir: path.join(root, 'cache') };
}

function makeUpdater(f, fetchImpl, extra = {}) {
  return new CatalogUpdater({
    bundledPath: f.bundledPath,
    cacheDir: f.cacheDir,
    curatedPath: f.curatedPath,
    sourceUrl: 'https://example.test/plugins.json',
    fetchImpl,
    enabled: false,
    minPlugins: 1,
    marketVersion: '0.3.4',
    logger: {},
    ...extra
  });
}

test('catalog updater swaps in newer upstream data, uses conditional requests, and keeps the last good copy on failure', async () => {
  const f = fixture();
  const calls = [];
  let mode = 'v2';
  const fakeFetch = async (url, options) => {
    calls.push({ url, headers: { ...options.headers } });
    if (mode === 'offline') throw new Error('network down');
    if (mode === 'v304') {
      assert.equal(options.headers['If-None-Match'], '"v2"');
      return new Response(null, { status: 304, headers: { etag: '"v2"' } });
    }
    const version = mode === 'v3' ? '0.3.0' : '0.2.0';
    const tag = mode === 'v3' ? '"v3"' : '"v2"';
    return new Response(JSON.stringify(upstream(version)), {
      status: 200, headers: { 'content-type': 'application/json', etag: tag }
    });
  };
  const updater = makeUpdater(f, fakeFetch);
  assert.equal(updater.market.getPlugin('acme/demo').version, '0.1.0');
  assert.deepEqual(updater.market.getPlugin('acme/demo').categories, ['tools']);
  assert.equal(updater.market.categories().length, 1);

  const first = await updater.refresh(false);
  assert.equal(first.ok, true);
  assert.equal(first.changed, true);
  assert.equal(updater.market.getPlugin('acme/demo').version, '0.2.0');
  assert.equal(updater.state.etag, '"v2"');
  assert.equal(fs.existsSync(updater.cachePath), true);
  const cached = JSON.parse(fs.readFileSync(updater.cachePath, 'utf8'));
  assert.equal(cached.plugins[0].version, '0.2.0');

  mode = 'v304';
  const second = await updater.refresh(false);
  assert.equal(second.ok, true);
  assert.equal(second.notModified, true);
  assert.equal(second.changed, false);
  assert.match(second.status.lastSuccessAt, /^\d{4}-\d{2}-\d{2}T/);

  mode = 'offline';
  const failed = await updater.refresh(false);
  assert.equal(failed.ok, false);
  assert.equal(failed.code, 'REFRESH_FAILED');
  assert.equal(updater.status().error, 'network down');
  assert.equal(updater.market.getPlugin('acme/demo').version, '0.2.0');

  mode = 'v3';
  const forced = await updater.refresh(true);
  assert.equal(forced.ok, true);
  assert.equal(forced.changed, true);
  const lastCall = calls[calls.length - 1];
  assert.equal(lastCall.headers['If-None-Match'], undefined);
  assert.equal(updater.market.getPlugin('acme/demo').version, '0.3.0');
  assert.equal(updater.status().error, null);
});

test('catalog updater timer performs a background check and stops cleanly', async () => {
  const f = fixture();
  let count = 0;
  const fakeFetch = async () => {
    count += 1;
    return new Response(null, { status: 304, headers: { etag: '"same"' } });
  };
  const updater = makeUpdater(f, fakeFetch, { enabled: true, initialDelayMs: 5, intervalMs: 60000 });
  updater.start();
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.ok(count >= 1, 'expected the background timer to check upstream');
  assert.equal(updater.status().enabled, true);
  updater.stop();
  const stoppedAt = count;
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(count, stoppedAt);
});
