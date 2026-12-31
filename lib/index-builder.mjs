const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const COMMIT = /^[0-9a-f]{40}$/;

function isHttps(value) {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}

function localizedText(value, fallback = '') {
  if (!value) return fallback;
  if (typeof value === 'string') return value;
  return value.zh || value.en || fallback;
}

function timestampOf(p, fallbackIso) {
  const parsed = Date.parse(p.added || '');
  if (Number.isFinite(parsed)) return Math.floor(parsed / 1000);
  const fallback = Date.parse(fallbackIso || '');
  return Number.isFinite(fallback) ? Math.floor(fallback / 1000) : Math.floor(Date.now() / 1000);
}

function sourceOf(p) {
  if (p.indexSource && p.indexSource.type === 'git') {
    if (isHttps(p.indexSource.url) && COMMIT.test(p.indexSource.commit || '')) {
      const source = { type: 'git', url: p.indexSource.url, commit: p.indexSource.commit };
      if (p.indexSource.path) source.path = p.indexSource.path;
      return source;
    }
  }
  if (p.npm) return { type: 'npm' };
  return null;
}

export function buildMarketIndex(market, { generatedAt = new Date().toISOString() } = {}) {
  const categories = { ...(market.categoryTitles || {}) };
  const plugins = [];
  const skipped = [];
  for (const p of market.plugins) {
    if (p.npm && !SEMVER.test(p.version || '')) {
      skipped.push({ id: p.id, reason: 'npm 条目缺少合法 SemVer 版本' });
      continue;
    }
    const source = sourceOf(p);
    if (!source) {
      skipped.push({ id: p.id, reason: '官方索引格式只接受 npm 或固定提交的 Git 源' });
      continue;
    }
    if (!SEMVER.test(p.version || '')) {
      skipped.push({ id: p.id, reason: '缺少合法 SemVer 版本' });
      continue;
    }
    for (const c of p.categories) {
      if (!categories[c]) categories[c] = { zh: c, en: c };
    }
    const labels = [];
    labels.push(source.type === 'git' ? 'git' : 'npm');
    if (p.safety.scanned) labels.push('capability-scanned');
    if (p.safety.redlines.length) labels.push('redline-notice');
    if (p.featured) labels.push('editor-pick');
    const sortKeys = {};
    if (Number.isFinite(p.downloads) && p.downloads > 0) sortKeys.downloads = p.downloads;
    if (Number.isFinite(p.stars) && p.stars > 0) sortKeys.stars = p.stars;
    const version = {
      version: p.version,
      publishTimestamp: timestampOf(p, generatedAt),
      source,
      engines: p.engines?.dsh ? { dsh: p.engines.dsh } : {}
    };
    const plugin = {
      name: p.npm || p.name,
      title: { zh: p.title || p.name, en: p.title || p.name },
      description: { zh: p.description.zh || p.description.en || '', en: p.description.en || p.description.zh || '' },
      icon: p.icon || undefined,
      author: p.owner || undefined,
      homepage: isHttps(p.page) ? p.page : undefined,
      repository: isHttps(p.url) ? { url: p.url } : undefined,
      metadata: {
        category: p.category,
        keywords: [...new Set([p.name, p.owner, ...p.categories].filter(Boolean))],
        labels,
        sortKeys
      },
      versions: [version]
    };
    plugins.push(plugin);
  }
  plugins.sort((a, b) => {
    const ad = a.metadata.sortKeys.downloads || 0;
    const bd = b.metadata.sortKeys.downloads || 0;
    return bd - ad || a.name.localeCompare(b.name);
  });
  const metadata = {
    categories: Object.fromEntries(Object.entries(categories).sort(([a], [b]) => a.localeCompare(b)).map(([id, title]) => [id, { title }])),
    labels: {
      npm: { title: { zh: 'npm 一键安装', en: 'npm install' } },
      git: { title: { zh: 'Git 固定提交', en: 'Pinned Git commit' } },
      'capability-scanned': { title: { zh: '能力已扫描', en: 'Capability scanned' } },
      'redline-notice': { title: { zh: '有风险提示', en: 'Review red-line notices' } },
      'editor-pick': { title: { zh: '编辑精选', en: 'Editor pick' } }
    },
    sortKeys: {
      downloads: { title: { zh: '下载量', en: 'Downloads' }, order: 'desc' },
      stars: { title: { zh: 'Star 数', en: 'Stars' }, order: 'desc' }
    }
  };
  return {
    index: {
      format: 1,
      title: { zh: 'DSH 插件中心', en: 'DSH Plugin Center' },
      description: {
        zh: '来源透明、能力可见、安装前可体检的 DSH 插件索引。浏览与预检不消耗模型 Token。',
        en: 'A transparent DSH plugin index with visible capabilities and pre-install checks.'
      },
      metadata,
      plugins
    },
    skipped,
    stats: { total: market.plugins.length, indexed: plugins.length, skipped: skipped.length }
  };
}

export function validateMarketIndexShape(index) {
  const errors = [];
  if (!index || index.format !== 1) errors.push('format 必须为 1');
  if (!index || typeof index.title !== 'object') errors.push('缺少 title');
  if (!index || !Array.isArray(index.plugins) || index.plugins.length === 0) errors.push('plugins 不能为空');
  const names = new Set();
  for (const [i, p] of (index?.plugins || []).entries()) {
    const at = `plugins[${i}]`;
    if (!p.name || typeof p.name !== 'string') errors.push(`${at}.name 缺失`);
    if (names.has(p.name)) errors.push(`${at}.name 重复：${p.name}`);
    names.add(p.name);
    if (!Array.isArray(p.versions) || !p.versions.length) errors.push(`${at}.versions 为空`);
    for (const [j, v] of (p.versions || []).entries()) {
      if (!SEMVER.test(v.version || '')) errors.push(`${at}.versions[${j}].version 非合法 SemVer`);
      if (!Number.isInteger(v.publishTimestamp)) errors.push(`${at}.versions[${j}].publishTimestamp 非整数`);
      if (!v.source || !['npm', 'git'].includes(v.source.type)) errors.push(`${at}.versions[${j}].source 类型不合法`);
    }
    if (p.metadata?.category && !index.metadata?.categories?.[p.metadata.category]) errors.push(`${at}.metadata.category 未声明`);
    for (const label of p.metadata?.labels || []) if (!index.metadata?.labels?.[label]) errors.push(`${at}.metadata.labels 未声明：${label}`);
  }
  return errors;
}
