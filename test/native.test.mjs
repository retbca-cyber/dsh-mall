import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { installSpecForPlugin, loadMarket } from '../lib/market.mjs';
import hostPlugin from '../lib/index.js';
import { startServer } from '../server.mjs';

let mounted;
before(async () => {
  mounted = await startServer({ port: 0, host: '127.0.0.1', basePath: '/dsh-mall' });
});
after(async () => { if (mounted) await mounted.close(); });

test('install specs accept only one safe DSH install target', () => {
  assert.equal(installSpecForPlugin({ npm: '@scope/pkg', version: '1.2.3' }), '@scope/pkg@1.2.3');
  assert.equal(installSpecForPlugin({ npm: 'plain', version: null }), 'plain');
  assert.equal(installSpecForPlugin({ tarball: 'https://example.com/a-1.0.0.tgz' }), 'https://example.com/a-1.0.0.tgz');
  assert.equal(installSpecForPlugin({ install: 'dsh plugin --profile web add github:owner/repo' }), 'github:owner/repo');
  assert.equal(installSpecForPlugin({ install: 'dsh plugin --profile web add @scope/name@2.0.0' }), '@scope/name@2.0.0');
  assert.equal(installSpecForPlugin({ install: 'dsh plugin --profile web add plain-package' }), 'plain-package');
  assert.equal(installSpecForPlugin({ install: 'dsh plugin --profile web add https://example.com/pkg.tgz' }), 'https://example.com/pkg.tgz');
  assert.equal(installSpecForPlugin({ install: 'dsh plugin --profile web add -w "https://example.com/pkg.tgz"' }), null);
  assert.equal(installSpecForPlugin({ install: 'dsh plugin --profile web add foo; rm -rf /' }), null);
  assert.equal(installSpecForPlugin({ install: 'dsh plugin --profile web add foo bar' }), null);
  assert.equal(installSpecForPlugin({ install: 'dsh plugin --profile web add http://example.com/pkg.tgz' }), null);
  assert.equal(installSpecForPlugin({}), null);
});

test('preflight carries native install metadata without changing the command', () => {
  const market = loadMarket();
  const plan = market.preflight('retbca-cyber/dsh-auto-recovery', { profile: 'desktop' });
  assert.equal(plan.profile, 'desktop');
  assert.equal(plan.nativeInstall, true);
  assert.match(plan.spec, /^https:\/\/github\.com\/retbca-cyber\/dsh-auto-recovery\/releases\/download\/v0\.1\.9\/.+\.tgz$/);
  assert.equal(plan.spec, plan.installSpec);
  assert.match(plan.command, /^dsh plugin --profile desktop add /);
  assert.ok(plan.title.length > 0);
});

test('plugin host is served under the DSH mount prefix with same-origin framing', async () => {
  const root = await fetch(mounted.url + '/dsh-mall', { redirect: 'manual' });
  assert.equal(root.status, 302);
  assert.equal(root.headers.get('location'), '/dsh-mall/');

  const page = await fetch(mounted.url + '/dsh-mall/');
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.match(page.headers.get('content-security-policy') || '', /frame-ancestors 'self'/);
  const html = await page.text();
  assert.match(html, /DSH插件市场/);
  assert.match(html, /href="styles\.css"/);
  assert.match(html, /src="app\.js"/);

  const health = await fetch(mounted.url + '/dsh-mall/api/health').then((res) => res.json());
  assert.equal(health.ok, true);
  assert.equal(health.service, 'dsh-mall');
  assert.equal(health.version, '0.3.7');

  const plan = await fetch(mounted.url + '/dsh-mall/api/preflight?id=' + encodeURIComponent('dsh-market/dsh-market'));
  assert.equal(plan.status, 200);
  const body = await plan.json();
  assert.equal(body.nativeInstall, true);
  assert.match(body.spec, /^dshmarket@\d+\.\d+\.\d+/);
  assert.ok(body.title.length > 0);
});

test('unprefixed routes are not exposed by the mounted app', async () => {
  const html = await fetch(mounted.url + '/');
  assert.equal(html.status, 404);
  const api = await fetch(mounted.url + '/api/health');
  assert.equal(api.status, 404);
});

