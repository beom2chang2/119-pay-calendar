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
    """화면 로직으로 확인하기 어려운 부분(서비스 워커·캐시 무효화 표기·CSS)을 파일 내용으로 점검한다."""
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

    ok("CACHE_NAME = 'pay119-v24'" in sw, "sw.js 캐시 이름 pay119-v24")
    ok("pay119-v18" not in sw and "pay119-v19" not in sw and "pay119-v20" not in sw and "pay119-v21" not in sw and "pay119-v22" not in sw and "pay119-v23" not in sw, "sw.js에 예전 캐시 이름 잔재 없음")
    ok("cache: 'no-store'" in sw, "sw.js 네트워크 요청 no-store(네트워크 우선)")
    ok("ignoreSearch: true" in sw, "sw.js 캐시 찾을 때 ?v= 쿼리 무시")
    ok("self.skipWaiting()" in sw, "sw.js install에서 skipWaiting")
    ok("self.clients.claim()" in sw, "sw.js activate에서 clients.claim")
    ok("caches.delete(k)" in sw, "sw.js activate에서 예전 캐시 삭제")
    ok("req.mode === 'navigate'" in sw, "sw.js 페이지 이동 요청 처리")
    ok("self.addEventListener('message'" in sw, "sw.js 페이지 메시지(SKIP_WAITING) 처리")

    ok('href="styles.css?v=24"' in html, "index.html styles.css?v=24")
    ok('src="calc.js?v=24"' in html, "index.html calc.js?v=24")
    ok('src="app.js?v=24"' in html, "index.html app.js?v=24")
    ok('?v=18' not in html and '?v=19' not in html and '?v=20' not in html and '?v=21' not in html and '?v=22' not in html and '?v=23' not in html, "index.html에 ?v=18~23 잔재 없음")
    ok('data-theme="charcoal"' in html, "index.html <html data-theme=charcoal>(첫 화면 기본 다크)")
    ok('<meta name="theme-color" content="#101318">' in html, "index.html theme-color = 미드나잇 차콜 배경")
    ok('class="brand-icon"' in html and '<h1>119근무수당</h1>' in html, "index.html 앱 아이콘·앱 이름(119근무수당) 유지")

    ok("updateViaCache: 'none'" in app, "app.js updateViaCache: 'none'")
    ok("'controllerchange'" in app, "app.js controllerchange 자동 새로고침")
    ok("'visibilitychange'" in app, "app.js 화면 복귀 시 업데이트 확인")
    ok("APP_VERSION = 'v24'" in app, "app.js 버전 v24 표시")
    ok("swReloading" in app, "app.js 이중 새로고침 방지 플래그(swReloading)")

    # v13 — 모드 탭 이름 4조 / 3조 / 내근, 4조 근무형태(주야비휴·당비비비)
    ok('data-mode="office">4조</button>' in html, "index.html 모드 탭 4조")
    ok('data-mode="center">3조</button>' in html, "index.html 모드 탭 3조")
    ok('data-mode="desk">내근</button>' in html, "index.html 모드 탭 내근")
    for old in ("상황실 기준", "센터 기준", "내근 기준"):
        ok(old not in html, "index.html에 옛 모드 이름 '%s' 없음" % old)
        ok(old not in app, "app.js에 옛 모드 이름 '%s' 없음" % old)
    ok("상황실" not in html and "상황실" not in app, "index.html·app.js에 '상황실' 표현 없음")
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
    ok("OFFICE_PATTERN_LABELS = { jybh: '주야비휴', dbbb: '당비비비' }" in calc, "calc.js 4조 근무형태 상수")
    ok("dbbb: ['당', '비', '비', '비']" in calc and "jybh: ['주', '야', '비', '휴']" in calc, "calc.js 4조 패턴 배열")
    ok("text: '4조 당' + duties.join(',') + '팀'" in calc, "calc.js 당비비비 상대팀 표시(4조 당N팀)")
    ok("text: '4조 주' + days.join(',') + ' / 야' + nights.join(',')" in calc, "calc.js 주야비휴 상대팀 표시(4조 주N / 야M)")
    ok("text: '3조 당직 ' + ct + '팀'" in calc, "calc.js 4조 보기의 3조 당직팀 표시")
    ok("normalizeOfficePattern" in calc, "calc.js 4조 근무형태 정규화(누락·잘못된 값 → jybh)")

    # ---------- v18: 화면 테마 4종 — 정확한 색상 코드 ----------
    v18_themes = {
        "charcoal": dict(bg="#101318", header="#191E26", surface="#191E26", wk="#222833", we="#272D36", border="#343C49",
                         text="#F1F4F8", muted="#A3ADBC", accent="#9AB8DA", accent_ink="#101318", sun="#F08080", sat="#8EBAED",
                         t1="#8299B5", t2="#80A99A", t3="#BAA18D", mode="dark", name="미드나잇 차콜"),
        "forest": dict(bg="#111916", header="#192420", surface="#192420", wk="#23312B", we="#29362F", border="#35453D",
                       text="#EDF3EF", muted="#A2B4A9", accent="#93BBA7", accent_ink="#111916", sun="#F08080", sat="#91A9C0",
                       t1="#8299B5", t2="#80A99A", t3="#BAA18D", mode="dark", name="딥 포레스트"),
        "ivory": dict(bg="#F2EFE9", header="#FCFAF6", surface="#FCFAF6", wk="#F4F1EC", we="#ECE7E0", border="#DDD8CF",
                      text="#292D34", muted="#74736F", accent="#6F8374", accent_ink="#FFFFFF", sun="#BA4949", sat="#486D98",
                      t1="#58758E", t2="#577D69", t3="#94724D", mode="light", name="소프트 아이보리"),
        "white": dict(bg="#EFF2F6", header="#FFFFFF", surface="#FFFFFF", wk="#F4F6F9", we="#EAEFF4", border="#D8E0E9",
                      text="#202B3C", muted="#67768A", accent="#547CA9", accent_ink="#FFFFFF", sun="#C44D4D", sat="#426FA8",
                      t1="#58758E", t2="#577D69", t3="#94724D", mode="light", name="클린 화이트"),
    }
    theme_blocks = {}
    for name, t in v18_themes.items():
        sel = '[data-theme="%s"]' % name
        ok(sel in css, "styles.css %s 테마 정의" % name)
        m = re.search(re.escape(sel) + r"\s*\{([^}]*)\}", css)
        block = m.group(1) if m else ""
        theme_blocks[name] = block
        expect = [
            ("--bg", t["bg"]), ("--header-bg", t["header"]), ("--surface", t["surface"]),
            ("--cal-weekday-bg", t["wk"]), ("--cal-weekend-bg", t["we"]), ("--border", t["border"]),
            ("--text", t["text"]), ("--muted", t["muted"]), ("--accent", t["accent"]), ("--accent-ink", t["accent_ink"]),
            ("--sun", t["sun"]), ("--sat", t["sat"]),
            ("--cp-t1", t["t1"]), ("--cp-t2", t["t2"]), ("--cp-t3", t["t3"]),
        ]
        for var, val in expect:
            ok(("%s: %s;" % (var, val)) in block, "styles.css %s %s %s" % (name, var, val))
        ok(("color-scheme: %s;" % t["mode"]) in block, "styles.css %s color-scheme %s" % (name, t["mode"]))
    # :root 기본값 = 미드나잇 차콜(첫 페인트 깜빡임 방지)
    root_m = re.search(r"\n:root \{(.*?)\n\}", css, re.S)
    root_block = root_m.group(1) if root_m else ""
    for var, val in (("--bg", "#101318"), ("--header-bg", "#191E26"), ("--surface", "#191E26"), ("--cal-weekday-bg", "#222833"),
                     ("--cal-weekend-bg", "#272D36"), ("--border", "#343C49"), ("--text", "#F1F4F8"), ("--muted", "#A3ADBC"),
                     ("--accent", "#9AB8DA"), ("--accent-ink", "#101318"), ("--sun", "#F08080"), ("--sat", "#8EBAED")):
        ok(("%s: %s;" % (var, val)) in root_block, ":root 기본값(차콜) %s %s" % (var, val))
    ok("@media (prefers-color-scheme: dark)" not in css, "styles.css prefers-color-scheme 중복 테마 블록 없음(테마는 data-theme 로만)")
    # 구 테마 8종 잔재 없음
    for old in ("clean", "fire", "pastel", "coral", "peach", "mint", "lavender", "classic"):
        ok(('[data-theme="%s"]' % old) not in css, "styles.css 옛 테마 %s 정의 없음" % old)
    for old in ("#3182F6", "#5B9BFF", "#F0525E", "#FB7185", "#5C9CE6", "#87BDF7", "#E86F9A", "#EE8B5E", "#2EB396",
                "#8A74E8", "#2F6FE4", "#7C6FF6", "#8B6FE8", "#334155", "#475569", "#312E81"):
        ok(old.lower() not in css.lower(), "styles.css에 옛 테마 색 %s 없음" % old)
    ok("linear-gradient" not in css and "radial-gradient" not in css, "styles.css 그라데이션 제거(헤더·히어로 플랫)")

    ok("THEMES = ['charcoal', 'forest', 'ivory', 'white']" in app, "app.js 테마 4종 목록")
    ok("DEFAULT_THEME = 'charcoal'" in app, "app.js 기본 테마 charcoal")
    ok("LEGACY_THEME_IDS = ['clean', 'fire', 'pastel', 'coral', 'peach', 'mint', 'lavender', 'classic']" in app, "app.js 구 테마 8종 id 목록")
    ok("function migrateLegacyTheme(settings, prevTheme)" in app and "migrateLegacyTheme(s.settings, prevTheme)" in app, "app.js 구 테마 id → charcoal 마이그레이션")
    ok("function migrateLegacyNightColor(" in app and "migrateLegacyNightColor(s.settings)" in app, "app.js 예전 연보라 야간 기본색 이동")
    ok("function isLegacyDefaultPalette(" in app, "app.js 구 테마 기본 팔레트 판별")
    pal_m = re.search(r"var LEGACY_THEME_PALETTES = \[(.*?)\];", app, re.S)
    pal_block = pal_m.group(1) if pal_m else ""
    ok(pal_block.count("standby:") == 8 and "C.DEFAULT_COLORS," in pal_block, "app.js 구 테마 기본 팔레트 8종 + C.DEFAULT_COLORS")
    for nm in ("미드나잇 차콜", "딥 포레스트", "소프트 아이보리", "클린 화이트"):
        ok(nm in app, "app.js 테마 이름 '%s'" % nm)
    ok("document.documentElement.setAttribute('data-theme'" in app, "app.js data-theme 적용")
    ok("meta[name=\"theme-color\"]" in app, "app.js theme-color 메타도 테마 배경으로 갱신")

    # ---------- v18: 내 근무 색상(테마 독립) + 글자색 자동(대비) ----------
    ok("var DEFAULT_SHIFT_COLORS = { day: '#F6C76A', night: '#A9A0F5', duty: '#F08C87', leave: '#92CAA0', standby: '#80CAD2' };" in app, "app.js 기본 근무 색상 5종(골드·라벤더·코랄·그린·청록)")
    ok("var DEFAULT_SHIFT_INKS = { day: '#342405', night: '#251951', duty: '#471A20', leave: '#193D25', standby: '#17404A' };" in app, "app.js 기본 근무 글자색 5종")
    for key, bg, ink in (("day", "#F6C76A", "#342405"), ("night", "#A9A0F5", "#251951"), ("duty", "#F08C87", "#471A20"),
                         ("leave", "#92CAA0", "#193D25"), ("standby", "#80CAD2", "#17404A")):
        ok(("--c-%s: %s; --c-%s-ink: %s;" % (key, bg, key, ink)) in root_block, ":root 기본 근무 색 %s %s / 글자 %s" % (key, bg, ink))
    ok("contrastOn(rgb, 0) >= contrastOn(rgb, 1) ? '#000000' : '#FFFFFF'" in app, "app.js 배경 밝기로 흑/백 글자색 자동 선택")
    ok("function shiftInk(key, bg)" in app and "root.style.setProperty('--c-' + key + '-ink', ink);" in app, "app.js --c-*-ink 주입")
    for cls, var in (("shift-주", "day"), ("shift-야", "night"), ("shift-당", "duty")):
        ok(".badge.%s, .badge.c-%s { background: var(--c-%s); color: var(--c-%s-ink); }" % (cls, var, var, var) in css, "styles.css 배지 %s → --c-%s/-ink" % (cls, var))
    ok(".badge.c-leave, .badge.shift-leave { background: var(--c-leave); color: var(--c-leave-ink); }" in css, "styles.css 복무·휴가 배지 --c-leave/-ink")
    ok(".badge.c-standby { background: var(--c-standby); color: var(--c-standby-ink); }" in css, "styles.css 대기·추가 배지 --c-standby/-ink")
    ok("COLOR_KEYS = [['day', '주간근무'], ['night', '야간근무'], ['duty', '당직근무'], ['leave', '복무·휴가'], ['standby', '대기·추가근무']];" in app, "app.js 근무 색상 라벨 5종(주간근무·야간근무·당직근무·복무·휴가·대기·추가근무)")
    ok("color: var(--c-duty); }" not in css and "color: var(--c-day); }" not in css and "color: var(--c-night); }" not in css, "styles.css 밝은 근무 색을 글자색으로 직접 쓰는 곳 없음")
    # 범례는 실제 배지와 같은 클래스·변수
    ok(".legend .lg {" in css and '<span class="badge lg-badge c-day">주간</span>' in app and '<span class="badge lg-badge c-standby">초과근무 기록</span>' in app, "app.js 범례 — 달력 배지와 같은 c-day/c-standby 배지")
    ok("badge lg-badge ' + it[1] + '\">' + it[0] + '</span>" in app, "app.js 범례 근무 5종은 실제 배지와 같은 CSS 변수 use")
    ok('''<div class="count-box day"><div class="n">' + res.dayShiftDays + '일</div><div class="t"><i class="cs" style="background:' + esc(shiftBg('day')) + '"></i>주간</div></div>''' in app, "app.js 주간 카드 색 스와치")
    ok("esc(shiftBg('duty')) + '\"></i>휴일근무</div>" in app, "app.js 휴일근무 카드 색 스와치")

    # ---------- v18: 출동대원 근무팀 색상(글자색만) ----------
    ok("charcoal: { name: '미드나잇 차콜', mode: 'dark', bg: '#101318', teams: { t1: '#8299B5', t2: '#80A99A', t3: '#BAA18D' } }" in app, "app.js charcoal 팀 기본색(다크)")
    ok("forest: { name: '딥 포레스트', mode: 'dark', bg: '#111916', teams: { t1: '#8299B5', t2: '#80A99A', t3: '#BAA18D' } }" in app, "app.js forest 팀 기본색(다크)")
    ok("ivory: { name: '소프트 아이보리', mode: 'light', bg: '#F2EFE9', teams: { t1: '#58758E', t2: '#577D69', t3: '#94724D' } }" in app, "app.js ivory 팀 기본색(라이트)")
    ok("white: { name: '클린 화이트', mode: 'light', bg: '#EFF2F6', teams: { t1: '#58758E', t2: '#577D69', t3: '#94724D' } }" in app, "app.js white 팀 기본색(라이트)")
    ok("var TEAM_KEYS = [['t1', '센터 1팀'], ['t2', '센터 2팀'], ['t3', '센터 3팀']];" in app, "app.js 팀 색상 라벨 3종")
    cp_m = re.search(r"\.cal-cell \.cp \{([^}]*)\}", css)
    cp_rule = cp_m.group(1) if cp_m else ""
    ok("position: absolute" in cp_rule and "bottom: 3px" in cp_rule and "text-align: center" in cp_rule, "styles.css .cp 하단 중앙 절대 위치(31일 정렬 고정)")
    ok("font-size: 10.5px" in cp_rule and "font-weight: 500" in cp_rule and "line-height: 1.2" in cp_rule, "styles.css .cp 모바일 10.5px·500·줄높이 1.2")
    ok("background: transparent" in cp_rule and "border: 0" in cp_rule and "box-shadow: none" in cp_rule, "styles.css .cp 배경·테두리·그림자 없음")
    ok("@media (min-width: 640px)" in css and ".cal-cell .cp { font-size: 11px; font-weight: 500; bottom: 5px; }" in css, "styles.css 데스크톱 .cp 11px·500")
    for n in ("1", "2", "3"):
        ok(".cal-cell .cp.cp-t%s { color: var(--cp-t%s); }" % (n, n) in css, "styles.css .cp.cp-t%s 글자색 var(--cp-t%s)" % (n, n))
        ok(".cp-lg.cp-t%s { color: var(--cp-t%s); }" % (n, n) in css, "styles.css 범례 .cp-lg.cp-t%s 글자색" % n)
        ok(".day-head .cp-line.cp-t%s { color: var(--cp-t%s); font-weight: 700; }" % (n, n) in css, "styles.css 상세 모달 .cp-line.cp-t%s" % n)
    ok("class=\"cp cp-t' + cp.centerTeam" in app, "app.js 달력 센터 당직팀에 cp-t 클래스")
    ok("state.settings.mode === 'office'" in app and '<span class="cp-lg cp-t1">센1팀</span>' in app, "app.js 4조 범례에 센터 팀 글자색")
    ok("isTeamCustom(n) ? ' (직접 설정)' : ' (기본)'" in app, "app.js 팀 색 기본/직접 설정 표시")
    ok("root.style.setProperty('--cp-t' + n, v)" in app and "root.style.removeProperty('--cp-t' + n)" in app, "app.js 팀 색 커스텀만 :root 인라인(--cp-tN), 기본은 테마 CSS")

    # ---------- v18: 달력 디자인·글자 크기 ----------
    dnum_m = re.search(r"\.cal-cell \.dnum \{([^}]*)\}", css)
    dnum_rule = dnum_m.group(1) if dnum_m else ""
    ok("font-size: 15px" in dnum_rule and "font-weight: 600" in dnum_rule, "styles.css 날짜(모바일) 15px·600")
    ok(".cal-cell .dnum { font-size: 16px; font-weight: 600; }" in css, "styles.css 날짜(데스크톱) 16px·600")
    badge_m = re.search(r"\n\.badge \{([^}]*)\}", css)
    badge_rule = badge_m.group(1) if badge_m else ""
    ok("font-size: 12.5px" in badge_rule and "font-weight: 700" in badge_rule and "width: 100%" in badge_rule, "styles.css 내 근무 배지(모바일) 12.5px·700·가로 꽉")
    ok(".badge { font-size: 14px; font-weight: 700; padding: 3px 5px; min-height: 24px; border-radius: 8px; }" in css, "styles.css 내 근무 배지(데스크톱) 14px·700·radius 8px")
    ok("border-radius: 7px" in badge_rule, "styles.css 내 근무 배지 라운드 6~8px(모바일 7px)")
    ok(".cal-weekdays { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; margin-bottom: 4px; text-align: center; font-size: 11.5px; font-weight: 500;" in css, "styles.css 요일(모바일) 11.5px·500")
    ok(".cal-weekdays { font-size: 12px; font-weight: 500; gap: 4px; }" in css, "styles.css 요일(데스크톱) 12px·500")
    ok(".counterpart { font-size: 11.5px; color: var(--muted); min-height: 17px; margin: 0 2px 6px; font-weight: 400; }" in css, "styles.css 보조 안내(모바일) 11.5px·400")
    ok(".counterpart { font-size: 12px; }" in css, "styles.css 보조 안내(데스크톱) 12px·400")
    ok(".cal-blank { height: 82px; }" in css and "height: 82px; padding: 3px 2px 15px;" in css, "styles.css 날짜 칸 모바일 높이 고정 82px")
    ok(".cal-cell, .cal-blank { height: 110px; }" in css, "styles.css 날짜 칸 데스크톱 높이 고정 110px(행마다 동일)")
    ok("--radius-cell: 9px;" in css and "border-radius: var(--radius-cell)" in css, "styles.css 날짜 칸 radius 9px(8~10px)")
    ok(".cal-cell.is-sun .dnum, .cal-cell.is-hol .dnum { color: var(--sun); }" in css, "styles.css 일요일·공휴일 날짜 글자 --sun")
    ok(".cal-cell.is-sat:not(.is-hol):not(.is-sun) .dnum { color: var(--sat); }" in css, "styles.css 토요일 날짜 글자 --sat")
    ok("if (d.holidayLabel) cls.push('is-hol');" in app, "app.js 공휴일(이름 있는 날)만 is-hol — 주말까지 붉어지지 않음")
    ok(".cal-cell {\n  position: relative;" in css and "background: var(--cal-weekday-bg);" in css, "styles.css 평일 칸 --cal-weekday-bg")
    ok(".cal-cell.is-weekend { background: var(--cal-weekend-bg); }" in css, "styles.css 주말 칸 --cal-weekend-bg(미세한 차이)")
    ok(".cal-cell.is-today { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }" in css, "styles.css 오늘 = 얇은 강조 테두리")
    ok("@media (max-width: 479px)" in css and ".cal-cell .dnum { font-size: 14px; }" in css and ".cal-cell .cp { font-size: 10.5px;" in css, "styles.css 좁은 모바일(360~430) .cp 10.5px 반응형")
    ok(".cal-weekdays .sun { color: var(--sun); }" in css and ".cal-weekdays .sat { color: var(--sat); }" in css, "styles.css 요일 헤더 일·토 색")
    ok("if (dow === 0) cls.push('is-sun');" in app and "if (dow === 6) cls.push('is-sat');" in app, "app.js 일요일·토요일 칸 클래스")
    ok('<span class="badge shift-empty" aria-hidden="true">&nbsp;</span>' in app, "app.js 빈 배지 스페이서 유지(0px 정렬)")
    ok(".badge.shift-empty { background: transparent; color: transparent; visibility: hidden;" in css, "styles.css shift-empty 공간만 차지")
    ok("height" not in re.search(r"\.cal-cell \.cp\.cp-t\d\s*\{([^}]*)\}", css).group(1), "styles.css .cp.cp-tN 줄높이 고정(높이 미변경)")

    # ---------- v18: 헤더·버튼·요약 ----------
    hdr_m = re.search(r"\n\.app-header \{([^}]*)\}", css)
    hdr_rule = hdr_m.group(1) if hdr_m else ""
    ok("background: var(--header-bg);" in hdr_rule and "linear-gradient" not in hdr_rule, "styles.css 헤더는 테마 헤더 배경 플랫")
    ok("box-shadow: none;" in hdr_rule, "styles.css 헤더 그림자 없음")
    ok(".app-header .btn.ghost { color: var(--text); border-color: var(--border); background: transparent; }" in css, "styles.css 설정 버튼 단순 테두리형")
    ok(".mode-tabs button[aria-selected=\"true\"] { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }" in css, "styles.css 4조·3조·내근 선택 = 테마 강조색")
    ok(".chip.active { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }" in css, "styles.css 1~4팀 선택 = 테마 강조색")
    ok(".btn.primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }" in css, "styles.css 주요 버튼 = 테마 강조색")
    ok(".month-picker button.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }" in css, "styles.css 월 선택 버튼 = 테마 강조색")
    hero_m = re.search(r"\n\.hero \{([^}]*)\}", css)
    hero_rule = hero_m.group(1) if hero_m else ""
    ok("background: var(--surface-2);" in hero_rule and "linear-gradient" not in hero_rule, "styles.css 합계 카드 플랫(그라데이션 없음)")
    ok(".hero .amount { font-size: 27px; font-weight: 800; letter-spacing: -.02em; margin-top: 2px; color: var(--accent); }" in css, "styles.css 최종 합계 금액 = 테마 강조색")
    ok(".pay-card .value { font-size: 15px; font-weight: 800; margin-top: 3px; letter-spacing: -.01em; color: var(--text); }" in css, "styles.css 일반 금액 = 기본 글자색")
    ok(".rate-table th, .rate-table td { padding: 5px 3px; text-align: center; border-bottom: 1px solid var(--border); }" in css, "styles.css 단가표 얇은 구분선")
    ok(".toast {" in css and "background: var(--accent); color: var(--accent-ink);" in css, "styles.css 토스트 테마 강조색")
    ok(".field input[type=\"text\"], .field input[type=\"time\"], .field input[type=\"date\"], .field input[type=\"number\"], .field input[type=\"month\"], .field select, .field textarea {" in css and "border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: var(--radius-sm);" in css, "styles.css 입력창 배경·테두리·라운드 통일")
    ok(".tag.day { background: var(--c-day); color: var(--c-day-ink); }" in css and ".tag.night { background: var(--c-night); color: var(--c-night-ink); }" in css and ".tag.duty { background: var(--c-duty); color: var(--c-duty-ink); }" in css, "styles.css 태그도 근무 색+자동 글자색")
    ok(".mini.leave { background: var(--c-leave); color: var(--c-leave-ink); }" in css and ".mini.standby, .mini.desk { background: var(--c-standby); color: var(--c-standby-ink); }" in css, "styles.css 달력 미니 배지(복무·대기) 근무 색+글자색")

    # ---------- v18: 설정 화면(테마 미니 미리보기 · 근무/팀 색상) ----------
    ok("function themeCardHtml(k)" in app and 'THEMES.map(themeCardHtml).join(\'\')' in app, "app.js 테마 카드 4장은 themeCardHtml 로 렌더")
    ok("'<span class=\"theme-mini\" data-theme=\"' + k + '\" aria-hidden=\"true\" style=\"' + tc + '\">'" in app, "app.js 테마 카드에 data-theme 미니 달력 미리보기")
    ok("class=\"tm-b tm-' + c.b + '\">' + c.label" in app, "app.js 미니 미리보기 주간/야간/당직 배지")
    ok("class=\"tm-cp tm-t' + c.cp + '\">센' + c.cp + '팀</span>" in app, "app.js 미니 미리보기 센N팀 글자")
    ok("tm-weekend tm-sun" in app and "tm-weekend tm-sat" in app, "app.js 미니 미리보기 평일/주말(일·토) 칸")
    ok(".theme-grid { display: grid; grid-template-columns: 1fr;" in css, "styles.css 테마 카드 1열(미니 달력 폭 확보)")
    ok(".theme-mini { display: block; padding: 6px; border-radius: 9px; background: var(--bg); border: 1px solid var(--border); }" in css, "styles.css 미니 미리보기 = 테마 배경·테두리")
    ok(".tm-row { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; }" in css, "styles.css 미니 미리보기 7칸 달력")
    ok(".tm-cell { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; min-height: 46px; padding: 2px 1px 11px; border-radius: 5px; background: var(--cal-weekday-bg); border: 1px solid var(--border); overflow: hidden; }" in css, "styles.css 미니 칸 평일 배경·테두리")
    ok(".tm-cell.tm-weekend { background: var(--cal-weekend-bg); }" in css, "styles.css 미니 칸 주말 배경")
    ok(".tm-sun .tm-d { color: var(--sun); }" in css and ".tm-sat .tm-d { color: var(--sat); }" in css, "styles.css 미니 날짜 일·토 색")
    ok(".tm-b.tm-day { background: var(--c-day); color: var(--c-day-ink); }" in css and ".tm-b.tm-night { background: var(--c-night); color: var(--c-night-ink); }" in css and ".tm-b.tm-duty { background: var(--c-duty); color: var(--c-duty-ink); }" in css, "styles.css 미니 배지 = 실제 근무 색")
    ok(".tm-cp.tm-t1 { color: var(--cp-t1); }" in css and ".tm-cp.tm-t2 { color: var(--cp-t2); }" in css and ".tm-cp.tm-t3 { color: var(--cp-t3); }" in css, "styles.css 미니 센팀 글자색")
    ok("<h3>화면 테마</h3>" in app and "<h3>근무 색상</h3>" in app and "<h3>출동대원 근무팀 색상</h3>" in app and "<h3>연차 · 공동근무</h3>" in app, "app.js 설정 구획 — 화면 테마 / 근무 색상 / 출동대원 근무팀 색상 / 연차·공동근무")
    ok("id=\"shiftColorPreview\"" in app and "id=\"teamColorPreview\"" in app, "app.js 근무·팀 색상 실시간 미리보기")
    ok("oninput=\"App.setShiftColor(\\'' + kv[0] + '\\', this.value)\"" in app, "app.js 근무 색상 입력 oninput → App.setShiftColor")
    ok("oninput=\"App.setTeamColor(' + n + ', this.value)\"" in app, "app.js 팀 색상 입력 oninput → App.setTeamColor")
    ok("App.resetColors()\">근무 색상 기본값</button>" in app, "app.js 근무 색상 기본값 버튼")
    ok("App.resetTeamColors()\">팀 색상 기본값</button>" in app, "app.js 팀 색상 기본값 버튼")
    ok("App.resetAllColors()\">근무·팀 색상 모두 기본값</button>" in app, "app.js 근무·팀 색상 모두 기본값 버튼")
    st_m = re.search(r"function setTheme\(name\) \{(.*?)\n  \}", app, re.S)
    st_body = st_m.group(1) if st_m else ""
    ok("s.colors" not in st_body and "settings.colors" not in st_body and "teamColors" not in st_body, "app.js setTheme 는 근무·팀 색상을 초기화하지 않음")
    ok("function setShiftColor(key, hex)" in app and "function setTeamColor(n, hex)" in app, "app.js setShiftColor·setTeamColor 자동 저장")
    ok("setShiftColor: setShiftColor, setTeamColor: setTeamColor, resetTeamColors: resetTeamColors, resetAllColors: resetAllColors," in app, "app.js App 에 색상 함수 공개")
    ok("function resetColors() {\n    state.settings.colors = Object.assign({}, DEFAULT_SHIFT_COLORS);" in app, "app.js resetColors = 근무 색상만 기본값")
    ok("function resetTeamColors() {\n    state.settings.teamColors = {};" in app, "app.js resetTeamColors = 팀 색상만 기본값")
    ok("function resetAllColors() {\n    state.settings.colors = Object.assign({}, DEFAULT_SHIFT_COLORS);\n    state.settings.teamColors = {};" in app, "app.js resetAllColors = 둘 다 기본값")
    ok("colors: Object.assign({}, DEFAULT_SHIFT_COLORS),\n        teamColors: {}," in app, "app.js defaultState 새 기본 색·빈 teamColors")
    ok("화면 테마를 바꿔도 직접 설정한 근무 색상과 팀 색상은 그대로 유지" in app, "app.js 테마 변경 시 색상 유지 안내 문구")
    ok("s.settings.colors = Object.assign({}, DEFAULT_SHIFT_COLORS, s.settings.colors || {});" in app, "app.js 저장 색상 불러오기(기본값 위에 덮기)")

    # ---------- 대비 검증 ----------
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

    def _auto_ink(hexv):
        return "#000000" if _contrast(hexv, "#000000") >= _contrast(hexv, "#FFFFFF") else "#FFFFFF"

    for k, bg, ink in (("주간", "#F6C76A", "#342405"), ("야간", "#A9A0F5", "#251951"), ("당직", "#F08C87", "#471A20"),
                       ("복무·휴가", "#92CAA0", "#193D25"), ("대기·추가", "#80CAD2", "#17404A")):
        ok(_contrast(ink, bg) >= 4.5, "v18 기본 %s 배지 글자 대비 ≥ 4.5:1 (%.2f)" % (k, _contrast(ink, bg)))
    # 사용자 지정 색: 흑/백 자동 선택 시 항상 대비 확보(경계값 포함 샘플)
    samples = ["#000000", "#FFFFFF", "#808080", "#777777", "#7A7A7A", "#0ea5e9", "#FFF8D6", "#1E1B4B", "#F0F0F0",
               "#F6C76A", "#A9A0F5", "#F08C87", "#92CAA0", "#80CAD2", "#123456", "#ABCDEF", "#765432", "#EEEEEE", "#111111"]
    ok(all(_contrast(_auto_ink(c), c) >= 4.5 for c in samples), "v18 지정 색 자동 글자색 대비 ≥ 4.5:1 (경계 색 포함)")
    # 테마별 기본 글자·보조 글자 대비(라이트 테마 accent-ink/팀 색은 지침 지정값 그대로)
    for name in ("charcoal", "forest", "ivory", "white"):
        t = v18_themes[name]
        ok(_contrast(t["text"], t["surface"]) >= 7, "v18 %s 기본 글자/카드 대비 ≥ 7:1" % name)
        ok(_contrast(t["accent_ink"], t["accent"]) >= 4, "v18 %s 선택 버튼(강조 배경/글자) 대비 ≥ 4:1" % name)
        ok(_contrast(t["text"], t["wk"]) >= 7, "v18 %s 달력 평일 글자 대비 ≥ 7:1" % name)

    # ---------- v14 — 기준 대비 부족 시간 안내 · 근무일수 요약 당직 카드 ----------
    ok("dutyShiftDays" in calc and "if (r.shift === '당') dutyShiftDays++;" in calc, "calc.js 당직 일수(dutyShiftDays) 집계")
    ok("res.dutyShiftDays" in app and 'count-box duty' in app, "app.js 근무일수 요약에 당직 카드")
    ok("</i>당직</div>" in app, "app.js 당직 카드 라벨")
    ok("ot-deficit" in app and "기준 대비 -" in app and "초과수당 시작까지 " in app and "추가근무 필요" in app, "app.js 기준 대비 부족 시간 안내 문구")
    ok("res.overtimeMin < 0" in app, "app.js 초과근무 음수일 때만 부족 안내")
    ok("fmtMinBoth(res.baseWorkMin)" in app, "app.js 교대근무 값은 기존 baseWorkMin을 시간·분으로 표시")
    od_m = re.search(r"\n\.ot-deficit \{([^}]*)\}", css)
    od_rule = od_m.group(1) if od_m else ""
    ok("background: var(--surface-2);" in od_rule and "border: 1px solid var(--border);" in od_rule, "styles.css 부족 시간 안내는 테마 변수(차분한 색)")
    ok("--ot-deficit" not in css, "styles.css 옛 부족 시간 전용 색 변수 없음")
    ok('.ot-deficit-main' in css and '.ot-deficit-sub' in css, "styles.css 부족 시간 안내 스타일")
    ok(".count-box .n { font-size: 18px; font-weight: 800; line-height: 1.2; color: var(--text); }" in css, "styles.css 근무일수 숫자는 기본 글자색(라이트 테마 가독성)")
    ok('grid-template-columns: repeat(5, minmax(0, 1fr))' in css, "styles.css 근무일수 요약 데스크톱 5칸")
    ok('.count-box.duty, .count-box.holiday { grid-column: span 3; }' in css, "styles.css 근무일수 요약 모바일 3+2 배치")

    # ---------- v15 — 시간 계산 (분) 라벨 정리 ----------
    ok("kvRow('기본근무시간 (기준)', fmtMin(res.basicWorkDays * 480) + ' (' + res.basicWorkDays + '일 × 480분)'" in app, "app.js 기본근무시간 (기준) = 기본근무일수 × 480분(시간·분 표시)")
    ok("kvRow('교대근무 (주·야·당)', fmtMinBoth(res.baseWorkMin))" in app, "app.js 교대근무 (주·야·당) = res.baseWorkMin")
    ok("kvRow('기본근무시간', res.baseWorkMin" not in app, "app.js 옛 '기본근무시간'(교대배치 합계) 라벨 제거")
    ok("kvRow('＋ 공동근무', '+' + fmtMinBoth(res.jointMin))" in app, "app.js ＋ 공동근무 줄 유지")
    ok("kvRow('＋ 대기·추가근무', '+' + fmtMinBoth(res.extraMin))" in app, "app.js ＋ 대기·추가근무 줄 유지")
    ok("kvRow('− 복무·지각 차감', '−' + fmtMinBoth(res.lostMin), 'minus')" in app, "app.js − 복무·지각 차감 줄 유지")
    ok("kvRow('총 실근무시간', fmtMinBoth(res.totalWorkedMin), 'strong')" in app, "app.js 총 실근무시간 줄 유지")
    ok("kvRow('총 공제(기준)시간', fmtMinBoth(res.totalDeductMin), 'strong')" in app, "app.js 총 공제(기준)시간 줄 유지")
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
    ok(0 <= i_basic < i_sep < i_shift < i_joint < i_extra < i_lost < i_worked < i_deduct < i_ot < i_night, "app.js 시간 계산 (분) 줄 순서 유지")

    # ---------- v16 — 계산 기준·안내 접힘 아코디언 ----------
    ok('<details class="calc-help"><summary>계산 기준 · 안내 보기</summary><div class="calc-help-body">' in app, "app.js 계산 기준 아코디언 마크업(계산 기준 · 안내 보기)")
    ok(app.count('<details class="calc-help"><summary>계산 기준 · 안내 보기</summary>') == 2, "app.js 계산 기준 아코디언 2곳(교대 모드·내근 모드)")
    ok('<details class="calc-help"><summary>연가 차감 기준 보기</summary><div class="calc-help-body">' in app, "app.js 연가 차감 기준 아코디언 마크업")
    ok('<details class="calc-help" open' not in app and '<details class="calc-help open' not in app and '<details class="calc-help" OPEN' not in app, "app.js calc-help는 기본 접힘(open 속성 없음)")
    ok(app.count('class="calc-help-body"') == 5, "app.js calc-help-body 5곳(시간 계산 2·계산 기준 2·연가 1)")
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

    # ---------- v19: 근무 탭 순서(4조·3조·내근) 설정 ----------
    ok("var MODE_LABELS = { office: '4조', center: '3조', desk: '내근' };" in app, "app.js 근무 탭 이름 표 4조·3조·내근")
    ok("var DEFAULT_MODE_ORDER = ['office', 'center', 'desk'];" in app, "app.js 기본 근무 탭 순서 ['office','center','desk']")
    ok("function normalizeModeOrder(arr)" in app and "DEFAULT_MODE_ORDER.indexOf(arr[i]) < 0 || arr.indexOf(arr[i]) !== i" in app, "app.js modeOrder 유효성 검증(누락·중복·잘못된 값 → 기본 순서)")
    ok("modeOrder: DEFAULT_MODE_ORDER.slice()," in app, "app.js 기본 저장값 modeOrder")
    ok("s.settings.modeOrder = normalizeModeOrder(s.settings.modeOrder);" in app, "app.js 로드·백업 복원 때 modeOrder 보정")
    ok('id="modeTabs"' in html and 'data-mode="office">4조</button>' in html, "index.html #modeTabs 초기 버튼 마크업 유지")
    ok("function applyModeOrder()" in app and "function renderTabs() {\n    applyModeOrder();" in app, "app.js renderTabs가 상단 탭 DOM 순서를 modeOrder로 재배치")
    ok("nav.appendChild(byMode[order[j]])" in app, "app.js CSS order가 아닌 실제 DOM 순서로 재배치(appendChild)")
    ok("order: " not in re.search(r"function applyModeOrder\(\) \{(.*?)\n  \}", app, re.S).group(1) if re.search(r"function applyModeOrder\(\) \{(.*?)\n  \}", app, re.S) else False, "app.js applyModeOrder는 CSS order를 쓰지 않음")
    ok("'<h3>근무 탭 순서</h3>'" in app, "app.js 설정에 '근무 탭 순서' 구획")
    ok('id="modeOrderPreview"' in app, "app.js 근무 탭 순서 미니 미리보기 줄")
    ok('<ol class="mode-order-list">' in app and 'class="mo-row" data-mode="' in app, "app.js 1·2·3번 순서 행 목록")
    ok("'<span class=\"mo-num\">' + (mi + 1) + '</span>'" in app, "app.js 행마다 번호 표시")
    ok("onclick=\"App.moveModeOrder(\\'' + m + '\\', -1)\"" in app and 'data-dir="up"' in app, "app.js ▲ 위로 버튼 → App.moveModeOrder(mode, -1)")
    ok("onclick=\"App.moveModeOrder(\\'' + m + '\\', 1)\"" in app and 'data-dir="down"' in app, "app.js ▼ 아래로 버튼 → App.moveModeOrder(mode, 1)")
    ok("(upOff ? ' disabled' : '')" in app and "(downOff ? ' disabled' : '')" in app, "app.js 첫 행 ▲ 비활성·마지막 행 ▼ 비활성")
    ok('App.resetModeOrder()\">기본 순서 복원</button>' in app, "app.js 기본 순서 복원 버튼")
    ok("function moveModeOrder(mode, dir)" in app and "function resetModeOrder()" in app, "app.js moveModeOrder·resetModeOrder 구현")
    ok("moveModeOrder: moveModeOrder, resetModeOrder: resetModeOrder," in app, "app.js App 에 moveModeOrder·resetModeOrder 공개")
    ok("save(); render(); renderSettings();" in re.search(r"function moveModeOrder\(mode, dir\) \{(.*?)\n  \}", app, re.S).group(1), "app.js 이동 즉시 저장·상단 탭 재배치·설정 다시 그리기")
    ok(".mode-order-preview {" in css and ".mode-order-preview .mo-tab.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }" in css, "styles.css 미리보기 탭 — 선택은 테마 강조색")
    ok(".mo-row {" in css and "background: var(--surface);" in css.split(".mo-row {")[1].split("}")[0] and "border: 1px solid var(--border)" in css.split(".mo-row {")[1].split("}")[0], "styles.css 순서 행 = 테마 변수(--surface·--border)")
    ok(".mo-row .mo-btn { min-width: 46px; min-height: 44px; padding: 0; font-size: 13px; }" in css, "styles.css 위/아래 버튼 터치 영역 44px 이상")
    ok(".mo-row .mo-btn:disabled { opacity: .32; cursor: default; }" in css, "styles.css 비활성 버튼 표시")

    # ---------- v20: 사용성(UI/UX) 개선 ----------
    ok("pay119-v24" in sw, "v24 sw 캐시 이름 pay119-v24")
    ok('interactive-widget=resizes-content' in html, "v20 index.html viewport interactive-widget(키보드 대응)")
    ok('id="onboardBanner"' in html and 'id="quickStrip"' in html and 'id="toolbarMeta"' in html and 'id="transitionGuide"' in html, "v20 index.html 새 영역(첫 사용 안내·3칸 카드·팀·계급·전환 안내)")
    ok("[hidden] { display: none !important; }" in css, "v20 styles.css hidden 속성 강제 숨김")
    ok(".quick-strip { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }" in css, "v20 quick strip 3칸 그리드")
    ok(".qs-card {" in css and ".qs-pay .qs-value { color: var(--accent-text); }" in css, "v20 quick card · 예상 수당 색(대비 확보 accent-text)")
    ok("--accent-text: #9AB8DA;" in root_block and "--accent-text: #4A5F50;" in theme_blocks["ivory"] and "--accent-text: #3C5F87;" in theme_blocks["white"], "v20 테마별 accent-text(라이트 테마 대비 확보)")
    ok(".transition-guide {" in css and ".tg-before {" in css and ".tg-after {" in css and ".tg-mine {" in css, "v20 전환 안내 스타일")
    ok(".settings-menu {" in css and ".settings-menu-item {" in css and ".sm-title {" in css and ".settings-detail {" in css, "v23 설정 메인 메뉴·전용 상세 화면 스타일")
    ok(".settings-group" not in css and ".sg-chev" not in css and ".sg-sum" not in css, "v23 접이식 설정 그룹 CSS(.settings-group/.sg-chev/.sg-sum) 제거")
    ok(".sheet-body { padding: 12px 14px max(calc(18px + var(--safe-bottom)), env(safe-area-inset-bottom, 0px)); overflow-y: auto; -webkit-overflow-scrolling: touch; display: grid; gap: 12px; scroll-padding-bottom: 45vh; }" in css, "v23 공통 .sheet-body 규칙은 그대로(날짜 상세·추가근무 등 다른 모달 영향 없음)")
    ok("html.scroll-lock, body.scroll-lock { overflow: hidden !important; overscroll-behavior: none; }" in css, "v23 설정 열림 중 문서 스크롤 잠금 CSS")
    ok("dialog.sheet.settings-sheet {" in css and "height: 100vh; height: 100dvh;" in css and "max-height: 100vh; max-height: 100dvh;" in css, "v23 스마트폰 설정 화면 전체 높이(100dvh + 100vh 대체값)")
    ok("height: min(86vh, 860px); height: min(86dvh, 860px);" in css and "max-height: 86vh; max-height: 86dvh;" in css, "v23 PC 설정 모달 높이 min(86vh/86dvh, 860px)")
    ok("dialog.sheet.settings-sheet > .sheet-body,\n#modalBody.settings-body {" in css and "display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0;" in css and "overflow-y: auto; overflow-x: hidden;" in css and "-webkit-overflow-scrolling: touch; overscroll-behavior: contain;" in css, "v23 설정 본문 전용 flex-column 스크롤 구조(display:grid 압축 없음)")
    ok("dialog.sheet.settings-sheet > .sheet-body > *,\n.settings-detail > * { flex: 0 0 auto; min-height: 0; }" in css, "v23 설정 본문 항목 flex-shrink 0(잘림·압축 금지)")
    ok("env(safe-area-inset-top, 0px)" in css and "env(safe-area-inset-bottom, 0px)" in css, "v23 설정 화면 안전영역(safe-area-inset) 고려")
    ok("dialog.sheet.settings-sheet > .sheet-head {" in css and "flex: 0 0 auto; flex-shrink: 0;" in css, "v23 설정 헤더 flex-shrink 0")
    ok('id="modalBack"' in html and 'aria-label="설정 메뉴로 돌아가기"' in html and html.index('id="modalBack"') < html.index('id="modalTitle"') < html.index('id="modalClose"'), "v23 index.html 모달 헤더 — 뒤로 가기·제목·닫기 순서")
    ok("function lockPageScroll()" in app and "function unlockPageScroll()" in app and "window.scrollTo(0, y)" in app and "body.style.position = 'fixed';" in app, "v23 설정 열림 중 문서 스크롤 잠금·종료 시 scrollY 복원")
    ok("function activateSettingsSheet()" in app and "function deactivateSettingsSheet()" in app and "m.classList.add('settings-sheet')" in app and "m.classList.remove('settings-sheet')" in app, "v23 설정 전용 클래스 적용·정리")
    ok("deactivateSettingsSheet();" in app and "modalEl().addEventListener('close', function () {" in app and "deactivateSettingsSheet();\n      modalCtx.day = null" in app, "v23 close 이벤트(ESC·백드롭 포함)에서도 스크롤 잠금 해제")
    ok("var settingsView = null;" in app and "settingsView = k;" in app and "function settingsBack()" in app and "if (keepScroll) { try { mBody.scrollTop = keepScroll; } catch (e) { } }" in app, "v23 설정 변경 후 현재 상세 메뉴(settingsView)·스크롤 위치 유지")
    ok("function savePaySettings(evt) {\n    evt.preventDefault();\n    var s = state.settings;\n    var ry = C.rateYearFor(s.rates, s.rateYear);" in app and "var rank = $('setRank').value;" not in app, "v23 단가표 저장이 다른 화면(① 내 정보)의 계급 입력칸을 읽지 않음")
    ok("dialog.sheet.settings-sheet > .sheet-head h2" in css and "modalBack" in html and "settingsBack: settingsBack, openSettingsGroup: openSettingsGroup," in app, "v23 상세 헤더 뒤로 가기 버튼 연결")
    ok(".preview-box {" in css and ".preset-row.preset-row3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }" in css and ".row-actions.sticky-actions {" in css, "v20 미리보기·빠른 입력 3칸·고정 저장줄 스타일")
    ok("@media (max-width: 639px)" in css and ".btn { min-height: 44px; }" in css and ".chip { min-height: 44px; }" in css and ".mode-tabs button { min-height: 44px; }" in css and ".seg button { min-height: 44px; }" in css, "v20 모바일 터치 영역 44px 규칙")
    ok("max-height: 92dvh;" in css and "scroll-margin-bottom: 45vh;" in css and "scroll-padding-bottom: 45vh;" in css, "v20 모바일 키보드 대응(dvh·scroll-margin)")
    ok("font-size: 10.5px" in re.search(r"\.cal-cell \.cp \{([^}]*)\}", css).group(1), "v20 .cp 모바일 기본 10.5px")
    ok(".badge { font-size: 12.5px; padding: 2px 1px; border-radius: 6px; }" in css, "v20 좁은 모바일 내 근무 배지 12.5px 유지")
    ok("var PROVISIONAL_RATE_YEAR = 2027;" in app and "var PROV_LABEL = '잠정 단가 적용';" in app and "function isProvisionalRateYear(y)" in app, "v20 잠정 단가 상수·판별")
    ok("function comma(n)" in app and "function won(n) { return comma(Math.round(+n || 0)) + '원'; }" in app, "v20 천 단위 쉼표 포맷")
    ok("function fmtMinBoth(m)" in app and "function fmtMin(m)" in app, "v20 시간·분 표기 도우미")
    ok("function renderQuickStrip()" in app and "이번 달 예상 수당" in app and "남은 연가" in app and "다음 근무" in app, "v20 quick strip 렌더(예상 수당·남은 연가·다음 근무)")
    ok("function nextWorkInfo()" in app and "function workingShiftOf(date)" in app, "v20 다음 근무 계산(오늘 이후 가장 가까운 근무일)")
    ok("function renderToolbarMeta()" in app and "prov-tag" in app and "esc(modeTxt) + ' · ' + esc(teamTxt) + ' · ' + esc(s.rank)" in app, "v20 팀·계급·잠정 배지")
    ok("function renderTransitionGuide()" in app and "교대근무 전환 안내 · " in app and "tg-before" in app and "tg-after" in app and "(전환 전)" in app, "v20 전환 안내 렌더(전환 전후·내 근무 흐름)")
    ok("function renderOnboard()" in app and "ONBOARD_KEY = 'pay119.onboard'" in app and "firstVisit" in app and "function dismissOnboard()" in app, "v20 첫 사용 안내 배너")
    ok("function applyExtraMinutes(m)" in app and "applyExtraMinutes(30)" in app and "applyExtraMinutes(60)" in app and "applyExtraMinutes(120)" in app and "applyExtraMinutes: applyExtraMinutes" in app, "v20 추가근무 30분·1시간·2시간 빠른 입력")
    ok("function updateExtraPreview()" in app and "function updateAttPreview()" in app and "updateAttPreview: updateAttPreview" in app and "updateExtraPreview: updateExtraPreview" in app, "v20 저장 전 미리보기(추가근무·복무)")
    ok('id="attTimeRow"' in app and "$('attTimeRow')) $('attTimeRow').hidden = !isTime;" in app, "v20 전일·반일 휴가 시간 입력란 숨김(attTimeRow)")
    ok("<h3>' + esc(dateKoMD(d.date)) + ' 근무 계산</h3>" in app and app.count("<h3>' + esc(dateKoMD(d.date)) + ' 근무 계산</h3>") == 2 and "오늘 계산" not in app, "v20 선택 날짜 근무 계산 제목 2곳(근무일·비번일) · 오늘 계산 제거")
    ok("var SETTINGS_GROUPS = [" in app and "function settingsMenuHtml()" in app and app.count('<span class="sm-title">') == 1, "v23 설정 메인 5개 메뉴 렌더(settingsMenuHtml)")
    ok("function settingsMenuSub(key)" in app and "function settingsBack()" in app and "function openSettingsGroup(key)" in app and "function setTeamFromSettings(t)" in app and "function setModeFromSettings(mode)" in app, "v23 설정 메뉴 현재 상태 요약·뒤로 가기·내 정보(팀·교대 유형) 기능")
    ok("settingsGroupHtml" not in app and "toggleSettingsGroup" not in app and "settingsGroupOpen" not in app and 'details class="settings-group"' not in app and '<summary class="sg-sum">' not in app, "v23 접이식 설정 그룹(settingsGroupHtml·toggleSettingsGroup·details) 완전 제거")
    ok("setTeamFromSettings: setTeamFromSettings, setModeFromSettings: setModeFromSettings, dismissOnboard: dismissOnboard," in app and "settingsBack: settingsBack, openSettingsGroup: openSettingsGroup," in app, "v20 App 에 새 함수 공개(v23 settingsBack 추가)")
    ok("App.openSettingsGroup(\\'info\\')" in app and "SETTINGS_KEY_ALIAS = { info: 'info', look: 'look', work: 'work', sched: 'work', pay: 'pay', data: 'data' };" in app, "v23 온보딩 카드 openSettingsGroup('info') 호환 + sched 별칭")
    ok("askCtx.closing" in app and "if (askCtx.resolve && !askCtx.closing) settleAsk(false);" in app, "v20 두 단계 확인 대화상자 closing 보호(비동기 close 이벤트)")
    ok("modalBody').addEventListener('focusin'" in app and "scrollIntoView({ block: 'center', behavior: 'smooth' })" in app, "v20 모바일 키보드 대응 — 초점 입력칸을 시트 가운데로 스크롤")
    ok("보고 있는 달의 예상 수당·연가·다음 근무를 월 선택 바로 아래 3칸 카드로" in app, "v20 quick strip 주석")

    # ---------- v21: 전일 복무 배지 교체 ----------
    ok("function fullLeaveLabel(d)" in app and "d.baseMin > 0 && d.lostMin >= d.baseMin" in app and "s.scope === '전일'" in app, "v21 app.js 전일 복무 판정 헬퍼(fullLeaveLabel)")
    ok("if (!(d.shift === '주' || d.shift === '야' || d.shift === '당')) return '';" in app, "v21 헬퍼는 주간·야간·당직 근무일에서만 동작")
    ok("return types.join('·');" in app, "v21 복무명 중복 제거 후 '·' 연결")
    ok("'<span class=\"badge shift-leave' + (leaveLabel.length >= 4 ? ' long' : '') + '\">' + esc(leaveLabel) + '</span>'" in app, "v21 달력 전일 복무 배지 shift-leave(긴 복무명은 long)")
    ok("if (!leaveLabel) {\n          var types = [];" in app, "v21 전일 복무일에는 .mini.leave 중복 출력 안 함(부분 복무는 유지)")
    ok("ariaTxt = d.label + '(전일 ' + leaveLabel + ')';" in app, "v21 aria-label 주간(전일 연가) 형식")
    ok("'<span class=\"badge big shift-leave\">' + esc(leaveLabel) + '</span><span class=\"time\">원래 ' + esc(d.label) + ' · ' + C.shiftTimeText(d.shift) + ' · 기본 ' + (d.baseMin / 60) + '시간</span>'" in app, "v21 상세 모달 전일 복무 큰 배지 + 원래 근무 보조 텍스트")
    ok(".badge.c-leave, .badge.shift-leave { background: var(--c-leave); color: var(--c-leave-ink); }" in css, "v21 styles.css 복무 배지 색(--c-leave/--c-leave-ink)")
    ok(".cal-cell .badge.shift-leave {" in css and ".cal-cell .badge.shift-leave.long { font-size: 9.5px; letter-spacing: -0.02em; }" in css, "v21 styles.css 달력 복무 배지 한 줄·높이(20px) 유지·긴 이름 축소")
    ok(".cal-cell .badge.shift-leave { line-height: 24px; min-height: 24px; padding: 0 3px; }" in css and ".cal-cell .badge.shift-leave.long { font-size: 11px; }" in css, "v21 styles.css 데스크톱 복무 배지 높이(24px)·글자 크기")
    m_sl = re.search(r"\.cal-cell \.badge\.shift-leave \{([^}]*)\}", css)
    sl_rule = m_sl.group(1) if m_sl else ""
    ok("text-overflow: ellipsis" in sl_rule and "white-space: nowrap" in sl_rule and "text-align: center" in sl_rule, "v21 styles.css 전일 복무 배지 가운데 정렬·말줄임")


    # ---------- v22: 예상수당 월 이동 버튼 · 좌우 스와이프 ----------
    ok('id="calendarPanel"' in html, "v22 index.html 달력 패널 id(calendarPanel)")
    ok("function summaryMonthNavHtml()" in app and 'data-sum-move="-1"' in app and 'data-sum-move="1"' in app, "v22 app.js 요약 월 이동 버튼(‹ ›)")
    ok('aria-label="이전 달">‹</button>' in app and 'aria-label="다음 달">›</button>' in app, "v22 요약 월 이동 버튼 aria-label(이전 달·다음 달)")
    ok('id="sumMonthLabel">' + "' + view.year + '년 ' + view.month + '월</span>" in app, "v22 요약 월 라벨 연·월 표시")
    ok("var html = summaryMonthNavHtml();" in app and "if (res.mode === 'desk') {" in app.split("var html = summaryMonthNavHtml();")[1][:120], "v22 4조·3조·내근 모두 요약 상단에 월 이동 바 표시")
    ok("moveMonth: changeMonth" in app, "v22 App.moveMonth 공개")
    ok("t.closest('[data-sum-move]')" in app and "if (d === -1 || d === 1) changeMonth(d);" in app, "v22 요약 월 이동 버튼 클릭 → changeMonth")
    ok("var SWIPE_MIN_DX = 60;" in app and "var SWIPE_DIR_RATIO = 1.5;" in app, "v22 스와이프 임계값 60px·방향 비율 1.5")
    ok("el.addEventListener('touchstart', swipeStart, { passive: true })" in app and "el.addEventListener('touchmove', swipeMove, { passive: true })" in app and "el.addEventListener('touchend', swipeEnd, { passive: true })" in app, "v22 터치 이벤트 passive 리스너")
    ok("if (!e || !e.touches || e.touches.length !== 1) return; /* 멀티터치(핀치 줌 등) 무시 */" in app, "v22 멀티터치 무시")
    ok("tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'A' || tag === 'SUMMARY'" in app and "if (cls.indexOf('cal-cell') < 0) return true;" in app, "v22 입력·버튼·summary 무시(달력 날짜 칸은 허용)")
    ok("function isHorizontalScroller(el)" in app and "ox === 'auto' || ox === 'scroll'" in app, "v22 가로 스크롤 요소 스와이프 무시")
    ok("if (Math.abs(dx) < SWIPE_MIN_DX) return;" in app and "if (Math.abs(dx) <= Math.abs(dy) * SWIPE_DIR_RATIO) return;" in app, "v22 짧은 드래그·세로 스크롤 무시")
    ok("changeMonth(dx <= -SWIPE_MIN_DX ? 1 : -1);" in app, "v22 왼쪽 드래그 → 다음 달, 오른쪽 → 이전 달")
    ok("function suppressSwipeClick()" in app, "v22 스와이프 뒤 따라오는 클릭 억제")
    ok("bindMonthSwipe($('calendarPanel'));" in app and "bindMonthSwipe($('summarySection'));" in app, "v22 달력·요약 두 영역에 스와이프 연결")
    ok("function playMonthMotion(dir)" in app and "el.classList.add(cls);" in app, "v22 월 전환 슬라이드 피드백")
    ok(".sum-nav {" in css and ".sum-nav .btn.icon.sum-nav-btn {" in css and "width: 44px; height: 44px; min-height: 44px; padding: 0;" in css, "v22 styles.css 요약 월 이동 바·44px 터치 영역")
    ok(".calendar-panel, #summarySection { touch-action: pan-y; }" in css, "v22 styles.css touch-action: pan-y")
    ok("@keyframes monthSlideNext" in css and "@keyframes monthSlidePrev" in css and ".month-anim-next { animation: monthSlideNext .18s ease-out; }" in css and ".month-anim-prev { animation: monthSlidePrev .18s ease-out; }" in css, "v22 styles.css 방향성 슬라이드 애니메이션(180ms)")
    ok("@media (prefers-reduced-motion: reduce) {\n  .month-anim-next, .month-anim-prev { animation: none; }" in css, "v22 styles.css 모션 최소화 설정 존중")

    # ---------- v23: 시간 계산 접힘 아코디언 · 노란 화살표 ----------
    ok(app.count('<details class="calc-help calc-time"><summary>시간 계산 보기</summary><div class="calc-help-body"><dl class="kv">') == 2, "v23 app.js 시간 계산 아코디언 마크업 2곳(교대·내근)")
    ok(app.count('</dl></div></details>') == 2, "v23 app.js 시간 계산 표 닫힘 2곳(dl→calc-help-body→details)")
    ok('<div class="subhead">시간 계산</div>' not in app, "v23 app.js 옛 시간 계산 소제목 제거(아코디언 요약으로 대체)")
    ok('<details class="calc-help calc-time" open' not in app and '<details class="calc-help calc-time open' not in app, "v23 app.js 시간 계산 아코디언 기본 접힘(open 없음)")
    ok(app.count("'<details class=\"calc-help calc-time\"><summary>시간 계산 보기</summary>") == 2, "v23 app.js calc-time 아코디언 2곳(교대·내근)")
    ok(app.count('<summary>시간 계산 보기</summary>') == 2, "v23 app.js 시간 계산 보기 요약 문구 2곳")
    ok("kvRow('기본근무시간 (기준)'" in app and "kvRow('야간 인정'" in app, "v23 시간 계산 항목(kvRow) 줄들은 그대로 보존")
    ok("kvRow('출근 기록', d.workDays + '일')" in app and "kvRow('지급시간', d.paidHours + '시간', 'strong')" in app and "kvRow('시간당 단가 (시간외)', won(d.hourlyRate))" in app, "v23 내근 시간 계산 항목(kvRow) 줄들은 그대로 보존")
    ok("--help-arrow: #FACC15;" in root_block, "v23 :root --help-arrow 다크 노랑 #FACC15")
    ok("--help-arrow: #FACC15;" in theme_blocks["charcoal"], "v23 charcoal --help-arrow #FACC15")
    ok("--help-arrow: #FACC15;" in theme_blocks["forest"], "v23 forest --help-arrow #FACC15")
    ok("--help-arrow: #B87D00;" in theme_blocks["ivory"], "v23 ivory --help-arrow 라이트 골드노랑 #B87D00")
    ok("--help-arrow: #B87D00;" in theme_blocks["white"], "v23 white --help-arrow 라이트 골드노랑 #B87D00")
    m_arr = re.search(r"\.calc-help summary::after \{([^}]*)\}", css)
    arr_rule = m_arr.group(1) if m_arr else ""
    ok("content: '▾'" in arr_rule and "color: var(--help-arrow)" in arr_rule, "v23 .calc-help summary::after 화살표 색 var(--help-arrow)")
    ok("font-size: 15px" in arr_rule and "font-weight: 900" in arr_rule, "v23 화살표 크기 15px·굵기 900(잘 보이게)")
    ok("var(--muted)" not in arr_rule, "v23 화살표 색은 더 이상 --muted 아님")
    ok(".calc-help[open] summary::after { transform: rotate(180deg); }" in css, "v23 펼침 회전(rotate 180deg) 유지")
    ok("@media (prefers-reduced-motion: reduce) { .calc-help summary::after { transition: none; } }" in css, "v23 prefers-reduced-motion 처리 유지")
    ok(".calc-help .calc-help-body > .kv { margin: 0; padding: 0; border: 0; background: transparent; }" in css, "v23 아코디언 안쪽 .kv 이중 배경·테두리·여백 제거")
    ok(".calc-help {\n  margin-top: 10px; border: 1px solid var(--border); border-radius: 12px;\n  background: var(--surface-2); color: var(--muted);\n}" in css, "v23 calc-help 배경 --surface-2 유지(대비 검증 기준)")
    arrow_bg = {"charcoal": "#222833", "forest": "#23312B", "ivory": "#F4F1EC", "white": "#F4F6F9"}
    arrow_fg = {"charcoal": "#FACC15", "forest": "#FACC15", "ivory": "#B87D00", "white": "#B87D00"}
    for name in ("charcoal", "forest", "ivory", "white"):
        ok(_contrast(arrow_fg[name], arrow_bg[name]) >= 3.0, "v23 %s 노란 화살표 대비 ≥ 3:1 (%.2f)" % (name, _contrast(arrow_fg[name], arrow_bg[name])))
    print("\n■ 정적 점검(서비스 워커·버전 표기·v18 테마/CSS)")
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
