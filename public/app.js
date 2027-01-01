const state = {
  q: '',
  category: '',
  safety: '',
  sort: 'relevance',
  page: 1,
  pages: 1,
  total: 0,
  limit: 24
};
const els = {};
const categoryMap = new Map();
let statsData = null;
let activeController = null;
let toastTimer = null;
let lastFocus = null;
let lastPluginsData = null;
let lastDetail = null;
let nativeInstallReady = false;
const embedded = window.self !== window.top;
const MESSAGE_READY = 'dsh-mall:frame-ready';
const MESSAGE_NATIVE = 'dsh-mall:native-ready';
const MESSAGE_INSTALL = 'dsh-mall:install';

function parentOrigin() {
  const origin = window.location.origin;
  return origin && origin !== 'null' ? origin : '*';
}

function notifyParentReady() {
  if (!embedded) return;
  try {
    window.parent.postMessage({ type: MESSAGE_READY }, parentOrigin());
  } catch { /* embedding is optional */ }
}

if (embedded) {
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent) return;
    const data = event.data;
    if (!data || typeof data !== 'object' || data.type !== MESSAGE_NATIVE) return;
    const next = Boolean(data.install);
    if (next === nativeInstallReady) return;
    nativeInstallReady = next;
    document.documentElement.dataset.dshMallNative = next ? '1' : '0';
    if (lastPluginsData && els.grid) renderPlugins(lastPluginsData);
    if (lastDetail && els.drawerContent) renderDetail(lastDetail);
  });
}

const SAFETY_SHORT = { clean: '未发现红线', notice: '有风险提示', high: '高风险提示', unknown: '未扫描' };
const SAFETY_CLASS = { clean: 'badge-clean', notice: 'badge-notice', high: 'badge-high', unknown: 'badge-unknown' };
const SOURCE_LABEL = { npm: 'npm 包', tarball: 'Release 包', command: '安装命令', directory: '仅目录' };

function elem(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatCompact(value) {
  const n = Number(value) || 0;
  try { return new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 }).format(n); }
  catch { return n.toLocaleString('zh-CN'); }
}
function formatNumber(value) {
  return (Number(value) || 0).toLocaleString('zh-CN');
}
function safeHref(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch { return null; }
}
function categoryName(id) {
  const c = categoryMap.get(id);
  return c?.title?.zh || c?.title?.en || id;
}
function sourceLabel(type) { return SOURCE_LABEL[type] || type || '目录来源'; }
function shortDescription(p) { return p.description?.zh || p.description?.en || '暂无描述'; }
function safetyShort(p) { return SAFETY_SHORT[p.safety?.level || 'unknown']; }
function safetyClass(p) { return SAFETY_CLASS[p.safety?.level || 'unknown'] || 'badge-unknown'; }

function makeIcon(p, className) {
  const wrap = elem('div', className);
  const fallback = elem('span', 'icon-fallback', String(p.name || p.title || '?').replace(/^@/, '').charAt(0).toUpperCase() || '?');
  wrap.appendChild(fallback);
  const src = safeHref(p.icon);
  if (src) {
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('load', () => { fallback.style.display = 'none'; });
    img.addEventListener('error', () => { img.remove(); });
    img.src = src;
    wrap.appendChild(img);
  }
  return wrap;
}

function makeBadge(p) {
  const b = elem('span', `card-badge ${safetyClass(p)}`, safetyShort(p));
  if (p.safety?.redlines?.length) b.title = `${p.safety.redlines.length} 条风险提示，点开看详情`;
  return b;
}

function makeMiniCard(p) {
  const card = elem('button', 'mini-card');
  card.type = 'button';
  card.dataset.id = p.id;
  card.title = `查看 ${p.title || p.name} 详情`;
  const top = elem('div', 'mini-card-top');
  top.appendChild(makeIcon(p, 'mini-icon'));
  const names = elem('div', '');
  names.style.minWidth = '0';
  names.appendChild(elem('div', 'mini-name', p.title || p.name));
  names.appendChild(elem('div', 'mini-owner', p.owner || '未知作者'));
  top.appendChild(names);
  card.appendChild(top);
  card.appendChild(elem('p', 'mini-desc', shortDescription(p)));
  const meta = elem('div', 'mini-meta');
  meta.appendChild(elem('span', '', `↓ ${formatCompact(p.downloads)}`));
  meta.appendChild(elem('span', '', `★ ${formatCompact(p.stars)}`));
  meta.appendChild(elem('span', 'mini-badge ' + safetyClass(p), safetyShort(p)));
  card.appendChild(meta);
  card.addEventListener('click', () => openDetail(p.id));
  return card;
}

