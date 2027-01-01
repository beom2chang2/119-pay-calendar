#!/usr/bin/env python3
"""
서비스 워커(sw.js) 동작 테스트 — 브라우저 없이 QuickJS로 Cache/fetch를 흉내 내어 확인합니다.
  pip install quickjs
  python3 tests/run_sw_tests.py

점검 항목
  · 앱 껍데기(HTML·CSS·JS)는 네트워크 우선: 온라인이면 서버의 새 파일을 주고 캐시도 갱신
  · 오프라인이면 캐시로 응답(배포 때 ?v=가 바뀌어도 예전 사본을 찾음)
  · 페이지 이동은 오프라인일 때 캐시된 index.html로 폴백
  · 아이콘·이미지는 캐시 우선 + 뒤에서 갱신
  · 네트워크가 느리면(4초) 캐시로 응답
  · activate에서 예전 캐시 정리 · 페이지의 CLEAR_CACHES 메시지 처리
"""
import os
import sys

try:
    import quickjs
except ImportError:
    print("python `quickjs` 패키지가 필요합니다: pip install quickjs")
    sys.exit(2)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BASE = "https://x.test/apps/119-pay-calendar/"

SETUP_JS = r"""
var console = { log: function () { var p = []; for (var i = 0; i < arguments.length; i++) p.push(String(arguments[i])); __print(p.join(' ')); } };
var __BASE = '%BASE%';
var __net = {};          // 네트워크에 있는 파일: url -> Res
var __offline = false;
var __slow = false;
var __requests = [];     // fetch 호출 기록
var __timers = [];       // setTimeout 기록

function Res(body, status, type) { this._body = body; this.status = (status === undefined ? 200 : status); this.type = type || 'basic'; }
Res.prototype.clone = function () { return new Res(this._body, this.status, this.type); };

var Response = { error: function () { return new Res('', 0, 'error'); } };

function URL(u) {
  u = String(u);
  var m = /^(?:[a-z]+:)?\/\/([^\/?#]*)([^?#]*)(\?[^#]*)?/i.exec(u);
  this.href = u;
  this.origin = 'https://x.test';
  this.pathname = m ? (m[2] || '/') : u;
  this.search = m && m[3] ? m[3] : '';
}

var setTimeout = function (fn) { __timers.push({ fn: fn, active: true }); return __timers.length; };
var clearTimeout = function (id) { if (__timers[id - 1]) __timers[id - 1].active = false; };
function __fireTimers() {
  for (var i = 0; i < __timers.length; i++) {
    if (__timers[i].active) { __timers[i].active = false; __timers[i].fn(); }
  }
}

var __handlers = {};
var self = {
  location: { origin: 'https://x.test' },
  addEventListener: function (t, fn) { (__handlers[t] = __handlers[t] || []).push(fn); },
  skipWaiting: function () { self.__skipped = true; },
  clients: { claim: function () { self.__claimed = true; return Promise.resolve(); } }
};

function __abs(u) {
  u = String(u);
  if (/^https?:\/\//i.test(u)) return u;
  return __BASE + u.replace(/^\.\//, '');
}
function __reqUrl(req) { return __abs(req.url || req); }

var __cache = {};   // 캐시 이름 -> { url -> Res }
var caches = {
  open: function (name) {
    __cache[name] = __cache[name] || {};
    var store = __cache[name];
    return Promise.resolve({
      put: function (req, res) { store[__reqUrl(req)] = res; return Promise.resolve(); },
      add: function (url) { store[__abs(url)] = new Res('pre:' + String(url)); return Promise.resolve(); }
    });
  },
  keys: function () { return Promise.resolve(Object.keys(__cache)); },
  delete: function (name) { var had = !!__cache[name]; delete __cache[name]; return Promise.resolve(had); },
  match: function (req, opts) {
    var url = __reqUrl(req);
    var names = Object.keys(__cache);
    for (var i = 0; i < names.length; i++) {
      var m = __cache[names[i]];
      if (m[url]) return Promise.resolve(m[url]);
      if (opts && opts.ignoreSearch) {
        var base = url.split('?')[0];
        var stored = Object.keys(m);
        for (var j = 0; j < stored.length; j++) {
          if (stored[j].split('?')[0] === base) return Promise.resolve(m[stored[j]]);
        }
      }
    }
    return Promise.resolve(undefined);
  }
};

var fetch = function (req, init) {
  var url = __reqUrl(req);
  __requests.push({ url: url, cache: init && init.cache });
  if (__offline) return Promise.reject(new Error('offline'));
  if (__slow) return new Promise(function () { });
  var res = __net[url];
  return res ? Promise.resolve(res) : Promise.reject(new Error('not found: ' + url));
};

var __result = null;
function runFetch(req) {
  var ev = {
    request: req, responded: null, waits: [], __done: false,
    respondWith: function (p) { this.responded = p; },
    waitUntil: function (p) { this.waits.push(p); }
  };
  var fns = __handlers['fetch'] || [];
  for (var i = 0; i < fns.length; i++) fns[i](ev);
  __result = null;
  if (ev.responded && ev.responded.then) ev.responded.then(function (r) { __result = r; });
  return ev;
}
function get(url, mode) { return { url: url, method: 'GET', mode: mode || 'default' }; }
function url(p) { return __BASE + p; }
"""

