import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_CATALOG_PATH, Market, loadMarket } from './market.mjs';
import {
  DEFAULT_CURATED_PATH,
  buildCatalogFromSource,
  loadCurated,
  validateUpstreamCatalog,
  writeJsonAtomic
} from './catalog-source.mjs';

export const DEFAULT_SOURCE_URL = 'https://awesome-dsh-plugin.com/plugins.json';
export const DEFAULT_INTERVAL_MS = 60 * 60 * 1000;
export const DEFAULT_INITIAL_DELAY_MS = 1500;
export const DEFAULT_TIMEOUT_MS = 120 * 1000;
export const MAX_SOURCE_BYTES = 128 * 1024 * 1024;

export function defaultCacheDir(env = process.env) {
  if (env.DSH_MALL_CACHE_DIR) return path.resolve(env.DSH_MALL_CACHE_DIR);
  const home = env.DSH_HOME || path.join(os.homedir(), '.dsh');
  return path.join(home, 'dsh-mall');
}

function positiveNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function intervalFromEnv(env = process.env) {
  if (env.DSH_MALL_REFRESH_INTERVAL_MINUTES !== undefined) {
    return positiveNumber(env.DSH_MALL_REFRESH_INTERVAL_MINUTES, 60) * 60 * 1000;
  }
  return DEFAULT_INTERVAL_MS;
}

export function dataVersionOf(market) {
  const hash = crypto.createHash('sha1');
  hash.update(String(market.meta?.updated || ''));
  hash.update('\n');
  for (const p of market.plugins) {
    hash.update(`${p.id}@${p.version || ''}|${p.safety?.level || ''}|${p.capabilityCheckedAt || ''}\n`);
  }
  return hash.digest('hex').slice(0, 16);
}

function iso(now) {
  try { return now().toISOString(); } catch { return new Date().toISOString(); }
}

async function readTextLimited(response, maxBytes) {
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    try { await response.body?.cancel?.(); } catch { /* ignore */ }
    throw new Error(`目录文件过大：${declared} 字节`);
  }
  if (!response.body || typeof response.body.getReader !== 'function') {
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) throw new Error(`目录文件过大：${buffer.byteLength} 字节`);
    return buffer.toString('utf8');
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch { /* ignore */ }
        throw new Error(`目录文件过大：超过 ${maxBytes} 字节`);
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    try { reader.releaseLock(); } catch { /* ignore */ }
  }
  return Buffer.concat(chunks, total).toString('utf8');
}

function shortError(error) {
  const message = error?.name === 'AbortError' || error?.code === 'ABORT_ERR'
    ? '请求超时或已取消'
    : String(error?.message || error || '未知错误');
  return message.replace(/\s+/g, ' ').slice(0, 240);
}

/**
 * Keeps the searchable catalog current without ever touching installed plugins.
 *
 * - loads a user cache when available, otherwise the bundled snapshot;
 * - checks the upstream catalog at startup and on a timer (default: hourly);
 * - uses ETag / Last-Modified so an unchanged catalog costs a 304, not a
 *   repeated full download;
 * - swaps the in-memory Market atomically and persists the last good catalog;
 * - on any network / validation / write error keeps serving the last good data.
 */
export class CatalogUpdater {
  constructor({
    catalogPath = null,
    bundledPath = DEFAULT_CATALOG_PATH,
    cacheDir = null,
    sourceUrl = process.env.DSH_MALL_REFRESH_URL || DEFAULT_SOURCE_URL,
    intervalMs = intervalFromEnv(),
    initialDelayMs = DEFAULT_INITIAL_DELAY_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fetchImpl = globalThis.fetch,
    logger = console,
    enabled = process.env.DSH_MALL_REFRESH !== '0',
    marketVersion = '0.0.0',
    curatedPath = DEFAULT_CURATED_PATH,
    minPlugins = 100,
    now = () => new Date(),
    onChange = null
  } = {}) {
    if (typeof fetchImpl !== 'function') throw new Error('当前运行环境没有可用的 fetch');
    this.fetchImpl = fetchImpl;
    this.logger = logger;
    this.enabled = Boolean(enabled);
    this.sourceUrl = String(sourceUrl);
    this.intervalMs = positiveNumber(intervalMs, DEFAULT_INTERVAL_MS);
    this.initialDelayMs = Math.max(0, Number(initialDelayMs) || 0);
    this.timeoutMs = positiveNumber(timeoutMs, DEFAULT_TIMEOUT_MS);
    this.marketVersion = String(marketVersion);
    this.curatedPath = curatedPath;
    this.minPlugins = positiveNumber(minPlugins, 100);
    this.now = now;
    this.onChange = typeof onChange === 'function' ? onChange : null;
    this.cacheDir = path.resolve(cacheDir || defaultCacheDir());
    this.cachePath = path.join(this.cacheDir, 'catalog.json');
    this.statePath = path.join(this.cacheDir, 'refresh-state.json');
    this.timer = null;
    this.running = false;
    this.inFlight = null;
    this.activeController = null;

    this.state = this.#loadState();
    const previousSourceUrl = this.state.sourceUrl;
    const initial = this.#loadInitialMarket(catalogPath, bundledPath);
    this.market = initial.market;
    this.initialOrigin = initial.origin;
    this.currentSource = initial.origin;
    this.state.enabled = this.enabled;
    this.state.intervalMs = this.intervalMs;
    this.state.sourceUrl = this.sourceUrl;
    this.state.dataVersion = dataVersionOf(this.market);
    this.state.count = this.market.plugins.length;
    this.state.sourceUpdated = this.market.meta.updated || '';
    if (previousSourceUrl && previousSourceUrl !== this.sourceUrl) {
      // Conditional headers belong to the old upstream; never send them to a different mirror.
      this.state.etag = null;
      this.state.lastModified = null;
    }
    if (initial.origin !== 'cache') {
      this.state.etag = null;
      this.state.lastModified = null;
    }
  }