async function loadStats() {
  try {
    statsData = await (await fetch('api/stats')).json();
    const root = els.heroStats;
    root.replaceChildren();
    const items = [
      [formatNumber(statsData.total), '个插件已索引'],
      [formatNumber(statsData.npm), '个 npm 直接装'],
      [formatNumber(statsData.scanned), '个能力已扫描'],
      [formatNumber(statsData.categories), '个分类']
    ];
    for (const [value, label] of items) {
      const box = elem('div', 'hero-stat');
      box.appendChild(elem('strong', '', value));
      box.appendChild(elem('small', '', label));
      root.appendChild(box);
    }
    els.snapshotNote.textContent = `目录快照 ${statsData.snapshotUpdated || '未知'} · 来源 ${statsData.source || '社区目录'}。能力扫描不是安全认证，安装前请核对源码与版本。`;
  } catch {
    els.heroStats.textContent = '统计暂时加载失败';
  }
}

async function loadCategories() {
  try {
    const data = await (await fetch('api/categories')).json();
    const cats = data.categories || [];
    categoryMap.clear();
    for (const c of cats) categoryMap.set(c.id, c);
    els.categoryCount.textContent = `${cats.length} 个分类`;
    const root = els.categoryList;
    root.replaceChildren();
    const all = elem('button', 'filter-btn active');
    all.type = 'button';
    all.dataset.category = '';
    all.appendChild(elem('span', '', '全部'));
    all.appendChild(elem('em', '', formatNumber(statsData?.total || 0)));
    root.appendChild(all);
    for (const c of cats) {
      const btn = elem('button', 'filter-btn');
      btn.type = 'button';
      btn.dataset.category = c.id;
      btn.appendChild(elem('span', '', c.title?.zh || c.id));
      const em = elem('em', '', formatCompact(c.count));
      em.title = `${c.count} 个插件`;
      btn.appendChild(em);
      root.appendChild(btn);
    }
  } catch {
    els.categoryList.textContent = '分类加载失败';
  }
}

async function loadCollections() {
  try {
    const data = await (await fetch('api/collections')).json();
    const root = els.collectionsRoot;
    root.replaceChildren();
    for (const col of data.collections || []) {
      const box = elem('div', 'collection');
      const head = elem('div', 'collection-head');
      const titles = elem('div', '');
      titles.appendChild(elem('h3', '', col.title?.zh || col.id));
      titles.appendChild(elem('p', '', col.desc?.zh || ''));
      head.appendChild(titles);
      head.appendChild(elem('span', 'collection-count', `${col.items.length} 个插件`));
      box.appendChild(head);
      const grid = elem('div', 'collection-grid');
      for (const p of col.items.slice(0, 6)) grid.appendChild(makeMiniCard(p));
      box.appendChild(grid);
      root.appendChild(box);
    }
  } catch {
    els.collectionsRoot.textContent = '精选合集加载失败，请确认服务正在运行。';
  }
}

function showSkeletons() {
  els.grid.hidden = false;
  els.empty.hidden = true;
  els.grid.replaceChildren();
  const wrap = elem('div', 'loading-grid');
  for (let i = 0; i < 6; i++) wrap.appendChild(elem('div', 'skeleton'));
  els.grid.appendChild(wrap);
}

