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
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
