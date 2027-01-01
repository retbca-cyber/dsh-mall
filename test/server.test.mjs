import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../server.mjs';

let instance;
before(async () => {
  delete process.env.DSH_PLUGIN_CENTER_ALLOW_INSTALL;
  instance = await startServer({ port: 0, host: '127.0.0.1', refreshOptions: { enabled: false } });
});
after(async () => { if (instance) await instance.close(); });

async function json(path, options) {
  const res = await fetch(instance.url + path, options);
  const body = await res.json();
  return { res, body };
}

test('health and stats endpoints respond with market metadata', async () => {
  const health = await json('/api/health');
  assert.equal(health.res.status, 200);
  assert.equal(health.body.ok, true);
  assert.equal(health.body.service, 'dsh-mall');
  const stats = await json('/api/stats');
  assert.equal(stats.res.status, 200);
  assert.ok(stats.body.total >= 17666);
  assert.ok(stats.body.npm >= 9256);
});

test('plugin search and detail expose curated and data-derived plugins', async () => {
  const search = await json('/api/plugins?q=' + encodeURIComponent('记忆') + '&limit=5');
  assert.equal(search.res.status, 200);
  assert.ok(search.body.items.length > 0);
  assert.ok(search.body.items.length <= 5);
  const detail = await json('/api/plugins/' + encodeURIComponent('retbca-cyber/dsh-auto-recovery'));
  assert.equal(detail.res.status, 200);
  assert.equal(detail.body.id, 'retbca-cyber/dsh-auto-recovery');
  assert.match(detail.body.preflight.command, /^dsh plugin --profile web add /);
  assert.equal(detail.body.safety.source, 'author');
});

test('preflight endpoint returns checks and command', async () => {
  const plan = await json('/api/preflight?id=' + encodeURIComponent('retbca-cyber/dsh-auto-recovery') + '&profile=web');
  assert.equal(plan.res.status, 200);
  assert.equal(plan.body.installable, true);
  assert.ok(Array.isArray(plan.body.checks));
  assert.ok(plan.body.checks.some((c) => c.id === 'safety'));
});

test('official index is served as JSON', async () => {
  const res = await fetch(instance.url + '/api/index.json');
  assert.equal(res.status, 200);
  const index = await res.json();
  assert.equal(index.format, 1);
  assert.ok(index.plugins.length >= 9257);
});

test('web shell, assets, and categories are available', async () => {
  const html = await fetch(instance.url + '/');
  assert.equal(html.status, 200);
  assert.match(await html.text(), /DSH插件市场/);
  const css = await fetch(instance.url + '/styles.css');
  assert.equal(css.status, 200);
  assert.match(css.headers.get('content-type') || '', /text\/css/);
  const js = await fetch(instance.url + '/app.js');
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type') || '', /javascript/);
  const cats = await json('/api/categories');
  assert.ok(cats.body.categories.length >= 23);
});

test('web install is disabled by default and unknown routes are 404', async () => {
  const install = await json('/api/install', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'retbca-cyber/dsh-auto-recovery', profile: 'web' })
  });
  assert.equal(install.res.status, 403);
  assert.equal(install.body.code, 'INSTALL_DISABLED');
  const missing = await fetch(instance.url + '/api/nope');
  assert.equal(missing.status, 404);
});