  #loadState() {
    const base = {
      etag: null, lastModified: null, lastCheckedAt: null, lastSuccessAt: null,
      lastAttemptAt: null, lastErrorAt: null, error: null, dataVersion: null,
      count: null, sourceUpdated: null, sourceUrl: null, lastResult: null
    };
    try {
      if (!fs.existsSync(this.statePath)) return base;
      const parsed = JSON.parse(fs.readFileSync(this.statePath, 'utf8'));
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        ...base,
        etag: typeof parsed.etag === 'string' ? parsed.etag : null,
        lastModified: typeof parsed.lastModified === 'string' ? parsed.lastModified : null,
        lastCheckedAt: typeof parsed.lastCheckedAt === 'string' ? parsed.lastCheckedAt : null,
        lastSuccessAt: typeof parsed.lastSuccessAt === 'string' ? parsed.lastSuccessAt : null,
        lastAttemptAt: typeof parsed.lastAttemptAt === 'string' ? parsed.lastAttemptAt : null,
        lastErrorAt: typeof parsed.lastErrorAt === 'string' ? parsed.lastErrorAt : null,
        error: typeof parsed.error === 'string' ? parsed.error : null,
        dataVersion: typeof parsed.dataVersion === 'string' ? parsed.dataVersion : null,
        count: Number.isFinite(Number(parsed.count)) ? Number(parsed.count) : null,
        sourceUpdated: typeof parsed.sourceUpdated === 'string' ? parsed.sourceUpdated : null,
        lastResult: parsed.lastResult && typeof parsed.lastResult === 'object' ? parsed.lastResult : null,
        sourceUrl: typeof parsed.sourceUrl === 'string' ? parsed.sourceUrl : null
      };
    } catch {
      return base;
    }
  }

  #loadInitialMarket(catalogPath, bundledPath) {
    if (catalogPath) {
      return { market: loadMarket(catalogPath), origin: 'configured' };
    }
    if (fs.existsSync(this.cachePath)) {
      try {
        return { market: loadMarket(this.cachePath), origin: 'cache' };
      } catch (error) {
        this.logger.warn?.('[dsh-mall] cached catalog is unreadable, using bundled snapshot:', shortError(error));
      }
    }
    return { market: loadMarket(bundledPath), origin: 'bundled' };
  }

  #saveState() {
    try {
      writeJsonAtomic(this.statePath, {
        ...this.state,
        enabled: this.enabled,
        intervalMs: this.intervalMs,
        sourceUrl: this.sourceUrl
      });
    } catch (error) {
      this.logger.warn?.('[dsh-mall] could not save refresh state:', shortError(error));
      this.state.persistError = `同步状态保存失败：${shortError(error)}`;
    }
  }

  status() {
    return {
      enabled: this.enabled,
      checking: Boolean(this.inFlight),
      intervalMs: this.intervalMs,
      sourceUrl: this.sourceUrl,
      nextCheckAt: this.nextCheckAt || null,
      lastCheckedAt: this.state.lastCheckedAt,
      lastSuccessAt: this.state.lastSuccessAt,
      lastAttemptAt: this.state.lastAttemptAt,
      lastErrorAt: this.state.lastErrorAt,
      error: this.state.error,
      persistError: this.state.persistError || null,
      dataVersion: this.state.dataVersion,
      count: this.state.count,
      sourceUpdated: this.state.sourceUpdated,
      currentSource: this.currentSource,
      lastResult: this.state.lastResult,
      cachePath: this.cachePath
    };
  }

  start() {
    if (!this.enabled || this.running) return;
    this.running = true;
    this.#schedule(this.initialDelayMs);
  }

  stop() {
    this.running = false;
    this.nextCheckAt = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    try { this.activeController?.abort(); } catch { /* ignore */ }
  }

  #schedule(delay) {
    if (!this.running) return;
    if (this.timer) clearTimeout(this.timer);
    this.nextCheckAt = new Date(this.now().getTime() + delay).toISOString();
    this.timer = setTimeout(async () => {
      this.timer = null;
      try {
        await this.refresh(false);
      } catch {
        // refresh() records its own errors; never let the timer die.
      } finally {
        this.#schedule(this.intervalMs);
      }
    }, Math.max(0, delay));
    this.timer.unref?.();
  }

  async refresh(force = false) {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.#doRefresh(Boolean(force)).finally(() => {
      this.inFlight = null;
      this.activeController = null;
    });
    return this.inFlight;
  }

  async #doRefresh(force) {
    const at = iso(this.now);
    this.state.lastAttemptAt = at;
    this.state.persistError = null;
    const headers = {
      Accept: 'application/json',
      'User-Agent': `dsh-mall/${this.marketVersion}`,
      'Cache-Control': 'no-cache'
    };
    if (!force) {
      if (this.state.etag) headers['If-None-Match'] = this.state.etag;
      if (this.state.lastModified) headers['If-Modified-Since'] = this.state.lastModified;
    }
    const controller = new AbortController();
    this.activeController = controller;
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    timer.unref?.();
    try {
      const response = await this.fetchImpl(this.sourceUrl, {
        method: 'GET', headers, redirect: 'follow', signal: controller.signal
      });
      const completedAt = iso(this.now);
      this.state.lastCheckedAt = completedAt;
      if (response.status === 304) {
        this.state.lastSuccessAt = completedAt;
        this.state.error = null;
        this.state.lastErrorAt = null;
        const result = { ok: true, changed: false, notModified: true, at: completedAt };
        this.state.lastResult = result;
        this.#saveState();
        return { ...result, status: this.status() };
      }
      if (!response.ok) {
        let detail = '';
        try { detail = (await response.text()).replace(/\s+/g, ' ').slice(0, 160); } catch { /* ignore */ }
        throw new Error(`HTTP ${response.status}${detail ? `：${detail}` : ''}`);
      }
      const text = await readTextLimited(response, MAX_SOURCE_BYTES);
      let raw;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error('上游返回的不是合法 JSON');
      }
      validateUpstreamCatalog(raw, { minPlugins: this.minPlugins });
      const curated = loadCurated(this.curatedPath);
      const catalog = buildCatalogFromSource(raw, {
        curated,
        marketVersion: this.marketVersion,
        sourceCatalog: 'plugins.json',
        generatedAt: this.now()
      });
      if (!Array.isArray(catalog.plugins) || catalog.plugins.length < this.minPlugins) {
        throw new Error(`规范化后的目录条目异常偏少：${catalog.plugins.length}`);
      }
      const nextMarket = new Market(catalog, { sourcePath: this.cachePath });
      const nextVersion = dataVersionOf(nextMarket);
      const changed = nextVersion !== this.state.dataVersion;
      try {
        writeJsonAtomic(this.cachePath, catalog);
      } catch (error) {
        this.state.persistError = `最新目录已生效，但缓存写入失败：${shortError(error)}`;
        this.logger.warn?.('[dsh-mall] could not persist refreshed catalog:', shortError(error));
      }
      this.market = nextMarket;
      this.currentSource = 'updated';
      this.state.etag = response.headers.get('etag') || null;
      this.state.lastModified = response.headers.get('last-modified') || null;
      this.state.lastCheckedAt = completedAt;
      this.state.lastSuccessAt = completedAt;
      this.state.error = null;
      this.state.lastErrorAt = null;
      this.state.dataVersion = nextVersion;
      this.state.count = nextMarket.plugins.length;
      this.state.sourceUpdated = nextMarket.meta.updated || '';
      const result = { ok: true, changed, notModified: false, at: completedAt };
      this.state.lastResult = result;
      this.#saveState();
      try { this.onChange?.(nextMarket); } catch (error) { this.logger.warn?.('[dsh-mall] refresh listener failed:', shortError(error)); }
      this.logger.info?.(`[dsh-mall] catalog refreshed: ${this.state.count} plugins, source date ${this.state.sourceUpdated || 'unknown'}${changed ? '' : ' (unchanged)'}`);
      return { ...result, status: this.status() };
    } catch (error) {
      const failedAt = iso(this.now);
      const message = shortError(error);
      this.state.lastCheckedAt = failedAt;
      this.state.error = message;
      this.state.lastErrorAt = failedAt;
      const result = { ok: false, changed: false, at: failedAt, code: 'REFRESH_FAILED', message };
      this.state.lastResult = result;
      this.#saveState();
      this.logger.warn?.(`[dsh-mall] catalog refresh failed; keeping ${this.state.count || 0} cached entries: ${message}`);
      return { ...result, status: this.status() };
    } finally {
      clearTimeout(timer);
      if (this.activeController === controller) this.activeController = null;
    }
  }
}