function pluginCard(p) {
  const card = elem('article', 'plugin-card');
  const top = elem('div', 'card-top');
  top.appendChild(makeIcon(p, 'plugin-icon'));
  const titleBox = elem('div', 'plugin-title');
  const h3 = elem('h3', 'plugin-name', p.title || p.name);
  h3.title = p.title || p.name;
  titleBox.appendChild(h3);
  const ownerText = p.owner ? `${p.owner}${p.npm ? ' · ' + p.npm : ''}` : (p.npm || '未知来源');
  const owner = elem('p', 'plugin-owner', ownerText);
  owner.title = ownerText;
  titleBox.appendChild(owner);
  top.appendChild(titleBox);
  top.appendChild(makeBadge(p));
  card.appendChild(top);

  const desc = elem('p', 'plugin-desc', shortDescription(p));
  desc.title = shortDescription(p);
  card.appendChild(desc);

  const tags = elem('div', 'tag-row');
  for (const c of (p.categories || []).slice(0, 2)) tags.appendChild(elem('span', 'tag', categoryName(c)));
  tags.appendChild(elem('span', 'tag', sourceLabel(p.sourceType)));
  if (p.safety?.redlines?.length) tags.appendChild(elem('span', 'tag risk', `${p.safety.redlines.length} 条风险提示`));
  card.appendChild(tags);

  const meta = elem('div', 'card-meta');
  const stats = [
    ['★', formatCompact(p.stars)],
    ['↓', formatCompact(p.downloads)],
    ['v', p.version || '-']
  ];
  for (const [k, v] of stats) {
    const item = elem('span', 'meta-item');
    item.appendChild(elem('strong', '', `${k} ${v}`));
    meta.appendChild(item);
  }
  card.appendChild(meta);

  const actions = elem('div', 'card-actions');
  if (nativeInstallReady && p.installSpec) {
    const installBtn = elem('button', 'primary-btn native-install-btn', '一键安装');
    installBtn.type = 'button';
    installBtn.addEventListener('click', () => requestNativeInstall(p, installBtn));
    const detailBtn = elem('button', 'ghost-btn', '查看详情');
    detailBtn.type = 'button';
    detailBtn.addEventListener('click', () => openDetail(p.id));
    actions.appendChild(installBtn);
    actions.appendChild(detailBtn);
  } else {
    const detailBtn = elem('button', 'primary-btn', '查看详情');
    detailBtn.type = 'button';
    detailBtn.addEventListener('click', () => openDetail(p.id));
    const copyBtn = elem('button', 'ghost-btn', p.installable ? '复制安装命令' : '查看安装方式');
    copyBtn.type = 'button';
    if (!p.installable) copyBtn.addEventListener('click', () => openDetail(p.id));
    else copyBtn.addEventListener('click', () => copyInstall(p.id, copyBtn));
    actions.appendChild(detailBtn);
    actions.appendChild(copyBtn);
  }
  card.appendChild(actions);
  return card;
}

function renderPlugins(data) {
  lastPluginsData = data;
  state.page = data.page || 1;
  state.pages = data.pages || 1;
  state.total = data.total || 0;
  els.empty.querySelector('h3').textContent = '没有找到匹配的插件';
  els.empty.querySelector('p').textContent = '换个关键词，或者先把筛选放宽一点。也可以试试“记忆”“浏览器”“自动化”。';
  els.resultCount.textContent = state.q
    ? `“${state.q}” 找到 ${formatNumber(state.total)} 个插件`
    : `共 ${formatNumber(state.total)} 个插件`;
  if (state.q) {
    els.activeQuery.hidden = false;
    els.activeQuery.textContent = `搜索：${state.q}`;
  } else {
    els.activeQuery.hidden = true;
  }
  els.grid.replaceChildren();
  if (!data.items || !data.items.length) {
    els.grid.hidden = true;
    els.empty.hidden = false;
    els.pagination.hidden = true;
    return;
  }
  els.grid.hidden = false;
  els.empty.hidden = true;
  const frag = document.createDocumentFragment();
  for (const p of data.items) frag.appendChild(pluginCard(p));
  els.grid.appendChild(frag);
  els.pagination.hidden = state.pages <= 1;
  els.pageInfo.textContent = `第 ${state.page} / ${state.pages} 页`;
  els.prevPage.disabled = state.page <= 1;
  els.nextPage.disabled = state.page >= state.pages;
}

