import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MARKET_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_CATALOG_PATH = path.join(MARKET_ROOT, 'data', 'catalog.json');

export const CAPABILITY_LABELS = {
  'fs-read': { zh: '读取本地文件', en: 'Read local files' },
  'fs-write': { zh: '写入本地文件', en: 'Write local files' },
  env: { zh: '读取环境变量', en: 'Read environment variables' },
  network: { zh: '网络访问', en: 'Network access' },
  llm: { zh: '调用模型', en: 'Call the model' },
  shell: { zh: '执行 Shell 命令', en: 'Run shell commands' },
  'dynamic-code': { zh: '动态执行代码', en: 'Execute dynamic code' },
  'host-runtime': { zh: '接入宿主运行时', en: 'Use host runtime' },
  credentials: { zh: '访问凭据或密钥', en: 'Access credentials or secrets' },
  subagent: { zh: '启动子代理', en: 'Run subagents' }
};

export const SYNONYMS = {
  记忆: ['memory', 'long-term memory', '长期记忆'],
  memory: ['记忆', '长期记忆'],
  浏览器: ['browser', 'web', '网页', '浏览器'],
  browser: ['浏览器', 'web', '网页'],
  网页: ['browser', 'web', '浏览器'],
  界面: ['ui', 'theme', 'appearance', '界面', '外观'],
  美化: ['theme', 'ui', 'appearance', '主题', '外观'],
  主题: ['theme', 'ui', 'appearance', '外观'],
  theme: ['主题', 'ui', '外观'],
  模型: ['model', 'provider', 'llm', '模型', '接入'],
  model: ['模型', 'provider', 'llm'],
  语音: ['voice', 'audio', 'speech', '语音', '音频'],
  voice: ['语音', 'audio', '音频'],
  音频: ['audio', 'voice', '语音'],
  安全: ['security', 'permission', 'audit', '安全', '权限'],
  security: ['安全', '权限', 'audit'],
  权限: ['permission', 'security', '权限', '安全'],
  自动化: ['workflow', 'automation', '自动', '工作流'],
  workflow: ['自动化', '工作流', 'automation'],
  工作流: ['workflow', 'automation', '自动化'],
  会话: ['session', 'conversation', 'chat', '会话', '对话'],
  session: ['会话', '对话', 'conversation'],
  对话: ['conversation', 'session', '会话'],
  远程: ['remote', 'mobile', '远程', '手机'],
  remote: ['远程', 'mobile', '手机'],
  文档: ['docs', 'markdown', 'document', '文档', '渲染'],
  docs: ['文档', 'markdown', 'document'],
  开发: ['dev', 'git', 'tools', '开发', '代码', '工具'],
  dev: ['开发', 'git', 'tools', '工具'],
  通知: ['notify', 'notification', '通知'],
  notify: ['通知', 'notification'],
  音乐: ['audio', 'voice', 'music', '音乐', '音频'],
  video: ['视频', 'vision', '视频生成'],
  图像: ['vision', 'image', '视觉', '图片'],
  视觉: ['vision', 'image', '视觉', '图片'],
  下载: ['download', 'browser', 'fetch', '下载', '网页'],
  市场: ['market', 'marketplace', 'plugin manager', '市场', '插件管理']
};

const HIGH_RISK_REDLINE = /credentials\/secrets|169\.254\.169\.254|runs code at install/i;

function norm(value) {
  return String(value ?? '').toLowerCase().normalize('NFKC');
}

