/**
 * DSH Mall client entry.
 *
 * Hand-written client bundle: no build step and no private UI primitives.
 * The marketplace UI itself is served by the host plugin on DSH's WebServer
 * and embedded here in a tab; installation is handed to DSH's official
 * plugin-manager dialog through the `plugins.tab` owner props.
 */
window.__ModuleLoader__.load({
  id: 'dsh-mall',
  factory: (require) => {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState } = React;

    const PLUGIN = 'dsh-mall';
    const ROUTE = 'dsh-mall/';
    const MESSAGE_READY = 'dsh-mall:frame-ready';
    const MESSAGE_NATIVE = 'dsh-mall:native-ready';
    const MESSAGE_INSTALL = 'dsh-mall:install';

    const shellStyle = {
      display: 'flex',
      flexDirection: 'column',
      flex: '1 1 auto',
      width: '100%',
      height: '100%',
      minHeight: 'calc(100vh - 140px)',
      overflow: 'hidden',
      borderRadius: '14px',
      border: '1px solid rgba(110, 168, 255, 0.16)',
      background: '#071222',
    };
    const frameStyle = {
      display: 'block',
      flex: '1 1 auto',
      width: '100%',
      height: '100%',
      minHeight: '640px',
      border: '0',
      background: '#071222',
    };

    function isSafeInstallSpec(spec) {
      if (typeof spec !== 'string' || !spec || spec.length > 1000) return false;
      if (/^github:[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(spec)) return true;
      if (/^(?:@[A-Za-z0-9._-]+\/)?[A-Za-z0-9][A-Za-z0-9._-]*(?:@[~^]?[A-Za-z0-9._+-]+)?$/.test(spec)) return true;
      if (/^https:\/\/[^\s"'<>]+\.tgz(?:\?[^\s"'<>]*)?$/i.test(spec)) return true;
      return false;
    }

    function safeText(value, limit) {
      return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, limit) : '';
    }

    function frameUrl() {
      try {
        return new URL(ROUTE, document.baseURI).href;
      } catch {
        return `/${ROUTE}`;
      }
    }

    function MallFrame({ ownerProps }) {
      const frameRef = useRef(null);
      const installRef = useRef(ownerProps && ownerProps.install);
      const [src, setSrc] = useState('');

      useEffect(() => {
        installRef.current = ownerProps && ownerProps.install;
      });
      useEffect(() => {
        setSrc(frameUrl());
      }, []);

      const postNativeReady = useCallback(() => {
        const frame = frameRef.current;
        const target = frame && frame.contentWindow;
        if (!frame || !target) return;
        let origin = '*';
        try {
          const url = new URL(frame.src);
          origin = url.origin === 'null' ? '*' : url.origin;
        } catch { /* keep '*' for opaque origins */ }
        try {
          target.postMessage({
            type: MESSAGE_NATIVE,
            install: typeof installRef.current === 'function',
          }, origin);
        } catch (error) {
          console.warn('[dsh-mall] could not tell the embedded page about native install', error);
        }
      }, []);

      useEffect(() => {
        function onMessage(event) {
          const frame = frameRef.current;
          if (!frame || !frame.contentWindow || event.source !== frame.contentWindow) return;
          const data = event.data;
          if (!data || typeof data !== 'object') return;
          if (data.type === MESSAGE_READY) {
            postNativeReady();
            return;
          }
          if (data.type !== MESSAGE_INSTALL) return;
          const spec = typeof data.spec === 'string' ? data.spec.trim() : '';
          if (!isSafeInstallSpec(spec)) {
            console.warn('[dsh-mall] ignored an unsafe install spec', spec);
            return;
          }
          if (typeof installRef.current !== 'function') {
            console.warn('[dsh-mall] this host does not expose the official install dialog');
            return;
          }
          try {
            installRef.current({
              spec,
              title: safeText(data.title, 240) || spec,
              version: safeText(data.version, 80),
            });
          } catch (error) {
            console.error('[dsh-mall] could not open DSH install dialog', error);
          }
        }
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
      }, [postNativeReady]);

      return h(
        'div',
        { className: 'dsh-mall-shell', style: shellStyle, 'data-plugin': PLUGIN },
        h('iframe', {
          ref: frameRef,
          src: src || 'about:blank',
          title: 'DSH 集市',
          className: 'dsh-mall-frame',
          style: frameStyle,
          allow: 'clipboard-write',
          onLoad: postNativeReady,
        }),
      );
    }

    const inject = ['slots'];

    function apply(ctx) {
      const stops = [];
      const mountSlot = (slotName, options, label) => {
        try {
          const stop = ctx.slots.inject(slotName, () => {
            try {
              return ctx.slots.register(
                { ...options, name: slotName, label: () => label },
                (ownerProps = {}) => h(MallFrame, { ownerProps }),
              );
            } catch (error) {
              console.error(`[dsh-mall] failed to register ${slotName}`, error);
              return () => {};
            }
          });
          if (typeof stop === 'function') stops.push(stop);
        } catch (error) {
          console.error(`[dsh-mall] failed to wait for ${slotName}`, error);
        }
      };

      mountSlot('plugins.tab', { id: PLUGIN, order: -2 }, 'DSH 集市');
      mountSlot('settings.section', { id: PLUGIN, order: 39 }, 'DSH 集市');

      if (ctx.effect) {
        ctx.effect(() => () => {
          for (const stop of stops.splice(0)) {
            try { stop(); } catch { /* ignore slot disposal failures */ }
          }
        }, 'dsh-mall: embedded pages');
      }
    }

    return { name: PLUGIN, inject, apply };
  },
});
