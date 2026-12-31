import test from 'node:test';
import assert from 'node:assert/strict';
import { loadMarket } from '../lib/market.mjs';

const market = loadMarket();

test('catalog contains the full snapshot plus curated plugin', () => {
  const stats = market.stats();
  assert.ok(stats.total >= 17666, `expected >= 17666, got ${stats.total}`);
  assert.ok(stats.npm >= 9256, `expected >= 9256 npm plugins, got ${stats.npm}`);
  assert.ok(stats.scanned >= 3710, `expected >= 3710 scanned plugins, got ${stats.scanned}`);
  assert.ok(stats.notices > 0);
  assert.equal(stats.categories, 23);
});

test('curated dsh-auto-recovery is searchable and has a preflight plan', () => {
  const plugin = market.getPlugin('retbca-cyber/dsh-auto-recovery');
  assert.ok(plugin);
  assert.equal(plugin.version, '0.1.9');
  assert.equal(plugin.safety.source, 'author');
  assert.equal(plugin.featured, true);
  const result = market.search({ q: 'dsh-auto-recovery', limit: 5 });
  assert.ok(result.items.some((p) => p.id === 'retbca-cyber/dsh-auto-recovery'));
  const plan = market.preflight('retbca-cyber/dsh-auto-recovery');
  assert.equal(plan.installable, true);
  assert.match(plan.command, /^dsh plugin --profile web add /);
  assert.ok(plan.checks.some((c) => c.id === 'compatibility' && String(c.detail).includes('>=0.2.3-alpha.1')));
});

test('Chinese natural-language search finds memory and browser plugins', () => {
  const memory = market.search({ q: '记忆', limit: 10 });
  assert.ok(memory.total > 0);
  assert.ok(memory.items.some((p) => p.categories.includes('memory') || /memory|记忆/i.test(p.description.zh + p.description.en)));
  const browser = market.search({ q: '浏览器', limit: 10 });
  assert.ok(browser.total > 0);
  assert.ok(browser.items.some((p) => p.categories.includes('browser') || /browser|浏览器/i.test(p.description.zh + p.description.en)));
});

test('safety filters only return matching scan levels', () => {
  const notice = market.search({ safety: 'notice', limit: 20 });
  assert.ok(notice.total > 0);
  assert.ok(notice.items.every((p) => ['notice', 'high'].includes(p.safety.level)));
  const clean = market.search({ safety: 'clean', limit: 20 });
  assert.ok(clean.total > 0);
  assert.ok(clean.items.every((p) => p.safety.scanned && p.safety.level === 'clean'));
});

test('preflight surfaces red-line notices for risky plugins', () => {
  const risky = market.plugins.find((p) => p.safety.level === 'high');
  assert.ok(risky, 'expected at least one high-risk scan in snapshot');
  const plan = market.preflight(risky.id);
  assert.ok(plan);
  const safetyCheck = plan.checks.find((c) => c.id === 'safety');
  assert.equal(safetyCheck.ok, false);
  assert.ok(plan.safety.redlineLabels.length > 0);
});

test('collections are generated and unique enough to browse', () => {
  const collections = market.collections();
  assert.ok(collections.length >= 4);
  assert.equal(collections[0].id, 'editor');
  assert.ok(collections[0].items.length > 0);
  assert.equal(collections[0].items[0].id, 'retbca-cyber/dsh-auto-recovery');
  const ids = new Set(collections.flatMap((c) => c.items.map((p) => p.id)));
  assert.ok(ids.size >= 8);
});

test('unknown plugins resolve to null, not an exception', () => {
  assert.equal(market.getPlugin('does-not-exist/definitely-missing'), null);
  assert.equal(market.preflight('does-not-exist/definitely-missing'), null);
  assert.equal(market.detail('does-not-exist/definitely-missing'), null);
});