TEST_JS = r"""
var passed = 0, failures = [];
function ok(c, m) { if (c) { passed++; } else { failures.push(m); console.log('  ✗ ' + m); } }
function body(p) { return __result ? __result._body : null; }
function status(p) { return __result ? __result.status : null; }
function cached(p) { var c = __cache['pay119-v24'] || {}; return c[url(p)] ? c[url(p)]._body : null; }

console.log('\n■ SW 1. install — 캐시 생성 · skipWaiting');
var installEv = { waits: [], waitUntil: function (p) { this.waits.push(p); } };
(__handlers['install'] || []).forEach(function (fn) { fn(installEv); });
__drain();
ok(!!__cache['pay119-v24'], 'install 후 pay119-v24 캐시 생성');
ok(cached('index.html') === 'pre:./index.html', 'install에서 index.html을 캐시에 담음');
ok(self.__skipped === true, 'install에서 skipWaiting 호출');

console.log('\n■ SW 2. 온라인 — 앱 껍데기는 네트워크 우선(새 파일 즉시 반영 + 캐시 갱신)');
__offline = false;
__net[url('styles.css')] = new Res('body{color:red}');
runFetch(get(url('styles.css')));
__drain();
ok(body() === 'body{color:red}', '온라인이면 서버의 새 CSS를 그대로 응답');
ok(cached('styles.css') === 'body{color:red}', '받은 새 CSS로 캐시 갱신');
ok(__requests[__requests.length - 1].cache === 'no-store', '앱 껍데기 요청은 cache:no-store로 나감');
__offline = false;
__net[url('app.js')] = new Res('// v8');
__net[url('app.js?v=8')] = new Res('// v8');
runFetch(get(url('app.js?v=8')));
__drain();
ok(body() === '// v8', '?v=8이 붙은 JS도 네트워크에서 받아 응답');
ok(cached('app.js?v=8') === '// v8', '?v=8 주소로 캐시에 저장');

console.log('\n■ SW 3. 오프라인 — 캐시로 응답(쿼리 무시하고 예전 사본 찾기)');
__offline = true;
runFetch(get(url('styles.css?v=8')));
__drain();
ok(body() === 'body{color:red}', '오프라인이면 ?v=8 요청도 캐시된 CSS로 응답');
runFetch(get(url('app.js')));
__drain();
ok(body() === 'pre:./app.js', '오프라인이면 캐시된 JS로 응답');
delete __cache['pay119-v24'][url('app.js')];       /* install 때 담은 사본을 지워 쿼리 붙은 사본만 남김 */
__cache['pay119-v24'][url('app.js?v=8')] = new Res('// v8');
runFetch(get(url('app.js')));
__drain();
ok(body() === '// v8', '오프라인이면 쿼리 없는 요청도 ?v= 캐시 사본으로 응답');

console.log('\n■ SW 4. 페이지 이동 — 오프라인 폴백');
runFetch(get(url('index.html'), 'navigate'));
__drain();
ok(body() === 'pre:./index.html', '오프라인 페이지 이동은 캐시된 index.html로 폴백');
__offline = false;
__net[url('index.html')] = new Res('<!doctype html>v8');
runFetch(get(url('index.html'), 'navigate'));
__drain();
ok(body() === '<!doctype html>v8', '온라인 페이지 이동은 서버의 최신 HTML');
__offline = true;
runFetch(get(url(''), 'navigate'));
__drain();
ok(__result && __result.type !== 'error', '오프라인 루트 이동은 캐시된 첫 화면으로 폴백');

console.log('\n■ SW 5. 아이콘·이미지 — 캐시 우선 + 뒤에서 갱신');
__offline = false;
ok(cached('icons/icon-192.png') === 'pre:./icons/icon-192.png', '준비: 아이콘이 캐시에 있음');
__net[url('icons/icon-192.png')] = new Res('NEW-ICON');
runFetch(get(url('icons/icon-192.png')));
__drain();
ok(body() === 'pre:./icons/icon-192.png', '이미지는 캐시 우선(서버에 새 파일이 있어도 캐시로 즉시 응답)');
ok(cached('icons/icon-192.png') === 'NEW-ICON', '뒤에서 받은 새 이미지로 캐시 갱신');

console.log('\n■ SW 6. 네트워크가 느릴 때 — 4초 뒤 캐시로 응답');
__offline = false;
__slow = true;
runFetch(get(url('calc.js?v=8')));
__drain();
ok(__result === null, '느린 네트워크에서는 곧바로 응답하지 않고 기다림');
__cache['pay119-v24'][url('calc.js?v=8')] = new Res('// cached calc');
__fireTimers();
__drain();
ok(body() === '// cached calc', '4초가 지나면 캐시된 파일로 응답');
__slow = false;

console.log('\n■ SW 7. 캐시에 없는 파일 + 오프라인 — 오류 응답(빈 화면 대신 캐시 폴백 없음)');
__offline = true;
runFetch(get(url('nothing.js')));
__drain();
ok(__result && __result.type === 'error', '캐시에 없고 오프라인이면 오류 응답');

console.log('\n■ SW 8. activate — 예전 캐시 정리 · clients.claim');
__offline = false;
var oldCss = new Res('old');
var evOpen = null;
caches.open('pay119-v7').then(function (c) { c.put({ url: url('styles.css') }, oldCss); });
caches.open('pay119-v18').then(function (c) { c.put({ url: url('app.js') }, oldCss); });
caches.open('pay119-v20').then(function (c) { c.put({ url: url('app.js') }, oldCss); });
caches.open('pay119-v21').then(function (c) { c.put({ url: url('app.js') }, oldCss); });
caches.open('pay119-v22').then(function (c) { c.put({ url: url('app.js') }, oldCss); });
caches.open('pay119-v23').then(function (c) { c.put({ url: url('app.js') }, oldCss); });
__drain();
var actEv = { waits: [], waitUntil: function (p) { this.waits.push(p); } };
(__handlers['activate'] || []).forEach(function (fn) { fn(actEv); });
__drain();
ok(!__cache['pay119-v7'], 'activate에서 예전 캐시(pay119-v7) 삭제');
ok(!__cache['pay119-v18'], 'activate에서 예전 캐시(pay119-v18) 삭제');
ok(!__cache['pay119-v20'], 'activate에서 예전 캐시(pay119-v20) 삭제');
ok(!__cache['pay119-v21'], 'activate에서 예전 캐시(pay119-v21) 삭제');
ok(!__cache['pay119-v22'], 'activate에서 예전 캐시(pay119-v22) 삭제');
ok(!__cache['pay119-v23'], 'activate에서 직전 캐시(pay119-v23) 삭제');
ok(!!__cache['pay119-v24'], 'activate 후에도 현재 캐시(pay119-v24)는 유지');
ok(self.__claimed === true, 'activate에서 clients.claim 호출');

console.log('\n■ SW 9. 페이지 메시지 — CLEAR_CACHES · SKIP_WAITING');
var msgEv = { data: { type: 'SKIP_WAITING' }, waits: [], waitUntil: function (p) { this.waits.push(p); } };
(__handlers['message'] || []).forEach(function (fn) { fn(msgEv); });
ok(self.__skipped === true, 'SKIP_WAITING 메시지 처리');
delete __cache['pay119-v24'];
msgEv = { data: { type: 'CLEAR_CACHES' }, waits: [], waitUntil: function (p) { this.waits.push(p); } };
(__handlers['message'] || []).forEach(function (fn) { fn(msgEv); });
__drain();
ok(!!__cache['pay119-v24'] && cached('index.html') === 'pre:./index.html', 'CLEAR_CACHES 후 앱 파일을 다시 채움');

console.log('\n================================================');
console.log('SW 통과 ' + passed + '건' + (failures.length ? ', 실패 ' + failures.length + '건' : ''));
if (failures.length) { console.log('실패 목록:'); failures.forEach(function (f) { console.log('  - ' + f); }); }
console.log(failures.length ? '❌ 서비스 워커 테스트 실패' : '✅ 서비스 워커 테스트 모두 통과');
globalThis.__SW_FAILED = failures.length;
"""


def main():
    ctx = quickjs.Context()
    ctx.add_callable("__print", lambda s: print(s, flush=True))

    def drain_jobs(_tag=None):
        n = 0
        while ctx.execute_pending_job():
            n += 1
            if n > 10000:
                break
        return n

    ctx.add_callable("__drain", drain_jobs)
    ctx.eval(SETUP_JS.replace("%BASE%", BASE))
    ctx.eval(open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read())
    ctx.eval(TEST_JS)
    failed = ctx.eval("globalThis.__SW_FAILED || 0")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
