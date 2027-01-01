/**
 * DSH插件市场 native client.
 *
 * A real DSH panel, not an embedded web page:
 * - a `sidebar.panellist` row opens the `main` panel on the left;
 * - the panel is plain React rendered with DSH's own theme variables;
 * - installing uses DSH's official `remote.pluginManager` API, so the
 *   profile lock, build-script approval and restart handling stay in DSH.
 */
window.__ModuleLoader__.load({
  id: 'dsh-mall',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const PLUGIN_ID = 'dsh-mall'
    const PANEL_ID = 'dsh-mall'
    const STYLE_ID = 'dsh-mall-native-style'
    const STATUS_POLL_MS = 5 * 60 * 1000
    const PAGE_SIZE = 60

    const CSS = ".dm-root{\n  width:100%;max-width:100%;flex:1 1 auto;min-width:0;\n  --dm-bg:var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-module-platform,#17181c));\n  --dm-surface:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-module-platform,#1d1f24));\n  --dm-surface-2:var(--dsw-alias-bg-layer-3,var(--dsw-alias-bg-module-platform,#25272e));\n  --dm-border:var(--dsw-alias-border-l1,rgba(128,128,128,.22));\n  --dm-border-strong:var(--dsw-alias-border-l2,rgba(128,128,128,.34));\n  --dm-text:var(--dsw-alias-label-primary,#eef0f4);\n  --dm-muted:var(--dsw-alias-label-secondary,#b8bbc3);\n  --dm-faint:var(--dsw-alias-label-tertiary,#8b8f99);\n  --dm-accent:var(--dsw-alias-brand-primary,#4d6bfe);\n  --dm-accent-soft:color-mix(in srgb,var(--dm-accent) 12%,transparent);\n  --dm-good:var(--dsw-alias-state-success-primary,#2fb37a);\n  --dm-warn:var(--dsw-alias-state-warn-primary,#d29a2e);\n  --dm-bad:var(--dsw-alias-state-error-primary,#e56060);\n  height:100%;min-height:0;display:flex;flex-direction:column;overflow:hidden;color:var(--dm-text);font-size:13px;line-height:1.45;font-feature-settings:\"cv02\",\"cv03\",\"cv04\",\"cv11\";background:radial-gradient(1100px 380px at 14% -12%,color-mix(in srgb,var(--dm-accent) 10%,transparent),transparent 72%),var(--dm-bg);\n}\n.dm-root *{box-sizing:border-box}\n.dm-root button,.dm-root input,.dm-root select{font-family:inherit}\n.dm-root ::selection{background:color-mix(in srgb,var(--dm-accent) 28%,transparent)}\n.dm-top{flex:0 0 auto;display:flex;align-items:center;gap:14px;height:64px;padding:0 22px;border-bottom:1px solid var(--dm-border);background:color-mix(in srgb,var(--dm-bg) 94%,transparent)}\n.dm-brand{display:flex;align-items:center;gap:11px;min-width:0;flex:0 0 auto}\n.dm-brand-mark{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:11px;color:#fff;background:linear-gradient(135deg,var(--dm-accent),color-mix(in srgb,var(--dm-accent) 55%,#35d0be));box-shadow:0 6px 18px color-mix(in srgb,var(--dm-accent) 24%,transparent)}\n.dm-brand-text{display:flex;flex-direction:column;line-height:1.1}\n.dm-brand-title{font-size:15.5px;font-weight:700;letter-spacing:-.01em;color:var(--dm-text)}\n.dm-brand-sub{font-size:9.5px;font-weight:600;letter-spacing:.14em;color:var(--dm-faint);margin-top:2px}\n.dm-search{position:relative;flex:1 1 auto;max-width:620px;min-width:170px}\n.dm-search-icon{position:absolute;left:13px;top:50%;transform:translateY(-50%);color:var(--dm-faint);pointer-events:none;display:inline-flex}\n.dm-search input{width:100%;height:38px;padding:0 38px 0 38px;border-radius:11px;border:1px solid var(--dm-border);background:var(--dm-surface);color:var(--dm-text);font-size:13px;outline:none;transition:border-color .15s ease,box-shadow .15s ease,background .15s ease}\n.dm-search input::placeholder{color:var(--dm-faint)}\n.dm-search input:hover{border-color:color-mix(in srgb,var(--dm-accent) 32%,var(--dm-border))}\n.dm-search input:focus{border-color:var(--dm-accent);box-shadow:0 0 0 3px var(--dm-accent-soft);background:var(--dm-surface-2)}\n.dm-search-clear{position:absolute;right:9px;top:50%;transform:translateY(-50%);width:26px;height:26px;border:0;border-radius:8px;background:transparent;color:var(--dm-faint);cursor:pointer;font-size:15px;line-height:1}\n.dm-search-clear:hover{background:var(--dm-surface-2);color:var(--dm-text)}\n.dm-top-spacer{flex:1 1 auto}\n.dm-installed-chip{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border-radius:999px;border:1px solid var(--dm-border);background:var(--dm-surface);font-size:11.5px;font-weight:550;color:var(--dm-muted);white-space:nowrap}\n.dm-installed-chip::before{content:\"\";width:6px;height:6px;border-radius:50%;background:var(--dm-good);box-shadow:0 0 0 3px color-mix(in srgb,var(--dm-good) 16%,transparent)}\n.dm-icon-btn{flex:0 0 auto;width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--dm-border);border-radius:10px;background:var(--dm-surface);color:var(--dm-muted);cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease}\n.dm-icon-btn:hover{background:var(--dm-surface-2);border-color:var(--dm-border-strong);color:var(--dm-text)}\n.dm-icon-btn:disabled{opacity:.55;cursor:default}\n.dm-icon-btn.busy svg{animation:dm-spin .9s linear infinite}\n.dm-view-toggle{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:10px;border:1px solid var(--dm-border);background:var(--dm-surface);color:var(--dm-muted);font-size:12px;font-weight:550;cursor:pointer;white-space:nowrap;transition:background .15s ease,border-color .15s ease,color .15s ease}\n.dm-view-toggle:hover{background:var(--dm-surface-2);border-color:var(--dm-border-strong);color:var(--dm-text)}\n.dm-view-toggle.active{color:var(--dm-accent);border-color:color-mix(in srgb,var(--dm-accent) 38%,transparent);background:var(--dm-accent-soft)}\n.dm-main{flex:1 1 auto;min-height:0;min-width:0;display:grid;grid-template-columns:minmax(0,1fr)}\n.dm-main.has-detail{grid-template-columns:minmax(0,1fr) clamp(350px,26vw,420px)}\n.dm-results{min-height:0;min-width:0;display:flex;flex-direction:column}\n.dm-toolbar{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 22px 10px;flex-wrap:wrap}\n.dm-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:0}\n.dm-select{min-width:0;height:34px;padding:0 28px 0 11px;border:1px solid var(--dm-border);border-radius:9px;background-color:var(--dm-surface);background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='m3 4.5 3 3 3-3' fill='none' stroke='%238c93a4' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\");background-repeat:no-repeat;background-position:right 10px center;background-size:12px;color:var(--dm-text);font-size:12px;font-weight:500;outline:none;cursor:pointer;appearance:none;-webkit-appearance:none;transition:border-color .15s ease,box-shadow .15s ease}\n.dm-select:hover{border-color:color-mix(in srgb,var(--dm-accent) 30%,var(--dm-border))}\n.dm-select:focus{border-color:var(--dm-accent);box-shadow:0 0 0 3px var(--dm-accent-soft)}\n.dm-select.grow{flex:0 1 190px;min-width:150px}\n.dm-list-summary{display:flex;align-items:center;justify-content:flex-end;gap:10px;min-height:30px;font-size:11.5px;color:var(--dm-faint);white-space:nowrap;font-variant-numeric:tabular-nums}\n.dm-result-count{font-size:12px;font-weight:650;color:var(--dm-text)}\n.dm-list{flex:1 1 auto;min-height:0;min-width:0;overflow:auto;display:grid;grid-auto-rows:max-content;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:14px;align-content:start;padding:4px 22px 20px;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--dm-border-strong) 80%,transparent) transparent;overscroll-behavior:contain}\n.dm-card{position:relative;min-width:0;display:flex;border:1px solid var(--dm-border);border-radius:14px;background:var(--dm-surface);overflow:hidden;transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease,background .16s ease}\n.dm-card::before{content:\"\";position:absolute;left:0;top:0;right:0;height:2px;background:linear-gradient(90deg,var(--dm-accent),transparent);opacity:0;transition:opacity .16s ease;pointer-events:none;z-index:1}\n.dm-card:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--dm-accent) 42%,var(--dm-border));box-shadow:0 10px 28px rgba(0,0,0,.16);background:var(--dm-surface-2)}\n.dm-card.selected{border-color:var(--dm-accent);box-shadow:0 0 0 1px var(--dm-accent),0 8px 22px color-mix(in srgb,var(--dm-accent) 14%,transparent)}\n.dm-card.selected::before{opacity:1}\n.dm-card-hit{display:flex;flex-direction:column;flex:1 1 auto;min-width:0;width:100%;padding:14px 14px 12px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}\n.dm-card-hit:focus-visible{outline:2px solid var(--dm-accent);outline-offset:-2px}\n.dm-card-head{display:flex;align-items:center;gap:10px;min-width:0;width:100%}\n.dm-card-icon{flex:0 0 auto;width:38px;height:38px;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(145deg,var(--dm-surface-2),var(--dm-surface));border:1px solid var(--dm-border);color:var(--dm-muted);overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}\n.dm-card-icon img{width:100%;height:100%;object-fit:cover}\n.dm-card-titlebox{flex:1 1 auto;min-width:0}\n.dm-card-titleline{display:flex;align-items:center;gap:6px;min-width:0}\n.dm-card-title{margin:0;min-width:0;font-size:13.5px;line-height:1.35;font-weight:650;letter-spacing:-.005em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.dm-card-version{flex:0 0 auto;padding:1px 6px;border-radius:6px;font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:10px;line-height:1.55;color:var(--dm-accent);background:var(--dm-accent-soft);border:1px solid color-mix(in srgb,var(--dm-accent) 20%,transparent)}\n.dm-card-owner{margin-top:3px;font-size:10.5px;line-height:1.35;color:var(--dm-faint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.dm-card-desc{margin:10px 0 0;min-height:37px;flex:1 1 auto;color:var(--dm-muted);font-size:12px;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}\n.dm-card-foot{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid color-mix(in srgb,var(--dm-border) 72%,transparent);min-width:0}\n.dm-card-open{margin-left:auto;font-size:11px;font-weight:600;color:var(--dm-faint);white-space:nowrap;transition:color .15s ease,transform .15s ease}\n.dm-card:hover .dm-card-open,.dm-card.selected .dm-card-open{color:var(--dm-accent);transform:translateX(1px)}\n.dm-mini-tag{display:inline-flex;align-items:center;gap:4px;max-width:100%;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:500;line-height:1.45;white-space:nowrap;color:var(--dm-muted);border:1px solid var(--dm-border);background:var(--dm-surface-2)}\n.dm-mini-tag.installed{color:var(--dm-good);border-color:color-mix(in srgb,var(--dm-good) 32%,transparent);background:color-mix(in srgb,var(--dm-good) 10%,transparent)}\n.dm-mini-tag.warn{color:var(--dm-warn);border-color:color-mix(in srgb,var(--dm-warn) 30%,transparent);background:color-mix(in srgb,var(--dm-warn) 9%,transparent)}\n.dm-mini-tag.high{color:var(--dm-bad);border-color:color-mix(in srgb,var(--dm-bad) 30%,transparent);background:color-mix(in srgb,var(--dm-bad) 9%,transparent)}\n.dm-mini-tag.clean{color:var(--dm-good);border-color:color-mix(in srgb,var(--dm-good) 24%,transparent);background:color-mix(in srgb,var(--dm-good) 8%,transparent)}\n.dm-dot{width:5px;height:5px;border-radius:50%;background:currentColor;flex:0 0 auto}\n.dm-skeleton{padding:14px;min-height:155px;margin:0;border:1px solid var(--dm-border);border-radius:14px;background:linear-gradient(100deg,var(--dm-surface) 20%,var(--dm-surface-2) 38%,var(--dm-surface) 56%);background-size:300% 100%;animation:dm-shimmer 1.5s ease infinite}\n.dm-skeleton-head{display:flex;align-items:center;gap:10px;margin-bottom:12px}\n.dm-skeleton-icon{flex:0 0 auto;width:38px;height:38px;border-radius:11px;background:color-mix(in srgb,var(--dm-border) 55%,transparent)}\n.dm-skeleton-meta{flex:1 1 auto;min-width:0}\n.dm-skeleton-line{height:10px;border-radius:5px;background:color-mix(in srgb,var(--dm-border) 55%,transparent);margin-bottom:8px;opacity:.8}\n.dm-skeleton-line.title{width:56%;height:14px;margin-bottom:7px}\n.dm-skeleton-line.sub{width:34%;margin-bottom:0}\n.dm-skeleton-line.desc{width:92%;height:11px}\n.dm-skeleton-line.desc.short{width:64%;margin-bottom:0}\n.dm-skeleton-line.foot{width:38%;height:12px;margin-top:14px;margin-bottom:0}\n.dm-detail-skeleton{min-height:0;padding:6px 0 18px;border:0;background:none;animation:none}\n.dm-empty{flex:1 1 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;margin:8px 22px 20px;padding:48px 24px;text-align:center;border:1px dashed var(--dm-border);border-radius:14px;color:var(--dm-muted);background:color-mix(in srgb,var(--dm-surface) 55%,transparent)}\n.dm-empty-title{font-size:14px;font-weight:650;color:var(--dm-text)}\n.dm-empty-note{max-width:360px;font-size:12px;color:var(--dm-faint);line-height:1.65}\n.dm-pager{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 22px 14px;border-top:1px solid var(--dm-border);background:color-mix(in srgb,var(--dm-surface) 40%,transparent)}\n.dm-pager-info{font-size:11.5px;color:var(--dm-faint);font-variant-numeric:tabular-nums}\n.dm-pager-btns{display:flex;align-items:center;gap:6px}\n.dm-page-btn{height:32px;min-width:34px;padding:0 12px;border-radius:9px;border:1px solid var(--dm-border);background:var(--dm-surface);color:var(--dm-text);font-size:12px;font-weight:550;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease}\n.dm-page-btn:hover:not(:disabled){background:var(--dm-surface-2);border-color:color-mix(in srgb,var(--dm-accent) 36%,var(--dm-border));color:var(--dm-accent)}\n.dm-page-btn:disabled{opacity:.38;cursor:default}\n.dm-page-current{padding:0 8px;font-size:12px;font-weight:550;color:var(--dm-muted);font-variant-numeric:tabular-nums}\n.dm-detail-pane{display:flex;flex-direction:column;min-width:0;min-height:0;border-left:1px solid var(--dm-border);background:color-mix(in srgb,var(--dm-surface) 66%,var(--dm-bg));box-shadow:-12px 0 32px rgba(0,0,0,.08);animation:dm-panel-in .18s ease-out}\n.dm-detail-bar{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;height:54px;padding:0 14px 0 20px;border-bottom:1px solid var(--dm-border)}\n.dm-detail-bar-title{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:650;letter-spacing:.02em;color:var(--dm-muted)}\n.dm-detail-bar-title::before{content:\"\";width:6px;height:6px;border-radius:50%;background:var(--dm-accent);box-shadow:0 0 0 3px var(--dm-accent-soft)}\n.dm-detail-body{flex:1 1 auto;min-height:0;overflow:auto;padding:18px 20px 30px;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--dm-border-strong) 80%,transparent) transparent;overscroll-behavior:contain}\n.dm-panel-scrim{display:none}\n@keyframes dm-fade{from{opacity:0}to{opacity:1}}\n@keyframes dm-panel-in{from{transform:translateX(18px);opacity:.5}to{transform:none;opacity:1}}\n@keyframes dm-shimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}\n.dm-detail{max-width:none}\n.dm-detail-head{display:flex;align-items:center;gap:13px}\n.dm-detail-icon{flex:0 0 auto;width:54px;height:54px;border-radius:14px;display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(145deg,var(--dm-surface-2),var(--dm-surface));border:1px solid var(--dm-border);color:var(--dm-muted);overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}\n.dm-detail-icon img{width:100%;height:100%;object-fit:cover}\n.dm-detail-titlebox{flex:1 1 auto;min-width:0}\n.dm-detail-title{margin:0;font-size:18px;line-height:1.35;font-weight:700;letter-spacing:-.015em;overflow-wrap:anywhere}\n.dm-detail-owner{margin-top:3px;font-size:11.5px;color:var(--dm-faint);overflow-wrap:anywhere}\n.dm-badges{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}\n.dm-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:999px;border:1px solid var(--dm-border);background:var(--dm-surface-2);font-size:10.5px;font-weight:550;color:var(--dm-muted);white-space:nowrap}\n.dm-badge.clean{color:var(--dm-good);border-color:color-mix(in srgb,var(--dm-good) 28%,transparent);background:color-mix(in srgb,var(--dm-good) 9%,transparent)}\n.dm-badge.notice{color:var(--dm-warn);border-color:color-mix(in srgb,var(--dm-warn) 28%,transparent);background:color-mix(in srgb,var(--dm-warn) 9%,transparent)}\n.dm-badge.high{color:var(--dm-bad);border-color:color-mix(in srgb,var(--dm-bad) 28%,transparent);background:color-mix(in srgb,var(--dm-bad) 9%,transparent)}\n.dm-badge.installed{color:var(--dm-good);border-color:color-mix(in srgb,var(--dm-good) 28%,transparent);background:color-mix(in srgb,var(--dm-good) 9%,transparent)}\n.dm-desc{margin:14px 0 0;padding:12px 14px;border-radius:12px;border:1px solid var(--dm-border);background:var(--dm-surface);color:var(--dm-muted);font-size:12.5px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}\n.dm-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:14px}\n.dm-actions .dm-btn.primary{flex:1 1 auto;min-width:140px}\n.dm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--dm-border);background:var(--dm-surface);color:var(--dm-text);font-size:12.5px;font-weight:600;cursor:pointer;text-decoration:none;white-space:nowrap;transition:background .15s ease,border-color .15s ease,filter .15s ease,transform .15s ease}\n.dm-btn:hover{border-color:var(--dm-border-strong);background:var(--dm-surface-2)}\n.dm-btn:disabled{opacity:.5;cursor:default}\n.dm-btn.primary{border-color:transparent;background:linear-gradient(180deg,color-mix(in srgb,var(--dm-accent) 90%,#fff),var(--dm-accent));color:var(--dsw-alias-label-primary-foreground,#fff);box-shadow:0 6px 16px color-mix(in srgb,var(--dm-accent) 26%,transparent)}\n.dm-btn.primary:hover{filter:brightness(1.06);background:linear-gradient(180deg,color-mix(in srgb,var(--dm-accent) 90%,#fff),var(--dm-accent))}\n.dm-btn.small{height:30px;padding:0 11px;font-size:11.5px;border-radius:8px}\n.dm-btn.danger{color:var(--dm-bad)}\n.dm-spinner{width:13px;height:13px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;display:inline-block;animation:dm-spin .8s linear infinite}\n.dm-item-version{font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:11px;color:var(--dm-faint)}\n@keyframes dm-spin{to{transform:rotate(360deg)}}\n@media (prefers-reduced-motion:reduce){.dm-spinner,.dm-skeleton{animation:none}.dm-card,.dm-detail-pane{transition:none;animation:none}}\n.dm-alert{margin-top:14px;padding:11px 12px;border-radius:11px;border:1px solid var(--dm-border);background:var(--dm-surface);font-size:12px;line-height:1.6}\n.dm-alert.installing{border-color:color-mix(in srgb,var(--dm-accent) 42%,transparent);background:color-mix(in srgb,var(--dm-accent) 7%,var(--dm-surface))}\n.dm-alert.done{border-color:color-mix(in srgb,var(--dm-good) 42%,transparent);background:color-mix(in srgb,var(--dm-good) 7%,var(--dm-surface))}\n.dm-alert.error,.dm-alert.blocked{border-color:color-mix(in srgb,var(--dm-bad) 42%,transparent);background:color-mix(in srgb,var(--dm-bad) 7%,var(--dm-surface))}\n.dm-alert-head{display:flex;align-items:center;gap:8px;font-weight:650;color:var(--dm-text)}\n.dm-alert-body{margin-top:4px;color:var(--dm-muted);overflow-wrap:anywhere}\n.dm-alert-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}\n.dm-section{margin-top:14px;padding:13px 14px;border:1px solid var(--dm-border);border-radius:12px;background:color-mix(in srgb,var(--dm-surface) 86%,transparent)}\n.dm-section-title{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;font-size:12.5px;font-weight:650;color:var(--dm-text)}\n.dm-section-title small{font-weight:400;font-size:10.5px;color:var(--dm-faint)}\n.dm-subsection{margin-top:12px;padding-top:12px;border-top:1px solid var(--dm-border)}\n.dm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px}\n.dm-kv{min-width:0}\n.dm-k{font-size:10.5px;color:var(--dm-faint);margin-bottom:2px}\n.dm-v{font-size:12px;color:var(--dm-text);overflow-wrap:anywhere;white-space:pre-wrap}\n.dm-v.mono{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Consolas,monospace)}\n.dm-check{display:flex;gap:9px;padding:7px 0;align-items:flex-start;border-bottom:1px solid color-mix(in srgb,var(--dm-border) 65%,transparent)}\n.dm-check:last-child{border-bottom:0;padding-bottom:2px}\n.dm-check-mark{flex:0 0 auto;width:18px;height:18px;margin-top:1px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;background:color-mix(in srgb,var(--dm-good) 14%,transparent);color:var(--dm-good)}\n.dm-check.warn .dm-check-mark{background:color-mix(in srgb,var(--dm-warn) 14%,transparent);color:var(--dm-warn)}\n.dm-check-label{font-size:12px;font-weight:600;color:var(--dm-text)}\n.dm-check-detail{font-size:11.5px;color:var(--dm-faint);margin-top:2px;line-height:1.55;overflow-wrap:anywhere}\n.dm-riskbox{margin-top:10px;padding:10px 12px;border-radius:10px;background:color-mix(in srgb,var(--dm-warn) 8%,transparent);border:1px solid color-mix(in srgb,var(--dm-warn) 26%,transparent);font-size:11.5px;line-height:1.65;color:var(--dm-muted)}\n.dm-riskbox ul{margin:4px 0 0;padding-left:18px}\n.dm-chips{display:flex;flex-wrap:wrap;gap:6px}\n.dm-chip{padding:3px 8px;border-radius:999px;border:1px solid var(--dm-border);background:var(--dm-surface-2);font-size:10.5px;color:var(--dm-muted)}\n.dm-code-row{display:flex;align-items:stretch;gap:6px}\n.dm-code{flex:1 1 auto;min-width:0;padding:9px 11px;border-radius:10px;border:1px solid var(--dm-border);background:var(--dm-bg);font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:11px;line-height:1.6;color:var(--dm-muted);overflow-wrap:anywhere;white-space:pre-wrap}\n.dm-note{margin-top:10px;font-size:10.5px;line-height:1.7;color:var(--dm-faint)}\n.dm-error-bar{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 22px 10px;padding:8px 12px;border-radius:10px;border:1px solid color-mix(in srgb,var(--dm-bad) 38%,transparent);background:color-mix(in srgb,var(--dm-bad) 8%,transparent);color:var(--dm-text);font-size:12px}\n.dm-error-bar span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.dm-root ::-webkit-scrollbar{width:9px;height:9px}\n.dm-root ::-webkit-scrollbar-track{background:transparent}\n.dm-root ::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--dm-border-strong) 75%,transparent);border:2px solid transparent;border-radius:999px;background-clip:content-box}\n.dm-root ::-webkit-scrollbar-thumb:hover{background:color-mix(in srgb,var(--dm-accent) 55%,var(--dm-border-strong));border:2px solid transparent;background-clip:content-box}\n.dm-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:9999;padding:9px 15px;border-radius:10px;background:var(--dm-surface-2);border:1px solid var(--dm-border-strong);color:var(--dm-text);font-size:12px;font-weight:500;box-shadow:0 12px 36px rgba(0,0,0,.32);animation:dm-fade .15s ease-out}\n@media (max-width:1180px){\n  .dm-top{gap:10px;padding:0 16px}\n  .dm-toolbar{padding:12px 16px 8px}\n  .dm-list-summary{padding:0}\n  .dm-list{grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;padding:4px 16px 16px}\n  .dm-pager{padding-left:16px;padding-right:16px}\n  .dm-main.has-detail{grid-template-columns:minmax(0,1fr) clamp(330px,30vw,380px)}\n  .dm-view-label{display:none}\n  .dm-empty{margin-left:16px;margin-right:16px}\n}\n@media (max-width:960px){\n  .dm-main.has-detail{grid-template-columns:minmax(0,1fr)}\n  .dm-detail-pane{position:fixed;top:0;right:0;bottom:0;z-index:9998;width:min(430px,94vw);border-left:1px solid var(--dm-border-strong);box-shadow:-18px 0 48px rgba(0,0,0,.34);background:var(--dm-bg)}\n  .dm-panel-scrim{display:block;position:fixed;inset:0;z-index:9997;background:rgba(0,0,0,.42);animation:dm-fade .14s ease-out}\n  .dm-brand-sub{display:none}\n}\n@media (max-width:680px){\n  .dm-top{height:auto;min-height:58px;padding:10px 12px;flex-wrap:wrap}\n  .dm-search{order:10;flex-basis:100%;max-width:none}\n  .dm-toolbar{padding:10px 12px 8px}\n  .dm-list{padding:2px 12px 14px;grid-template-columns:1fr}\n  .dm-pager{padding:8px 12px 12px;flex-wrap:wrap}\n  .dm-detail-body{padding:14px 14px 26px}\n  .dm-detail-bar{padding-left:16px}\n  .dm-brand-title{font-size:14.5px}\n  .dm-empty{margin-left:12px;margin-right:12px;padding:36px 16px}\n}\n"


    function ensureStyles() {
      let el = document.getElementById(STYLE_ID)
      if (!el) {
        el = document.createElement('style')
        el.id = STYLE_ID
        el.dataset.plugin = PLUGIN_ID
        document.head.appendChild(el)
      }
      if (el.textContent !== CSS) el.textContent = CSS
    }

    function apiPath(relative) {
      const url = new URL(String(relative).replace(/^\/+/, ''), document.baseURI)
      return url.pathname + url.search
    }

    async function getJson(relative) {
      const response = await fetch(apiPath(relative), { cache: 'no-store' })
      let payload = null
      try { payload = await response.json() } catch { payload = null }
      if (!response.ok) {
        const message = payload?.message || payload?.error || `HTTP ${response.status}`
        const error = new Error(message)
        error.status = response.status
        throw error
      }
      return payload
    }

    function syncTime(value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      return date.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    }

    const SAFETY_TEXT = {
      clean: '未发现红线',
      notice: '有风险提示',
      high: '高风险提示',
      unknown: '未扫描'
    }
    const SOURCE_TEXT = {
      npm: 'npm 包',
      tarball: 'Release 包',
      command: '安装命令',
      directory: '仅目录'
    }
    const CAP_TEXT = {
      'fs-read': '读取文件',
      'fs-write': '写入文件',
      env: '环境变量',
      network: '网络访问',
      llm: '调用模型',
      shell: 'Shell 命令',
      'dynamic-code': '动态代码',
      'host-runtime': '宿主运行时',
      credentials: '凭据/密钥',
      subagent: '子代理'
    }

    function localized(value) {
      if (value == null) return ''
      if (typeof value === 'string') return value
      if (typeof value === 'number' || typeof value === 'boolean') return String(value)
      return value.zh || value.en || ''
    }

    function compactNumber(value) {
      const n = Number(value) || 0
      try {
        return new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
      } catch {
        return n.toLocaleString('zh-CN')
      }
    }

    function fullNumber(value) {
      return (Number(value) || 0).toLocaleString('zh-CN')
    }

    function safetyLabel(safety) {
      const level = safety?.level || 'unknown'
      return localized(safety?.label) || SAFETY_TEXT[level] || SAFETY_TEXT.unknown
    }

    function safeHttpUrl(value) {
      if (!value) return null
      try {
        const url = new URL(String(value), document.baseURI)
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
      } catch {
        return null
      }
    }

    function descriptionOf(p) {
      return localized(p?.description) || '暂无简介'
    }

    function specOf(p) {
      return p?.preflight?.spec || p?.installSpec || null
    }

    function versionParts(value) {
      const match = String(value || '').trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/)
      if (!match) return null
      return {
        core: [Number(match[1]), Number(match[2]), Number(match[3])],
        pre: match[4] ? match[4].split('.') : []
      }
    }

    function compareVersions(left, right) {
      const a = versionParts(left)
      const b = versionParts(right)
      if (!a || !b) return 0
      for (let i = 0; i < 3; i++) {
        if (a.core[i] !== b.core[i]) return a.core[i] > b.core[i] ? 1 : -1
      }
      if (!a.pre.length && !b.pre.length) return 0
      if (!a.pre.length) return 1
      if (!b.pre.length) return -1
      const length = Math.max(a.pre.length, b.pre.length)
      for (let i = 0; i < length; i++) {
        if (a.pre[i] === undefined) return -1
        if (b.pre[i] === undefined) return 1
        const aNum = /^\d+$/.test(a.pre[i])
        const bNum = /^\d+$/.test(b.pre[i])
        if (aNum && bNum) {
          const diff = Number(a.pre[i]) - Number(b.pre[i])
          if (diff !== 0) return diff > 0 ? 1 : -1
        } else if (aNum !== bNum) {
          return aNum ? -1 : 1
        } else if (a.pre[i] !== b.pre[i]) {
          return a.pre[i] > b.pre[i] ? 1 : -1
        }
      }
      return 0
    }

    function isNewerVersion(candidate, installed) {
      return compareVersions(candidate, installed) > 0
    }

    function isSafeInstallSpec(spec) {
      if (typeof spec !== 'string') return false
      const value = spec.trim()
      if (!value || value.length > 2048) return false
      if (/\s/.test(value)) return false
      if (value.startsWith('https://')) {
        try {
          const url = new URL(value)
          return url.protocol === 'https:'
        } catch { return false }
      }
      if (value.startsWith('github:')) return /^github:[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:#[^\s]+)?$/.test(value)
      return /^(?:@[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+(?:@[A-Za-z0-9_.+-]+)?$/.test(value)
    }

    async function copyText(text) {
      if (navigator.clipboard?.writeText) {
        try { await navigator.clipboard.writeText(text); return true } catch { /* fall back below */ }
      }
      const area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      let ok = false
      try { ok = document.execCommand('copy') } catch { ok = false }
      area.remove()
      return ok
    }

    function MallGlyph({ size = 18 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M4.5 8.2 12 4l7.5 4.2v7.6L12 20l-7.5-4.2V8.2Z', stroke: 'currentColor', strokeWidth: 1.7, strokeLinejoin: 'round' }),
        h('path', { d: 'M4.8 8.4 12 12.4l7.2-4M12 12.4V19.7', stroke: 'currentColor', strokeWidth: 1.7, strokeLinejoin: 'round' }),
        h('circle', { cx: 18.6, cy: 5.4, r: 1.9, fill: 'currentColor' })
      )
    }

    function SearchGlyph({ size = 14 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true' },
        h('circle', { cx: 8.6, cy: 8.6, r: 5.2, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('path', { d: 'm12.6 12.6 3.7 3.7', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' })
      )
    }

    function RefreshGlyph({ size = 14 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M16 7.2A6.6 6.6 0 1 0 16.4 12', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
        h('path', { d: 'M16.2 4.2v3.3h-3.3', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' })
      )
    }

    function PanelGlyph({ size = 14 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true' },
        h('rect', { x: 2.5, y: 3.5, width: 15, height: 13, rx: 2.2, stroke: 'currentColor', strokeWidth: 1.5 }),
        h('path', { d: 'M12.2 4.2v11.6', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' })
      )
    }

    function PluginIcon({ plugin, size = 26, className = 'dm-item-icon' }) {
      const icon = safeHttpUrl(plugin?.icon)
      const style = { width: size, height: size }
      if (icon) return h('span', { className, style }, h('img', { src: icon, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' }))
      const initial = (localized(plugin?.title) || plugin?.name || '?').trim().slice(0, 1).toUpperCase()
      return h('span', { className, style }, h('span', { style: { fontSize: Math.round(size * 0.42), fontWeight: 650 } }, initial))
    }

    function SafetyBadge({ safety }) {
      const level = safety?.level || 'unknown'
      const text = safetyLabel(safety)
      const cls = level === 'clean' ? 'clean' : level === 'notice' ? 'warn' : level === 'high' ? 'high' : ''
      return h('span', { className: `dm-mini-tag ${cls}`, title: text }, h('span', { className: 'dm-dot' }), text)
    }

    function ToolSelect({ value, onChange, options, label, className = '' }) {
      return h('select', {
        className: `dm-select ${className}`,
        value,
        'aria-label': label,
        onChange: (event) => onChange(event.target.value)
      }, options.map((option) => h('option', { key: option.value, value: option.value }, option.label)))
    }

    function MallPanel(props) {
      const remote = props.remote
      const onOpenManager = props.onOpenManager
      const [queryInput, setQueryInput] = useState('')
      const [query, setQuery] = useState('')
      const [category, setCategory] = useState('')
      const [safety, setSafety] = useState('')
      const [sort, setSort] = useState('relevance')
      const [page, setPage] = useState(1)
      const [data, setData] = useState({ items: [], total: 0, pages: 1, page: 1 })
      const [stats, setStats] = useState(null)
      const [categories, setCategories] = useState([])
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState('')
      const [reloadTick, setReloadTick] = useState(0)
      const [selectedId, setSelectedId] = useState(null)
      const [detail, setDetail] = useState(null)
      const [detailLoading, setDetailLoading] = useState(false)
      const [detailError, setDetailError] = useState('')
      const [installedMap, setInstalledMap] = useState({})
      const [installing, setInstalling] = useState({ status: 'idle' })
      const [toast, setToast] = useState('')
      const [copied, setCopied] = useState(false)
      const [refreshStatus, setRefreshStatus] = useState(null)
      const [syncing, setSyncing] = useState(false)
      const [detailOpen, setDetailOpen] = useState(() => !(typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 960px)').matches))
      const listSeq = useRef(0)
      const detailSeq = useRef(0)
      const installRequestRef = useRef(null)
      const toastTimer = useRef(null)
      const searchRef = useRef(null)
      const lastDataVersion = useRef(null)

      const showToast = useCallback((message) => {
        setToast(message)
        clearTimeout(toastTimer.current)
        toastTimer.current = setTimeout(() => setToast(''), 2400)
      }, [])

      useEffect(() => () => clearTimeout(toastTimer.current), [])

      // Debounced search: typing stays responsive; the previous request is
      // aborted by sequence number when the next one fires.
      useEffect(() => {
        const timer = setTimeout(() => {
          setQuery(queryInput.trim())
          setPage(1)
        }, 220)
        return () => clearTimeout(timer)
      }, [queryInput])

      const loadInstalled = useCallback(async () => {
        if (!remote?.listBundles) return
        try {
          const result = await remote.listBundles({})
          const list = Array.isArray(result) ? result : (result?.ok ? result.value : null)
          if (!Array.isArray(list)) return
          const map = {}
          for (const bundle of list) {
            if (bundle && typeof bundle.name === 'string') map[bundle.name] = bundle
          }
          setInstalledMap(map)
        } catch (err) {
          console.warn('[dsh-mall] could not read installed bundles', err)
        }
      }, [remote])

      useEffect(() => {
        loadInstalled()
      }, [loadInstalled, reloadTick])

      useEffect(() => {
        let cancelled = false
        Promise.all([
          getJson('dsh-mall/api/stats'),
          getJson('dsh-mall/api/categories')
        ]).then(([statsPayload, categoriesPayload]) => {
          if (cancelled) return
          setStats(statsPayload)
          setCategories(Array.isArray(categoriesPayload?.categories) ? categoriesPayload.categories : [])
          const info = statsPayload?.refresh
          if (info) {
            setRefreshStatus(info)
            if (info.dataVersion && !lastDataVersion.current) lastDataVersion.current = info.dataVersion
          }
        }).catch((err) => {
          if (!cancelled) console.warn('[dsh-mall] stats/categories failed', err)
        })
        return () => { cancelled = true }
      }, [reloadTick])

      useEffect(() => {
        let cancelled = false
        const seq = ++listSeq.current
        setLoading(true)
        setError('')
        const params = new URLSearchParams({ limit: String(PAGE_SIZE), page: String(page), sort })
        if (query) params.set('q', query)
        if (category) params.set('category', category)
        if (safety) params.set('safety', safety)
        getJson(`dsh-mall/api/plugins?${params.toString()}`).then((payload) => {
          if (cancelled || seq !== listSeq.current) return
          const items = Array.isArray(payload?.items) ? payload.items : []
          setData({ ...payload, items })
          setLoading(false)
          setSelectedId((current) => {
            if (current && items.some((item) => item.id === current)) return current
            return items[0]?.id ?? null
          })
        }).catch((err) => {
          if (cancelled || seq !== listSeq.current) return
          setLoading(false)
          setError(err?.message || '目录加载失败')
        })
        return () => { cancelled = true }
      }, [query, category, safety, sort, page, reloadTick])

      useEffect(() => {
        if (!selectedId) {
          setDetail(null)
          setDetailError('')
          setDetailLoading(false)
          return
        }
        const seq = ++detailSeq.current
        setDetail(null)
        setDetailLoading(true)
        setDetailError('')
        setCopied(false)
        getJson(`dsh-mall/api/plugins/${encodeURIComponent(selectedId)}?profile=desktop`).then((payload) => {
          if (seq !== detailSeq.current) return
          setDetail(payload)
          setDetailLoading(false)
        }).catch((err) => {
          if (seq !== detailSeq.current) return
          setDetailLoading(false)
          setDetailError(err?.message || '详情加载失败')
        })
      }, [selectedId, reloadTick])

      useEffect(() => {
        if (!detailOpen) return
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 960px)').matches) {
            setDetailOpen(false)
          }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [detailOpen])

      const refresh = useCallback(() => setReloadTick((tick) => tick + 1), [])

      // The host refreshes the upstream catalog hourly. Re-check its tiny local
      // status document every five minutes (and when the window becomes visible
      // again) so an open panel swaps in a new list without busy polling.
      useEffect(() => {
        let cancelled = false
        const check = async (allowWhenHidden = false) => {
          if (!allowWhenHidden && document.visibilityState === 'hidden') return
          try {
            const info = await getJson('dsh-mall/api/refresh')
            if (cancelled || !info) return
            setRefreshStatus(info)
            const incoming = info.dataVersion || null
            if (incoming && lastDataVersion.current && incoming !== lastDataVersion.current) {
              lastDataVersion.current = incoming
              setReloadTick((tick) => tick + 1)
              showToast(`目录已自动更新${info.sourceUpdated ? `：${info.sourceUpdated}` : ''}`)
            } else if (incoming && !lastDataVersion.current) {
              lastDataVersion.current = incoming
            }
          } catch {
            // Keep serving the current list; the next poll retries.
          }
        }
        const onVisible = () => {
          if (document.visibilityState === 'visible') check(true)
        }
        check(true)
        const timer = setInterval(() => check(false), STATUS_POLL_MS)
        document.addEventListener('visibilitychange', onVisible)
        return () => {
          cancelled = true
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [showToast])

      const syncCatalog = useCallback(async () => {
        if (syncing) return
        setSyncing(true)
        try {
          const response = await fetch(apiPath('dsh-mall/api/refresh'), { method: 'POST', cache: 'no-store' })
          let payload = null
          try { payload = await response.json() } catch { payload = null }
          const info = payload?.status || payload
          if (info && typeof info === 'object' && 'dataVersion' in info) setRefreshStatus(info)
          if (!response.ok || payload?.ok === false) {
            throw new Error(payload?.message || info?.error || `HTTP ${response.status}`)
          }
          const incoming = info?.dataVersion || null
          const changed = Boolean(incoming && incoming !== lastDataVersion.current)
          if (incoming) lastDataVersion.current = incoming
          if (changed) {
            setReloadTick((tick) => tick + 1)
            showToast(`目录已更新${info?.sourceUpdated ? `：${info.sourceUpdated}` : '到最新版'}`)
          } else {
            showToast(payload?.notModified ? '目录已是最新（上游未变化）' : '目录已是最新版本')
          }
        } catch (err) {
          showToast(`同步失败：${String(err?.message || err).slice(0, 72)}`)
        } finally {
          setSyncing(false)
        }
      }, [syncing, showToast])

      const openManager = useCallback(() => {
        const ok = onOpenManager?.()
        if (!ok) showToast('请从左侧打开“插件”管理页')
      }, [onOpenManager, showToast])

      const selectedCard = useMemo(
        () => data.items.find((item) => item.id === selectedId) || null,
        [data.items, selectedId]
      )

      const installPlugin = async (p) => {
        const spec = specOf(p)
        const title = localized(p.title) || p.name || p.id
        if (installing.status === 'installing') {
          showToast('请等待当前安装完成，或先取消当前安装')
          return
        }
        if (!remote?.installBundle) {
          setInstalling({ status: 'error', pluginId: p.id, title, message: 'DSH 插件管理服务当前不可用，请从左侧插件管理页安装。' })
          return
        }
        if (!spec || !isSafeInstallSpec(spec)) {
          setInstalling({ status: 'error', pluginId: p.id, title, message: '这个条目没有可直接安装的来源，请打开仓库或查看安装命令。' })
          return
        }
        let requestId
        try {
          requestId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `dsh-mall-${Date.now()}-${Math.random().toString(16).slice(2)}`
        } catch {
          requestId = `dsh-mall-${Date.now()}-${Math.random().toString(16).slice(2)}`
        }
        installRequestRef.current = requestId
        setInstalling({ status: 'installing', pluginId: p.id, title, version: p.version || '', spec, requestId })
        let result = null
        try {
          result = await remote.installBundle(spec, { enabled: true, requestId })
        } catch (err) {
          result = { ok: false, error: { code: 'operation-error', message: String(err?.message || err) } }
        }
        if (installRequestRef.current !== requestId) return
        const requestLost = !result?.ok
        if (requestLost) {
          // The host may still be finishing; ask once for the recorded result.
          try {
            if (remote.waitForInstall) {
              const recovered = await remote.waitForInstall(requestId)
              if (recovered?.ok && recovered.value) result = { ok: true, value: recovered.value }
            }
          } catch { /* keep the original error */ }
        }
        if (installRequestRef.current !== requestId) return
        if (!result?.ok) {
          const error = result?.error || {}
          setInstalling({
            status: 'error', pluginId: p.id, title, version: p.version || '', spec, requestId,
            message: error.message || error.diagnostic || '安装没有完成，请查看 DSH 插件管理页的详细日志。'
          })
          return
        }
        const value = result.value || {}
        if (value.application === 'cancelled') {
          setInstalling({ status: 'cancelled', pluginId: p.id, title, spec })
          return
        }
        if (value.application === 'failed' || value.error) {
          const pending = Array.isArray(value.pendingBuilds) ? value.pendingBuilds : []
          setInstalling({
            status: pending.length ? 'blocked' : 'error', pluginId: p.id, title, version: value.version || p.version || '', spec, requestId,
            pendingBuilds: pending,
            message: value.error?.message || value.error?.diagnostic || '安装失败。请到 DSH 插件管理页查看原因。'
          })
          loadInstalled()
          return
        }
        setInstalling({
          status: 'done', pluginId: p.id, title,
          version: value.version || p.version || '', spec, requestId,
          application: value.application || 'applied',
          restartReason: value.restartReason || '',
          bundle: value.bundle || '',
          pendingBuilds: Array.isArray(value.pendingBuilds) ? value.pendingBuilds : []
        })
        loadInstalled()
        setReloadTick((tick) => tick + 1)
      }

      const updatePlugin = async (p, installedInfo) => {
        const title = localized(p.title) || p.name || p.id
        if (installing.status === 'installing') {
          showToast('请等待当前更新完成，或先取消当前更新')
          return
        }
        const packageName = installedInfo?.name || p.npm
        if (!remote?.updateBundle) {
          setInstalling({ status: 'error', action: 'update', pluginId: p.id, title, message: 'DSH 插件管理服务当前不可用，请从左侧插件管理页更新。' })
          return
        }
        if (!packageName || !p.version) {
          setInstalling({ status: 'error', action: 'update', pluginId: p.id, title, message: '缺少包名或目标版本，无法更新。' })
          return
        }
        let requestId
        try {
          requestId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `dsh-mall-${Date.now()}-${Math.random().toString(16).slice(2)}`
        } catch {
          requestId = `dsh-mall-${Date.now()}-${Math.random().toString(16).slice(2)}`
        }
        installRequestRef.current = requestId
        setInstalling({
          status: 'installing', action: 'update', pluginId: p.id, title,
          version: p.version, fromVersion: installedInfo.version || '',
          packageName, requestId
        })
        let result = null
        try {
          result = await remote.updateBundle(packageName, p.version, { requestId })
        } catch (err) {
          result = { ok: false, error: { code: 'operation-error', message: String(err?.message || err) } }
        }
        if (installRequestRef.current !== requestId) return
        if (!result?.ok) {
          const error = result?.error || {}
          setInstalling({
            status: 'error', action: 'update', pluginId: p.id, title, version: p.version || '',
            fromVersion: installedInfo.version || '', packageName, requestId,
            message: error.message || error.diagnostic || '更新没有完成，请查看 DSH 插件管理页的详细日志。'
          })
          loadInstalled()
          return
        }
        const value = result.value || {}
        const change = value.result || {}
        const application = change.application || 'failed'
        const pending = Array.isArray(change.pendingBuilds) ? change.pendingBuilds : []
        if (value.step && value.step !== 'install') {
          setInstalling({
            status: 'error', action: 'update', pluginId: p.id, title,
            version: p.version || '', fromVersion: value.from || installedInfo.version || '',
            packageName, requestId, pendingBuilds: pending,
            message: '更新尚未完成安装阶段，请到 DSH 插件管理页查看当前进度。'
          })
          loadInstalled()
          return
        }
        if (application === 'cancelled') {
          setInstalling({ status: 'cancelled', action: 'update', pluginId: p.id, title, fromVersion: value.from || installedInfo.version || '', version: p.version })
          loadInstalled()
          return
        }
        if (application === 'failed' || change.error) {
          setInstalling({
            status: pending.length ? 'blocked' : 'error', action: 'update', pluginId: p.id, title,
            version: p.version || '', fromVersion: value.from || installedInfo.version || '',
            packageName, requestId, pendingBuilds: pending,
            restored: Boolean(value.restore?.application && value.restore.application !== 'failed'),
            message: change.error?.message || change.error?.diagnostic || '更新失败，DSH 会按插件管理器的结果保留或恢复原版本。'
          })
          loadInstalled()
          return
        }
        setInstalling({
          status: 'done', action: 'update', pluginId: p.id, title,
          version: change.version || value.to || p.version, fromVersion: value.from || installedInfo.version || '',
          packageName, requestId, application,
          restartReason: change.restartReason || '',
          bundle: change.bundle || value.target || packageName,
          pendingBuilds: pending
        })
        loadInstalled()
        setReloadTick((tick) => tick + 1)
      }

      const cancelInstall = async () => {
        const requestId = installing.requestId
        if (!requestId || !remote?.cancelInstall) return
        try {
          const result = await remote.cancelInstall(requestId)
          if (result?.ok && result.value?.status === 'cancelled') {
            installRequestRef.current = null
            setInstalling((current) => current.requestId === requestId ? { ...current, status: 'cancelled' } : current)
          } else if (result?.ok && result.value?.status === 'too-late') {
            showToast('安装已进入收尾，稍等片刻')
          }
        } catch (err) {
          showToast(String(err?.message || '取消失败'))
        }
      }

      const categoryOptions = useMemo(() => [
        { value: '', label: `全部分类${stats?.categories ? ` (${stats.categories})` : ''}` },
        ...categories.map((c) => ({ value: c.id, label: `${localized(c.title) || c.id} (${fullNumber(c.count)})` }))
      ], [categories, stats])

      const safetyOptions = [
        { value: '', label: '全部体检' },
        { value: 'clean', label: '未发现红线' },
        { value: 'notice', label: '有风险提示' },
        { value: 'unknown', label: '未扫描' }
      ]
      const sortOptions = [
        { value: 'relevance', label: '相关度' },
        { value: 'downloads', label: '下载量' },
        { value: 'stars', label: 'Star' },
        { value: 'updated', label: '最近更新' },
        { value: 'name', label: '名称' }
      ]

      const installedCount = Object.keys(installedMap).length
      const categoryLabel = (id) => {
        if (!id) return ''
        const found = categories.find((c) => c.id === id)
        return localized(found?.title) || id
      }

      const renderList = () => {
        if (loading && data.items.length === 0) {
          return h('div', { className: 'dm-list', 'aria-busy': 'true' },
            Array.from({ length: 15 }, (_, i) => h('div', { className: 'dm-skeleton', key: i },
              h('div', { className: 'dm-skeleton-head' },
                h('span', { className: 'dm-skeleton-icon' }),
                h('div', { className: 'dm-skeleton-meta' },
                  h('div', { className: 'dm-skeleton-line title' }),
                  h('div', { className: 'dm-skeleton-line sub' })
                )
              ),
              h('div', { className: 'dm-skeleton-line desc' }),
              h('div', { className: 'dm-skeleton-line desc short' }),
              h('div', { className: 'dm-skeleton-line foot' })
            ))
          )
        }
        if (error && data.items.length === 0) {
          return h('div', { className: 'dm-empty' },
            h('div', { className: 'dm-empty-title' }, '目录暂时加载失败'),
            h('div', { className: 'dm-empty-note' }, error),
            h('button', { type: 'button', className: 'dm-btn small', onClick: refresh }, '重试')
          )
        }
        if (data.items.length === 0) {
          return h('div', { className: 'dm-empty' },
            h('div', { className: 'dm-empty-title' }, '没有找到匹配的插件'),
            h('div', { className: 'dm-empty-note' }, '换个关键词，或把分类和体检筛选都切回“全部”。')
          )
        }
        return h('div', { className: 'dm-list', role: 'list' }, data.items.map((p) => {
          const key = p.npm || p.name
          const installedInfo = installedMap[key]
          const level = p.safety?.level || 'unknown'
          const redlineCount = p.safety?.redlines?.length || 0
          const title = localized(p.title) || p.name || p.id
          const ownerText = p.owner ? `${p.owner}${p.npm ? ' · ' + p.npm : ''}` : (p.npm || p.url || '')
          const categoryText = categoryLabel((p.categories && p.categories[0]) || p.category)
          const safetyText = level === 'clean'
            ? '未发现红线'
            : level === 'notice'
              ? `有风险提示${redlineCount ? ` · ${redlineCount}` : ''}`
              : level === 'high'
                ? '高风险提示'
                : '未扫描'
          const safetyClass = level === 'clean' ? 'clean' : level === 'notice' ? 'warn' : level === 'high' ? 'high' : ''
          return h('article', {
            key: p.id,
            role: 'listitem',
            className: `dm-card${selectedId === p.id ? ' selected' : ''}`
          },
            h('button', {
              type: 'button',
              className: 'dm-card-hit',
              title: '查看插件详情',
              'aria-label': `查看 ${title} 详情`,
              onClick: () => { setSelectedId(p.id); setDetailOpen(true) }
            },
              h('div', { className: 'dm-card-head' },
                h(PluginIcon, { plugin: p, size: 38, className: 'dm-card-icon' }),
                h('div', { className: 'dm-card-titlebox' },
                  h('div', { className: 'dm-card-titleline' },
                    h('h3', { className: 'dm-card-title' }, title),
                    p.version ? h('span', { className: 'dm-card-version' }, `v${p.version}`) : null
                  ),
                  h('div', { className: 'dm-card-owner', title: ownerText }, ownerText)
                )
              ),
              h('p', { className: 'dm-card-desc', title: descriptionOf(p) }, descriptionOf(p)),
              h('div', { className: 'dm-card-foot' },
                installedInfo ? h('span', { className: 'dm-mini-tag installed' }, '已安装') : null,
                h('span', { className: `dm-mini-tag ${safetyClass}`, title: '安装前体检' }, safetyText),
                categoryText ? h('span', { className: 'dm-mini-tag' }, categoryText) : null,
                h('span', { className: 'dm-mini-tag' }, SOURCE_TEXT[p.sourceType] || p.sourceType || '未知来源'),
                h('span', { className: 'dm-card-open' }, '详情 →')
              )
            )
          )
        }))
      }

      const renderInstallAlert = (p) => {
        if (installing.status === 'idle' || installing.pluginId !== p.id) return null
        if (installing.status === 'installing') {
          const updating = installing.action === 'update'
          return h('div', { className: 'dm-alert installing', role: 'status' },
            h('div', { className: 'dm-alert-head' }, h('span', { className: 'dm-spinner' }), `${updating ? '正在更新' : '正在安装'} ${installing.title} ${installing.version ? 'v' + installing.version : ''}`),
            h('div', { className: 'dm-alert-body' }, updating
              ? `${installing.fromVersion ? 'v' + installing.fromVersion + ' → ' : ''}v${installing.version}`
              : installing.spec),
            h('div', { className: 'dm-alert-actions' },
              h('button', { type: 'button', className: 'dm-btn small', onClick: cancelInstall }, updating ? '取消更新' : '取消安装')
            )
          )
        }
        if (installing.status === 'done') {
          const updated = installing.action === 'update'
          const restart = installing.application === 'restart-required'
          const pending = installing.pendingBuilds?.length
          return h('div', { className: 'dm-alert done', role: 'status' },
            h('div', { className: 'dm-alert-head' }, updated ? '更新完成' : '安装完成', installing.version ? h('span', { className: 'dm-item-version' }, `v${installing.version}`) : null),
            h('div', { className: 'dm-alert-body' },
              restart
                ? (updated ? 'DSH 需要重启后才会启用新版本。' : 'DSH 需要重启后才会启用这个插件。')
                : (updated ? '新版本已经交给 DSH 启用。' : '已经交给 DSH 安装并启用。'),
              pending ? ` 仍有 ${pending.length} 个构建脚本需要你在插件管理页确认。` : '',
              installing.bundle ? ` 包名：${installing.bundle}` : ''
            ),
            h('div', { className: 'dm-alert-actions' },
              h('button', { type: 'button', className: 'dm-btn small', onClick: openManager }, '打开插件管理'),
              h('button', { type: 'button', className: 'dm-btn small', onClick: () => setInstalling({ status: 'idle' }) }, '知道了')
            )
          )
        }
        if (installing.status === 'cancelled') {
          const updated = installing.action === 'update'
          return h('div', { className: 'dm-alert', role: 'status' },
            h('div', { className: 'dm-alert-head' }, updated ? '已取消更新' : '已取消安装'),
            h('div', { className: 'dm-alert-body' }, updated ? 'DSH 会保留或恢复原版本，不会留下半装状态。' : '没有改动你的插件配置。'),
            h('div', { className: 'dm-alert-actions' }, h('button', { type: 'button', className: 'dm-btn small', onClick: () => setInstalling({ status: 'idle' }) }, '关闭'))
          )
        }
        const blocked = installing.status === 'blocked'
        const updated = installing.action === 'update'
        return h('div', { className: `dm-alert ${blocked ? 'blocked' : 'error'}`, role: 'alert' },
          h('div', { className: 'dm-alert-head' }, blocked ? (updated ? '更新被构建脚本拦住' : '安装被构建脚本拦住') : (updated ? '更新没有完成' : '安装没有完成')),
          h('div', { className: 'dm-alert-body' },
            installing.message || '请到 DSH 插件管理页查看详细原因。',
            updated && installing.restored ? ' 已尝试恢复原版本，请在插件管理页确认。' : '',
            blocked ? ' 这些包需要在插件管理页显式批准后才能执行安装脚本。' : ''
          ),
          h('div', { className: 'dm-alert-actions' },
            h('button', { type: 'button', className: 'dm-btn small', onClick: openManager }, '打开插件管理'),
            h('button', { type: 'button', className: 'dm-btn small', onClick: () => setInstalling({ status: 'idle' }) }, '关闭')
          )
        )
      }

      const renderDetail = () => {
        if (!selectedId) {
          return h('div', { className: 'dm-empty', style: { minHeight: '60%' } },
            h('div', { className: 'dm-empty-title' }, '选择一个插件'),
            h('div', { className: 'dm-empty-note' }, '详情、安装前体检和一键安装都会显示在这里。')
          )
        }
        if (detailLoading) {
          return h('div', { className: 'dm-detail' },
            h('div', { className: 'dm-skeleton dm-detail-skeleton' },
              h('div', { className: 'dm-skeleton-line', style: { width: '42%', height: '18px' } }),
              h('div', { className: 'dm-skeleton-line', style: { width: '28%' } }),
              h('div', { className: 'dm-skeleton-line', style: { width: '88%', height: '42px', marginTop: '16px' } }),
              h('div', { className: 'dm-skeleton-line', style: { width: '30%', height: '32px', marginTop: '18px' } })
            )
          )
        }
        if (detailError) {
          return h('div', { className: 'dm-empty', style: { minHeight: '50%' } },
            h('div', { className: 'dm-empty-title' }, '详情加载失败'),
            h('div', { className: 'dm-empty-note' }, detailError),
            h('button', { type: 'button', className: 'dm-btn small', onClick: refresh }, '重试')
          )
        }
        if (!detail || detail.id !== selectedId) return null
        const p = { ...(selectedCard || {}), ...detail }
        const title = localized(p.title) || p.name || p.id
        const key = p.npm || p.name
        const installedInfo = installedMap[key] || (key !== p.name ? installedMap[p.name] : null)
        const installedVersion = installedInfo?.version || ''
        const hasInstalled = Boolean(installedInfo)
        const updateAvailable = hasInstalled && installedInfo?.update === 'registry' && isNewerVersion(p.version, installedVersion)
        const spec = specOf(p)
        const installable = Boolean(p.installable && spec && isSafeInstallSpec(spec))
        const level = p.safety?.level || 'unknown'
        const repo = safeHttpUrl(p.url || p.repository?.url)
        const caps = Array.isArray(p.capabilities) ? p.capabilities : (Array.isArray(p.safety?.capabilities) ? p.safety.capabilities : [])
        const redlines = Array.isArray(p.capabilityRedLines) ? p.capabilityRedLines : (Array.isArray(p.safety?.redlines) ? p.safety.redlines : [])
        const checks = Array.isArray(p.preflight?.checks) ? p.preflight.checks : []
        const engineDsh = typeof p.engines?.dsh === 'string' ? p.engines.dsh : (p.engines?.dsh || '')
        const command = p.preflight?.command || p.install || ''

        const primaryLabel = !installable
          ? '暂无可用安装源'
          : installing.status === 'installing' && installing.pluginId === p.id
            ? (installing.action === 'update' ? '正在更新…' : '正在安装…')
            : updateAvailable
              ? `更新到 v${p.version}`
              : hasInstalled
                ? `已安装${installedVersion ? ' v' + installedVersion : ''}`
                : `安装${p.version ? ' v' + p.version : ''}`

        return h('div', { className: 'dm-detail' },
          h('div', { className: 'dm-detail-head' },
            h(PluginIcon, { plugin: p, size: 54, className: 'dm-detail-icon' }),
            h('div', { className: 'dm-detail-titlebox' },
              h('h2', { className: 'dm-detail-title' }, title),
              h('div', { className: 'dm-detail-owner' }, [p.owner, p.npm || p.name].filter(Boolean).join(' · ')),
              h('div', { className: 'dm-badges' },
                h('span', { className: `dm-badge ${level === 'clean' ? 'clean' : level === 'notice' ? 'notice' : level === 'high' ? 'high' : ''}` }, safetyLabel(p.safety)),
                hasInstalled ? h('span', { className: 'dm-badge installed' }, `已安装${installedVersion ? ' v' + installedVersion : ''}`) : null,
                h('span', { className: 'dm-badge' }, SOURCE_TEXT[p.sourceType] || p.sourceType || '未知来源'),
                p.version ? h('span', { className: 'dm-badge' }, `v${p.version}`) : null
              )
            )
          ),
          h('p', { className: 'dm-desc' }, descriptionOf(p)),
          h('div', { className: 'dm-actions' },
            h('button', {
              type: 'button', className: 'dm-btn primary',
              disabled: !installable || (hasInstalled && !updateAvailable) || installing.status === 'installing',
              title: !installable ? '这个条目没有可由 DSH 直接安装的包来源' : installing.status === 'installing' && installing.pluginId !== p.id ? '请先完成或取消当前安装' : updateAvailable ? `${installedInfo.name || p.npm}@${p.version}` : spec || '',
              onClick: () => updateAvailable ? updatePlugin(p, installedInfo) : installPlugin(p)
            }, installing.status === 'installing' && installing.pluginId === p.id ? h('span', { className: 'dm-spinner' }) : null, primaryLabel),
            hasInstalled || installing.status === 'blocked' ? h('button', { type: 'button', className: 'dm-btn', onClick: openManager }, '打开插件管理') : null,
            repo ? h('a', { className: 'dm-btn', href: repo, target: '_blank', rel: 'noopener noreferrer' }, '打开仓库') : null
          ),
          !installable && !hasInstalled ? h('div', { className: 'dm-note' }, '这个条目只有目录信息或来源格式无法校验，可以打开仓库按作者说明安装。') : null,
          renderInstallAlert(p),
          h('section', { className: 'dm-section' },
            h('h3', { className: 'dm-section-title' }, '安装前体检', h('small', null, '能力扫描不是安全认证')),
            checks.length
              ? checks.map((check, index) => h('div', { key: check.id || index, className: `dm-check${check.ok ? '' : ' warn'}` },
                  h('span', { className: 'dm-check-mark', 'aria-hidden': 'true' }, check.ok ? '✓' : '!'),
                  h('div', null,
                    h('div', { className: 'dm-check-label' }, localized(check.label) || check.id || '检查'),
                    check.detail ? h('div', { className: 'dm-check-detail' }, localized(check.detail)) : null
                  )
                ))
              : h('div', { className: 'dm-note' }, '这个条目还没有体检结果，安装前建议先核对仓库源码。'),
            caps.length ? h('div', { className: 'dm-subsection' },
              h('div', { className: 'dm-k', style: { marginBottom: '6px' } }, '声明或扫描到的能力'),
              h('div', { className: 'dm-chips' }, caps.map((cap) => h('span', { key: cap, className: 'dm-chip' }, CAP_TEXT[cap] || cap)))
            ) : null,
            redlines.length ? h('div', { className: 'dm-riskbox' },
              h('strong', null, `${redlines.length} 条风险提示`),
              h('ul', null, redlines.slice(0, 12).map((line, i) => h('li', { key: i }, localized(line))))
            ) : null
          ),
          h('section', { className: 'dm-section' },
            h('h3', { className: 'dm-section-title' }, '来源与版本'),
            h('div', { className: 'dm-grid' },
              h('div', { className: 'dm-kv' }, h('div', { className: 'dm-k' }, '版本'), h('div', { className: 'dm-v mono' }, p.version ? `v${p.version}` : '未知')),
              h('div', { className: 'dm-kv' }, h('div', { className: 'dm-k' }, '来源'), h('div', { className: 'dm-v' }, SOURCE_TEXT[p.sourceType] || p.sourceType || '未知')),
              h('div', { className: 'dm-kv' }, h('div', { className: 'dm-k' }, 'npm 包'), h('div', { className: 'dm-v mono' }, p.npm || '—')),
              h('div', { className: 'dm-kv' }, h('div', { className: 'dm-k' }, '目录 ID'), h('div', { className: 'dm-v mono' }, p.id || '—')),
              h('div', { className: 'dm-kv' }, h('div', { className: 'dm-k' }, 'Star / 下载'), h('div', { className: 'dm-v' }, `${compactNumber(p.stars)} / ${compactNumber(p.downloads)}`)),
              h('div', { className: 'dm-kv' }, h('div', { className: 'dm-k' }, 'DSH 版本要求'), h('div', { className: 'dm-v mono' }, engineDsh || '未声明')),
              h('div', { className: 'dm-kv' }, h('div', { className: 'dm-k' }, '加入目录'), h('div', { className: 'dm-v' }, p.added || '未知')),
              h('div', { className: 'dm-kv' }, h('div', { className: 'dm-k' }, '安装规范'), h('div', { className: 'dm-v mono' }, spec || '—'))
            )
          ),
          command ? h('section', { className: 'dm-section' },
            h('h3', { className: 'dm-section-title' }, '命令行安装', h('small', null, '可选')),
            h('div', { className: 'dm-code-row' },
              h('code', { className: 'dm-code' }, command),
              h('button', {
                type: 'button', className: 'dm-btn small',
                onClick: async () => {
                  const ok = await copyText(command)
                  if (!ok) return showToast('复制失败，请手动选择命令')
                  setCopied(true)
                  showToast('安装命令已复制')
                  setTimeout(() => setCopied(false), 1600)
                }
              }, copied ? '已复制' : '复制')
            ),
            h('div', { className: 'dm-note' }, '面板里的“安装”会调用 DSH 官方的插件安装器；这里的命令仅作为备用。')
          ) : null,
          h('div', { className: 'dm-note' },
            '体检结果来自社区目录的能力扫描，不是安全认证。安装前请核对源码、版本和作者。',
            h('br', null),
            stats ? `目录快照 ${stats.snapshotUpdated || '未知'} · ${fullNumber(stats.total)} 个条目 · 来源 ${stats.source || '社区目录'}` : '',
            refreshSummary ? h('br', null) : null,
            refreshSummary
          )
        )
      }

      const refreshSummary = refreshStatus
        ? refreshStatus.enabled
          ? `目录自动同步：每 ${Math.max(1, Math.round((refreshStatus.intervalMs || 3600000) / 60000))} 分钟检查一次${refreshStatus.lastSuccessAt ? ` · 上次成功 ${syncTime(refreshStatus.lastSuccessAt)}` : ''}${refreshStatus.error ? ` · 上次失败：${String(refreshStatus.error).slice(0, 80)}` : ''}${refreshStatus.persistError ? ' · 本地缓存写入失败' : ''}`
          : '目录自动同步已关闭（可用右上角按钮手动同步）'
        : ''

      return h('div', { className: 'dm-root' },
        h('div', { className: 'dm-top' },
          h('div', { className: 'dm-brand' },
            h('span', { className: 'dm-brand-mark' }, h(MallGlyph, { size: 18 })),
            h('span', { className: 'dm-brand-text' },
              h('span', { className: 'dm-brand-title' }, 'DSH插件市场'),
              h('span', { className: 'dm-brand-sub' }, 'PLUGIN MARKET')
            )
          ),
          h('div', { className: 'dm-search' },
            h('span', { className: 'dm-search-icon' }, h(SearchGlyph, { size: 14 })),
            h('input', {
              ref: searchRef, type: 'search', value: queryInput, placeholder: '搜索插件，例如：记忆、浏览器、自动恢复',
              'aria-label': '搜索插件',
              onChange: (event) => setQueryInput(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Escape') { setQueryInput(''); setQuery(''); setPage(1) }
                if (event.key === 'Enter') { setQuery(queryInput.trim()); setPage(1) }
              }
            }),
            queryInput ? h('button', {
              type: 'button', className: 'dm-search-clear', 'aria-label': '清空搜索',
              onClick: () => { setQueryInput(''); setQuery(''); setPage(1); searchRef.current?.focus() }
            }, '×') : null
          ),
          h('span', { className: 'dm-top-spacer' }),
          installedCount ? h('span', { className: 'dm-installed-chip' }, `已装 ${installedCount}`) : null,
          h('button', {
            type: 'button',
            className: `dm-view-toggle${detailOpen ? ' active' : ''}`,
            'aria-pressed': detailOpen,
            title: detailOpen ? '收起右侧详情，只看插件列表' : '展开右侧详情',
            'aria-label': detailOpen ? '收起详情' : '显示详情',
            onClick: () => setDetailOpen((open) => !open)
          },
            h(PanelGlyph, { size: 14 }),
            h('span', { className: 'dm-view-label' }, detailOpen ? '收起详情' : '显示详情')
          ),
          h('button', {
            type: 'button', className: `dm-icon-btn${syncing ? ' busy' : ''}`,
            title: syncing ? '正在同步最新目录…' : '立即同步最新目录',
            'aria-label': '同步最新目录', 'aria-busy': syncing, disabled: syncing,
            onClick: syncCatalog
          },
            h(RefreshGlyph, { size: 14 })
          )
        ),
        h('div', { className: `dm-main${detailOpen ? ' has-detail' : ''}` },
          h('section', { className: 'dm-results', 'aria-label': '插件列表' },
            h('div', { className: 'dm-toolbar' },
              h('div', { className: 'dm-tools' },
                h(ToolSelect, { value: category, onChange: (value) => { setCategory(value); setPage(1) }, options: categoryOptions, label: '分类', className: 'grow' }),
                h(ToolSelect, { value: safety, onChange: (value) => { setSafety(value); setPage(1) }, options: safetyOptions, label: '体检状态' }),
                h(ToolSelect, { value: sort, onChange: (value) => { setSort(value); setPage(1) }, options: sortOptions, label: '排序' })
              ),
              h('div', { className: 'dm-list-summary' },
                h('span', { className: 'dm-result-count' }, loading ? '正在查找…' : `${fullNumber(data.total)} 个结果`),
                h('span', null, data.pages > 1 ? `第 ${data.page} / ${data.pages} 页` : '')
              )
            ),
            error && data.items.length > 0 ? h('div', { className: 'dm-error-bar', role: 'alert' },
              h('span', null, `列表刷新失败：${error}`),
              h('button', { type: 'button', className: 'dm-btn small', onClick: refresh }, '重试')
            ) : null,
            renderList(),
            data.pages > 1 ? h('div', { className: 'dm-pager' },
              h('span', { className: 'dm-pager-info' }, `第 ${data.page} / ${data.pages} 页 · 共 ${fullNumber(data.total)} 个`),
              h('div', { className: 'dm-pager-btns' },
                h('button', { type: 'button', className: 'dm-page-btn', disabled: data.page <= 1 || loading, onClick: () => setPage(1) }, '首页'),
                h('button', { type: 'button', className: 'dm-page-btn', disabled: data.page <= 1 || loading, onClick: () => setPage((p) => Math.max(1, p - 1)) }, '上一页'),
                h('span', { className: 'dm-page-current' }, `${data.page} / ${data.pages}`),
                h('button', { type: 'button', className: 'dm-page-btn', disabled: data.page >= data.pages || loading, onClick: () => setPage((p) => Math.min(data.pages, p + 1)) }, '下一页'),
                h('button', { type: 'button', className: 'dm-page-btn', disabled: data.page >= data.pages || loading, onClick: () => setPage(data.pages) }, '末页')
              )
            ) : null
          ),
          detailOpen ? h(React.Fragment, null,
            h('div', { key: 'detail-scrim', className: 'dm-panel-scrim', onClick: () => setDetailOpen(false) }),
            h('aside', { key: 'detail-panel', className: 'dm-detail-pane', 'aria-label': '插件详情' },
              h('div', { className: 'dm-detail-bar' },
                h('div', { className: 'dm-detail-bar-title' }, '插件详情'),
                h('button', {
                  type: 'button', className: 'dm-icon-btn',
                  'aria-label': '收起详情', title: '收起详情',
                  onClick: () => setDetailOpen(false)
                }, '×')
              ),
              h('div', { className: 'dm-detail-body' }, renderDetail())
            ),
          ) : null
        ),
        toast ? h('div', { className: 'dm-toast', role: 'status' }, toast) : null
      )
    }

    function apply(ctx) {
      ensureStyles()
      const remote = ctx.remote?.pluginManager
      let layout = null
      ctx.inject(['layout'], (scoped) => { layout = scoped.layout })
      const openManager = () => {
        try {
          if (layout?.selectPanel) { layout.selectPanel('plugins'); return true }
        } catch (error) {
          console.warn('[dsh-mall] could not open the DSH plugin manager', error)
        }
        return false
      }

      if (!remote) console.warn('[dsh-mall] remote.pluginManager is unavailable; install actions will be disabled')

      ctx.effect(() => {
        const offMain = ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          label: () => 'DSH插件市场'
        }, () => h(MallPanel, { remote, onOpenManager: openManager }))
        const disposeRow = ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 0,
          label: () => 'DSH插件市场'
        }, (owner = {}) => h(MallGlyph, { size: owner.size ?? 16 })))
        return () => {
          try { if (typeof offMain === 'function') offMain() } catch (error) { console.warn('[dsh-mall] main dispose failed', error) }
          try { if (typeof disposeRow === 'function') disposeRow() } catch (error) { console.warn('[dsh-mall] sidebar dispose failed', error) }
          try { if (layout?.panelInfo?.getSnapshot?.().activePanelId === PANEL_ID) layout.selectPanel(null) } catch { /* ignore */ }
        }
      }, 'dsh-mall: native sidebar panel')
    }

    return { name: PLUGIN_ID, inject: ['slots', 'remote', 'remote:pluginManager'], apply }
  },
})
