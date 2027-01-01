import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CATALOG_PATH, installSpecForPlugin, MARKET_ROOT } from './lib/market.mjs';
import { CatalogUpdater } from './lib/catalog-updater.mjs';
import { buildMarketIndex } from './lib/index-builder.mjs';

const PUBLIC_DIR = path.join(MARKET_ROOT, 'public');
const pkg = JSON.parse(fs.readFileSync(path.join(MARKET_ROOT, 'package.json'), 'utf8'));
export const DEFAULT_PORT = 8787;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function sendFile(res, filePath, contentType) {
  const body = fs.readFileSync(filePath);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': body.length,
    'Cache-Control': 'no-cache'
  });
  res.end(body);
}

async function readBody(req, limit = 64 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error('请求体过大'), { status: 413 });
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('请求体不是合法 JSON'), { status: 400 });
  }
}

function runDshInstall(spec, profile) {
  const cli = process.env.DSH_CLI || 'dsh';
  const args = ['plugin', '--profile', profile, 'add', spec];
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cli, args, { windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      resolve({ ok: false, code: 'SPAWN_FAILED', exitCode: null, stdout: '', stderr: String(error.message || error), command: `${cli} ${args.join(' ')}` });
      return;
    }
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      try { child.kill(); } catch { /* ignore */ }
      finish({ ok: false, code: 'INSTALL_TIMEOUT', exitCode: null, stdout: stdout.slice(-200000), stderr: stderr.slice(-200000), command: `${cli} ${args.join(' ')}` });
    }, 5 * 60 * 1000);
    child.stdout.on('data', (d) => { stdout += d.toString(); if (stdout.length > 200000) stdout = stdout.slice(-200000); });
    child.stderr.on('data', (d) => { stderr += d.toString(); if (stderr.length > 200000) stderr = stderr.slice(-200000); });
    child.on('error', (error) => finish({ ok: false, code: 'SPAWN_FAILED', exitCode: null, stdout, stderr: String(error.message || error), command: `${cli} ${args.join(' ')}` }));
    child.on('close', (code) => finish({ ok: code === 0, code: code === 0 ? 'OK' : 'INSTALL_FAILED', exitCode: code, stdout, stderr, command: `${cli} ${args.join(' ')}` }));
  });
}