test('host plugin registers an owner-only /dsh-mall prefix route', async () => {
  let route;
  const disposers = [];
  const scoped = {
    effect(fn) { disposers.push(fn()); },
    webServer: {
      register(options) {
        route = options;
        return () => {};
      }
    }
  };
  const previousRefresh = process.env.DSH_MALL_REFRESH;
  process.env.DSH_MALL_REFRESH = '0';
  try {
    hostPlugin.apply({
      inject(services, callback) {
        assert.deepEqual(services, ['webServer']);
        callback(scoped);
      }
    });
  } finally {
    if (previousRefresh === undefined) delete process.env.DSH_MALL_REFRESH;
    else process.env.DSH_MALL_REFRESH = previousRefresh;
  }
  assert.equal(route.kind, 'prefix');
  assert.equal(route.path, '/dsh-mall');
  assert.equal(route.auth, 'required');
  assert.equal(typeof route.handler, 'function');

  function makeResponse() {
    const state = { status: 0, headers: {}, body: '' };
    return {
      state,
      headersSent: false,
      setHeader(key, value) { state.headers[key.toLowerCase()] = value; },
      writeHead(status, headers) { state.status = status; for (const [k, v] of Object.entries(headers || {})) state.headers[k.toLowerCase()] = v; },
      end(chunk) { if (chunk) state.body += String(chunk); }
    };
  }

  const denied = makeResponse();
  await route.handler({ url: '/dsh-mall/api/health', method: 'GET' }, denied, { principal: { kind: 'guest' } });
  assert.equal(denied.state.status, 403);

  const allowed = makeResponse();
  await route.handler({ url: '/dsh-mall/api/health', method: 'GET' }, allowed, { principal: { kind: 'owner' } });
  assert.equal(allowed.state.status, 200);
  assert.equal(JSON.parse(allowed.state.body).service, 'dsh-mall');
  assert.equal(JSON.parse(allowed.state.body).version, '0.3.7');
  for (const dispose of disposers) dispose();
});

test('native client opens from the left sidebar as a real React panel, not an iframe', () => {
  const source = fs.readFileSync(new URL('../client/client.js', import.meta.url), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

  assert.match(source, /inject:\s*\['slots',\s*'remote',\s*'remote:pluginManager'\]/);
  assert.match(source, /name:\s*'main'/);
  assert.match(source, /name:\s*'sidebar\.panellist'/);
  assert.match(source, /label:\s*\(\)\s*=>\s*'DSH插件市场'/);
  assert.match(source, /remote\.installBundle\(/);
  assert.match(source, /remote\.updateBundle\(/);
  assert.match(source, /installedInfo\?\.update === 'registry'/);
  assert.match(source, /isNewerVersion\(p\.version, installedVersion\)/);
  assert.match(source, /const STATUS_POLL_MS = 5 \* 60 \* 1000/);
  assert.match(source, /setInterval\(\(\) => check\(false\), STATUS_POLL_MS\)/);
  assert.doesNotMatch(source, /setInterval\(check, 30000\)/);
  assert.match(source, /const PAGE_SIZE = 60/);
  assert.match(source, /limit: String\(PAGE_SIZE\)/);
  assert.match(source, /grid-auto-rows:max-content/);
  assert.match(source, /width:100%;max-width:100%;flex:1 1 auto;min-width:0/);
  assert.match(source, /if \(installing\.status === 'installing'\)/);
  assert.match(source, /disabled: !installable \|\| \(hasInstalled && !updateAvailable\) \|\| installing\.status === 'installing'/);
  assert.match(source, /className: 'dm-card-hit'/);
  assert.match(source, /dm-card\$\{selectedId === p\.id \? ' selected' : ''\}/);
  assert.match(source, /const \[detailOpen, setDetailOpen\] = useState/);
  assert.match(source, /dm-main\$\{detailOpen \? ' has-detail' : ''\}/);
  assert.match(source, /className: 'dm-detail-pane'/);
  assert.match(source, /className: 'dm-panel-scrim'/);
  assert.match(source, /dm-view-toggle/);
  assert.match(source, /onClick: \(\) => \{ setSelectedId\(p\.id\); setDetailOpen\(true\) \}/);
  assert.match(source, /items\[0\]\?\.id \?\? null/);
  assert.doesNotMatch(source, /dm-modal-backdrop|aria-modal/);
  assert.doesNotMatch(source, /installedVersion !== p\.version/);
  assert.doesNotMatch(source, /createElement\(['"]iframe['"]|h\(['"]iframe['"]|<iframe/i);
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-plugin-manager'));
});
