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
import re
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

    ok("CACHE_NAME = 'pay119-v12'" in sw, "sw.js 캐시 이름 pay119-v12")
    ok("cache: 'no-store'" in sw, "sw.js 네트워크 요청 no-store(네트워크 우선)")
    ok("ignoreSearch: true" in sw, "sw.js 캐시 찾을 때 ?v= 쿼리 무시")
    ok("self.skipWaiting()" in sw, "sw.js install에서 skipWaiting")
    ok("self.clients.claim()" in sw, "sw.js activate에서 clients.claim")
    ok("caches.delete(k)" in sw, "sw.js activate에서 예전 캐시 삭제")
    ok("req.mode === 'navigate'" in sw, "sw.js 페이지 이동 요청 처리")
    ok("self.addEventListener('message'" in sw, "sw.js 페이지 메시지(SKIP_WAITING) 처리")

    ok('href="styles.css?v=12"' in html, "index.html styles.css?v=12")
    ok('src="calc.js?v=12"' in html, "index.html calc.js?v=12")
    ok('src="app.js?v=12"' in html, "index.html app.js?v=12")

    ok("updateViaCache: 'none'" in app, "app.js updateViaCache: 'none'")
    ok("'controllerchange'" in app, "app.js controllerchange 자동 새로고침")
    ok("'visibilitychange'" in app, "app.js 화면 복귀 시 업데이트 확인")
    ok("APP_VERSION = 'v12'" in app, "app.js 버전 v12 표시")
    ok("swReloading" in app, "app.js 이중 새로고침 방지 플래그(swReloading)")

    # 화면 테마 8종 — CSS에 테마별 정의·밝은 그라데이션·글자색(잉크)이 모두 있는지
    theme_names = ("clean", "fire", "pastel", "coral", "peach", "mint", "lavender", "classic")
    for name in theme_names:
        sel = ':root[data-theme="%s"]' % name
        ok(sel in css, "styles.css %s 테마 정의" % name)
        ok(css.count(sel) >= 2, "styles.css %s 테마 라이트+다크 정의" % name)
        m = re.search(re.escape(sel) + r"\s*\{([^}]*)\}", css)
        block = m.group(1) if m else ""
        ok("--header-ink:" in block and "--hero-ink:" in block, "styles.css %s --header-ink/--hero-ink" % name)
        ok("--header-from:" in block and "--header-to:" in block, "styles.css %s 헤더 그라데이션" % name)
        ok("--hero-from:" in block and "--hero-to:" in block, "styles.css %s 히어로 그라데이션" % name)
    # 칙칙한 어두운 끝색(버건디·남색)이 남아 있지 않은지
    for old in ("#7A1029", "#7F1029", "#0F3FA8", "#3C5C82", "#172C6B"):
        ok(old.lower() not in css.lower(), "styles.css에 칙칙한 옛 색 %s 없음" % old)
    ok("rgba(15, 23, 42, .08)" in css, "app-header 그림자 완화(rgba(15, 23, 42, .08))")
    # 파스텔 5종은 달력 배지가 틴트 배경 + 진한 글자
    for name in ("pastel", "coral", "peach", "mint", "lavender"):
        ok(':root[data-theme="%s"] .badge.shift-주' % name in css, "styles.css %s 파스텔 배지" % name)
    ok("THEMES = ['clean', 'fire', 'pastel', 'coral', 'peach', 'mint', 'lavender', 'classic']" in app, "app.js 테마 8종 목록")
    ok("DEFAULT_THEME = 'clean'" in app, "app.js 기본 테마 clean")
    ok('document.documentElement.setAttribute(\'data-theme\'' in app, "app.js data-theme 적용")
    ok('.theme-grid { display: grid; grid-template-columns: 1fr 1fr;' in css, "styles.css 테마 그리드 2열")

    # 센터 당직팀(센1·센2·센3팀) 글자색 — 라이트/다크 색상과 규칙
    light_root = re.search(r"\n:root \{(.*?)\n\}", css, re.S)
    light_block = light_root.group(1) if light_root else ""
    dark_root = re.search(r"@media \(prefers-color-scheme: dark\) \{\s*:root \{(.*?)\n  \}", css, re.S)
    dark_block = dark_root.group(1) if dark_root else ""
    team_light = {"1": "#2563EB", "2": "#047857", "3": "#C2410C"}
    team_dark = {"1": "#60A5FA", "2": "#34D399", "3": "#FBBF24"}
    for n in ("1", "2", "3"):
        ok("--cp-t%s: %s" % (n, team_light[n]) in light_block, "styles.css 센%s팀 라이트 색(--cp-t%s %s)" % (n, n, team_light[n]))
        ok("--cp-t%s: %s" % (n, team_dark[n]) in dark_block, "styles.css 센%s팀 다크 색(--cp-t%s %s)" % (n, n, team_dark[n]))
        m_rule = re.search(r"\.cal-cell \.cp\.cp-t%s[^{]*\{([^}]*)\}" % n, css)
        rule = m_rule.group(1) if m_rule else ""
        ok("color: var(--cp-t%s)" % n in rule, "styles.css .cp.cp-t%s 글자색" % n)
        ok("font-weight: 700" in rule, "styles.css .cp.cp-t%s 글자 두께 700" % n)
        ok("height" not in rule, "styles.css .cp.cp-t%s 높이/줄높이 미변경" % n)
        ok(".day-head .cp-line.cp-t%s" % n in css, "styles.css 상세 모달 .cp-line.cp-t%s 같은 색" % n)
    ok("class=\"cp cp-t' + cp.centerTeam" in app, "app.js 달력 센터 당직팀에 cp-t 클래스")
    ok("state.settings.mode === 'office'" in app and "background:var(--cp-t1)" in app, "app.js 상황실 범례에 팀별 색 힌트")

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
