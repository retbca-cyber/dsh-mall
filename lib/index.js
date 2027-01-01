import { createApp } from '../server.mjs';

const name = 'dsh-mall';
const ROUTE = '/dsh-mall';

function writeJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  response.end(body);
}

/**
 * Mount DSH Plugin Market on DSH's own authenticated WebServer.
 *
 * The standalone server.mjs remains the source of truth for the catalog, API
 * and static UI. Here it is mounted under /dsh-mall so the in-DSH client can
 * embed the same UI without opening a second port or asking for another login.
 */
function apply(ctx) {
  let app = null;
  const getApp = () => {
    if (!app) {
      app = createApp({ basePath: ROUTE });
      app.startRefresh();
    }
    return app;
  };

  try {
    ctx.inject(['webServer'], (scoped) => {
      scoped.effect(() => {
        // Start the catalog updater when DSH loads the plugin, not only after
        // the user opens the panel, so timed updates work in the background.
        try {
          getApp();
        } catch (error) {
          console.error('[dsh-mall] failed to start catalog service', error);
        }
        const dispose = scoped.webServer.register({
          kind: 'prefix',
          path: ROUTE,
          auth: 'required',
          handler: (request, response, peer) => {
            if (peer?.principal?.kind !== 'owner') {
              return writeJson(response, 403, { ok: false, error: 'owner access required' });
            }
            let handler;
            try {
              handler = getApp();
            } catch (error) {
              console.error('[dsh-mall] failed to open catalog', error);
              return writeJson(response, 500, {
                ok: false,
                error: 'MARKET_UNAVAILABLE',
                message: 'DSH插件市场目录加载失败，请查看 DSH 日志。'
              });
            }
            return handler(request, response);
          }
        });
        return () => {
          try { app?.stopRefresh?.(); } catch (error) { console.warn('[dsh-mall] refresh stop failed', error); }
          app = null;
          try {
            if (typeof dispose === 'function') dispose();
            else dispose?.dispose?.();
          } catch (error) {
            console.warn('[dsh-mall] route dispose failed', error);
          }
        };
      }, 'dsh-mall: route');
    });
  } catch (error) {
    console.error('[dsh-mall] could not mount host route', error);
  }
}

export { apply, name };
export default { name, apply };
