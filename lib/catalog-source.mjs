import fs from 'node:fs';
import path from 'node:path';
import { MARKET_ROOT } from './market.mjs';

export const DEFAULT_CURATED_PATH = path.join(MARKET_ROOT, 'data', 'curated.json');

/**
 * Keep only the fields the market actually renders. Upstream may add or rename
 * metadata at any time; unknown fields are never trusted or forwarded.
 */
export function slimPlugin(p) {
  const cats = Array.isArray(p.categories)
    ? p.categories
    : Array.isArray(p.category)
      ? p.category
      : typeof p.category === 'string' && p.category.trim()
        ? [p.category.trim()]
        : [];
  return {
    id: String(p.id || `${p.owner || ''}/${p.name || ''}`),
    name: String(p.name || ''),
    title: String(p.title || p.name || ''),
    owner: String(p.owner || ''),
    url: p.url || '',
    page: p.page || p.url || '',
    category: cats.length ? cats[0] : 'tools',
    categories: cats.length ? [...new Set(cats.map(String))] : ['tools'],
    description: p.description && typeof p.description === 'object'
      ? p.description
      : { zh: String(p.description || ''), en: String(p.description || '') },
    npm: p.npm || null,
    tarball: p.tarball || null,
    version: p.version === undefined ? null : p.version,
    stars: Number.isFinite(Number(p.stars)) ? Number(p.stars) : 0,
    downloads: Number.isFinite(Number(p.downloads)) ? Number(p.downloads) : 0,
    install: String(p.install || ''),
    added: String(p.added || ''),
    icon: p.icon || null,
    screenshots: Array.isArray(p.screenshots) ? p.screenshots.slice(0, 8) : [],
    capabilities: Array.isArray(p.capabilities) ? p.capabilities : [],
    capabilityRedLines: Array.isArray(p.capabilityRedLines) ? p.capabilityRedLines : [],
    capabilityCheckedAt: p.capabilityCheckedAt || null,
    capabilitySource: p.capabilitySource || (p.capabilityCheckedAt ? 'community' : null),
    featured: Boolean(p.featured),
    labels: Array.isArray(p.labels) ? p.labels : [],
    engines: p.engines && typeof p.engines === 'object' ? p.engines : {},
    indexSource: p.indexSource && typeof p.indexSource === 'object' ? p.indexSource : null
  };
}

export function loadCurated(curatedPath = DEFAULT_CURATED_PATH) {
  if (!fs.existsSync(curatedPath)) return { plugins: [], picks: [] };
  const parsed = JSON.parse(fs.readFileSync(curatedPath, 'utf8'));
  return {
    plugins: Array.isArray(parsed?.plugins) ? parsed.plugins : [],
    picks: Array.isArray(parsed?.picks) ? parsed.picks : []
  };
}

export function validateUpstreamCatalog(raw, { minPlugins = 100 } = {}) {
  if (!raw || typeof raw !== 'object') throw new Error('上游返回的不是对象');
  const data = raw.data || raw;
  if (!data || typeof data !== 'object') throw new Error('上游缺少目录数据');
  if (data.name && data.name !== 'awesome-dsh-plugin') {
    throw new Error(`上游目录名称不符：${String(data.name).slice(0, 80)}`);
  }
  if (!Array.isArray(data.plugins)) throw new Error('上游目录缺少 plugins 数组');
  if (data.plugins.length < minPlugins) {
    throw new Error(`上游目录条目异常偏少：${data.plugins.length}（至少应有 ${minPlugins} 条）`);
  }
  if (data.categories !== undefined && (typeof data.categories !== 'object' || data.categories === null || Array.isArray(data.categories))) {
    throw new Error('上游 categories 格式不正确');
  }
  return data;
}

export function buildCatalogFromSource(raw, {
  curated = loadCurated(),
  marketVersion = '0.0.0',
  sourceCatalog = 'plugins.json',
  generatedAt = new Date()
} = {}) {
  const data = raw?.data || raw || {};
  const sourcePlugins = Array.isArray(data.plugins) ? data.plugins : [];
  const categories = { ...(data.categories || {}) };
  const byId = new Map();
  for (const p of sourcePlugins) {
    if (!p || typeof p !== 'object') continue;
    const item = slimPlugin(p);
    if (item.id && item.name) byId.set(item.id, item);
  }
  let curatedCount = 0;
  for (const p of curated.plugins || []) {
    if (!p || typeof p !== 'object') continue;
    const item = slimPlugin(p);
    if (item.id && item.name) {
      byId.set(item.id, item);
      curatedCount += 1;
      for (const c of item.categories) {
        if (!categories[c]) categories[c] = { zh: c, en: c };
      }
    }
  }
  const meta = {
    name: 'DSH插件市场',
    slug: 'dsh-mall',
    marketVersion,
    source: data.source || 'awesome-dsh-plugin',
    url: data.url || 'https://awesome-dsh-plugin.com',
    sourceCatalog,
    updated: data.updated || data.modified || '',
    generatedAt: generatedAt instanceof Date ? generatedAt.toISOString() : String(generatedAt),
    categories,
    curatedCount,
    featured: curated.picks || [],
    count: byId.size
  };
  return { meta, plugins: [...byId.values()] };
}

export function writeJsonAtomic(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(value), 'utf8');
    fs.renameSync(tmp, filePath);
  } catch (error) {
    try { fs.rmSync(tmp, { force: true }); } catch { /* ignore cleanup failure */ }
    throw error;
  }
}