export function createApp({
  catalogPath = process.env.DSH_PLUGIN_CENTER_CATALOG || null,
  distIndexPath = path.join(MARKET_ROOT, 'dist', 'index.json'),
  basePath = '',
  refreshOptions = {}
} = {}) {
  const updater = new CatalogUpdater({
    catalogPath,
    marketVersion: pkg.version,
    ...refreshOptions
  });
  const currentMarket = () => updater.market;
  let indexCache = { version: null, body: null };
  const mountBase = basePath ? `/${String(basePath).replace(/^\/+|\/+$/g, '')}` : '';
  const embeddable = Boolean(mountBase);

  async function handle(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', embeddable ? 'SAMEORIGIN' : 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', `default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; base-uri 'self'; frame-ancestors ${embeddable ? "'self'" : "'none'"}`);
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const rawPathname = decodeURIComponent(url.pathname);
    let pathname = rawPathname;
    if (mountBase) {
      if (rawPathname === mountBase) {
        res.writeHead(302, { Location: `${mountBase}/${url.search}`, 'Cache-Control': 'no-store' });
        res.end();
        return;
      }
      if (!rawPathname.startsWith(`${mountBase}/`)) {
        return sendJson(res, 404, { error: 'NOT_FOUND' });
      }
      pathname = rawPathname.slice(mountBase.length) || '/';
    }
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true, service: 'dsh-mall', version: pkg.version,
        catalogUpdated: updater.status().sourceUpdated, time: new Date().toISOString()
      });
    }
    if (req.method === 'GET' && pathname === '/api/refresh') {
      return sendJson(res, 200, updater.status());
    }
    if (req.method === 'POST' && pathname === '/api/refresh') {
      const result = await updater.refresh(true);
      return sendJson(res, result.ok ? 200 : 502, result);
    }
    if (req.method === 'GET' && pathname === '/api/stats') {
      return sendJson(res, 200, { ...currentMarket().stats(), refresh: updater.status() });
    }
    if (req.method === 'GET' && pathname === '/api/categories') return sendJson(res, 200, { categories: currentMarket().categories() });
    if (req.method === 'GET' && pathname === '/api/collections') return sendJson(res, 200, { collections: currentMarket().collections() });
    if (req.method === 'GET' && pathname === '/api/plugins') {
      const page = Number(url.searchParams.get('page') || 1);
      const limit = Number(url.searchParams.get('limit') || 24);
      const query = Object.fromEntries(['q', 'category', 'safety', 'sort'].map((k) => [k, url.searchParams.get(k) || '']));
      return sendJson(res, 200, currentMarket().search({ ...query, page, limit }));
    }
    if (req.method === 'GET' && pathname === '/api/preflight') {
      const id = url.searchParams.get('id') || '';
      const plan = currentMarket().preflight(id, { profile: url.searchParams.get('profile') || 'web' });
      return plan ? sendJson(res, 200, plan) : sendJson(res, 404, { error: 'PLUGIN_NOT_FOUND', message: '没有找到这个插件' });
    }
    if (req.method === 'GET' && pathname.startsWith('/api/plugins/')) {
      const rest = pathname.slice('/api/plugins/'.length);
      const slash = rest.lastIndexOf('/');
      const hasAction = slash > 0 && rest.slice(slash + 1) === 'preflight';
      const id = hasAction ? rest.slice(0, slash) : rest;
      const p = currentMarket().getPlugin(id);
      if (!p) return sendJson(res, 404, { error: 'PLUGIN_NOT_FOUND', message: '没有找到这个插件' });
      if (hasAction) {
        const plan = currentMarket().preflight(p.id, { profile: url.searchParams.get('profile') || 'web' });
        return sendJson(res, 200, plan);
      }
      return sendJson(res, 200, currentMarket().detail(p.id, { profile: url.searchParams.get('profile') || 'web' }));
    }
    if (req.method === 'GET' && pathname === '/api/index.json') {
      const version = updater.status().dataVersion;
      if (indexCache.version !== version) {
        try {
          const built = buildMarketIndex(currentMarket());
          indexCache = { version, body: JSON.stringify(built.index) };
        } catch (error) {
          console.warn('[dsh-mall] could not build live official index:', error?.message || error);
          indexCache = { version, body: null };
        }
      }
      if (indexCache.body) {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(indexCache.body),
          'Cache-Control': 'no-store'
        });
        res.end(indexCache.body);
        return;
      }
      if (!fs.existsSync(distIndexPath)) return sendJson(res, 404, { error: 'INDEX_NOT_BUILT', message: '请先运行 npm run build:index' });
      return sendFile(res, distIndexPath, 'application/json; charset=utf-8');
    }
    if (req.method === 'POST' && pathname === '/api/install') {
      if (process.env.DSH_PLUGIN_CENTER_ALLOW_INSTALL !== '1') {
        return sendJson(res, 403, {
          ok: false, code: 'INSTALL_DISABLED',
          message: '为避免误装，网页直装默认关闭。请复制预检页里的命令手动执行；确需启用时设置 DSH_PLUGIN_CENTER_ALLOW_INSTALL=1 后重启服务。'
        });
      }
      const body = await readBody(req);
      const id = String(body.id || '');
      const profile = String(body.profile || 'web');
      const p = currentMarket().getPlugin(id);
      if (!p) return sendJson(res, 404, { ok: false, code: 'PLUGIN_NOT_FOUND', message: '没有找到这个插件' });
      if (!/^[A-Za-z0-9._-]+$/.test(profile)) return sendJson(res, 400, { ok: false, code: 'BAD_PROFILE', message: 'profile 名称不合法' });
      const spec = installSpecForPlugin(p);
      if (!spec) return sendJson(res, 400, { ok: false, code: 'UNSUPPORTED_INSTALL', message: '这个插件只有目录来源，不能由本服务直接安装；请打开仓库查看作者说明。' });
      const result = await runDshInstall(spec, profile);
      return sendJson(res, result.ok ? 200 : 500, result);
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      const staticName = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
      const allowed = new Set(['index.html', 'styles.css', 'app.js', 'favicon.svg']);
      if (allowed.has(staticName)) {
        const filePath = path.join(PUBLIC_DIR, staticName);
        if (fs.existsSync(filePath)) {
          if (req.method === 'HEAD') {
            const size = fs.statSync(filePath).size;
            res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream', 'Content-Length': size });
            res.end();
          } else sendFile(res, filePath, MIME[path.extname(filePath)] || 'application/octet-stream');
          return;
        }
      }
    }
    if (pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'API_NOT_FOUND' });
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 · 这里没有插件，只有一条死路。');
  }

  const handler = async (req, res) => {
    try {
      await handle(req, res);
    } catch (error) {
      if (res.headersSent) { res.end(); return; }
      const status = Number(error?.status) || 500;
      console.error('[dsh-mall]', error?.stack || error);
      sendJson(res, status, { error: 'INTERNAL_ERROR', message: status === 500 ? '服务内部错误，请查看终端日志。' : String(error.message || error) });
    }
  };
  handler.updater = updater;
  handler.startRefresh = () => updater.start();
  handler.stopRefresh = () => updater.stop();
  handler.refreshNow = (force = true) => updater.refresh(force);
  handler.getRefreshStatus = () => updater.status();
  handler.getMarket = () => currentMarket();
  handler.catalogPath = updater.cachePath;
  return handler;
}

export function startServer({ port = Number(process.env.PORT || DEFAULT_PORT), host = process.env.HOST || '127.0.0.1', catalogPath, distIndexPath, basePath = '', refreshOptions = {} } = {}) {
  return new Promise((resolve, reject) => {
    const handler = createApp({ catalogPath, distIndexPath, basePath, refreshOptions });
    const server = http.createServer(handler);
    server.once('error', (error) => {
      handler.stopRefresh();
      reject(error);
    });
    server.listen(port, host, () => {
      handler.startRefresh();
      const address = server.address();
      const shownHost = host === '0.0.0.0' ? '127.0.0.1' : host;
      resolve({
        server, handler, catalogPath: catalogPath || handler.catalogPath || DEFAULT_CATALOG_PATH,
        url: `http://${shownHost}:${address.port}`,
        close: () => new Promise((done) => {
          handler.stopRefresh();
          server.close(() => done());
        })
      });
    });
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const options = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port') {
      const port = Number(argv[++i]);
      if (!Number.isInteger(port) || port < 0 || port > 65535) {
        console.error('端口必须是 0–65535 的整数，例如 --port 9000');
        process.exit(2);
      }
      options.port = port;
    } else if (argv[i] === '--host') {
      const host = argv[++i];
      if (!host) { console.error('--host 需要一个值，例如 --host 127.0.0.1'); process.exit(2); }
      options.host = host;
    }
  }
  const { url } = await startServer(options);
  console.log(`DSH插件市场已启动：${url}`);
  console.log('按 Ctrl+C 停止。');
}
