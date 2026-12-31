#!/usr/bin/env python3
"""
UI 스모크 테스트 러너 (브라우저 대신 QuickJS + 최소 DOM 흉내내기)
  pip install quickjs
  python3 tests/run_ui_smoke.py

index.html의 요소 id, calc.js, app.js를 불러온 뒤 tests/ui_smoke.js를 실행합니다.
실제 브라우저 렌더링(레이아웃·CSS)은 확인하지 않고, 화면 로직·저장·모달 흐름만 점검합니다.
"""
import json
import os
import sys

try:
    import quickjs
except ImportError:
    print("python `quickjs` 패키지가 필요합니다: pip install quickjs")
    sys.exit(2)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def read(name):
    return open(os.path.join(ROOT, name), encoding="utf-8").read()


def static_checks():
    """화면 로직으로 확인하기 어려운 부분(서비스 워커·캐시 무효화 표기)을 파일 내용으로 점검한다."""
    passed = 0
    failures = []

    def ok(cond, msg):
        nonlocal passed
        if cond:
            passed += 1
        else:
            failures.append(msg)

    sw = read("sw.js")
    html = read("index.html")
    app = read("app.js")
    css = read("styles.css")

    ok("CACHE_NAME = 'pay119-v9'" in sw, "sw.js 캐시 이름 pay119-v9")
    ok("cache: 'no-store'" in sw, "sw.js 네트워크 요청 no-store(네트워크 우선)")
    ok("ignoreSearch: true" in sw, "sw.js 캐시 찾을 때 ?v= 쿼리 무시")
    ok("self.skipWaiting()" in sw, "sw.js install에서 skipWaiting")
    ok("self.clients.claim()" in sw, "sw.js activate에서 clients.claim")
    ok("caches.delete(k)" in sw, "sw.js activate에서 예전 캐시 삭제")
    ok("req.mode === 'navigate'" in sw, "sw.js 페이지 이동 요청 처리")
    ok("self.addEventListener('message'" in sw, "sw.js 페이지 메시지(SKIP_WAITING) 처리")

    ok('href="styles.css?v=9"' in html, "index.html styles.css?v=9")
    ok('src="calc.js?v=9"' in html, "index.html calc.js?v=9")
    ok('src="app.js?v=9"' in html, "index.html app.js?v=9")

    ok("updateViaCache: 'none'" in app, "app.js updateViaCache: 'none'")
    ok("'controllerchange'" in app, "app.js controllerchange 자동 새로고침")
    ok("'visibilitychange'" in app, "app.js 화면 복귀 시 업데이트 확인")
    ok("APP_VERSION = 'v9'" in app, "app.js 버전 v9 표시")
    ok("swReloading" in app, "app.js 이중 새로고침 방지 플래그(swReloading)")

    # 화면 테마 4종 — CSS에 테마별 정의가 모두 있는지
    for name in ("clean", "fire", "pastel", "classic"):
        sel = ':root[data-theme="%s"]' % name
        ok(sel in css, "styles.css %s 테마 정의" % name)
        ok(css.count(sel) >= 2, "styles.css %s 테마 라이트+다크 정의" % name)
    ok("THEMES = ['clean', 'fire', 'pastel', 'classic']" in app, "app.js 테마 4종 목록")
    ok("DEFAULT_THEME = 'clean'" in app, "app.js 기본 테마 clean")
    ok('document.documentElement.setAttribute(\'data-theme\'' in app, "app.js data-theme 적용")

    print("\n■ 정적 점검(서비스 워커·버전 표기)")
    if failures:
        for f in failures:
            print("  ✗ " + f)
    print("정적 통과 %d건" % passed + (", 실패 %d건" % len(failures) if failures else ""))
    return passed, len(failures)


def main():
    ctx = quickjs.Context()
    ctx.add_callable("__print", lambda s: print(s, flush=True))

    def drain_jobs(_tag=None):
        """QuickJS 엔진의 Promise 마이크로태스크를 모두 실행한다.
        (askConfirm().then(...) 처럼 클릭 뒤 이어지는 코드를 테스트에서 기다리기 위함)"""
        n = 0
        while ctx.execute_pending_job():
            n += 1
            if n > 10000:
                break
        return n

    ctx.add_callable("__drainJobs", drain_jobs)
    ctx.eval("""
      var console = {
        log: function () {
          var parts = [];
          for (var i = 0; i < arguments.length; i++) parts.push(String(arguments[i]));
          __print(parts.join(' '));
        }
      };
    """)
    ctx.eval(open(os.path.join(HERE, "dom_shim.js"), encoding="utf-8").read())
    ctx.eval("__initIndexHtml(%s)" % json.dumps(read("index.html")))
    ctx.eval(read("calc.js"))
    ctx.eval(read("app.js"))
    ctx.eval(open(os.path.join(HERE, "ui_smoke.js"), encoding="utf-8").read())
    failed = ctx.eval("window.__TEST_FAILED || 0")
    _, static_failed = static_checks()
    return 0 if failed == 0 and static_failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