async function loadPlugins({ skeleton = false } = {}) {
  if (activeController) activeController.abort();
  activeController = new AbortController();
  if (skeleton) showSkeletons();
  const params = new URLSearchParams({
    q: state.q, category: state.category, safety: state.safety, sort: state.sort,
    page: String(state.page), limit: String(state.limit)
  });
  try {
    const response = await fetch(`api/plugins?${params}`, { signal: activeController.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    renderPlugins(await response.json());
  } catch (error) {
    if (error?.name === 'AbortError') return;
    els.grid.hidden = true;
    els.empty.hidden = false;
    els.pagination.hidden = true;
    els.resultCount.textContent = '加载失败';
    els.empty.querySelector('h3').textContent = '没有连上本地市场服务';
    els.empty.querySelector('p').textContent = '请确认 npm start 仍在运行，然后刷新页面重试。';
  }
}

function updateActiveFilters() {
  for (const btn of els.categoryList.querySelectorAll('.filter-btn')) {
    btn.classList.toggle('active', (btn.dataset.category || '') === state.category);
  }
  for (const btn of els.safetyList.querySelectorAll('.filter-btn')) {
    btn.classList.toggle('active', (btn.dataset.safety || '') === state.safety);
  }
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back */ }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
}

async function copyInstall(id, button) {
  const original = button.textContent;
  try {
    const res = await fetch(`api/preflight?id=${encodeURIComponent(id)}`);
    const plan = await res.json();
    if (!res.ok || !plan.command) throw new Error('no command');
    const ok = await copyText(plan.command);
    if (!ok) throw new Error('copy failed');
    button.textContent = '已复制 ✓';
    showToast('安装命令已复制。执行前请先看预检提示。');
    setTimeout(() => { button.textContent = original; }, 1600);
  } catch {
    button.textContent = '复制失败';
    showToast('复制失败，请打开详情手动复制。');
    setTimeout(() => { button.textContent = original; }, 1600);
  }
}

function requestNativeInstall(p, button) {
  const spec = p.installSpec || p.preflight?.spec;
  if (!embedded || !nativeInstallReady || !spec) {
    showToast('当前页面不能直接调用 DSH 安装，请复制命令安装。');
    return;
  }
  const original = button.textContent;
  try {
    window.parent.postMessage({
      type: MESSAGE_INSTALL,
      spec,
      title: p.title || p.name || p.id,
      version: p.version || ''
    }, parentOrigin());
    button.textContent = '安装已开始';
    showToast('已交给 DSH 安装，进度和结果请查看 DSH 安装窗口。');
    setTimeout(() => { if (button.isConnected) button.textContent = original; }, 1800);
  } catch {
    showToast('无法启动 DSH 安装，请复制命令手动安装。');
  }
}

function openDrawer() {
  lastFocus = document.activeElement;
  els.drawer.classList.add('open');
  els.drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  els.drawerClose.focus();
}
function closeDrawer() {
  els.drawer.classList.remove('open');
  els.drawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('no-scroll');
  if (lastFocus?.focus) lastFocus.focus();
}

function detailLinkBox(p) {
  const links = elem('div', 'external-links');
  const repo = safeHref(p.url);
  if (repo) {
    const a = elem('a', '', '打开 GitHub 仓库 ↗');
    a.href = repo; a.target = '_blank'; a.rel = 'noreferrer';
    links.appendChild(a);
  }
  const page = safeHref(p.page);
  if (page && page !== repo) {
    const a = elem('a', '', '查看社区页面 ↗');
    a.href = page; a.target = '_blank'; a.rel = 'noreferrer';
    links.appendChild(a);
  }
  return links;
}

function renderDetail(p) {
  lastDetail = p;
  const root = els.drawerContent;
  root.replaceChildren();
  const header = elem('div', 'detail-header');
  header.appendChild(makeIcon(p, 'detail-icon'));
  const headText = elem('div', '');
  const title = elem('h2', 'detail-title', p.title || p.name);
  title.id = 'drawer-title';
  headText.appendChild(title);
  const owner = elem('p', 'detail-owner', `${p.owner || '未知作者'}${p.npm ? ' · ' + p.npm : ''}${p.version ? ' · v' + p.version : ''}`);
  headText.appendChild(owner);
  const badges = elem('div', 'detail-badges');
  badges.appendChild(makeBadge(p));
  const source = elem('span', `card-badge ${p.installable ? 'badge-clean' : 'badge-unknown'}`, sourceLabel(p.sourceType));
  badges.appendChild(source);
  headText.appendChild(badges);
  header.appendChild(headText);
  root.appendChild(header);

  root.appendChild(elem('p', 'detail-desc', shortDescription(p)));
  root.appendChild(detailLinkBox(p));

  const info = elem('section', 'detail-section');
  info.appendChild(elem('h3', 'section-label', '来源与版本'));
  const grid = elem('div', 'detail-grid');
  const facts = [
    ['npm 包', p.npm || '无'],
    ['版本', p.version || '未标注'],
    ['来源类型', sourceLabel(p.sourceType)],
    ['收录日期', p.added || '未知'],
    ['下载量', formatNumber(p.downloads)],
    ['Star 数', formatNumber(p.stars)],
    ['作者', p.owner || '未知'],
    ['索引能力源', p.abilitySourceLabel || '未知']
  ];
  for (const [label, value] of facts) {
    const box = elem('div', 'detail-stat');
    box.appendChild(elem('small', '', label));
    box.appendChild(elem('strong', '', value));
    grid.appendChild(box);
  }
  info.appendChild(grid);
  root.appendChild(info);

  const safety = elem('section', 'detail-section');
  safety.appendChild(elem('h3', 'section-label', '能力与红线'));
  const capList = elem('div', 'cap-list');
  const caps = p.safety?.capabilityLabels || [];
  if (caps.length) {
    for (const c of caps) {
      const chip = elem('span', 'cap-chip', c.zh || c.id);
      chip.title = c.en || c.id;
      capList.appendChild(chip);
    }
  } else {
    capList.appendChild(elem('span', 'cap-chip', '未见能力扫描记录'));
  }
  safety.appendChild(capList);
  const redlines = p.safety?.redlineLabels || [];
  if (redlines.length) {
    safety.appendChild(elem('p', 'warning-note', `发现 ${redlines.length} 条风险提示，建议逐条核对后再决定是否安装。`));
    const ul = elem('ul', 'redline-list');
    for (const r of redlines) {
      const li = elem('li', 'redline-item');
      li.appendChild(elem('span', '', r.zh || r.raw));
      if (r.raw && r.raw !== r.zh) li.appendChild(elem('small', '', r.raw));
      ul.appendChild(li);
    }
    safety.appendChild(ul);
  } else if (p.safety?.scanned) {
    safety.appendChild(elem('p', 'warning-note', `${p.safety.label?.zh || '已完成能力扫描'}。没有发现红线提示，不等于安全认证；安装前仍建议看源码。`));
  } else {
    safety.appendChild(elem('p', 'warning-note', '这个插件还没有能力扫描记录。安装前请自行查看仓库、安装脚本和权限。'));
  }
  root.appendChild(safety);

  const plan = p.preflight;
  if (plan) {
    const sec = elem('section', 'detail-section');
    sec.appendChild(elem('h3', 'section-label', '安装预检'));
    if (nativeInstallReady && plan.spec) {
      const nativeRow = elem('div', 'native-install-row');
      const nativeBtn = elem('button', 'primary-btn native-install-btn', '一键安装到 DSH');
      nativeBtn.type = 'button';
      nativeBtn.addEventListener('click', () => requestNativeInstall(p, nativeBtn));
      nativeRow.appendChild(nativeBtn);
      sec.appendChild(nativeRow);
      sec.appendChild(elem('p', 'native-note', '点击后交给 DSH 官方安装流程，进度和结果显示在 DSH 安装窗口。安装前请核对来源与版本；其他条目仍可复制命令手动安装。'));
    }
    if (plan.command) {
      const row = elem('div', 'command-row');
      row.appendChild(elem('pre', 'code-block', plan.command));
      const btn = elem('button', 'copy-btn', '复制命令');
      btn.type = 'button';
      btn.addEventListener('click', async () => {
        const ok = await copyText(plan.command);
        showToast(ok ? '安装命令已复制' : '复制失败，请手动选择命令');
        if (ok) { btn.textContent = '已复制 ✓'; setTimeout(() => { btn.textContent = '复制命令'; }, 1500); }
      });
      row.appendChild(btn);
      sec.appendChild(row);
    } else {
      sec.appendChild(elem('p', 'warning-note', '暂未生成安装命令，请打开仓库查看作者说明。'));
    }
    const reports = elem('div', 'check-report');
    for (const c of plan.checks || []) {
      const row = elem('div', 'report-row');
      const ok = c.ok === true;
      const mark = elem('span', `report-mark ${ok ? 'ok' : c.ok === false ? 'bad' : 'unknown'}`, ok ? '✓' : c.ok === false ? '!' : '?');
      row.appendChild(mark);
      const body = elem('div', '');
      body.appendChild(elem('b', '', c.label?.zh || c.id));
      body.appendChild(elem('small', '', c.detail || ''));
      row.appendChild(body);
      reports.appendChild(row);
    }
    sec.appendChild(reports);
    sec.appendChild(elem('p', 'warning-note', plan.warning || '市场只做目录与预检，不替代源码审计。'));
    root.appendChild(sec);
  }

  if (Array.isArray(p.screenshots) && p.screenshots.length) {
    const sec = elem('section', 'detail-section');
    sec.appendChild(elem('h3', 'section-label', '截图'));
    const grid = elem('div', 'screenshot-grid');
    for (const src of p.screenshots.slice(0, 4)) {
      const safe = safeHref(src);
      if (!safe) continue;
      const img = document.createElement('img');
      img.className = 'screenshot';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.alt = `${p.title || p.name} 截图`;
      img.src = safe;
      img.addEventListener('error', () => { img.remove(); });
      grid.appendChild(img);
    }
    if (grid.children.length) { sec.appendChild(grid); root.appendChild(sec); }
  }
}

async function openDetail(id) {
  try {
    const response = await fetch(`api/plugins/${encodeURIComponent(id)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const p = await response.json();
    renderDetail(p);
    openDrawer();
    els.drawerPanel.scrollTop = 0;
  } catch {
    showToast('详情加载失败，请稍后再试');
  }
}

function bindEvents() {
  els.heroSearch.addEventListener('submit', (event) => {
    event.preventDefault();
    state.q = els.heroSearchInput.value.trim();
    state.page = 1;
    updateActiveFilters();
    loadPlugins({ skeleton: true });
    document.getElementById('browse').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  for (const btn of document.querySelectorAll('.quick-tag')) {
    btn.addEventListener('click', () => {
      state.q = btn.dataset.q || '';
      state.page = 1;
      els.heroSearchInput.value = state.q;
      updateActiveFilters();
      loadPlugins({ skeleton: true });
      document.getElementById('browse').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  els.categoryList.addEventListener('click', (event) => {
    const btn = event.target.closest('.filter-btn');
    if (!btn) return;
    state.category = btn.dataset.category || '';
    state.page = 1;
    updateActiveFilters();
    loadPlugins({ skeleton: true });
  });
  els.safetyList.addEventListener('click', (event) => {
    const btn = event.target.closest('.filter-btn');
    if (!btn) return;
    state.safety = btn.dataset.safety || '';
    state.page = 1;
    updateActiveFilters();
    loadPlugins({ skeleton: true });
  });
  els.sortSelect.addEventListener('change', () => {
    state.sort = els.sortSelect.value;
    state.page = 1;
    loadPlugins({ skeleton: true });
  });
  els.prevPage.addEventListener('click', () => {
    if (state.page > 1) { state.page--; loadPlugins({ skeleton: true }); window.scrollTo({ top: els.browseTop, behavior: 'smooth' }); }
  });
  els.nextPage.addEventListener('click', () => {
    if (state.page < state.pages) { state.page++; loadPlugins({ skeleton: true }); window.scrollTo({ top: els.browseTop, behavior: 'smooth' }); }
  });
  els.clearFilters.addEventListener('click', () => {
    state.q = ''; state.category = ''; state.safety = ''; state.sort = 'relevance'; state.page = 1;
    els.heroSearchInput.value = '';
    els.sortSelect.value = 'relevance';
    updateActiveFilters();
    loadPlugins({ skeleton: true });
  });
  els.drawerClose.addEventListener('click', closeDrawer);
  els.drawerBackdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && els.drawer.classList.contains('open')) closeDrawer();
  });
}

async function init() {
  els.heroSearch = document.getElementById('hero-search');
  els.heroSearchInput = document.getElementById('hero-search-input');
  els.heroStats = document.getElementById('hero-stats');
  els.collectionsRoot = document.getElementById('collections-root');
  els.categoryList = document.getElementById('category-list');
  els.categoryCount = document.getElementById('category-count');
  els.safetyList = document.getElementById('safety-list');
  els.resultCount = document.getElementById('result-count');
  els.activeQuery = document.getElementById('active-query');
  els.sortSelect = document.getElementById('sort-select');
  els.grid = document.getElementById('grid');
  els.empty = document.getElementById('empty');
  els.clearFilters = document.getElementById('clear-filters');
  els.pagination = document.getElementById('pagination');
  els.prevPage = document.getElementById('prev-page');
  els.nextPage = document.getElementById('next-page');
  els.pageInfo = document.getElementById('page-info');
  els.snapshotNote = document.getElementById('snapshot-note');
  els.drawer = document.getElementById('drawer');
  els.drawerBackdrop = document.getElementById('drawer-backdrop');
  els.drawerPanel = document.querySelector('.drawer-panel');
  els.drawerClose = document.getElementById('drawer-close');
  els.drawerContent = document.getElementById('drawer-content');
  els.toast = document.getElementById('toast');
  els.browseTop = document.getElementById('browse').offsetTop - 90;
  bindEvents();
  notifyParentReady();
  await loadStats();
  await Promise.all([loadCategories(), loadCollections()]);
  await loadPlugins({ skeleton: true });
}

init();
