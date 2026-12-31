/* 119근무수당 서비스 워커 — 홈 화면 앱 자동 업데이트 + 오프라인 지원
 *  - HTML·CSS·JS·매니페스트(앱 껍데기)는 **네트워크 우선**:
 *    온라인이면 늘 서버에서 최신 파일을 받아(cache: 'no-store') 그대로 보여 주고, 받은 사본으로 캐시를 갱신합니다.
 *    아이폰 홈 화면 앱이 예전 화면에 머무는 문제를 막기 위한 것입니다.
 *  - 아이콘·이미지는 **캐시 우선 + 뒤에서 갱신**(거의 바뀌지 않음).
 *  - 오프라인이거나 네트워크가 느리면(4초) 캐시로 응답합니다. 캐시를 찾을 때는 ?v= 같은 쿼리를 무시합니다.
 *  파일을 수정해 배포할 때는 CACHE_NAME의 버전을 올려 주세요.
 */
var CACHE_NAME = 'pay119-v20';
var NETWORK_TIMEOUT_MS = 4000;
var ASSETS = [
  './',
  './index.html',
  './styles.css',
  './calc.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

/* ---------- 도우미 ---------- */

// 앱 껍데기(HTML·CSS·JS·manifest) 요청인지 — 쿼리(?v=8)는 무시하고 확장자로 판단합니다.
function isShellRequest(url) {
  var p = String(url.pathname || '').toLowerCase();
  if (!p || p.charAt(p.length - 1) === '/') return true;            // 디렉터리(홈) 요청
  if (/\.(html?|css|js|mjs|json|webmanifest)$/.test(p)) return true;
  return false;
}

// 아이콘·이미지 — 캐시 우선
function isImageRequest(url) {
  return /\.(png|jpe?g|gif|webp|svg|ico|avif|bmp)$/i.test(String(url.pathname || ''));
}

function cacheable(res) {
  return !!res && res.status === 200 && (res.type === 'basic' || res.type === 'default');
}

function storeInCache(event, req, res) {
  var copy = res.clone();
  var job = caches.open(CACHE_NAME).then(function (cache) { return cache.put(req, copy); }).catch(function () {});
  try { event.waitUntil(job); } catch (e) { /* ignore */ }
  return job;
}

// 캐시에서 찾기 — 배포 때 ?v=가 바뀌어도 예전 사본을 찾을 수 있게 쿼리를 무시합니다.
function fromCache(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return caches.match(req);
  }).catch(function () { return undefined; });
}

function fromShellFallback() {
  return caches.match('./index.html', { ignoreSearch: true }).then(function (r) {
    return r || caches.match('./');
  }).catch(function () { return undefined; });
}

// 네트워크 우선: 서버 응답을 먼저 주고, 실패하거나 느리면 캐시로 응답합니다.
function networkFirst(event, req, fallbackUrl) {
  var network = fetch(req, { cache: 'no-store' }).then(function (res) {
    if (cacheable(res)) storeInCache(event, req, res);
    return res;
  });

  return new Promise(function (resolve) {
    var settled = false;
    function done(res) { if (settled || !res) return; settled = true; resolve(res); }
    function fallback() {
      fromCache(req).then(function (hit) {
        if (hit) { done(hit); return; }
        if (fallbackUrl) {
          fromShellFallback().then(function (r) { done(r || Response.error()); });
        } else {
          done(Response.error());
        }
      });
    }
    var timer = setTimeout(function () { fallback(); }, NETWORK_TIMEOUT_MS);
    network.then(function (res) { clearTimeout(timer); done(res); })
      .catch(function () { clearTimeout(timer); fallback(); });
  });
}

// 캐시 우선 + 뒤에서 갱신 (아이콘·이미지)
function cacheFirst(event, req) {
  return fromCache(req).then(function (hit) {
    var network = fetch(req).then(function (res) {
      if (cacheable(res)) storeInCache(event, req, res);
      return res;
    }).catch(function () { return hit; });
    return hit || network;
  });
}

/* ---------- 수명 주기 ---------- */

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        // 일부 파일이 없어도 설치는 끝나도록 하나씩 담습니다.
        return Promise.all(ASSETS.map(function (url) {
          return cache.add(url).catch(function () { return null; });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* ---------- 요청 처리 ---------- */

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // 페이지 이동(홈 화면 앱 실행·새로고침) — 네트워크 우선, 실패하면 캐시된 index.html
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(event, req, './index.html'));
    return;
  }

  if (isImageRequest(url)) {
    event.respondWith(cacheFirst(event, req));
    return;
  }

  // HTML·CSS·JS·manifest 등 앱 껍데기 — 네트워크 우선
  if (isShellRequest(url)) {
    event.respondWith(networkFirst(event, req, null));
    return;
  }

  // 그 밖의 같은 출처 GET — 캐시 우선(뒤에서 갱신)
  event.respondWith(cacheFirst(event, req));
});

/* ---------- 페이지에서 보내는 요청 ---------- */

self.addEventListener('message', function (event) {
  var data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    if (typeof self.skipWaiting === 'function') self.skipWaiting();
    return;
  }
  if (data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }).then(function () {
        return caches.open(CACHE_NAME).then(function (cache) {
          return Promise.all(ASSETS.map(function (url) {
            return cache.add(url).catch(function () { return null; });
          }));
        });
      }).catch(function () {})
    );
  }
});