function safeHttps(value) {
  if (typeof value !== 'string') return null;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

function finiteNumber(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function localized(value, lang = 'zh') {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return String(value[lang] || value.zh || value.en || value[lang === 'zh' ? 'en' : 'zh'] || '');
}

function translateRedline(raw) {
  const en = String(raw || '');
  if (!en) return { zh: '', en: '' };
  if (/^reads credentials\/secrets AND has network access$/i.test(en)) {
    return { zh: '读取凭据/密钥，并且具备联网能力', en };
  }
  let m = en.match(/^runs code at install time \((.+)\)$/i);
  if (m) return { zh: `安装时执行代码（${m[1]}）`, en };
  m = en.match(/^uses plaintext http:\/\/ to (.+)$/i);
  if (m) return { zh: `通过明文 HTTP 访问 ${m[1]}`, en };
  m = en.match(/^uses literal IP (.+) for network access$/i);
  if (m) return { zh: `直接使用 IP ${m[1]} 联网`, en };
  return { zh: en, en };
}

function computeSafety(plugin) {
  const capabilities = Array.isArray(plugin.capabilities) ? [...new Set(plugin.capabilities.filter(Boolean))] : [];
  const redlines = Array.isArray(plugin.capabilityRedLines)
    ? [...new Set(plugin.capabilityRedLines.filter(Boolean))]
    : [];
  const scanned = Boolean(plugin.capabilityCheckedAt) || capabilities.length > 0 || redlines.length > 0;
  const source = plugin.capabilitySource || (scanned ? 'community' : null);
  if (!scanned) {
    return {
      level: 'unknown', scanned: false, source: null, capabilities, redlines,
      capabilityLabels: [], redlineLabels: [],
      label: { zh: '未做能力扫描', en: 'Not scanned' }
    };
  }
  const high = redlines.some((r) => HIGH_RISK_REDLINE.test(r));
  const level = high ? 'high' : redlines.length ? 'notice' : 'clean';
  const sourcePrefix = source === 'author' ? '作者自述' : '已扫描';
  const label = level === 'high'
    ? { zh: `${sourcePrefix} · 高风险提示`, en: 'High-risk notice' }
    : level === 'notice'
      ? { zh: `${sourcePrefix} · 有风险提示`, en: 'Red-line notice' }
      : { zh: `${sourcePrefix} · 未发现红线`, en: 'No red-line notice' };
  return {
    level, scanned: true, source, capabilities, redlines,
    capabilityLabels: capabilities.map((id) => ({ id, ...(CAPABILITY_LABELS[id] || { zh: id, en: id }) })),
    redlineLabels: redlines.map((raw) => ({ raw, ...translateRedline(raw) })),
    label
  };
}

function getSourceType(plugin) {
  if (plugin.npm) return 'npm';
  if (plugin.tarball) return 'tarball';
  if (plugin.install && /^dsh plugin\b/.test(plugin.install)) return 'command';
  return 'directory';
}

function buildSearchFields(p) {
  const cats = p.categories.map((id) => localText(p._categoryTitles[id], 'zh') + ' ' + localText(p._categoryTitles[id], 'en')).join(' ');
  const caps = p.safety.capabilityLabels.map((c) => `${c.id} ${c.zh} ${c.en}`).join(' ');
  const description = `${p.description.zh} ${p.description.en}`;
  return {
    name: norm(p.name),
    title: norm(p.title),
    npm: norm(p.npm || ''),
    owner: norm(p.owner || ''),
    id: norm(p.id),
    description: norm(description),
    categories: norm(cats),
    capabilities: norm(caps),
    text: norm([p.id, p.name, p.title, p.npm, p.owner, description, cats, caps, p.install, p.version].join(' '))
  };
}

function localText(value, lang = 'zh') {
  return localized(value, lang);
}

/**
 * Return an install spec that can be handed safely to DSH's plugin installer,
 * or null when the catalog only exposes an opaque shell command.
 *
 * DSH's `install(target)` accepts npm specs, git specs and tarball URLs. A
 * catalog entry may additionally carry an `install` line, so only a single,
 * unambiguous argument is accepted from that line — never shell syntax, flags
 * or a second argument.
 */
export function installSpecForPlugin(p) {
  if (!p) return null;
  if (p.npm) return p.version ? `${p.npm}@${p.version}` : p.npm;
  if (p.tarball) return p.tarball;
  const match = /^dsh plugin\s+--profile\s+\S+\s+add\s+(.+)$/.exec(String(p.install || '').trim());
  if (!match) return null;
  const token = match[1].trim();
  if (/^github:[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(token)) return token;
  if (/^(?:@[A-Za-z0-9._-]+\/)?[A-Za-z0-9][A-Za-z0-9._-]*(?:@[~^]?[A-Za-z0-9._+-]+)?$/.test(token)) return token;
  if (/^https:\/\/[^\s"'<>]+\.tgz(?:\?[^\s"'<>]*)?$/i.test(token)) return token;
  return null;
}

export function normalizePlugin(raw, { categoryTitles = {}, meta = {} } = {}) {
  const owner = String(raw.owner || '').trim();
  const name = String(raw.name || '').trim();
  const id = String(raw.id || `${owner}/${name}`).trim();
  const categories = Array.isArray(raw.category)
    ? raw.category
    : Array.isArray(raw.categories)
      ? raw.categories
      : typeof raw.category === 'string' && raw.category.trim()
        ? [raw.category.trim()]
        : [];
  const p = {
    id,
    name,
    title: String(raw.title || name),
    owner,
    url: safeHttps(raw.url) || String(raw.url || ''),
    page: safeHttps(raw.page) || safeHttps(raw.url) || '',
    categories: categories.length ? [...new Set(categories.map(String))] : ['tools'],
    category: categories[0] || 'tools',
    description: {
      zh: localized(raw.description, 'zh'),
      en: localized(raw.description, 'en')
    },
    npm: raw.npm ? String(raw.npm) : null,
    tarball: safeHttps(raw.tarball) || null,
    version: raw.version === null || raw.version === undefined ? null : String(raw.version),
    stars: finiteNumber(raw.stars),
    downloads: finiteNumber(raw.downloads),
    install: String(raw.install || ''),
    added: raw.added ? String(raw.added) : (raw.updated ? String(raw.updated) : (meta.updated || '')),
    icon: safeHttps(raw.icon) || null,
    screenshots: Array.isArray(raw.screenshots) ? raw.screenshots.map(safeHttps).filter(Boolean).slice(0, 8) : [],
    capabilities: Array.isArray(raw.capabilities) ? raw.capabilities.map(String) : [],
    capabilityRedLines: Array.isArray(raw.capabilityRedLines) ? raw.capabilityRedLines.map(String) : [],
    capabilityCheckedAt: raw.capabilityCheckedAt ? String(raw.capabilityCheckedAt) : null,
    capabilitySource: raw.capabilitySource || (raw.capabilityCheckedAt ? 'community' : null),
    featured: Boolean(raw.featured),
    labels: Array.isArray(raw.labels) ? raw.labels.map(String) : [],
    engines: raw.engines && typeof raw.engines === 'object' ? { ...raw.engines } : {},
    indexSource: raw.indexSource && typeof raw.indexSource === 'object' ? { ...raw.indexSource } : null,
    _categoryTitles: categoryTitles,
    _meta: meta,
    _query: {}
  };
  p.safety = computeSafety(p);
  p.sourceType = getSourceType(p);
  p.installable = Boolean(p.npm || p.tarball || /^dsh plugin\b/.test(p.install));
  p.installSpec = installSpecForPlugin(p);
  p._search = buildSearchFields(p);
  return p;
}

function publicPlugin(p, detail = false) {
  const base = {
    id: p.id,
    name: p.name,
    title: p.title,
    owner: p.owner,
    url: p.url,
    page: p.page,
    categories: p.categories,
    category: p.category,
    description: p.description,
    npm: p.npm,
    tarball: p.tarball,
    version: p.version,
    stars: p.stars,
    downloads: p.downloads,
    added: p.added,
    icon: p.icon,
    sourceType: p.sourceType,
    installable: p.installable,
    installSpec: p.installSpec,
    safety: p.safety,
    featured: p.featured,
    labels: p.labels,
    engines: p.engines
  };
  if (!detail) return base;
  return {
    ...base,
    screenshots: p.screenshots,
    install: p.install,
    capabilities: p.capabilities,
    capabilityRedLines: p.capabilityRedLines,
    capabilityCheckedAt: p.capabilityCheckedAt,
    capabilitySource: p.capabilitySource,
    abilitySourceLabel: p.capabilitySource === 'author' ? '作者自述' : p.capabilitySource === 'community' ? '社区扫描' : '未知',
    repository: { url: p.url },
    sourceLabel: p.sourceType === 'npm' ? 'npm 包' : p.sourceType === 'tarball' ? 'GitHub Release 包' : p.sourceType === 'command' ? '安装命令' : '仅目录来源'
  };
}

function scoreFor(p, q, groups) {
  const s = p._search;
  let score = 0;
  const qn = norm(q);
  if (!qn) {
    score += Math.log10((p.downloads || 0) + 1) * 4 + Math.log10((p.stars || 0) + 1) * 2;
  } else {
    if (s.name === qn) score += 180;
    if (s.name.includes(qn)) score += 85;
    if (s.title.includes(qn)) score += 35;
    if (s.npm.includes(qn)) score += 55;
    if (s.owner.includes(qn)) score += 22;
    if (s.id.includes(qn)) score += 30;
    if (s.description.includes(qn)) score += 38;
    if (s.categories.includes(qn)) score += 30;
    if (s.capabilities.includes(qn)) score += 18;
    for (const group of groups) {
      let best = 0;
      for (const term of group) {
        const t = norm(term);
        if (!t) continue;
        if (s.name.includes(t)) best = Math.max(best, 34);
        if (s.title.includes(t)) best = Math.max(best, 26);
        if (s.npm.includes(t)) best = Math.max(best, 24);
        if (s.description.includes(t)) best = Math.max(best, 18);
        if (s.categories.includes(t)) best = Math.max(best, 16);
        if (s.capabilities.includes(t)) best = Math.max(best, 10);
        if (s.owner.includes(t)) best = Math.max(best, 8);
      }
      score += best;
    }
    score += Math.log10((p.downloads || 0) + 1) * 2.2 + Math.log10((p.stars || 0) + 1) * 1.1;
    if (p.safety.level === 'high') score -= 8;
    else if (p.safety.level === 'notice') score -= 3;
    if (p.featured) score += 18;
  }
  return score;
}

function queryGroups(q) {
  const qn = norm(q).trim();
  if (!qn) return { groups: [], full: '' };
  const raw = qn.split(/[\s,，。.!！?？、;；/|]+/).filter(Boolean);
  const groups = [];
  const seen = new Set();
  for (const token of raw) {
    const group = [token, ...(SYNONYMS[token] || [])];
    const key = group[0];
    if (!seen.has(key)) { groups.push(group); seen.add(key); }
  }
  for (const [key, aliases] of Object.entries(SYNONYMS)) {
    if (qn.includes(key) && !seen.has(key)) {
      groups.push([key, ...aliases]);
      seen.add(key);
    }
  }
  return { groups, full: qn };
}

function matchesGroups(p, groups) {
  if (!groups.length) return true;
  for (const group of groups) {
    let hit = false;
    for (const term of group) {
      const t = norm(term);
      if (t && p._search.text.includes(t)) { hit = true; break; }
    }
    if (!hit) return false;
  }
  return true;
}

export class Market {
  constructor(raw, { sourcePath = DEFAULT_CATALOG_PATH } = {}) {
    this.raw = raw;
    this.meta = raw.meta || {};
    this.categoryTitles = this.meta.categories || {};
    this.sourcePath = sourcePath;
    const list = Array.isArray(raw.plugins) ? raw.plugins : [];
    this.plugins = list.map((p) => normalizePlugin(p, { categoryTitles: this.categoryTitles, meta: this.meta }));
    this.byId = new Map();
    this.byNpm = new Map();
    this.byName = new Map();
    for (const p of this.plugins) {
      this.byId.set(p.id, p);
      if (p.npm) this.byNpm.set(p.npm, p);
      if (!this.byName.has(p.name)) this.byName.set(p.name, p);
    }
    this._collections = null;
  }

  stats() {
    const npm = this.plugins.filter((p) => p.npm).length;
    const installable = this.plugins.filter((p) => p.installable).length;
    const scanned = this.plugins.filter((p) => p.safety.scanned).length;
    const clean = this.plugins.filter((p) => p.safety.level === 'clean').length;
    const notices = this.plugins.filter((p) => p.safety.level === 'notice' || p.safety.level === 'high').length;
    return {
    name: 'DSH插件市场',
      total: this.plugins.length,
      npm,
      installable,
      scanned,
      clean,
      notices,
      categories: Object.keys(this.categoryTitles).length,
      snapshotUpdated: this.meta.updated || '',
      source: this.meta.source || '',
      sourceUrl: this.meta.url || '',
      generatedAt: this.meta.generatedAt || '',
    marketVersion: this.meta.marketVersion || '0.3.3'
    };
  }

  categories() {
    const counts = new Map();
    for (const p of this.plugins) for (const c of p.categories) counts.set(c, (counts.get(c) || 0) + 1);
    return [...counts.entries()].map(([id, count]) => ({
      id,
      title: this.categoryTitles[id] || { zh: id, en: id },
      count
    })).sort((a, b) => b.count - a.count);
  }

  getPlugin(idOrNpm) {
    if (!idOrNpm) return null;
    const key = String(idOrNpm);
    return this.byId.get(key) || this.byNpm.get(key) || this.byName.get(key) || null;
  }

  search({ q = '', category = '', safety = '', sort = 'relevance', page = 1, limit = 24 } = {}) {
    const query = String(q || '').trim();
    const { groups, full } = queryGroups(query);
    let list = this.plugins;
    if (category) list = list.filter((p) => p.categories.includes(category));
    if (safety === 'clean') list = list.filter((p) => p.safety.scanned && p.safety.level === 'clean');
    else if (safety === 'scanned') list = list.filter((p) => p.safety.scanned);
    else if (safety === 'notice') list = list.filter((p) => p.safety.level === 'notice' || p.safety.level === 'high');
    else if (safety === 'unknown') list = list.filter((p) => !p.safety.scanned);
    if (query) {
      let hits = list.filter((p) => matchesGroups(p, groups));
      if (!hits.length) hits = list.filter((p) => p._search.text.includes(full));
      list = hits;
    }
    const scored = list.map((p) => ({ p, score: scoreFor(p, query, groups) }));
    const sorters = {
      relevance: (a, b) => b.score - a.score || b.p.downloads - a.p.downloads || b.p.stars - a.p.stars || a.p.name.localeCompare(b.p.name),
      downloads: (a, b) => b.p.downloads - a.p.downloads || b.p.stars - a.p.stars || a.p.name.localeCompare(b.p.name),
      stars: (a, b) => b.p.stars - a.p.stars || b.p.downloads - a.p.downloads || a.p.name.localeCompare(b.p.name),
      updated: (a, b) => String(b.p.added).localeCompare(String(a.p.added)) || b.p.downloads - a.p.downloads,
      name: (a, b) => a.p.name.localeCompare(b.p.name)
    };
    scored.sort(sorters[sort] || sorters.relevance);
    const maxLimit = 60;
    const lim = Math.max(1, Math.min(maxLimit, Number(limit) || 24));
    const total = scored.length;
    const pages = Math.max(1, Math.ceil(total / lim));
    const current = Math.max(1, Math.min(pages, Number(page) || 1));
    const start = (current - 1) * lim;
    return {
      total, page: current, pages, limit: lim, query, category, safety, sort,
      items: scored.slice(start, start + lim).map(({ p }) => publicPlugin(p))
    };
  }

  detail(idOrNpm, { profile = 'web' } = {}) {
    const p = this.getPlugin(idOrNpm);
    if (!p) return null;
    const out = publicPlugin(p, true);
    out.preflight = this.preflight(p.id, { profile });
    return out;
  }

  preflight(idOrNpm, { profile = 'web' } = {}) {
    const p = this.getPlugin(idOrNpm);
    if (!p) return null;
    const safeProfile = /^[A-Za-z0-9._-]+$/.test(String(profile)) ? String(profile) : 'web';
    let command = null;
    if (p.npm) command = `dsh plugin --profile ${safeProfile} add ${p.npm}${p.version ? '@' + p.version : ''}`;
    else if (p.install) command = p.install.replace(/--profile\s+\S+/, `--profile ${safeProfile}`);
    else if (p.tarball) command = `dsh plugin --profile ${safeProfile} add ${p.tarball}`;
    const safety = p.safety;
    const checks = [
      {
        id: 'source', ok: Boolean(p.npm || p.tarball || p.install || p.url),
        label: { zh: '来源', en: 'Source' },
        detail: p.npm ? `npm：${p.npm}${p.version ? '@' + p.version : ''}` : p.tarball ? 'GitHub Release 安装包' : p.install ? '目录提供的安装命令' : '仅有目录链接'
      },
      {
        id: 'compatibility', ok: p.engines?.dsh ? true : null,
        label: { zh: '兼容性', en: 'Compatibility' },
        detail: p.engines?.dsh ? `声明支持 DSH ${p.engines.dsh}` : '快照未声明兼容范围；安装时由 DSH 再次校验'
      },
      {
        id: 'safety', ok: safety.level !== 'high' && safety.level !== 'notice',
        label: { zh: '能力与红线', en: 'Capabilities & red lines' },
        detail: safety.scanned
          ? (safety.redlines.length ? `${safety.redlines.length} 条风险提示，请先阅读详情` : '未发现红线提示；这不等于安全认证')
          : '未做能力扫描，安装前请查看源码'
      },
      {
        id: 'install', ok: Boolean(command),
        label: { zh: '安装命令', en: 'Install command' },
        detail: command ? '可生成 DSH 安装命令；执行前请确认来源和版本' : '暂未生成安装命令'
      }
    ];
    return {
      id: p.id, name: p.name, version: p.version, profile: safeProfile, installable: Boolean(command),
      title: p.title, spec: p.installSpec, installSpec: p.installSpec,
      nativeInstall: Boolean(p.installSpec),
      command, checks, safety, sourceType: p.sourceType,
      warning: '本市场只做目录与体检展示，不替代源码审计；安装前请核对来源与版本。'
    };
  }

  collections() {
    if (this._collections) return this._collections;
    const top = (filter, count = 6) => this.plugins
      .filter(filter)
      .sort((a, b) => (b.downloads + b.stars * 0.4 + (b.featured ? 100000 : 0)) - (a.downloads + a.stars * 0.4 + (a.featured ? 100000 : 0)))
      .slice(0, count)
      .map((p) => publicPlugin(p));
    const featuredIds = this.meta.featured || [];
    const picks = [...new Set([...featuredIds, ...this.plugins.filter((p) => p.featured).map((p) => p.id)])]
      .map((id) => this.getPlugin(id)).filter(Boolean).slice(0, 8);
    const editor = picks.length ? picks : this.plugins.filter((p) => p.downloads > 1000).sort((a, b) => b.downloads - a.downloads).slice(0, 8);
    const definitions = [
      { id: 'editor', title: { zh: '编辑精选', en: 'Editor picks' }, desc: { zh: '先看这些：来源清楚、描述完整，装前不踩坑。', en: 'Start here: clear sources and complete descriptions.' }, items: editor.map((p) => publicPlugin(p)) },
      { id: 'workflow', title: { zh: '自动化与工作流', en: 'Automation & workflow' }, desc: { zh: '让重复的事自己跑，把时间留给真正的工作。', en: 'Let repetitive work run itself.' }, items: top((p) => p.categories.some((c) => ['workflow', 'session', 'usage'].includes(c))) },
      { id: 'dev', title: { zh: '开发与运行时', en: 'Development & runtime' }, desc: { zh: '代码、Git、工具链和运行时增强。', en: 'Code, Git, tooling, and runtime upgrades.' }, items: top((p) => p.categories.some((c) => ['dev', 'git', 'tools', 'skill'].includes(c))) },
      { id: 'look', title: { zh: '界面与主题', en: 'Interface & themes' }, desc: { zh: '让 DSH 看起来更顺眼，用起来更顺手。', en: 'Make DSH look and feel better.' }, items: top((p) => p.categories.some((c) => ['ui', 'theme'].includes(c))) },
      { id: 'model', title: { zh: '模型与记忆', en: 'Models & memory' }, desc: { zh: '接入新模型、长记忆和 AGI 架构探索。', en: 'New models, long memory, and AGI experiments.' }, items: top((p) => p.categories.some((c) => ['model', 'memory', 'agi'].includes(c))) },
      { id: 'safe', title: { zh: '已体检优先', en: 'Scanned first' }, desc: { zh: '带能力扫描、且没有红线提示的插件优先展示。', en: 'Plugins with capability scans and no red-line notices.' }, items: top((p) => p.safety.scanned && p.safety.level === 'clean', 6) }
    ];
    this._collections = definitions.filter((d) => d.items.length);
    return this._collections;
  }
}

export function loadMarket(dataPath = DEFAULT_CATALOG_PATH) {
  const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  return new Market(raw, { sourcePath: dataPath });
}
