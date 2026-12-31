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
    calc = read("calc.js")

    ok("CACHE_NAME = 'pay119-v17'" in sw, "sw.js 캐시 이름 pay119-v17")
    ok("pay119-v16" not in sw, "sw.js에 pay119-v16 잔재 없음")
    ok("cache: 'no-store'" in sw, "sw.js 네트워크 요청 no-store(네트워크 우선)")
    ok("ignoreSearch: true" in sw, "sw.js 캐시 찾을 때 ?v= 쿼리 무시")
    ok("self.skipWaiting()" in sw, "sw.js install에서 skipWaiting")
    ok("self.clients.claim()" in sw, "sw.js activate에서 clients.claim")
    ok("caches.delete(k)" in sw, "sw.js activate에서 예전 캐시 삭제")
    ok("req.mode === 'navigate'" in sw, "sw.js 페이지 이동 요청 처리")
    ok("self.addEventListener('message'" in sw, "sw.js 페이지 메시지(SKIP_WAITING) 처리")

    ok('href="styles.css?v=17"' in html, "index.html styles.css?v=17")
    ok('src="calc.js?v=17"' in html, "index.html calc.js?v=17")
    ok('src="app.js?v=17"' in html, "index.html app.js?v=17")
    ok('?v=16' not in html, "index.html에 ?v=16 잔재 없음")

    ok("updateViaCache: 'none'" in app, "app.js updateViaCache: 'none'")
    ok("'controllerchange'" in app, "app.js controllerchange 자동 새로고침")
    ok("'visibilitychange'" in app, "app.js 화면 복귀 시 업데이트 확인")
    ok("APP_VERSION = 'v17'" in app, "app.js 버전 v17 표시")

    # v13 — 모드 탭 이름 4조 / 3조 / 내근, 4조 근무형태(주야비휴·당비비비)
    ok('data-mode="office">4조</button>' in html, "index.html 모드 탭 4조")
    ok('data-mode="center">3조</button>' in html, "index.html 모드 탭 3조")
    ok('data-mode="desk">내근</button>' in html, "index.html 모드 탭 내근")
    for old in ("상황실 기준", "센터 기준", "내근 기준"):
        ok(old not in html, "index.html에 옛 모드 이름 '%s' 없음" % old)
        ok(old not in app, "app.js에 옛 모드 이름 '%s' 없음" % old)
    for old in ("상황실", "센터"):
        ok(old not in html and old not in app, "index.html·app.js에 '%s' 표현 없음" % old)
    ok("'4조 기준 · 주야비휴 · 달력의 작은 글씨는 3조 당직팀'" in app, "app.js 4조 주야비휴 안내 문구")
    ok("'4조 기준 · 당비비비(24시간 근무 후 3일 휴무) · 달력의 작은 글씨는 3조 당직팀'" in app, "app.js 4조 당비비비 안내 문구")
    ok("'4조 당직팀'" in app and "'4조 주간/야간 팀'" in app, "app.js 3조 안내 — 4조 당직팀/주간야간 팀")
    ok("내근 · 평일은 주간(09:00~18:00) · 주말·공휴일은 휴무 · 날짜를 눌러 출근·퇴근을 기록하세요" in app, "app.js 내근 안내 문구")
    ok('>4조 · ' in app or '4조 · ' in app, "app.js 4조 설정 그룹 제목")
    ok('>3조 · 당비비<' in app, "app.js 3조 설정 그룹 제목")
    ok('setOfficePattern' in app and 'App.setOfficePattern(this.value)' in app, "app.js 4조 근무형태 선택(select+onchange)")
    ok("['1일차 · 당직', '2일차 · 비번1', '3일차 · 비번2', '4일차 · 비번3']" in app, "app.js 당비비비 당직일차 선택지 4개")
    ok("['주간', '야간', '비번', '휴무']" in app, "app.js 주야비휴 선택지 4개")
    ok('주야비휴 (주간 9시간 → 야간 15시간 → 비번 → 휴무)' in app and '당비비비 (당직 24시간 → 비번 → 비번 → 비번)' in app, "app.js 4조 근무형태 선택지 문구")
    ok('setOfficePattern: setOfficePattern' in app, "app.js App.setOfficePattern 공개")
    ok("replace('4조 ', '')" in app, "app.js 달력 상대팀 표시에서 '4조 ' 접두어 제거")
    calc = read("calc.js")
    ok("OFFICE_PATTERN_LABELS = { jybh: '주야비휴', dbbb: '당비비비' }" in calc, "calc.js 4조 근무형태 상수")
    ok("dbbb: ['당', '비', '비', '비']" in calc and "jybh: ['주', '야', '비', '휴']" in calc, "calc.js 4조 패턴 배열")
    ok("text: '4조 당' + duties.join(',') + '팀'" in calc, "calc.js 당비비비 상대팀 표시(4조 당N팀)")
    ok("text: '4조 주' + days.join(',') + ' / 야' + nights.join(',')" in calc, "calc.js 주야비휴 상대팀 표시(4조 주N / 야M)")
    ok("text: '3조 당직 ' + ct + '팀'" in calc, "calc.js 4조 보기의 3조 당직팀 표시")
    ok("normalizeOfficePattern" in calc, "calc.js 4조 근무형태 정규화(누락·잘못된 값 → jybh)")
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

    # 센터 당직팀(센1·센2·센3팀) 글자색 — 라이트/다크 색상과 규칙 (v14: 더 옅은 톤·가운데 정렬·조금 작은 글자)
    light_root = re.search(r"\n:root \{(.*?)\n\}", css, re.S)
    light_block = light_root.group(1) if light_root else ""
    dark_root = re.search(r"@media \(prefers-color-scheme: dark\) \{\s*:root \{(.*?)\n  \}", css, re.S)
    dark_block = dark_root.group(1) if dark_root else ""
    team_light = {"1": "#5E86C4", "2": "#4F9179", "3": "#BA7444"}
    team_dark = {"1": "#7BA3DA", "2": "#6FB59B", "3": "#D99B70"}
    team_light_strong = {"1": "#2563EB", "2": "#047857", "3": "#C2410C"}
    team_dark_strong = {"1": "#60A5FA", "2": "#34D399", "3": "#FBBF24"}
    for n in ("1", "2", "3"):
        ok("--cp-t%s: %s" % (n, team_light[n]) in light_block, "styles.css 센%s팀 라이트 색(--cp-t%s %s)" % (n, n, team_light[n]))
        ok("--cp-t%s: %s" % (n, team_dark[n]) in dark_block, "styles.css 센%s팀 다크 색(--cp-t%s %s)" % (n, n, team_dark[n]))
        ok("--cp-t%s-strong: %s" % (n, team_light_strong[n]) in light_block, "styles.css 상세 모달 라이트 색(--cp-t%s-strong %s)" % (n, team_light_strong[n]))
        ok("--cp-t%s-strong: %s" % (n, team_dark_strong[n]) in dark_block, "styles.css 상세 모달 다크 색(--cp-t%s-strong %s)" % (n, team_dark_strong[n]))
        m_rule = re.search(r"\.cal-cell \.cp\.cp-t%s\s*\{([^}]*)\}" % n, css)
        rule = m_rule.group(1) if m_rule else ""
        ok("color: var(--cp-t%s)" % n in rule, "styles.css .cp.cp-t%s 글자색" % n)
        ok("font-weight: 600" in rule, "styles.css .cp.cp-t%s 글자 두께 600(옅게)" % n)
        ok("height" not in rule, "styles.css .cp.cp-t%s 높이/줄높이 미변경" % n)
        m_modal = re.search(r"\.day-head \.cp-line\.cp-t%s\s*\{([^}]*)\}" % n, css)
        modal_rule = m_modal.group(1) if m_modal else ""
        ok("color: var(--cp-t%s-strong)" % n in modal_rule, "styles.css 상세 모달 .cp-line.cp-t%s 진한 같은 계열 색" % n)
    m_cp = re.search(r"\.cal-cell \.cp\s*\{([^}]*)\}", css)
    cp_rule = m_cp.group(1) if m_cp else ""
    ok("text-align: center" in cp_rule, "styles.css .cal-cell .cp 가로 가운데 정렬")
    ok("font-size: 8.5px" in cp_rule, "styles.css .cal-cell .cp 모바일 글자 8.5px")
    ok("line-height: 1.2" in cp_rule, "styles.css .cal-cell .cp 줄높이 1.2 고정")
    ok("@media (min-width: 640px)" in css and ".cal-cell .cp { font-size: 9px; }" in css, "styles.css 데스크톱 .cp 글자 9px")
    ok("class=\"cp cp-t' + cp.centerTeam" in app, "app.js 달력 센터 당직팀에 cp-t 클래스")
    ok("state.settings.mode === 'office'" in app and "background:var(--cp-t1)" in app, "app.js 상황실 범례에 팀별 색 힌트")

    # v14 — 기준 대비 부족 시간 안내 · 근무일수 요약 당직 카드
    ok("dutyShiftDays" in calc and "if (r.shift === '당') dutyShiftDays++;" in calc, "calc.js 당직 일수(dutyShiftDays) 집계")
    ok("res.dutyShiftDays" in app and 'count-box duty' in app, "app.js 근무일수 요약에 당직 카드")
    ok('<div class="t">당직</div>' in app, "app.js 당직 카드 라벨")
    ok("ot-deficit" in app and "기준 대비 -" in app and "초과수당 시작까지 " in app and "추가근무 필요" in app, "app.js 기준 대비 부족 시간 안내 문구")
    ok("res.overtimeMin < 0" in app, "app.js 초과근무 음수일 때만 부족 안내")
    ok("res.baseWorkMin + '분'" in app, "app.js 교대근무 값은 기존 baseWorkMin 그대로")
    ok("--ot-deficit-bg: #FFF4E5" in light_block and "--ot-deficit-ink: #8A4308" in light_block, "styles.css 부족 시간 안내 라이트 색")
    ok("--ot-deficit-ink: #FDBA74" in dark_block, "styles.css 부족 시간 안내 다크 색")
    ok('.ot-deficit-main' in css and '.ot-deficit-sub' in css, "styles.css 부족 시간 안내 스타일")
    ok('.count-box.duty .n { color: var(--c-duty); }' in css, "styles.css 당직 카드 색(--c-duty)")
    ok('grid-template-columns: repeat(5, minmax(0, 1fr))' in css, "styles.css 근무일수 요약 데스크톱 5칸")
    ok('.count-box.duty, .count-box.holiday { grid-column: span 3; }' in css, "styles.css 근무일수 요약 모바일 3+2 배치")

    # v15 — 시간 계산 (분) 라벨 정리: 기본근무시간 (기준) = 기본근무일수 × 480분 / 교대근무 (주·야·당) = 교대배치 합계
    ok("kvRow('기본근무시간 (기준)', (res.basicWorkDays * 480) + '분 (' + res.basicWorkDays + '일 × 480분)')" in app, "app.js 기본근무시간 (기준) = 기본근무일수 × 480분")
    ok("kvRow('교대근무 (주·야·당)', res.baseWorkMin + '분')" in app, "app.js 교대근무 (주·야·당) = res.baseWorkMin")
    ok("kvRow('기본근무시간', res.baseWorkMin" not in app, "app.js 옛 '기본근무시간'(교대배치 합계) 라벨 제거")
    ok("kvRow('＋ 공동근무', '+' + res.jointMin + '분')" in app, "app.js ＋ 공동근무 줄 유지")
    ok("kvRow('＋ 대기·추가근무', '+' + res.extraMin + '분')" in app, "app.js ＋ 대기·추가근무 줄 유지")
    ok("kvRow('− 복무·지각 차감', '−' + res.lostMin + '분', 'minus')" in app, "app.js − 복무·지각 차감 줄 유지")
    ok("kvRow('총 실근무시간', res.totalWorkedMin + '분', 'strong')" in app, "app.js 총 실근무시간 줄 유지")
    ok("kvRow('총 공제(기준)시간', res.totalDeductMin + '분', 'strong')" in app, "app.js 총 공제(기준)시간 줄 유지")
    ok("기본근무시간 (기준) = 기본근무일수 " in app and "총 공제(기준)시간 = (기본근무 " in app, "app.js 시간 계산 설명 줄(기준·총 공제) 라벨 정리")
    ok(">총 공제 = (기본근무 " not in app, "app.js 옛 설명 줄 '총 공제 =' 잔재 없음")
    i_basic = app.find("kvRow('기본근무시간 (기준)'")
    i_sep = app.find("kvSep() +", i_basic)
    i_shift = app.find("kvRow('교대근무 (주·야·당)'")
    i_joint = app.find("kvRow('＋ 공동근무'")
    i_extra = app.find("kvRow('＋ 대기·추가근무'")
    i_lost = app.find("kvRow('− 복무·지각 차감'")
    i_worked = app.find("kvRow('총 실근무시간'")
    i_deduct = app.find("kvRow('총 공제(기준)시간'")
    i_ot = app.find("kvRow('초과근무 인정'")
    i_night = app.find("kvRow('야간 인정'")
    ok(0 <= i_basic < i_sep < i_shift < i_joint < i_extra < i_lost < i_worked < i_deduct < i_ot < i_night, "app.js 시간 계산 (분) 줄 순서: 기준 → 구분선 → 교대근무 → 공동·대기·차감 → 총 실근무·총 공제 → 초과·야간")

    # v16 — 계산 기준·안내 접힘 아코디언 (<details class="calc-help">, 기본 접힘 · 문구 보존)
    ok('<details class="calc-help"><summary>계산 기준 · 안내 보기</summary><div class="calc-help-body">' in app, "app.js 계산 기준 아코디언 마크업(계산 기준 · 안내 보기)")
    ok(app.count('<details class="calc-help"><summary>계산 기준 · 안내 보기</summary>') == 2, "app.js 계산 기준 아코디언 2곳(교대 모드·내근 모드)")
    ok('<details class="calc-help"><summary>연가 차감 기준 보기</summary><div class="calc-help-body">' in app, "app.js 연가 차감 기준 아코디언 마크업")
    ok('<details class="calc-help" open' not in app and '<details class="calc-help open' not in app and '<details class="calc-help" OPEN' not in app, "app.js calc-help는 기본 접힘(open 속성 없음)")
    ok(app.count('class="calc-help-body"') == 3, "app.js calc-help-body 3곳(교대·내근·연가)")
    ok('기본근무시간 (기준) = 기본근무일수 ' in app and '총 공제(기준)시간 = (기본근무 ' in app, "app.js 시간 계산 설명 줄 아코디언 안에 보존")
    ok('단가 · 시간외 ' in app and '/h · 야간 ' in app and '/h · 휴일 ' in app and '/일 (' in app, "app.js 단가 줄 아코디언 안에 보존")
    ok('휴일근무: 휴일 09:00~18:00을 1분도 빠짐없이 근무해야 1일 인정' in app and '야간수당: 야간·당직 중 22:00~06:00을 1분도 빠짐없이 근무해야 8시간 인정' in app and '참고용으로만 사용하세요' in app, "app.js 교대 모드 면책 안내 아코디언 안에 보존")
    ok('지급시간 = 정액 10시간 + MIN(45시간, FLOOR(월 초과근무 분 ÷ 60))' in app and '초과근무 = MAX(0, MIN(퇴근, 09:00) − 출근) + MAX(0, 퇴근 − MAX(출근, 18:00)) − 공제분' in app, "app.js 내근 모드 공식 안내 아코디언 안에 보존")
    ok('부여일수는 ⚙ 설정에서 바꿀 수 있어요. 전일 연가는 주간·야간 1일(당직 2일), 반일은 0.5일(당직 1일), 시간 단위는 환산시간 ÷ 8시간으로 차감됩니다.' in app, "app.js 연가 차감 안내 아코디언 안에 보존")
    ok('.calc-help {' in css and '.calc-help summary {' in css, "styles.css calc-help·summary 스타일")
    m_help = re.search(r"\.calc-help summary \{([^}]*)\}", css)
    help_rule = m_help.group(1) if m_help else ""
    ok('display: flex' in help_rule and 'cursor: pointer' in help_rule, "styles.css calc-help summary 탭 가능한 flex 행")
    m_help_h = re.search(r"min-height:\s*(\d+)px", help_rule)
    ok(bool(m_help_h) and int(m_help_h.group(1)) >= 40, "styles.css calc-help summary 최소 높이 40px 이상")
    ok('list-style: none' in help_rule and '::-webkit-details-marker { display: none; }' in css, "styles.css calc-help 기본 삼각형 마커 숨김")
    ok("content: '▾'" in css and '.calc-help[open] summary::after { transform: rotate(180deg); }' in css, "styles.css ▾ 화살표·펼칠 때 회전")
    ok('.calc-help[open] summary {' in css, "styles.css 펼친 상태 summary 스타일")
    ok('.calc-help .calc-help-body {' in css, "styles.css calc-help-body 스타일")
    ok('border: 1px solid var(--border)' in css.split('.calc-help {')[1].split('}')[0] and 'background: var(--surface-2)' in css.split('.calc-help {')[1].split('}')[0], "styles.css calc-help 은은한 테두리·배경(테마 변수)")
    ok('prefers-reduced-motion' in css, "styles.css 화살표 회전 모션 줄이기 대응")

    # v17 — 주간·야간 색 구분 강화 (8종 테마: 주간=하늘빛 블루 / 야간=딥 슬레이트·남색)
    def _srgb_lin(c):
        c = c / 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    def _lum(hexv):
        r, g, b = [int(hexv[i:i + 2], 16) for i in (1, 3, 5)]
        return 0.2126 * _srgb_lin(r) + 0.7152 * _srgb_lin(g) + 0.0722 * _srgb_lin(b)

    def _contrast(a, b):
        la, lb = _lum(a), _lum(b)
        hi, lo = max(la, lb), min(la, lb)
        return (hi + 0.05) / (lo + 0.05)

    def _lab(hexv):
        r, g, b = [_srgb_lin(int(hexv[i:i + 2], 16)) for i in (1, 3, 5)]
        X = 0.4124 * r + 0.3576 * g + 0.1805 * b
        Y = 0.2126 * r + 0.7152 * g + 0.0722 * b
        Z = 0.0193 * r + 0.1192 * g + 0.9505 * b
        def f(t): return t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
        fx, fy, fz = f(X / 0.95047), f(Y / 1.0), f(Z / 1.08883)
        return (116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz))

    def _de(a, b):
        la, lb = _lab(a), _lab(b)
        return sum((x - y) ** 2 for x, y in zip(la, lb)) ** 0.5

    v17_themes = {
        "clean": ("#3B82F6", "#334155"),
        "fire": ("#F59E0B", "#312E81"),
        "pastel": ("#4A90E2", "#475569"),
        "coral": ("#4A90E2", "#475569"),
        "peach": ("#4A90E2", "#475569"),
        "mint": ("#3B9BE8", "#475569"),
        "lavender": ("#4A90E2", "#475569"),
        "classic": ("#2563EB", "#334155"),
    }
    ti = app.find("var THEME_INFO = {")
    theme_block = app[ti:app.find("var LEGACY_NIGHT_COLORS", ti)] if ti >= 0 else ""
    old_nights = ("#7C6FF6", "#8B6FE8", "#8A74E8", "#6366F1", "#7C3AED")
    for name, (vday, vnight) in v17_themes.items():
        ok("colors: { day: '%s', night: '%s'," % (vday, vnight) in theme_block, "app.js v17 %s 주간 %s / 야간 %s" % (name, vday, vnight))
        ok("'%s', '%s']" % (vday, vnight) in theme_block, "app.js v17 %s 테마 카드 점 순서(3번째 주간·4번째 야간)" % name)
    color_lines = "\n".join(l for l in theme_block.splitlines() if "colors: {" in l)
    ok(not any(o.lower() in color_lines.lower() for o in old_nights), "app.js THEME_INFO에 예전 연보라 야간 색 없음")
    ok("var LEGACY_NIGHT_COLORS = ['#7c6ff6', '#8b6fe8', '#8a74e8', '#6366f1', '#7c3aed'];" in app, "app.js v17 예전 야간 기본색 목록")
    ok("function migrateLegacyNightColor(" in app and "migrateLegacyNightColor(s.settings)" in app, "app.js v17 예전 야간 기본색 → 새 테마 야간 색 이동")
    ok("카드의 점 세 번째·네 번째가 그 테마의 주간·야간 색이에요." in app, "app.js v17 테마 카드 점 안내(주간·야간)")
    ok("night: '#334155'" in calc, "calc.js DEFAULT_COLORS.night #334155")
    ok("--c-night: #334155;" in css and "--c-night-soft: rgba(51, 65, 85, .14);" in css, "styles.css 기본 --c-night·--c-night-soft 슬레이트")
    for name in ("clean", "fire", "classic"):
        vday, vnight = v17_themes[name]
        ok(_contrast(vnight, "#FFFFFF") >= 8, "v17 %s 야간 배지 흰 글씨 대비 ≥ 8:1" % name)
        ok(_de(vday, vnight) >= 50, "v17 %s 주간·야간 색 차이 ΔE ≥ 50" % name)
    p_light_day = "--b-day-bg: #D8F1FF; --b-day-ink: #075985;"
    p_light_night = "--b-night-bg: #CBD5E1; --b-night-ink: #0F172A;"
    p_dark_day = "--b-day-bg: #0C4A6E; --b-day-ink: #E0F2FE;"
    p_dark_night = "--b-night-bg: #475569; --b-night-ink: #F1F5F9;"
    ok(css.count(p_light_day) == 5, "styles.css 파스텔 5종 라이트 주간 하늘빛 틴트(#D8F1FF/#075985)")
    ok(css.count(p_light_night) == 5, "styles.css 파스텔 5종 라이트 야간 슬레이트 틴트(#CBD5E1/#0F172A)")
    ok(css.count(p_dark_day) == 5, "styles.css 파스텔 5종 다크 주간 딥 스카이(#0C4A6E/#E0F2FE)")
    ok(css.count(p_dark_night) == 5, "styles.css 파스텔 5종 다크 야간 슬레이트(#475569/#F1F5F9)")
    for old in ("#E0E7FF", "#E9E2FF", "#EAE3FF", "#E4E3FF", "#ECE3FF", "#3A2E73", "#332E6B", "#2F2C69", "#3D2E78", "#312E81"):
        ok(old.lower() not in css.lower(), "styles.css에 예전 야간 색 %s 없음" % old)
    ok(_contrast("#075985", "#D8F1FF") >= 4.5 and _contrast("#0F172A", "#CBD5E1") >= 8, "v17 파스텔 라이트 주간·야간 배지 글자 대비")
    ok(_contrast("#E0F2FE", "#0C4A6E") >= 4.5 and _contrast("#F1F5F9", "#475569") >= 4.5, "v17 파스텔 다크 주간·야간 배지 글자 대비")
    ok(_de("#D8F1FF", "#CBD5E1") >= 9.5, "v17 파스텔 라이트 주간·야간 배지 배경 색 차이 ΔE ≥ 9.5")
    ok(_de("#0C4A6E", "#475569") >= 12, "v17 파스텔 다크 주간·야간 배지 배경 색 차이 ΔE ≥ 12")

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
