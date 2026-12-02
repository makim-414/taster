// The in-frame half of every Taster widget: the MCP Apps postMessage protocol (spec 2026-01-26) with no SDK and no
// external script, the host's theme, and the one way a choice goes back: ui/update-model-context and ui/message (a user
// message the agent acts on). Server tool calls are only for pictures and live preview data; a widget that cannot make
// them still lets the user choose. Inlined into each widget page by packages/engine/apps/apps.mjs.
(function () {
  var nextId = 1;
  var pending = new Map();
  var handlers = { result: null, input: null, context: null };
  var post = function (msg) {
    window.parent.postMessage(Object.assign({ jsonrpc: '2.0' }, msg), '*');
  };
  var request = function (method, params, timeout) {
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      var timer = setTimeout(function () {
        pending.delete(id);
        reject(new Error(method + ' timed out'));
      }, timeout || 15000);
      pending.set(id, { resolve: resolve, reject: reject, timer: timer });
      post({ id: id, method: method, params: params });
    });
  };
  var notify = function (method, params) {
    post({ method: method, params: params });
  };

  function applyHost(ctx) {
    if (!ctx) return;
    var root = document.documentElement;
    if (ctx.theme === 'light' || ctx.theme === 'dark') root.setAttribute('data-host-theme', ctx.theme);
    var vars = ctx.styles && ctx.styles.variables;
    if (vars) {
      for (var k in vars) {
        if (vars[k] && /^--[\w-]+$/.test(k)) root.style.setProperty(k, vars[k]);
      }
    }
    if (ctx.styles && ctx.styles.css && ctx.styles.css.fonts) {
      var s = document.createElement('style');
      s.textContent = ctx.styles.css.fonts;
      document.head.appendChild(s);
    }
  }

  window.addEventListener('message', function (e) {
    if (e.source !== window.parent) return;
    var m = e.data;
    if (!m || m.jsonrpc !== '2.0') return;
    if (m.id != null && !m.method && pending.has(m.id)) {
      var p = pending.get(m.id);
      pending.delete(m.id);
      clearTimeout(p.timer);
      if (m.error) p.reject(new Error(m.error.message || 'error'));
      else p.resolve(m.result);
      return;
    }
    if (m.method === 'ui/notifications/tool-result' && handlers.result) handlers.result(m.params || {});
    else if (m.method === 'ui/notifications/tool-input' && handlers.input) handlers.input((m.params && m.params.arguments) || {});
    else if (m.method === 'ui/notifications/host-context-changed') applyHost(m.params);
    else if (m.method === 'ui/resource-teardown' && m.id != null) post({ id: m.id, result: {} });
    else if (m.method === 'ping' && m.id != null) post({ id: m.id, result: {} });
  });

  var lastSize = '';
  function resize() {
    var r = document.documentElement.getBoundingClientRect();
    var size = Math.ceil(r.width) + 'x' + Math.ceil(r.height);
    if (size === lastSize) return;
    lastSize = size;
    notify('ui/notifications/size-changed', { width: Math.ceil(r.width), height: Math.ceil(r.height) });
  }

  var T = (window.Taster = {
    host: null,
    /** Handshake, then the tool result arrives at onResult with the structuredContent the server added. */
    connect: function (name, onResult) {
      handlers.result = function (params) {
        onResult(params.structuredContent || null, params);
        requestAnimationFrame(resize);
      };
      if (window.ResizeObserver) new ResizeObserver(resize).observe(document.documentElement);
      return request('ui/initialize', {
        protocolVersion: '2026-01-26',
        appInfo: { name: name, version: '1' },
        appCapabilities: { availableDisplayModes: ['inline'] },
      })
        .then(function (r) {
          T.host = r || {};
          applyHost(r && r.hostContext);
          notify('ui/notifications/initialized', {});
          resize();
          return r;
        })
        .catch(function (err) {
          T.status('This chat could not start the picker: ' + err.message);
        });
    },
    /** A server tool, for pictures and preview data. Rejects when the host does not route widget tool calls. */
    call: function (name, args) {
      return request('tools/call', { name: name, arguments: args || {} }, 30000).then(function (r) {
        if (r && r.isError) throw new Error(((r.content || [])[0] || {}).text || name + ' failed');
        return r;
      });
    },
    /**
     * Hands the choice to the agent: the model context first (read on the next turn), then a user message in the chat,
     * which the agent answers. Resolves with which of the two the host took.
     */
    send: function (text) {
      var took = { context: false, message: false };
      var block = [{ type: 'text', text: text }];
      return request('ui/update-model-context', { content: block })
        .then(function () { took.context = true; }, function () {})
        .then(function () { return request('ui/message', { role: 'user', content: block }); })
        .then(function () { took.message = true; }, function () {})
        .then(function () { return took; });
    },
    /** A picture from the app-only widget_image tool, as a data URL, or null. */
    image: function (kind, id, theme) {
      return T.call('widget_image', { kind: kind, id: id, theme: theme || 'light' })
        .then(function (r) {
          var img = (r.content || []).find(function (c) { return c.type === 'image'; });
          return img ? 'data:' + img.mimeType + ';base64,' + img.data : null;
        })
        .catch(function () { return null; });
    },
    openLink: function (url) {
      return request('ui/open-link', { url: url }).catch(function () {});
    },
    /**
     * Whether a typeface draws here: a face the host or the page already declared (document.fonts), one installed on
     * the machine (a width test against two generic fallbacks), or, failing both, a Google Fonts stylesheet for the
     * first face (allowed by the widget's CSP). A preview is shown only when this says loaded.
     */
    fontReady: function (stack) {
      var first = String(stack || '').split(',')[0].trim().replace(/^["']|["']$/g, '');
      if (!first) return Promise.resolve({ family: null, loaded: false });
      var check = function () {
        return document.fonts.load('16px "' + first + '"', 'Aa\uAC00').catch(function () {}).then(function () {
          var loaded = false;
          document.fonts.forEach(function (f) {
            if (f.family.replace(/["']/g, '') === first && f.status === 'loaded') loaded = true;
          });
          if (loaded) return true;
          var ctx = document.createElement('canvas').getContext('2d');
          var width = function (font) {
            ctx.font = font;
            return ctx.measureText('Hamburgefonstiv 0123 \uAC00\uB098').width;
          };
          return ['serif', 'monospace'].every(function (g) {
            return width('32px "' + first + '", ' + g) !== width('32px ' + g);
          });
        });
      };
      return check().then(function (ok) {
        if (ok) return { family: first, loaded: true };
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(first).replace(/%20/g, '+') + ':wght@400;500;600;700&display=swap';
        var linked = new Promise(function (resolve) {
          link.onload = resolve;
          link.onerror = resolve;
          setTimeout(resolve, 4000);
        });
        document.head.appendChild(link);
        return linked.then(check).then(function (loaded) { return { family: first, loaded: loaded }; });
      });
    },
    status: function (text) {
      var s = document.getElementById('status');
      if (s) s.textContent = text;
    },
    resize: resize,
    /** el('button', { class: 'x', onclick: fn, 'aria-pressed': 'false' }, 'text', child) */
    el: function (tag, attrs) {
      var node = document.createElement(tag);
      for (var k in attrs || {}) {
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k.slice(0, 2) === 'on' && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else if (k === 'style' && typeof v === 'object') for (var p in v) node.style.setProperty(p, v[p]);
        else node.setAttribute(k, v === true ? '' : String(v));
      }
      for (var i = 2; i < arguments.length; i++) {
        var c = arguments[i];
        if (c == null || c === false) continue;
        node.append(c && c.nodeType ? c : String(c));
      }
      return node;
    },
  });
})();
