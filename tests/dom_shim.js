/*
 * 테스트용 아주 작은 DOM 흉내내기 (QuickJS 전용)
 * 브라우저 없이 app.js의 렌더·모달·저장 흐름을 확인하기 위한 최소 구현입니다.
 * 실제 브라우저 동작과 완전히 같지는 않으며, 단위 테스트(tests/ui_smoke.py)에서만 씁니다.
 */
(function (g) {
  var store = {};
  g.__store = store;
  g.localStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  };

  var elements = {};
  g.__elements = elements;
  g.__modeButtons = [];

  function unesc(s) {
    return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  }

  function mk(id) {
    var el = {
      id: id || '', tag: 'div', _html: '', _text: '', hidden: false, open: false, disabled: false, checked: false,
      value: '', options: [], scrollTop: 0,
      style: {
        _props: {},
        setProperty: function (k, v) { this._props[k] = String(v); },
        getPropertyValue: function (k) { return Object.prototype.hasOwnProperty.call(this._props, k) ? this._props[k] : ''; },
        removeProperty: function (k) { delete this._props[k]; },
        cssText: ''
      },
      _attrs: {}, _listeners: {},
      classList: {
        _s: {},
        add: function (c) { this._s[c] = 1; },
        remove: function (c) { delete this._s[c]; },
        toggle: function (c, f) { if (f === undefined) f = !this._s[c]; if (f) this._s[c] = 1; else delete this._s[c]; return !!f; },
        contains: function (c) { return !!this._s[c]; }
      },
      setAttribute: function (k, v) { this._attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; },
      addEventListener: function (t, fn) { (this._listeners[t] = this._listeners[t] || []).push(fn); },
      appendChild: function (c) {
        /* #modeTabs 에 버튼을 다시 붙이면 실제 DOM처럼 맨 뒤로 옮겨 순서를 바꿉니다. */
        if (this.id === 'modeTabs' && g.__modeButtons && g.__modeButtons.indexOf(c) >= 0) {
          g.__modeButtons.splice(g.__modeButtons.indexOf(c), 1);
          g.__modeButtons.push(c);
        }
        return c;
      },
      remove: function () {},
      click: function () {},
      closest: function () { return null; },
      focus: function () {},
      showModal: function () { this.open = true; },
      close: function () { this.open = false; (this._listeners.close || []).forEach(function (f) { f(); }); },
      querySelectorAll: function (sel) { return qsa(this, sel); },
      querySelector: function () { return null; }
    };
    Object.defineProperty(el, 'innerHTML', {
      get: function () { return this._html; },
      set: function (v) { this._html = String(v); parseInto(this, this._html); }
    });
    Object.defineProperty(el, 'textContent', {
      get: function () { return this._text; },
      set: function (v) { this._text = String(v); }
    });
    Object.defineProperty(el, 'selectedIndex', {
      get: function () {
        for (var i = 0; i < this.options.length; i++) if (this.options[i].value === this.value) return i;
        return -1;
      }
    });
    return el;
  }
  g.__mk = mk;

  function parseInto(parent, html) {
    var re = /<(input|select|textarea|div|span|button|dialog|section|h2|p|form|i|img|label)\b([^>]*)>/g;
    var m;
    var rateInputs = [];
    var swatches = [];
    var rateRows = [];
    if (parent) { parent._rateInputs = rateInputs; parent._swatches = swatches; parent._rateRows = rateRows; }
    // 단가표(.rate-table)의 행 — class(current) 와 data-rank 를 읽어 강조 행을 확인할 수 있게 합니다.
    var tblStart = html.indexOf('<table class="rate-table">');
    if (tblStart >= 0) {
      var tblEnd = html.indexOf('</table>', tblStart);
      var tblHtml = html.slice(tblStart, tblEnd > 0 ? tblEnd : html.length);
      var trRe = /<tr([^>]*)><td>([^<]*)<\/td>([\s\S]*?)<\/tr>/g, trm;
      while ((trm = trRe.exec(tblHtml))) {
        (function (trAttrs, name) {
          var rankM = /data-rank="([^"]*)"/.exec(trAttrs);
          var clsM = /class="([^"]*)"/.exec(trAttrs);
          var cls = (clsM ? clsM[1] : '').split(/\s+/).filter(function (x) { return !!x; });
          var clsSet = cls.reduce(function (a, x) { a[x] = 1; return a; }, {});
          var row = {
            _rank: rankM ? rankM[1] : null,
            _name: name,
            getAttribute: function (k) { return k === 'data-rank' ? this._rank : null; },
            classList: {
              _s: clsSet,
              toggle: function (x, f) { if (f === undefined) f = !this._s[x]; if (f) this._s[x] = 1; else delete this._s[x]; return !!f; },
              contains: function (x) { return !!this._s[x]; }
            },
            querySelector: function (sel) { return sel === 'td' ? { textContent: this._name } : null; }
          };
          rateRows.push(row);
        })(trm[1], unesc(trm[2].trim()));
      }
    }
    while ((m = re.exec(html))) {
      var attrsAll = m[2];
      if (m[1] === 'input' && /data-rate="/.test(attrsAll)) {
        (function (attrs) {
          var rate = /data-rate="([^"]+)"/.exec(attrs)[1];
          var key = /data-key="([^"]+)"/.exec(attrs)[1];
          var val = /value="([^"]*)"/.exec(attrs);
          rateInputs.push({ value: val ? val[1] : '', getAttribute: function (k) { return k === 'data-rate' ? rate : (k === 'data-key' ? key : null); } });
        })(attrsAll);
      }
      if (m[1] === 'button' && /class="swatch/.test(attrsAll)) {
        (function (attrs) {
          var c = /data-color="([^"]+)"/.exec(attrs);
          var cls = (/class="([^"]*)"/.exec(attrs) || ['', ''])[1].split(/\s+/);
          swatches.push({
            getAttribute: function (k) { return k === 'data-color' ? (c ? c[1] : null) : null; },
            classList: { _s: cls.reduce(function (a, x) { a[x] = 1; return a; }, {}), toggle: function (x, f) { if (f === undefined) f = !this._s[x]; if (f) this._s[x] = 1; else delete this._s[x]; }, contains: function (x) { return !!this._s[x]; } }
          });
        })(attrsAll);
      }
      var tag = m[1], attrs = m[2];
      var idm = /id="([^"]+)"/.exec(attrs);
      if (!idm) continue;
      var id = idm[1];
      var el = elements[id] || (elements[id] = mk(id));
      el.tag = tag;
      var vm = /value="([^"]*)"/.exec(attrs);
      el.value = vm ? unesc(vm[1]) : '';
      el.checked = /\bchecked\b/.test(attrs);
      el.disabled = /\bdisabled\b/.test(attrs);
      el.hidden = /\bhidden\b/.test(attrs);
      if (tag === 'select') {
        var end = html.indexOf('</select>', m.index);
        var inner = end > 0 ? html.slice(m.index, end) : '';
        var optRe = /<option([^>]*)>([^<]*)<\/option>/g, om;
        var opts = [], firstVal = null, selVal = null;
        while ((om = optRe.exec(inner))) {
          var oattrs = om[1];
          var oval = /value="([^"]*)"/.exec(oattrs);
          var v = oval ? unesc(oval[1]) : unesc(om[2].trim());
          var o = { value: v, text: unesc(om[2]), disabled: /\bdisabled\b/.test(oattrs) };
          opts.push(o);
          if (firstVal === null) firstVal = v;
          if (/\bselected\b/.test(oattrs)) selVal = v;
        }
        el.options = opts;
        el.value = selVal !== null ? selVal : (firstVal !== null ? firstVal : el.value);
      }
      if (tag === 'textarea') {
        var te = html.indexOf('</textarea>', m.index);
        el.value = te > 0 ? unesc(html.slice(m.index + m[0].length, te)) : '';
      }
    }
  }

  function qsa(el, sel) {
    if (sel === 'button' && el.id === 'modeTabs') return g.__modeButtons;
    if (sel === 'input[data-rate]') return el._rateInputs || [];
    if (sel === '.swatch') return el._swatches || [];
    if (sel === '.rate-table tbody tr') return el._rateRows || [];
    return [];
  }

  g.__initIndexHtml = function (html) { parseInto(null, html); };

  g.document = {
    readyState: 'complete',
    documentElement: mk('html'),
    body: mk('body'),
    getElementById: function (id) { return elements[id] || (elements[id] = mk(id)); },
    createElement: function (tag) { var e = mk(''); e.tag = tag; return e; },
    addEventListener: function () {},
    querySelectorAll: function () { return []; }
  };
  g.window = g;
  g.navigator = {};
  /* Pickle 미니앱(웹뷰)처럼 네이티브 대화상자는 동작하지 않는다고 보고, 호출되면 바로 실패시킨다. */
  g.confirm = function () { throw new Error('네이티브 confirm 호출됨 — 미니앱에서는 동작하지 않습니다. askYesNo 를 쓰세요.'); };
  g.alert = function () { throw new Error('네이티브 alert 호출됨 — 미니앱에서는 동작하지 않습니다.'); };
  g.prompt = function () { throw new Error('네이티브 prompt 호출됨 — 미니앱에서는 동작하지 않습니다.'); };
  g.setTimeout = function () { return 1; };
  g.clearTimeout = function () {};
  g.URL = { createObjectURL: function () { return 'blob:test'; }, revokeObjectURL: function () {} };
  g.Blob = function (parts, opts) { this.parts = parts; this.opts = opts; this.size = parts && parts[0] ? (parts[0].length || parts[0].byteLength || 0) : 0; };
  g.FileReader = function () {};
  g.__downloads = [];
})(this);
