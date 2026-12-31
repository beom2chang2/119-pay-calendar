#!/usr/bin/env python3
"""
Node.js가 없는 환경에서 calc.test.mjs를 QuickJS(Python `quickjs` 패키지)로 실행하는 보조 러너.
  pip install quickjs
  python3 tests/run_tests.py

- calc.js를 먼저 평가해 전역 ShiftCalc를 만들고,
- calc.test.mjs에서 `// NODE_ONLY` 표시가 붙은 줄(import/require)만 제거한 뒤 실행합니다.
Node가 있으면 `node tests/calc.test.mjs`를 그대로 쓰면 됩니다.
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


def main():
    calc_src = open(os.path.join(ROOT, "calc.js"), encoding="utf-8").read()
    test_src = open(os.path.join(HERE, "calc.test.mjs"), encoding="utf-8").read()
    test_lines = [ln for ln in test_src.splitlines() if "NODE_ONLY" not in ln]
    test_src = "\n".join(test_lines)

    ctx = quickjs.Context()
    ctx.eval("""
      var console = {
        log: function () {
          var parts = [];
          for (var i = 0; i < arguments.length; i++) parts.push(String(arguments[i]));
          __print(parts.join(' '));
        }
      };
    """.replace("__print", "__print"))
    ctx.add_callable("__print", lambda s: print(s, flush=True))

    ctx.eval(calc_src)
    # calc.js가 전역 ShiftCalc를 만들었는지 확인
    if not ctx.eval("typeof ShiftCalc"):
        print("ShiftCalc를 불러오지 못했습니다")
        return 2
    ctx.eval(test_src)
    failed = ctx.eval("globalThis.__TEST_FAILED || 0")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
