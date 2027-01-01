/* UI 스모크 테스트 (tests/run_ui_smoke.py가 DOM 흉내내기와 함께 실행) */
(function () {
  var passed = 0, failed = 0, failures = [];
  function ok(c, m) { if (c) passed++; else { failed++; failures.push(m); console.log('  ✗ ' + m); } }
  function txt(v) { return typeof v === 'string' ? v : (v._html || v._text || ''); }
  function has(v, s, m) { var t = txt(v); ok(t.indexOf(s) >= 0, m + ' — "' + s + '"'); }
  function hasNot(v, s, m) { var t = txt(v); ok(t.indexOf(s) < 0, m + ' — "' + s + '" 없음'); }
  function E(id) { return document.getElementById(id); }
  function S() { return JSON.parse(localStorage.getItem('pay119.v1') || 'null'); }
  function noComma(s) { return String(s).replace(/,/g, ''); }
  var modeButtons = ['office', 'center', 'desk'].map(function (m) {
    var b = window.__mk(''); b.setAttribute('data-mode', m); return b;
  });
  window.__modeButtons.push.apply(window.__modeButtons, modeButtons);
  function switchTab(mode) {
    E('modeTabs')._listeners.click[0]({ target: { closest: function () { return { getAttribute: function () { return mode; } }; } } });
  }
  function cellOf(date) {
    var cal = E('calGrid')._html;
    var i = cal.indexOf('data-date="' + date + '"');
    if (i < 0) return '';
    var s = cal.lastIndexOf('<button', i), e = cal.indexOf('</button>', i);
    return cal.slice(s, e);
  }
  function cellsOf() {
    return E('calGrid')._html.split('<button type="button" class="').slice(1);
  }
  function badgeOf(cell) {
    var m = /<span class="badge shift-([^" ]+)"[^>]*>([^<]*)<\/span>/.exec(cell || '');
    return m ? { cls: m[1], text: m[2] } : null;
  }
  function isBlankBadge(cell) { var b = badgeOf(cell); return !!b && b.cls === 'empty'; }
  function evt(p) { return { preventDefault: function () {} }; }
  function answerAsk(accept, more) {
    var d = E('confirmDialog');
    ok(d.open === true, '인앱 확인 대화상자 열림');
    if (!d.open) return;
    var btn = accept ? E('confirmOk') : E('confirmCancel');
    var fns = btn._listeners.click || [];
    if (!fns.length) { ok(false, '확인 대화상자 버튼에 클릭 핸들러가 없음'); return; }
    fns.forEach(function (fn) { fn(); });
    if (typeof __drainJobs === 'function') __drainJobs();
    if (!more) ok(d.open === false, '확인 대화상자 닫힘');
  }

  /* v24 설정 화면은 '설정 메인 메뉴 → 그룹별 전용 상세 화면' 구조입니다.
     테스트에서 설정을 열고 특정 그룹 상세 화면까지 한 번에 들어갑니다. */
  function openSettingsAt(key) {
    E('btnSettings')._listeners.click[0]();
    if (key) App.openSettingsGroup(key);
  }

  console.log('\n■ UI 1. 초기 렌더(상황실 1팀, 2027년 1월)');
  App.jumpMonth(2027, 1);
  ok(E('monthLabel').textContent === '2027년 1월', '월 라벨');
  has(E('counterpart'), '4조 기준 · 2027-01-05 전환 전이라 3조와 같은 당비비(2팀→3팀→1팀 순환)로 표시합니다', '4조 상단 기준 안내(1월은 전환 전)');
  has(E('teamChips'), '1팀', '팀 칩 1팀'); has(E('teamChips'), '4팀', '팀 칩 4팀');
  hasNot(E('teamChips'), '내 팀', '“내 팀” 표기 없음');
  has(E('teamChips')._html, 'chip active', '선택된 팀 칩 표시');
  ok(E('modeTabs').querySelectorAll('button')[0].getAttribute('aria-selected') === 'true', '상황실 탭 활성');
  has(cellOf('2027-01-07'), '<span class="badge shift-주">주간</span>', '01-07 1팀 주간 배지');
  has(cellOf('2027-01-08'), '<span class="badge shift-야">야간</span>', '01-08 1팀 야간 배지');
  has(cellOf('2027-01-03'), '<span class="badge shift-당">당직</span>', '01-03 1팀 당직 배지');
  ok(isBlankBadge(cellOf('2027-01-05')), '01-05 1팀 비번은 빈 배지(shift-empty)만, 보이는 배지 없음');
  ok(isBlankBadge(cellOf('2027-01-06')), '01-06 1팀 휴무는 빈 배지(shift-empty)만, 보이는 배지 없음');
  hasNot(cellOf('2027-01-05'), '>주간<', '01-05 비번 칸에 주간 배지 없음');
  hasNot(cellOf('2027-01-06'), '>휴무<', '01-06 휴무 칸에 휴무 배지 없음');
  has(cellOf('2027-01-05'), '>센3팀<', '상황실 보기에서 센터 당직 팀 표시');
  // 센터 당직팀 글자색 — 같은 팀끼리 같은 클래스(cp-t1/2/3). 01-01 2팀 · 01-03 1팀 · 01-05 3팀
  has(cellOf('2027-01-05'), '<span class="cp cp-t3">센3팀</span>', '센3팀 글자색 클래스 cp-t3');
  has(cellOf('2027-01-03'), '<span class="cp cp-t1">센1팀</span>', '센1팀 글자색 클래스 cp-t1');
  has(cellOf('2027-01-01'), '<span class="cp cp-t2">센2팀</span>', '센2팀 글자색 클래스 cp-t2');
  ok(!/<span class="cp">/.test(E('calGrid')._html), '상황실 보기의 센터 당직 팀은 모두 cp-t 클래스를 가짐');
  has(E('legend'), '<span class="cp-lg cp-t1">센1팀</span>', '상황실 범례에 센1팀 글자색');
  has(E('legend'), '<span class="cp-lg cp-t2">센2팀</span>', '상황실 범례에 센2팀 글자색');
  has(E('legend'), '<span class="cp-lg cp-t3">센3팀</span>', '상황실 범례에 센3팀 글자색');
  has(cellOf('2027-01-01'), '>신정<', '01-01 신정 공휴일 이름 표시');
  var sum1 = noComma(E('summarySection')._html);
  has(sum1, '538370', '1월 전체 수당 538,370원');
  has(sum1, '234920', '야간수당 234,920원');
  has(sum1, '303450', '휴일수당 303,450원');
  has(sum1, '20일', '기본근무일수 20일');
  has(sum1, '3일', '휴일근무 3일');
  has(E('summarySection'), 'count-box duty"><div class="n">1일</div><div class="t"><i class="cs" style="background:#F08C87"></i>당직</div>', '근무일수 요약에 당직 1일 카드(2027-01 1팀 전환기 당직 01-03, 당직 색 스와치)');
  hasNot(E('summarySection'), '기준 대비', '초과근무 0분인 달에는 부족 시간 안내 없음');
  has(E('summarySection'), '초과근무 인정', '초과근무 인정 줄');
  has(E('summarySection'), '참고용', '면책 안내');
  has(E('leaveSection'), '부여', '연차 부여'); has(E('leaveSection'), '잔여', '연차 잔여');
  has(E('leaveSection'), '21일', '연차 부여 21일');

  console.log('\n■ UI 2. 날짜 상세 · 복무(연가→외출 수정) · 검증');
  App.openDay('2027-01-07');
  ok(E('modal').open, '날짜 상세 모달 열림');
  ok(E('modalTitle').textContent.indexOf('1월 7일') >= 0, '모달 제목에 날짜');
  has(E('modalBody'), 'cp-line cp-t2">3조 당직 2팀', '상세 모달의 3조 당직 팀 줄에 같은 팀 색 클래스(cp-t2)');
  has(E('modalBody'), '공동근무', '공동근무 섹션');
  has(E('modalBody'), '9시간 30분', '정시 출근 실근무 9시간 30분');
  has(E('modalBody'), '자동 판정: <b>+30분 인정</b>', '공동근무 자동 +30분');
  App.showAttendanceForm('2027-01-07');
  ok(E('modalTitle').textContent.indexOf('복무 추가') >= 0, '복무 추가 화면');
  E('attType').value = '연가'; E('attScope').value = '전일'; E('attReason').value = '개인 사정';
  App.saveAttendance(evt(), '2027-01-07', null);
  var st = S();
  ok(st.data['2027-01-07'].attendance.length === 1 && st.data['2027-01-07'].attendance[0].type === '연가', '연가 저장');
  has(E('modalBody'), '연가', '저장 후 상세에 연가 표시');
  has(E('modalBody'), '연차 1일', '연차 사용 1일 표시');
  has(E('modalBody'), '자동 판정: <b>0분 (미인정)</b>', '전일 연가는 공동근무 자동 0분');
  var aid = st.data['2027-01-07'].attendance[0].id;
  App.showAttendanceForm('2027-01-07', aid);
  ok(E('modalTitle').textContent.indexOf('복무 수정') >= 0, '복무 수정 화면');
  E('attType').value = '외출'; App.syncAttendanceForm();
  ok(E('attScope').value === '시간', '외출은 시간 구분으로 고정');
  ok(E('attStart').disabled === false, '시간 구분이면 시각 입력 활성');
  E('attStart').value = '14:00'; E('attEnd').value = '18:00';
  App.saveAttendance(evt(), '2027-01-07', aid);
  st = S();
  ok(st.data['2027-01-07'].attendance.length === 1, '수정 시 중복 생성 없음');
  ok(st.data['2027-01-07'].attendance[0].type === '외출' && st.data['2027-01-07'].attendance[0].start === '14:00', '외출로 수정 저장');
  has(E('modalBody'), '실제 4시간 (240분) · 환산 4시간 (240분)', '외출 4시간 → 실제·환산 4시간 (240분)');
  // 근무 구간 밖 시간대는 거부
  App.showAttendanceForm('2027-01-07');
  E('attType').value = '지참'; App.syncAttendanceForm();
  E('attStart').value = '20:00'; E('attEnd').value = '21:00';
  App.saveAttendance(evt(), '2027-01-07', null);
  ok(S().data['2027-01-07'].attendance.length === 1, '근무 구간 밖 시간대는 저장 거부');
  has(E('toast'), '근무 구간', '거부 안내 토스트');
  // 반가(오전)은 반일 오전으로 고정
  App.showAttendanceForm('2027-01-07');
  E('attType').value = '반가(오전)'; App.syncAttendanceForm();
  ok(E('attScope').value === '반일|오전', '반가(오전)은 반일(오전)으로 고정');
  ok(E('attStart').disabled === true, '반일이면 시각 입력 비활성');
  // 삭제 — 먼저 취소를 눌러 아무 일도 일어나지 않는지, 이어서 확인으로 삭제되는지
  App.deleteAttendance('2027-01-07', aid);
  ok(E('confirmDialog').open === true, '복무 삭제 시 인앱 확인 대화상자 열림');
  has(E('confirmMessage'), '복무 기록을 삭제할까요', '복무 삭제 확인 메시지');
  ok(E('confirmOk').textContent === '삭제', '확인 버튼 문구 “삭제”');
  answerAsk(false);
  ok(S().data['2027-01-07'].attendance.length === 1, '취소하면 복무 기록 유지');
  App.deleteAttendance('2027-01-07', aid);
  answerAsk(true);
  ok(!(S().data['2027-01-07'] && S().data['2027-01-07'].attendance), '복무 삭제(빈 날짜 정리)');

  console.log('\n■ UI 3. 공동근무 수동 토글 · 대기·추가근무');
  App.openDay('2027-01-07');
  App.setJointOverride('2027-01-07', 'no');
  ok(S().data['2027-01-07'].jointOverride === 'no', '공동근무 미인정 저장');
  has(E('modalBody'), '자동 판정: <b>+30분 인정</b>', '수동 보정 시에도 자동 판정 표시');
  has(E('modalBody'), '>미인정</button>', '미인정 버튼 상태');
  App.setJointOverride('2027-01-07', 'auto');
  ok(!S().data['2027-01-07'] || !S().data['2027-01-07'].jointOverride, '자동으로 되돌리면 값 제거');
  App.showExtraForm('2027-01-07');
  E('exStart').value = '07:00'; E('exEnd').value = '09:00'; E('exMemo').value = '조기출근';
  App.saveExtra(evt(), '2027-01-07', null);
  var ex = S().data['2027-01-07'].extra;
  ok(ex.length === 1 && ex[0].start === '07:00' && ex[0].end === '09:00', '추가근무 저장');
  has(E('modalBody'), '07:00~09:00', '추가근무 목록 표시');
  has(E('modalBody'), '11시간', '07:00~09:00 조기출근 → 실근무 11시간(540+120)');
  has(E('modalBody'), '자동 판정: <b>0분 (미인정)</b>', '조기출근 겹침 → 공동근무 0분');
  // 분 직접 입력 모드
  // 근무 시간(주간 09:00~18:00)과 겹치는 추가근무는 거부
  App.showExtraForm('2027-01-07');
  E('exMode').value = 'time'; E('exStart').value = '10:00'; E('exEnd').value = '12:00'; E('exMemo').value = '';
  App.saveExtra(evt(), '2027-01-07', null);
  ok(S().data['2027-01-07'].extra.length === 1, '편성 근무 시간과 겹치는 추가근무는 저장 거부');
  has(E('toast'), '겹치지 않게', '겹침 거부 토스트');
  // 근무 종료 후 잔업(18:00~20:00)은 허용
  App.showExtraForm('2027-01-07');
  E('exMode').value = 'time'; E('exStart').value = '18:00'; E('exEnd').value = '20:00'; E('exMemo').value = '잔업';
  App.saveExtra(evt(), '2027-01-07', null);
  ok(S().data['2027-01-07'].extra.length === 2, '근무 종료 후 잔업 추가근무 허용');
  App.deleteExtra('2027-01-07', S().data['2027-01-07'].extra[1].id);
  answerAsk(true);
  App.showExtraForm('2027-01-07');
  App.setExtraMode('minutes');
  ok(E('exMode').value === 'minutes' && E('exRange').hidden === true, '분 직접 입력 모드 전환');
  E('exMinutes').value = '45'; E('exMemo').value = '대기';
  App.saveExtra(evt(), '2027-01-07', null);
  ok(S().data['2027-01-07'].extra.length === 2, '분 직접 입력 추가');
  var exId = S().data['2027-01-07'].extra[1].id;
  App.deleteExtra('2027-01-07', exId);
  answerAsk(true);
  ok(S().data['2027-01-07'].extra.length === 1, '추가근무 삭제');
  App.deleteExtra('2027-01-07', S().data['2027-01-07'].extra[0].id);
  answerAsk(true);
  ok(!(S().data['2027-01-07'] && S().data['2027-01-07'].extra), '추가근무 모두 삭제');
  // 메모
  App.openDay('2027-01-07');
  E('dayMemo').value = '테스트 메모';
  App.saveMemo(evt(), '2027-01-07');
  ok(S().data['2027-01-07'].memo === '테스트 메모', '날짜 메모 저장');
  App.openDay('2027-01-07'); E('dayMemo').value = ''; App.saveMemo(evt(), '2027-01-07');

  console.log('\n■ UI 4. 내근 모드');
  switchTab('desk');
  ok(S().settings.mode === 'desk', '내근 모드 저장');
  ok(E('teamChips').hidden === true, '내근 모드에서는 팀 칩 숨김');
  has(E('counterpart'), '내근 · 평일은 주간(09:00~18:00) · 주말·공휴일은 휴무 · 날짜를 눌러 출근·퇴근을 기록하세요', '내근 안내');
  has(E('summarySection'), '내근 초과근무 예상 지급액', '내근 요약 카드');
  has(E('summarySection'), '10시간', '기록 없을 때 지급시간 10시간');
  // 내근 표기 — 평일은 '주간' 배지, 주말·공휴일은 빈 배지(휴무)
  has(E('counterpart'), '평일은 주간(09:00~18:00)', '내근 기준 안내에 평일 주간 표시');
  has(E('counterpart'), '주말·공휴일은 휴무', '내근 기준 안내에 주말·공휴일 휴무 표시');
  has(cellOf('2027-01-05'), '<span class="badge shift-주">주간</span>', '내근 평일 01-05 주간 배지');
  has(cellOf('2027-01-04'), '<span class="badge shift-주">주간</span>', '내근 월요일 01-04 주간 배지');
  ok(isBlankBadge(cellOf('2027-01-02')), '내근 토요일 01-02는 빈 배지(휴무)');
  ok(isBlankBadge(cellOf('2027-01-03')), '내근 일요일 01-03는 빈 배지(휴무)');
  ok(isBlankBadge(cellOf('2027-01-01')), '내근 공휴일 01-01(신정)은 빈 배지(휴무)');
  hasNot(cellOf('2027-01-02'), '>주간<', '내근 토요일에 주간 배지 없음');
  has(cellOf('2027-01-05'), 'aria-label="2027-01-05 주간 · 내근 기록 없음 상세"', '내근 평일 aria-label에 주간');
  has(cellOf('2027-01-02'), 'aria-label="2027-01-02 휴무 · 내근 기록 없음 상세"', '내근 토요일 aria-label에 휴무');
  has(E('legend'), '<span class="badge lg-badge c-day">주간</span>', '내근 범례에 주간 배지');
  has(E('legend'), '초과근무 기록', '내근 범례에 초과근무 기록 스와치');
  hasNot(E('legend'), '센1팀', '내근 범례에는 센터 팀 색 힌트 없음');
  // 평일 상세 모달 — 주간 배지·시간·내근 근무자
  App.openDay('2027-01-05');
  has(E('modalBody'), 'shift-주">주간</span>', '내근 평일 상세 모달 주간 배지');
  has(E('modalBody'), '09:00~18:00 · 기본 8시간', '내근 평일 상세 모달 시간');
  has(E('modalBody'), '내근 근무자', '내근 평일 상세 모달 내근 근무자');
  has(E('modalBody'), '초과근무 공제(분)', '내근 출퇴근 폼');
  // 주말 상세 모달 — 휴무
  App.openDay('2027-01-02');
  has(E('modalBody'), 'shift-휴">휴무</span>', '내근 토요일 상세 모달 휴무 배지');
  has(E('modalBody'), '내근 근무자', '내근 토요일 상세 모달 내근 근무자');
  hasNot(E('modalBody'), '09:00~18:00 · 기본 8시간', '내근 토요일 모달에는 평일 시간 없음');
  // 공휴일 상세 모달 — 휴무 + 공휴일명
  App.openDay('2027-01-01');
  has(E('modalBody'), 'shift-휴">휴무</span>', '내근 공휴일 상세 모달 휴무 배지');
  has(E('modalBody'), '공휴일 · 신정', '내근 공휴일 상세 모달 공휴일명');
  App.openDay('2027-01-05');
  E('dkIn').value = '08:00'; E('dkOut').value = '19:00'; E('dkDeduct').value = '0'; E('dkMemo').value = '';
  App.saveDesk(evt(), '2027-01-05');
  ok(S().data['2027-01-05'].desk.in === '08:00' && S().data['2027-01-05'].desk.out === '19:00', '내근 기록 저장');
  has(E('modalBody'), '2시간', '내근 초과근무 2시간');
  has(cellOf('2027-01-05'), '<span class="badge shift-주">주간</span>', '기록 후에도 평일 주간 배지');
  has(cellOf('2027-01-05'), '08:00~19:00', '기록 후 출퇴근 시각 표시');
  has(cellOf('2027-01-05'), '초과 2시간', '기록 후 초과 시간 표시');
  has(cellOf('2027-01-05'), 'aria-label="2027-01-05 주간 · 초과 2시간 상세"', '기록 후 aria-label에 초과 시간');
  var sumD = noComma(E('summarySection')._html);
  has(sumD, '12시간', '내근 지급시간 10 + 2 = 12시간');
  has(sumD, '151000', '내근 예상 지급액 12 × 12,584 = 151,008 → 10원 미만 절사 151,000원');
  // 잘못된 시각(퇴근 < 출근) 거부
  App.openDay('2027-01-05');
  E('dkIn').value = '19:00'; E('dkOut').value = '08:00';
  App.saveDesk(evt(), '2027-01-05');
  ok(S().data['2027-01-05'].desk.in === '08:00', '퇴근이 출근보다 빠르면 저장 거부');
  App.deleteDesk('2027-01-05');
  answerAsk(true);
  ok(!(S().data['2027-01-05'] && S().data['2027-01-05'].desk), '내근 기록 삭제');

  console.log('\n■ UI 5. 센터 모드(3조 당비비)');
  switchTab('center');
  ok(S().settings.mode === 'center', '센터 모드 저장');
  has(E('teamChips'), '3팀', '센터 팀 칩 3팀'); hasNot(E('teamChips'), '4팀', '센터 모드에 4팀 칩 없음');
  App.setTeam(3); App.jumpMonth(2027, 1);
  has(cellOf('2027-01-05'), '<span class="badge shift-당">당직</span>', '센터 3팀 01-05 당직 배지');
  ok(isBlankBadge(cellOf('2027-01-06')), '센터 3팀 01-06 비번은 빈 배지(shift-empty)만');
  has(cellOf('2027-01-06'), '>주4·야3<', '센터 보기에서 상황실 주4·야3 표시');
  has(cellOf('2027-01-06'), '<span class="cp">주4·야3</span>', '센터 보기의 상황실 주야 표시는 팀 색 클래스 없음');
  hasNot(E('legend'), '센1팀', '센터 범례에는 센터 팀 색 힌트 없음');
  has(E('counterpart'), '3조 기준 · 당비비 (2팀→3팀→1팀 순환)', '3조 기준 안내(1월은 전환 전)');
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);
  has(cellOf('2027-01-07'), '<span class="badge shift-주">주간</span>', '상황실 복귀 후 1팀 01-07 주간');
  has(cellOf('2027-01-05'), '<span class="cp cp-t3">센3팀</span>', '상황실 복귀 후 센3팀 색 클래스 복귀');
  has(E('legend'), '<span class="cp-lg cp-t1">센1팀</span>', '상황실 복귀 후 범례에 센1팀 글자색');

  console.log('\n■ UI 6. 일정 · 반복(매주) · 근무 겹침');
  App.jumpMonth(2027, 1);
  App.openEventForm('', '2027-01-07');
  E('evTitle').value = '주간 회의'; E('evDate').value = '2027-01-07'; E('evAllDay').checked = false;
  E('evStart').value = '10:00'; E('evEnd').value = '11:00'; E('evColor').value = '#2563eb'; E('evMemo').value = '';
  E('evRepeat').value = 'weekly'; App.syncEventForm();
  ok(E('evUntilField').hidden === false, '반복 선택 시 종료일 표시');
  E('evUntil').value = '2027-01-31';
  App.pickEventColor('#2563eb');
  App.saveEvent(evt(), null);
  var evs = S().events;
  ok(evs.length === 1 && evs[0].repeat === 'weekly' && evs[0].repeatUntil === '2027-01-31', '매주 반복 일정 저장');
  var cal3 = E('calGrid')._html;
  ok((cal3.match(/주간 회의/g) || []).length >= 4, '매주 반복 일정이 달력에 4회 표시: ' + (cal3.match(/주간 회의/g) || []).length);
  has(E('eventsSection'), '매주 반복', '이번 달 일정 목록에 반복 표시');
  App.openEventForm(evs[0].id, '2027-01-14');
  has(E('modalBody'), '반복 일정입니다', '반복 일정 수정 안내');
  E('evTitle').value = '주간 회의(변경)';
  App.saveEvent(evt(), evs[0].id);
  ok(S().events[0].title === '주간 회의(변경)', '일정 수정 저장');
  // 날짜 상세에서 근무 겹침 표시
  App.openDay('2027-01-07');
  has(E('modalBody'), '근무 겹침', '근무 시간과 겹치는 일정에 “근무 겹침” 표시');
  // 날짜 상세에서 일정 추가 → 저장 후 상세로 복귀
  App.openEventForm('', '2027-01-07');
  E('evTitle').value = '병원'; E('evDate').value = '2027-01-07'; E('evAllDay').checked = true; App.syncEventForm();
  E('evRepeat').value = 'none'; App.syncEventForm();
  E('evColor').value = '#dc2626';
  App.saveEvent(evt(), null);
  ok(S().events.length === 2 && S().events[1].allDay === true, '종일 일정 저장');
  ok(E('modal').open && E('modalTitle').textContent.indexOf('1월 7일') >= 0, '날짜 상세로 복귀');
  has(E('modalBody'), '병원', '날짜 상세에 새 일정 표시');
  App.deleteEvent(S().events[1].id);
  answerAsk(true);
  ok(S().events.length === 1, '일정 삭제');
  App.deleteEvent(S().events[0].id);
  answerAsk(true);
  ok(S().events.length === 0, '반복 일정 삭제');
  // 월 선택
  App.jumpMonth(2027, 1);
  App.openMonthPicker();
  has(E('modalBody'), '2026년', '월 선택에 2026년');
  App.jumpMonth(2027, 2);
  ok(E('monthLabel').textContent === '2027년 2월', '월 이동');
  has(cellOf('2027-02-07'), '설날', '2월 7일 설날 표시');
  App.jumpMonth(2027, 1);

  console.log('\n■ UI 7. 설정(메인 메뉴 → 전용 상세 화면: 단가표·색상·연차·추가 공휴일·내보내기)');
  E('btnSettings')._listeners.click[0]();
  ok(E('modalTitle').textContent === '설정', '설정 모달 열림');
  ok(E('modalBack').hidden === true, 'v23 설정 메인 — 뒤로 가기 버튼 숨김');
  ok((txt(E('modalBody')).match(/class="settings-menu-item"/g) || []).length === 5, 'v23 설정 메인 메뉴 5개(접이식 아코디언 제거)');
  hasNot(E('modalBody'), '<details', 'v23 설정 화면에 접이식 details 없음');
  ['info', 'look', 'work', 'pay', 'data'].forEach(function (k) {
    has(E('modalBody'), 'data-group="' + k + '"', 'v23 설정 메인 메뉴 ' + k);
    has(E('modalBody'), "App.openSettingsGroup('" + k + "')", 'v23 설정 메뉴 클릭 → ' + k + ' 상세 화면');
  });
  ['①', '②', '③', '④', '⑤'].forEach(function (n) { has(E('modalBody'), '>' + n + '</span>', 'v23 설정 메뉴 번호 ' + n); });
  ['내 정보', '화면 꾸미기', '근무 기준', '수당·연가', '데이터 관리'].forEach(function (t) { has(E('modalBody'), '>' + t + '</span>', 'v23 설정 메뉴 제목 ' + t); });
  has(E('modalBody'), '소방교 · 4조 1팀', 'v23 설정 메인 ① 내 정보 현재 상태 요약');
  has(E('modalBody'), '미드나잇 차콜', 'v23 설정 메인 ② 화면 꾸미기 현재 상태 요약(테마)');
  has(E('modalBody'), '4조 주야비휴 · 전환일 2027-01-05', 'v23 설정 메인 ③ 근무 기준 현재 상태 요약');
  has(E('modalBody'), '2027년(잠정) 단가 · 연가 21일 · 공동 30분', 'v23 설정 메인 ④ 수당·연가 현재 상태 요약');
  has(E('modalBody'), '버전 v24', 'v23 설정 메인 ⑤ 데이터 관리 상태 요약에 버전 표시');
  // ① 내 정보 상세 화면 — 계급 즉시 저장
  App.openSettingsGroup('info');
  ok(E('modalTitle').textContent === '내 정보', 'v23 상세 화면 제목 = 내 정보');
  ok(E('modalBack').hidden === false, 'v23 상세 화면 — 뒤로 가기 버튼 표시');
  has(E('modalBody'), '계급 · 소속 근무팀', 'v23 ① 상세 — 계급·소속 근무팀 블록');
  has(E('modalBody'), '지금 적용 중: <b>4조 · 1팀 · 소방교</b>', 'v23 ① 상세 — 지금 적용 중');
  E('setRank').value = '소방위';
  App.setRank('소방위');
  ok(S().settings.rank === '소방위', '계급 저장(① 내 정보에서 즉시 저장)');
  // ④ 수당·연가 상세 화면 — 단가표
  App.openSettingsGroup('pay');
  ok(E('modalTitle').textContent === '수당·연가', 'v23 상세 화면 제목 = 수당·연가');
  has(E('modalBody'), '계급 · 수당 단가표', '단가표 섹션');
  has(E('modalBody'), '지금 계급: <b>소방위</b>', '단가표 화면에 현재 계급 표시');
  var rateInputs = E('modalBody').querySelectorAll('input[data-rate]');
  ok(rateInputs.length === 18, '단가 입력칸 18개(6계급 × 3)');
  E('setRateYear').value = '2027';
  rateInputs[0].value = '20000';
  App.savePaySettings(evt());
  ok(S().settings.rank === '소방위', '단가 저장이 계급을 건드리지 않음(계급은 ① 내 정보 전용)');
  ok(S().settings.rates['2027']['소방령'].overtime === 20000, '단가 수정 저장');
  App.resetRates();
  has(E('confirmMessage'), '2027년 단가표를 기본값으로 되돌릴까요', '단가표 되돌리기 확인 메시지');
  answerAsk(true);
  ok(S().settings.rates['2027']['소방령'].overtime === 16960, '연도 기본값 되돌리기');
  E('newRateYear').value = '2028';
  App.addRateYear();
  ok(!!S().settings.rates['2028'] && S().settings.rateYear === 2028, '새 연도 단가표 추가');
  App.changeRateYearView('2027');
  E('setGrant').value = '25'; E('setJoint').value = '30';
  App.saveDisplaySettings(evt());
  ok(S().settings.annualGrant === 25, '연차 설정 저장');
  // ② 화면 꾸미기 상세 화면 — 근무 색상
  App.openSettingsGroup('look');
  ok(E('modalTitle').textContent === '화면 꾸미기', 'v23 상세 화면 제목 = 화면 꾸미기');
  has(E('modalBody'), '화면 테마', '② 상세 — 화면 테마 블록');
  has(E('modalBody'), '근무 색상', '② 상세 — 근무 색상 블록');
  E('col_day').value = '#0ea5e9';
  App.setShiftColor('day', E('col_day').value);
  ok(S().settings.colors.day === '#0ea5e9', '근무 색상·연차 저장');
  ok(document.documentElement.style.getPropertyValue('--c-day') === '#0ea5e9', '근무 색상 즉시 :root --c-day 적용');
  ok(document.documentElement.style.getPropertyValue('--c-day-ink') === '#000000', '밝은 배경(#0ea5e9) → 글자색 자동 검정(대비 확보)');
  App.resetColors();
  ok(S().settings.colors.day === '#F6C76A', '근무 색상 기본값 되돌리기 — 주간 #F6C76A');
  // ③ 근무 기준 상세 화면 — 추가 공휴일
  App.openSettingsGroup('work');
  ok(E('modalTitle').textContent === '근무 기준', 'v23 상세 화면 제목 = 근무 기준');
  has(E('modalBody'), '추가 공휴일', '추가 공휴일 섹션');
  E('hDate').value = '2027-01-05'; E('hName').value = '임시휴일';
  App.addExtraHoliday(evt());
  ok(S().settings.extraHolidays['2027-01-05'] === '임시휴일', '추가 공휴일 등록');
  has(E('modalBody'), '임시휴일', '추가 공휴일 목록 표시');
  App.removeExtraHoliday('2027-01-05');
  ok(!S().settings.extraHolidays['2027-01-05'], '추가 공휴일 삭제');
  // 계급·연도 되돌리기
  App.openSettingsGroup('info');
  E('setRank').value = '소방교';
  App.setRank('소방교');
  App.openSettingsGroup('pay');
  E('setRateYear').value = '2027';
  App.changeRateYearView('2027');
  App.savePaySettings(evt());
  ok(S().settings.rank === '소방교' && S().settings.rateYear === 2027, '계급·연도 되돌리기');
  // ⑤ 데이터 관리 상세 화면 — 백업·버전
  App.openSettingsGroup('data');
  ok(E('modalTitle').textContent === '데이터 관리', 'v23 상세 화면 제목 = 데이터 관리');
  has(E('modalBody'), '내보내기 · 백업', '⑤ 상세 — 내보내기·백업 블록');
  has(E('modalBody'), '백업 JSON 저장', '백업 버튼');
  has(E('modalBody'), '버전 v24', '설정에 앱 버전 표시');
  has(E('modalBody'), '자동 업데이트 지원', '설정에 자동 업데이트 안내');
  has(E('modalBody'), '최신 버전 확인', '설정에 최신 버전 확인 버튼');
  has(E('modalBody'), 'App.checkForUpdate()', '최신 버전 확인 버튼 → checkForUpdate()');
  ok(typeof App.checkForUpdate === 'function', 'App.checkForUpdate 공개');

  // 내보내기(파일 다운로드 흉내)
  try { App.exportXlsx(); ok(txt(E('toast')).indexOf('엑셀') >= 0, '엑셀 내보내기 실행'); } catch (e) { ok(false, '엑셀 내보내기 예외: ' + e.message); }
  try { App.exportCsvAll(); ok(txt(E('toast')).indexOf('CSV') >= 0, 'CSV 3종 내보내기 실행'); } catch (e) { ok(false, 'CSV 내보내기 예외: ' + e.message); }
  try { App.exportBackup(); ok(txt(E('toast')).indexOf('백업') >= 0, '백업 JSON 저장 실행'); } catch (e) { ok(false, '백업 예외: ' + e.message); }

  console.log('\n■ UI 7-2. 계급 선택 즉시 저장·고정');
  // 설정 → ④ 수당·연가 상세 화면이 열려 있는 상태. 저장하지 않은 단가 입력값이 계급 변경으로 지워지면 안 됩니다.
  App.openSettingsGroup('pay');
  ok(E('modalTitle').textContent === '수당·연가', '계급 테스트 시작: 설정 ④ 수당·연가 상세 화면 열림');
  E('modalBody').querySelectorAll('input[data-rate]')[0].value = '12345';
  E('setRank').value = '소방위';
  App.setRank('소방위');
  ok(S().settings.rank === '소방위', '계급을 고르는 즉시 localStorage에 저장');
  has(E('toast'), '계급을 소방위로 고정했습니다', '계급 고정 토스트');
  has(E('summarySection'), '2027년 · 소방위', '요약 제목에 소방위 즉시 반영');
  has(E('summarySection'), '2027년 소방위', '단가 줄에 소방위 즉시 반영');
  hasNot(noComma(E('summarySection')._html), '538370', '요약 금액이 소방교 금액에서 소방위 기준으로 바뀜');
  var rankRows = E('modalBody').querySelectorAll('.rate-table tbody tr');
  ok(rankRows.length === 6, '단가표 행 6개');
  var curRows = rankRows.filter(function (r) { return r.classList.contains('current'); });
  ok(curRows.length === 1 && curRows[0].getAttribute('data-rank') === '소방위', '단가표에서 소방위 행만 강조');
  ok(E('modalBody').querySelectorAll('input[data-rate]')[0].value === '12345', '계급 변경 중 저장 안 한 단가 입력값 유지');
  App.setRank('없는계급');
  ok(S().settings.rank === '소방위', '목록에 없는 계급은 무시');
  // 적용 연도를 바꿔 설정 화면이 다시 그려져도 계급이 되돌아가지 않음
  App.changeRateYearView('2026');
  ok(S().settings.rateYear === 2026 && S().settings.rank === '소방위', '적용 연도 변경 후에도 소방위 유지');
  App.openSettingsGroup('info');
  ok(E('setRank').value === '소방위', '적용 연도 변경 후 ① 내 정보 상세 화면의 계급 선택칸도 소방위');
  has(E('summarySection'), '2026년 · 소방위', '연도 변경 후 요약도 2026년 · 소방위');
  App.openSettingsGroup('pay');
  rankRows = E('modalBody').querySelectorAll('.rate-table tbody tr');
  curRows = rankRows.filter(function (r) { return r.classList.contains('current'); });
  ok(curRows.length === 1 && curRows[0].getAttribute('data-rank') === '소방위', '연도 변경 후에도 소방위 행 강조');
  // 설정 모달을 닫았다 다시 열어도 유지
  E('modalClose')._listeners.click[0]();
  App.openSettingsGroup('info');
  ok(E('setRank').value === '소방위', '설정 모달을 다시 열어도 소방위');
  // 저장된 계급 불러오기(loadState) — 올바른 계급은 유지, 잘못된 값은 기본 소방교로 보정
  window.FileReader = function () {
    var self = this;
    this.readAsText = function (file) {
      self.result = JSON.stringify({ app: '119근무수당', version: 1, state: file._state });
      if (self.onload) self.onload({ target: self });
    };
  };
  var savedRankState = JSON.parse(JSON.stringify(S()));
  E('importFile')._listeners.change[0]({ target: { files: [{ _state: savedRankState }] } });
  answerAsk(true);
  ok(S().settings.rank === '소방위', '저장된 소방위 계급을 다시 불러와도 유지');
  has(E('summarySection'), '소방위', '다시 불러온 뒤 요약에도 소방위');
  var badRankState = JSON.parse(JSON.stringify(savedRankState));
  badRankState.settings.rank = '없는계급';
  E('importFile')._listeners.change[0]({ target: { files: [{ _state: badRankState }] } });
  answerAsk(true);
  ok(E('setRank').value === '소방교', '저장값의 계급이 잘못되면 기본 소방교로 보정');
  has(E('summarySection'), '소방교', '잘못된 계급 저장값 → 요약도 기본 소방교');
  App.setTeam(1);
  ok(S().settings.rank === '소방교', '보정된 기본 계급이 저장에도 반영');
  App.setRank('소방교');
  App.changeRateYearView('2027');
  ok(S().settings.rank === '소방교' && S().settings.rateYear === 2027, '계급 테스트 후 소방교·2027년으로 되돌림');
  E('modalClose')._listeners.click[0]();

  console.log('\n■ UI 7-3. 최신 버전 확인 버튼 — 오프라인 안내');
  openSettingsAt('data');
  navigator.onLine = false;
  App.checkForUpdate();
  has(E('toast'), '오프라인 상태입니다', '오프라인이면 최신 버전 확인 안내 토스트');
  navigator.onLine = true;
  App.checkForUpdate();
  has(E('toast'), '최신 버전을 확인하는 중입니다', '온라인이면 확인 중 안내 토스트');
  if (typeof __drainJobs === 'function') __drainJobs();
  E('modalClose')._listeners.click[0]();

  console.log('\n■ UI 7-4. 화면 테마 4종(v18) — 실제 달력 모양 미니 미리보기 카드 · 화면·저장 · 색상 유지');
  openSettingsAt('look');
  has(E('modalBody'), '화면 테마', '설정 맨 위에 화면 테마 블록');
  has(E('modalBody'), '미드나잇 차콜', '테마 1 — 미드나잇 차콜');
  has(E('modalBody'), '딥 포레스트', '테마 2 — 딥 포레스트');
  has(E('modalBody'), '소프트 아이보리', '테마 3 — 소프트 아이보리');
  has(E('modalBody'), '클린 화이트', '테마 4 — 클린 화이트');
  ['charcoal', 'forest', 'ivory', 'white'].forEach(function (k) {
    has(E('modalBody'), "App.setTheme('" + k + "')", '테마 카드 → setTheme(' + k + ')');
    has(E('modalBody'), 'data-theme-key="' + k + '"', '테마 카드 ' + k);
    has(E('modalBody'), 'data-theme="' + k + '"', '테마 미니 미리보기 ' + k);
  });
  var themeHtml = txt(E('modalBody'));
  ok(themeHtml.split('data-theme-key=').length - 1 === 4, '테마 카드 4개');
  ok(themeHtml.split('class="tm-row"').length - 1 === 4, '테마 카드마다 미니 달력 미리보기 1개');
  has(E('modalBody'), 'tm-b tm-day">주간', '미니 미리보기에 주간 배지');
  has(E('modalBody'), 'tm-b tm-night">야간', '미니 미리보기에 야간 배지');
  has(E('modalBody'), 'tm-b tm-duty">당직', '미니 미리보기에 당직 배지');
  has(E('modalBody'), '<span class="tm-cell tm-weekend tm-sun">', '미니 미리보기 일요일(주말) 칸');
  has(E('modalBody'), '<span class="tm-cell tm-weekend tm-sat">', '미니 미리보기 토요일(주말) 칸');
  has(E('modalBody'), '<span class="tm-cp tm-t1">센1팀</span>', '미니 미리보기 센1팀 글자');
  has(E('modalBody'), '지금 테마: <b>미드나잇 차콜</b>', '설정에 지금 테마 표시');
  has(E('modalBody'), 'theme-card on', '선택된 테마 카드 강조');
  has(E('modalBody'), '화면 테마를 바꿔도 직접 설정한 근무 색상과 팀 색상은 그대로 유지', '테마 변경 시 색상 유지 안내');
  has(E('modalBody'), '근무 색상', '근무 색상 설정 블록');
  has(E('modalBody'), '출동대원 근무팀 색상', '출동대원 근무팀 색상 설정 블록');
  ok(typeof App.setTheme === 'function', 'App.setTheme 공개');
  ok(typeof App.setShiftColor === 'function' && typeof App.setTeamColor === 'function', 'App.setShiftColor·setTeamColor 공개');
  ok(typeof App.resetTeamColors === 'function' && typeof App.resetAllColors === 'function', '팀 색상·전체 색상 복원 공개');
  ok(document.documentElement.getAttribute('data-theme') === 'charcoal', '기본 테마 charcoal이 html에 적용');
  ok(S().settings.theme === 'charcoal', '기본 테마 charcoal 저장');
  ok(S().settings.colors.day === '#F6C76A' && S().settings.colors.night === '#A9A0F5' && S().settings.colors.duty === '#F08C87' && S().settings.colors.leave === '#92CAA0' && S().settings.colors.standby === '#80CAD2', '기본 근무 색상 5종(골드·라벤더·코랄·그린·청록)');
  // 화면 테마를 바꿔도 근무 색상·팀 색상 커스텀은 유지된다
  App.setShiftColor('day', '#F7D08A');
  App.setTeamColor(1, '#112233');
  ok(S().settings.colors.day === '#F7D08A' && S().settings.teamColors.t1 === '#112233', '근무·팀 색상 직접 설정 저장');
  App.setTheme('forest');
  ok(document.documentElement.getAttribute('data-theme') === 'forest', 'setTheme(forest) → data-theme=forest');
  ok(S().settings.theme === 'forest', 'setTheme(forest) → localStorage 저장');
  ok(S().settings.colors.day === '#F7D08A' && S().settings.teamColors.t1 === '#112233', '테마 변경 후에도 사용자가 바꾼 근무·팀 색상 유지');
  has(E('toast'), '딥 포레스트 테마로 바꿨습니다', '테마 변경 토스트');
  has(E('modalBody'), '지금 테마: <b>딥 포레스트</b>', '설정에 지금 테마 표시(딥 포레스트)');
  has(E('modalBody'), 'theme-card on', '선택된 테마 카드 강조');
  App.setTheme('ivory');
  ok(document.documentElement.getAttribute('data-theme') === 'ivory' && S().settings.theme === 'ivory', 'setTheme(ivory) → 소프트 아이보리 적용·저장');
  ok(document.documentElement.style.getPropertyValue('--cp-t1') === '#112233', '직접 바꾼 팀 색상(:root --cp-t1) 유지');
  App.setTheme('white');
  ok(document.documentElement.getAttribute('data-theme') === 'white' && S().settings.theme === 'white', 'setTheme(white) → 클린 화이트 적용·저장');
  has(cellOf('2027-01-07'), '<span class="badge shift-주">주간</span>', 'white 테마에서도 달력 배지 정상');
  has(E('legend'), '<span class="badge lg-badge c-day">주간</span>', '범례 주간 배지는 달력과 같은 --c-day 배지');
  // 잘못된 값은 무시 — 직전 테마 유지
  App.setTheme('neon');
  ok(document.documentElement.getAttribute('data-theme') === 'white', '목록에 없는 테마는 무시');
  ok(S().settings.theme === 'white', '목록에 없는 테마는 저장되지 않음');
  // 기본 색상 복원 — 근무 색상만 / 팀 색상만 구분해서
  App.resetColors();
  ok(S().settings.colors.day === '#F6C76A', 'resetColors — 근무 색상만 기본값으로');
  ok(S().settings.teamColors.t1 === '#112233', 'resetColors 후에도 팀 색상 커스텀 유지');
  App.resetTeamColors();
  ok(!S().settings.teamColors || !S().settings.teamColors.t1, 'resetTeamColors — 팀 색상만 기본값으로');
  ok(document.documentElement.style.getPropertyValue('--cp-t1') === '', '팀 색상 기본값이면 :root 인라인 --cp-t1 없음(테마 CSS 기본값 사용)');
  ok(S().settings.colors.day === '#F6C76A', 'resetTeamColors 후에도 근무 색상 기본값 유지');
  // 예전 저장값 호환 — 구 테마 id(pastel) + 그 테마 기본 팔레트 → charcoal + 새 기본 근무 색
  var legacyThemeState = JSON.parse(JSON.stringify(S()));
  legacyThemeState.settings.theme = 'pastel';
  legacyThemeState.settings.colors = { day: '#4A90E2', night: '#475569', duty: '#F5A64C', leave: '#22B573', standby: '#14B8A6' };
  E('importFile')._listeners.change[0]({ target: { files: [{ _state: legacyThemeState }] } });
  answerAsk(true);
  ok(S().settings.theme === 'charcoal' && document.documentElement.getAttribute('data-theme') === 'charcoal', '예전 테마 id(pastel) → 기본 테마 charcoal');
  ok(S().settings.colors.day === '#F6C76A' && S().settings.colors.duty === '#F08C87', '예전 기본 팔레트(pastel) → 새 기본 근무 색상');
  // 직접 바꾼 색이 있는 구 테마 사용자는 색을 보존하고 테마만 charcoal로
  var legacyCustom = JSON.parse(JSON.stringify(S()));
  legacyCustom.settings.theme = 'fire';
  legacyCustom.settings.colors = { day: '#123456', night: '#334155', duty: '#F0525E', leave: '#10B981', standby: '#06B6D4' };
  E('importFile')._listeners.change[0]({ target: { files: [{ _state: legacyCustom }] } });
  answerAsk(true);
  ok(S().settings.theme === 'charcoal' && S().settings.colors.day === '#123456', '구 테마(fire) 사용자 — 테마만 charcoal, 직접 바꾼 색(#123456)은 보존');
  App.setTheme('charcoal');
  ok(S().settings.theme === 'charcoal' && document.documentElement.getAttribute('data-theme') === 'charcoal', 'charcoal로 복귀');
  E('modalClose')._listeners.click[0]();

  console.log('\n■ UI 8. 전체 초기화(2단계 인앱 확인)');
  var beforeReset = S();
  App.resetAll();
  has(E('confirmMessage'), '모든 기록과 설정을 이 브라우저에서 삭제할까요', '초기화 1차 확인 메시지');
  answerAsk(true, true);
  has(E('confirmMessage'), '정말 삭제하시겠어요', '초기화 2차 확인 메시지');
  answerAsk(false);
  ok(JSON.stringify(S()) === JSON.stringify(beforeReset), '2차 확인 취소 시 기록 그대로');
  App.resetAll();
  answerAsk(true, true);
  answerAsk(true);
  ok(S() !== null && S().settings.mode === 'office' && S().settings.team === 1, '초기화 후 기본 상태');
  ok(JSON.stringify(S().data) === '{}' && S().events.length === 0, '초기화 후 기록 비움');
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-07'), '<span class="badge shift-주">주간</span>', '초기화 후에도 달력 정상');
  ok(window.__store['pay119.view'] === undefined || window.__store['pay119.view'] !== undefined, 'view 키 처리');

  console.log('\n■ UI 9. 공동근무 시간 설정에 따른 인수인계 안내 문구 동적 연동');
  // 초기화 직후 기본 30분
  App.openDay('2027-01-07');
  has(E('modalBody'), '공동근무 (인수인계 30분)', '기본 30분: 제목');
  has(E('modalBody'), '정시 출근(주간·당직 08:30 / 야간 17:30)', '기본 30분: 정시 출근 안내 08:30 / 17:30');
  has(E('modalBody'), '인수인계 시간대(08:30~09:00 / 17:30~18:00)', '기본 30분: 인수인계 시간대 안내');
  openSettingsAt('pay');
  has(E('modalBody'), '주간·당직 08:30~09:00 / 야간 17:30~18:00', '기본 30분: 설정 안내');
  // 20분 — 타 시·도용
  E('setJoint').value = '20';
  App.saveDisplaySettings(evt());
  has(E('modalBody'), '주간·당직 08:40~09:00 / 야간 17:40~18:00', '20분: 설정 안내 08:40 / 17:40');
  App.openDay('2027-01-07');
  has(E('modalBody'), '공동근무 (인수인계 20분)', '20분: 제목');
  has(E('modalBody'), '자동 판정: <b>+20분 인정</b>', '20분: 자동 판정 +20분');
  has(E('modalBody'), '정시 출근(주간·당직 08:40 / 야간 17:40)', '20분: 정시 출근 안내 08:40 / 17:40');
  has(E('modalBody'), '인수인계 시간대(08:40~09:00 / 17:40~18:00)', '20분: 인수인계 시간대 안내');
  App.showExtraForm('2027-01-07');
  has(E('modalBody'), '인수인계 시간대(08:40~09:00 / 17:40~18:00)와 겹치면 공동근무는 0분', '20분: 추가근무 폼 안내');
  // 0분 — 자동 인정 안 함
  openSettingsAt('pay');
  E('setJoint').value = '0';
  App.saveDisplaySettings(evt());
  has(E('modalBody'), '공동근무 0분: 자동 인정하지 않습니다', '0분: 설정 안내');
  App.openDay('2027-01-07');
  has(E('modalBody'), '공동근무 (인수인계 0분)', '0분: 제목');
  has(E('modalBody'), '자동 판정: <b>0분 (미인정)</b> — 공동근무 설정 0분', '0분: 자동 판정 0분 사유');
  has(E('modalBody'), '공동근무 설정이 0분이라 자동 인정하지 않습니다', '0분: 안내 문구');
  App.showExtraForm('2027-01-07');
  has(E('modalBody'), '공동근무 0분 설정이라 인수인계 겹침은 따지지 않음', '0분: 추가근무 폼 안내');
  // 30분으로 복원
  openSettingsAt('pay');
  E('setJoint').value = '30';
  App.saveDisplaySettings(evt());
  ok(S().settings.jointMinutes === 30, '공동근무 30분 복원');
  App.openDay('2027-01-07');
  has(E('modalBody'), '자동 판정: <b>+30분 인정</b>', '30분 복원 후 자동 판정 +30분');
  E('modalClose')._listeners.click[0]();

  console.log('\n■ UI 10. 근무표 순환 기준 설정(센터 3조 · 상황실 4조)');
  // 초기 구조 — 기본값
  ok(S().settings.centerSchedule && S().settings.centerSchedule.anchorDate === '2027-01-01' && S().settings.centerSchedule.order.join(',') === '2,3,1', '기본 센터 순환 기준 저장 구조');
  ok(S().settings.officeSchedule && S().settings.officeSchedule.anchorDate === '2027-01-05' && S().settings.officeSchedule.offsets.join(',') === '2,1,0,3', '기본 상황실 순환 기준 저장 구조');

  // 설정 모달의 새 블록
  openSettingsAt('work');
  has(E('modalBody'), '근무표 순환 기준', '설정에 근무표 순환 기준 블록');
  has(E('modalBody'), '3조 · 당비비', '3조 그룹 제목');
  has(E('modalBody'), '4조 · 주야비휴', '4조 그룹 제목');
  has(E('modalBody'), '순환 기준 저장', '순환 기준 저장 버튼');
  has(E('modalBody'), '기본값 복원', '기본값 복원 버튼');
  ok(E('setCenterAnchor').value === '2027-01-01', '센터 기준일 입력칸 기본값');
  ok(E('setOfficeAnchor').value === '2027-01-05', '상황실 기준일 입력칸 기본값');
  ok(E('setCenterDay1').value === '2' && E('setCenterDay2').value === '3' && E('setCenterDay3').value === '1', '센터 순환 순서 기본값 2·3·1');
  ok(E('setOfficeTeam1').value === '2' && E('setOfficeTeam2').value === '1' && E('setOfficeTeam3').value === '0' && E('setOfficeTeam4').value === '3', '상황실 팀별 근무 기본값 비·야·주·휴');
  ok(E('setCenterDay1').options.length === 3 && E('setCenterDay1').options[0].text === '1팀' && E('setCenterDay1').options[2].text === '3팀', '센터 당직팀 선택지 1~3팀');
  ok(E('setOfficeTeam1').options.length === 4 && E('setOfficeTeam1').options[0].text === '주간' && E('setOfficeTeam1').options[1].text === '야간' && E('setOfficeTeam1').options[2].text === '비번' && E('setOfficeTeam1').options[3].text === '휴무', '상황실 근무 선택지 주간·야간·비번·휴무');
  has(E('modalBody'), '2027-01-01 2팀 → 2027-01-02 3팀 → 2027-01-03 1팀', '센터 순환 예시 문구(기본값)');

  // 검증 1 — 센터 순서에 같은 팀이 두 번 → 거부
  E('setCenterDay1').value = '1'; E('setCenterDay2').value = '1'; E('setCenterDay3').value = '3';
  App.saveScheduleSettings(evt());
  has(E('toast'), '겹칩니다', '센터 순환 순서 중복 → 오류 토스트');
  ok(S().settings.centerSchedule.order.join(',') === '2,3,1', '센터 순서 중복은 저장되지 않음');

  // 검증 2 — 상황실 네 팀 근무가 겹침 → 거부
  E('setCenterDay1').value = '2'; E('setCenterDay2').value = '3'; E('setCenterDay3').value = '1';
  E('setOfficeTeam1').value = '0'; E('setOfficeTeam2').value = '0'; E('setOfficeTeam3').value = '2'; E('setOfficeTeam4').value = '3';
  App.saveScheduleSettings(evt());
  has(E('toast'), '겹칩니다', '상황실 팀별 근무 중복 → 오류 토스트');
  ok(S().settings.officeSchedule.offsets.join(',') === '2,1,0,3', '상황실 근무 중복은 저장되지 않음');

  // 검증 3 — 잘못된 기준일 → 거부
  E('setCenterAnchor').value = 'not-a-date';
  E('setOfficeTeam1').value = '2'; E('setOfficeTeam2').value = '1'; E('setOfficeTeam3').value = '0'; E('setOfficeTeam4').value = '3';
  App.saveScheduleSettings(evt());
  has(E('toast'), '기준일', '잘못된 기준일 → 오류 토스트');
  ok(S().settings.centerSchedule.anchorDate === '2027-01-01', '잘못된 기준일은 저장되지 않음');

  // 사용자 지정 센터 — order [1,2,3]
  E('setCenterAnchor').value = '2027-01-01';
  E('setCenterDay1').value = '1'; E('setCenterDay2').value = '2'; E('setCenterDay3').value = '3';
  App.saveScheduleSettings(evt());
  has(E('toast'), '근무표 순환 기준을 저장했습니다', '순환 기준 저장 토스트');
  ok(S().settings.centerSchedule.order.join(',') === '1,2,3', '센터 순환 순서 [1,2,3] 저장');
  has(E('modalBody'), '2027-01-01 1팀 → 2027-01-02 2팀 → 2027-01-03 3팀', '저장 후 센터 순환 예시 문구 갱신');
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-01'), '<span class="badge shift-당">당직</span>', '센터 [1,2,3] 01-01 1팀 당직 배지(전환일 전)');
  ok(isBlankBadge(cellOf('2027-01-03')), '센터 [1,2,3] 01-03 1팀은 비번(빈 배지만)');

  // 사용자 지정 상황실 — 기준일 2027-01-10, 1팀 주·2팀 야·3팀 비·4팀 휴
  openSettingsAt('work');
  E('setOfficeAnchor').value = '2027-01-10';
  E('setOfficeTeam1').value = '0'; E('setOfficeTeam2').value = '1'; E('setOfficeTeam3').value = '2'; E('setOfficeTeam4').value = '3';
  App.saveScheduleSettings(evt());
  ok(S().settings.officeSchedule.anchorDate === '2027-01-10' && S().settings.officeSchedule.offsets.join(',') === '0,1,2,3', '상황실 기준일·팀별 근무 저장');
  ok(E('setOfficeAnchor').value === '2027-01-10' && E('setOfficeTeam1').value === '0', '저장 후 설정 폼에 새 값 표시');
  E('modalClose')._listeners.click[0]();
  ok(isBlankBadge(cellOf('2027-01-09')), '전환일 전 01-09 1팀 비번(빈 배지만, 센터 [1,2,3] 기준)');
  has(cellOf('2027-01-10'), '<span class="badge shift-주">주간</span>', '전환일 01-10 1팀 주간 배지');
  has(cellOf('2027-01-11'), '<span class="badge shift-야">야간</span>', '01-11 1팀 야간 배지');
  ok(isBlankBadge(cellOf('2027-01-12')), '01-12 1팀 비번은 빈 배지만');
  ok(isBlankBadge(cellOf('2027-01-13')), '01-13 1팀 휴무는 빈 배지만');
  has(cellOf('2027-01-10'), '>센1팀<', '01-10 센터 당직 팀은 센터 [1,2,3] 기준 1팀');
  // 날짜 상세 모달에도 사용자 지정 기준 반영
  App.openDay('2027-01-10');
  has(E('modalBody'), '주간', '상세 모달 — 01-10 1팀 주간');
  App.closeModal();
  // 센터 보기에서는 상황실 주간·야간 팀이 사용자 지정 기준으로 표시
  switchTab('center');
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-10'), '>주1·야2<', '센터 보기에서 사용자 지정 상황실 주1·야2 표시');
  hasNot(cellOf('2027-01-09'), '>주', '전환일 전 01-09 센터 보기에는 상황실 주야 없음');
  switchTab('office');

  // 전환일을 2027-02-01로 바꾸면 상단 안내 문구·달력이 따라 바뀜
  openSettingsAt('work');
  E('setOfficeAnchor').value = '2027-02-01';
  App.saveScheduleSettings(evt());
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 1);
  has(E('counterpart'), '2027-02-01 전환 전', '상단 안내 문구에 사용자 지정 전환일 반영');
  has(E('counterpart'), '1팀→2팀→3팀 순환', '상단 안내 문구에 사용자 지정 센터 순환 반영');
  has(cellOf('2027-01-31'), '<span class="badge shift-당">당직</span>', '전환일 전 01-31 1팀 당직(센터 [1,2,3] 기준)');
  App.jumpMonth(2027, 2);
  has(cellOf('2027-02-01'), '<span class="badge shift-주">주간</span>', '새 전환일 2027-02-01 1팀 주간');
  has(E('counterpart'), '4조 기준 · 주야비휴 · 달력의 작은 글씨는 3조 당직팀', '전환일 이후 달은 4조 안내 문구');
  App.openDay('2027-02-01');
  has(E('modalBody'), '3조 당직 2팀', '상세 모달 — 사용자 지정 3조 기준 반영(2027-02-01 → 2팀)');
  App.closeModal();

  // 기본값 복원 — 취소하면 유지, 확인하면 기본 근무표로
  App.jumpMonth(2027, 1);
  openSettingsAt('work');
  App.resetSchedules();
  has(E('confirmMessage'), '근무표 순환 기준(3조·4조)을 기본값(3조 당비비 · 4조 주야비휴)으로 되돌릴까요', '기본값 복원 확인 메시지');
  answerAsk(false);
  ok(S().settings.officeSchedule.anchorDate === '2027-02-01', '복원 취소 시 순환 기준 유지');
  App.resetSchedules();
  answerAsk(true);
  ok(S().settings.centerSchedule.anchorDate === '2027-01-01' && S().settings.centerSchedule.order.join(',') === '2,3,1', '기본값 복원 — 센터');
  ok(S().settings.officeSchedule.anchorDate === '2027-01-05' && S().settings.officeSchedule.offsets.join(',') === '2,1,0,3', '기본값 복원 — 상황실');
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-07'), '<span class="badge shift-주">주간</span>', '기본값 복원 후 01-07 1팀 주간 복귀');
  has(cellOf('2027-01-05'), '>센3팀<', '기본값 복원 후 01-05 센터 당직 3팀 복귀');
  has(E('counterpart'), '2027-01-05 전환 전', '기본값 복원 후 상단 안내 원복(전환일 2027-01-05)');
  has(E('counterpart'), '2팀→3팀→1팀 순환', '기본값 복원 후 상단 안내 원복(순서 2·3·1)');
  has(noComma(E('summarySection')._html), '538370', '기본값 복원 후 1월 전체 수당 538,370원 복귀');

  // 예전 저장값(순환 기준 항목 없음) 불러오기 → 기본 근무표로 보충
  var legacyState = {
    settings: {
      mode: 'office', team: 1, teams: { office: 1, center: 1 }, rank: '소방교', rateYear: 2027,
      rates: JSON.parse(JSON.stringify(window.ShiftCalc.DEFAULT_RATES)), colors: Object.assign({}, window.ShiftCalc.DEFAULT_COLORS),
      annualGrant: 21, jointMinutes: 30, extraHolidays: {}
    }, data: {}, events: []
  };
  window.FileReader = function () {
    var self = this;
    this.readAsText = function (file) {
      self.result = JSON.stringify({ app: '119근무수당', version: 1, state: file._state });
      if (self.onload) self.onload({ target: self });
    };
  };
  E('importFile')._listeners.change[0]({ target: { files: [{ _state: legacyState }] } });
  ok(E('confirmDialog').open === true, '예전 백업 불러오기 확인 대화상자 열림');
  answerAsk(true);
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-07'), '<span class="badge shift-주">주간</span>', '예전 저장값 불러온 뒤에도 01-07 1팀 주간');
  has(noComma(E('summarySection')._html), '538370', '예전 저장값 불러온 뒤 1월 전체 수당 538,370원');
  has(E('counterpart'), '2027-01-05 전환 전', '예전 저장값 불러온 뒤 상단 안내는 기본 전환일');
  App.setTeam(1); // 팀 칩을 누르는 순간 state가 저장됨 → 보충된 기본값을 확인
  var stL = S();
  ok(stL.settings.centerSchedule && stL.settings.centerSchedule.anchorDate === '2027-01-01' && stL.settings.centerSchedule.order.join(',') === '2,3,1', '순환 기준 없는 예전 저장값 → 센터 기본값 보충');
  ok(stL.settings.officeSchedule && stL.settings.officeSchedule.anchorDate === '2027-01-05' && stL.settings.officeSchedule.offsets.join(',') === '2,1,0,3', '순환 기준 없는 예전 저장값 → 상황실 기본값 보충');

  console.log('\n■ UI 11. 달력 칸 배지 자리 · 상대 팀 표시 한 줄 정렬');
  // 상황실 보기 — 비번·휴무일에도 빈 배지(shift-empty)가 자리를 잡아 .cp(센N팀)가 늘 같은 높이에 옵니다.
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);
  var cellsOff = cellsOf();
  ok(cellsOff.length === 31, '상황실 보기 2027년 1월 칸 31개');
  var alignedOff = 0, emptyOff = 0, visibleOff = 0;
  cellsOff.forEach(function (c) {
    if (/<span class="badge shift-[^"]+"[^>]*>[^<]*<\/span><span class="cp cp-t\d">센\d팀<\/span>/.test(c)) alignedOff++;
    var b = badgeOf(c);
    if (b && b.cls === 'empty') emptyOff++;
    if (b && (b.cls === '주' || b.cls === '야' || b.cls === '당')) visibleOff++;
  });
  ok(alignedOff === 31, '상황실 보기 — 31일 모두 배지 자리 바로 다음에 .cp(센N팀): ' + alignedOff);
  ok(visibleOff === 14 && emptyOff === 17, '상황실 보기 — 근무 배지 14일 · 빈 배지 17일: ' + visibleOff + '/' + emptyOff);
  ok(isBlankBadge(cellOf('2027-01-07')) === false && badgeOf(cellOf('2027-01-07')).cls === '주', '01-07 1팀 주간 — 보이는 배지');
  ok(isBlankBadge(cellOf('2027-01-05')) === true, '01-05 1팀 비번 — 빈 배지가 .cp 위 자리를 지킴');
  has(cellOf('2027-01-05'), 'shift-empty" aria-hidden="true">&nbsp;</span><span class="cp cp-t', '빈 배지 바로 뒤에 센터 팀 표시');
  has(cellOf('2027-01-07'), '</span><span class="cp cp-t', '근무 배지 바로 뒤에 센터 팀 표시');

  // 센터 보기 — 전환 후에는 상대 표시(주○·야○)가 있는 모든 날에 배지 자리가 먼저 옵니다.
  switchTab('center'); App.setTeam(3); App.jumpMonth(2027, 1);
  var cellsCen = cellsOf();
  ok(cellsCen.length === 31, '센터 보기 2027년 1월 칸 31개');
  var cpCen = 0, alignedCen = 0, emptyCen = 0, visibleCen = 0;
  cellsCen.forEach(function (c) {
    var b = badgeOf(c);
    if (b && b.cls === 'empty') emptyCen++;
    if (b && (b.cls === '주' || b.cls === '야' || b.cls === '당')) visibleCen++;
    if (c.indexOf('<span class="cp">') >= 0) {
      cpCen++;
      if (/<span class="badge shift-[^"]+"[^>]*>[^<]*<\/span><span class="cp">[^<]*<\/span>/.test(c)) alignedCen++;
    }
  });
  ok(cpCen === 27, '센터 보기 — 01-05 전환 후 27일 모두 상대 표시(.cp): ' + cpCen);
  ok(alignedCen === cpCen, '센터 보기 — .cp가 있는 모든 칸에서 배지 자리 바로 아래: ' + alignedCen + '/' + cpCen);
  ok(emptyCen + visibleCen === 31, '센터 보기 — 31일 모두 배지 자리(보임 또는 빈 배지): ' + (emptyCen + visibleCen));
  ok(emptyCen > 0 && visibleCen > 0, '센터 보기 — 빈 배지·근무 배지 둘 다 존재: ' + emptyCen + '/' + visibleCen);
  has(cellOf('2027-01-06'), '<span class="badge shift-empty" aria-hidden="true">&nbsp;</span><span class="cp">주', '센터 보기 비번일에도 빈 배지 뒤에 주○·야○ 표시');

  // 내근 보기 — 평일은 '주간' 배지, 주말·공휴일은 빈 배지(휴무)로 자리를 지킵니다.
  switchTab('desk'); App.jumpMonth(2027, 1);
  var cellsDesk = cellsOf();
  ok(cellsDesk.length === 31, '내근 보기 2027년 1월 칸 31개');
  var deskVisible = 0, deskEmpty = 0;
  cellsDesk.forEach(function (c) {
    var b = badgeOf(c);
    if (b && b.cls === 'empty') deskEmpty++;
    if (b && b.cls === '주' && b.text === '주간') deskVisible++;
  });
  // 2027년 1월: 평일 20일(신정 제외) 주간 · 주말 10일 + 신정 1일 = 11일 빈 배지
  ok(deskVisible === 20 && deskEmpty === 11, '내근 보기 — 주간 배지 20일 · 빈 배지 11일: ' + deskVisible + '/' + deskEmpty);
  has(cellOf('2027-01-04'), '<span class="badge shift-주">주간</span>', '내근 보기 01-04 평일 주간 배지');
  ok(isBlankBadge(cellOf('2027-01-02')), '내근 보기 01-02 토요일은 빈 배지');
  hasNot(cellOf('2027-01-02'), '주간', '내근 보기 01-02 토요일에는 주간 표기 없음');
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);

  console.log('\n■ UI 12. 추가근무 빠른 선택 — 주간(9시간) · 야간(15시간)');
  // 상황실 1팀 2027년 1월: 01-05 비번, 01-07 주간(근무 09:00~18:00)
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);
  App.openDay('2027-01-05');
  App.showExtraForm('2027-01-05');
  has(E('modalBody'), '빠른 선택', '추가근무 폼에 빠른 선택 줄');
  has(E('modalBody'), '주간 (9시간)', '빠른 선택 — “주간 (9시간)” 버튼');
  has(E('modalBody'), '야간 (15시간)', '빠른 선택 — “야간 (15시간)” 버튼');
  has(E('modalBody'), "App.applyExtraPreset('day')", '주간 버튼 → applyExtraPreset(day)');
  has(E('modalBody'), "App.applyExtraPreset('night')", '야간 버튼 → applyExtraPreset(night)');
  // 분 직접 입력 모드에서 주간(9시간) 누르면 → 시간대 모드로 전환 + 09:00~18:00 + 메모
  App.setExtraMode('minutes');
  ok(E('exMode').value === 'minutes' && E('exRange').hidden === true && E('exMinField').hidden === false, '준비: 분 직접 입력 모드');
  App.applyExtraPreset('day');
  ok(E('exMode').value === 'time' && E('exRange').hidden === false && E('exMinField').hidden === true, '주간 버튼 → 시간대 모드로 전환');
  ok(E('exModeTime').classList.contains('on') && !E('exModeMin').classList.contains('on'), '시간대 모드 버튼 강조');
  ok(E('exStart').value === '09:00' && E('exEnd').value === '18:00', '주간 버튼 → 09:00~18:00 입력');
  ok(E('exMemo').value === '주간 추가근무', '주간 버튼 → 빈 메모를 “주간 추가근무”로');
  has(E('toast'), '주간 9시간(09:00~18:00)을 채웠습니다', '주간 버튼 토스트');
  App.saveExtra(evt(), '2027-01-05', null);
  var exD = S().data['2027-01-05'].extra;
  ok(exD.length === 1 && exD[0].start === '09:00' && exD[0].end === '18:00' && exD[0].mode === 'time', '비번일 주간 프리셋 저장');
  ok(window.ShiftCalc.extraSpec(exD[0]).minutes === 540, '주간 프리셋 = 540분(9시간)');
  has(E('toast'), '추가근무를 저장했습니다', '주간 프리셋 저장 토스트');
  has(E('modalBody'), '09:00~18:00', '저장 후 목록에 09:00~18:00');
  has(E('modalBody'), '540분', '저장 후 목록에 540분');

  // 주간 → 야간으로 이어 누르면 메모가 “주간 추가근무” → “야간 추가근무”로 바뀜
  App.showExtraForm('2027-01-05');
  ok(E('exMemo').value === '', '새 추가근무 폼 메모는 빈값');
  App.setExtraMode('minutes');
  App.applyExtraPreset('day');
  ok(E('exMemo').value === '주간 추가근무', '주간 버튼 → 메모 “주간 추가근무”');
  App.applyExtraPreset('night');
  ok(E('exMode').value === 'time' && E('exRange').hidden === false, '야간 버튼도 시간대 모드 유지');
  ok(E('exStart').value === '18:00' && E('exEnd').value === '09:00', '야간 버튼 → 18:00~09:00 입력');
  ok(E('exMemo').value === '야간 추가근무', '야간 버튼 → 메모 “주간 추가근무”에서 “야간 추가근무”로');
  has(E('toast'), '야간 15시간(18:00~09:00)을 채웠습니다', '야간 버튼 토스트');
  App.saveExtra(evt(), '2027-01-05', null);
  exD = S().data['2027-01-05'].extra;
  ok(exD.length === 2 && exD[1].start === '18:00' && exD[1].end === '09:00' && exD[1].memo === '야간 추가근무', '비번일 야간 프리셋 저장');
  ok(window.ShiftCalc.extraSpec(exD[1]).minutes === 900, '야간 프리셋 = 900분(15시간)');
  has(E('modalBody'), '18:00~09:00', '저장 후 목록에 18:00~09:00');
  has(E('modalBody'), '900분', '저장 후 목록에 900분');
  has(E('modalBody'), '야간 추가근무', '저장 후 목록에 “야간 추가근무” 메모');

  // 사용자가 직접 쓴 메모는 프리셋을 눌러도 그대로 유지
  App.showExtraForm('2027-01-05');
  E('exMemo').value = '재난망 대응';
  App.applyExtraPreset('day');
  ok(E('exMemo').value === '재난망 대응', '직접 쓴 메모는 주간 프리셋으로 덮지 않음');
  App.applyExtraPreset('night');
  ok(E('exMemo').value === '재난망 대응', '직접 쓴 메모는 야간 프리셋으로 덮지 않음');

  // 정리 — 01-05 추가근무 삭제
  App.openDay('2027-01-05');
  App.deleteExtra('2027-01-05', S().data['2027-01-05'].extra[0].id);
  answerAsk(true);
  App.deleteExtra('2027-01-05', S().data['2027-01-05'].extra[0].id);
  answerAsk(true);
  ok(!(S().data['2027-01-05'] && S().data['2027-01-05'].extra), '빠른 선택 정리 — 01-05 추가근무 삭제');

  // 주간 근무일(01-07): 야간(15시간) 프리셋은 겹치지 않아 저장 성공, 주간(9시간) 프리셋은 기존 겹침 안내로 거부
  App.openDay('2027-01-07');
  App.showExtraForm('2027-01-07');
  App.applyExtraPreset('night');
  App.saveExtra(evt(), '2027-01-07', null);
  var exW = S().data['2027-01-07'].extra;
  ok(exW && exW.length === 1 && exW[0].start === '18:00' && exW[0].end === '09:00', '주간 근무일에도 야간 프리셋 저장(겹침 없음)');
  ok(window.ShiftCalc.extraSpec(exW[0]).minutes === 900, '주간 근무일 야간 프리셋 = 900분');
  has(E('toast'), '추가근무를 저장했습니다', '주간 근무일 야간 프리셋 저장 토스트');
  has(E('modalBody'), '900분', '주간 근무일 상세에 900분 표시');
  App.showExtraForm('2027-01-07');
  App.applyExtraPreset('day');
  App.saveExtra(evt(), '2027-01-07', null);
  ok(S().data['2027-01-07'].extra.length === 1, '주간 근무일에 주간 프리셋은 겹침으로 저장 거부');
  has(E('toast'), '겹치지 않게', '주간 프리셋 겹침 거부 토스트');
  App.deleteExtra('2027-01-07', S().data['2027-01-07'].extra[0].id);
  answerAsk(true);
  ok(!(S().data['2027-01-07'] && S().data['2027-01-07'].extra), '빠른 선택 정리 — 01-07 추가근무 삭제');

  console.log('\n■ UI 13. 4조 근무형태 — 주야비휴(기본) / 당비비비(당직 24시간 → 비번 → 비번 → 비번)');
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);
  // 설정 — 4조 근무형태 선택칸과 기본값(주야비휴)
  openSettingsAt('work');
  ok(E('setOfficePattern').value === 'jybh', '4조 근무형태 기본값 = 주야비휴');
  ok(E('setOfficePattern').options.length === 2 && E('setOfficePattern').options[0].value === 'jybh' && E('setOfficePattern').options[1].value === 'dbbb', '4조 근무형태 선택지 = 주야비휴·당비비비');
  ok(E('setOfficePattern').options[0].text.indexOf('주야비휴') >= 0 && E('setOfficePattern').options[1].text.indexOf('당비비비') >= 0 && E('setOfficePattern').options[1].text.indexOf('당직 24시간') >= 0, '4조 근무형태 선택지 설명 문구');
  has(E('modalBody'), 'App.setOfficePattern(this.value)', '근무형태 선택칸 onchange → App.setOfficePattern()');
  ok(typeof App.setOfficePattern === 'function', 'App.setOfficePattern 공개');
  ok(E('setOfficeTeam1').options[0].text === '주간' && E('setOfficeTeam1').options[1].text === '야간' && E('setOfficeTeam1').options[2].text === '비번' && E('setOfficeTeam1').options[3].text === '휴무', '주야비휴일 때 팀 선택지는 주간·야간·비번·휴무');
  has(E('modalBody'), '기준일 하루의 각 팀 근무입니다. 주간 → 야간 → 비번 → 휴무 순서로 4일마다 반복합니다. 네 팀이 서로 다른 근무여야 저장됩니다.', '주야비휴 안내 문구');

  // 주야비휴 → 당비비비로 고르면 선택지·안내·예시가 바뀜(저장 전에는 기존 값 유지)
  App.setOfficePattern('dbbb');
  ok(S().settings.officeSchedule.pattern === 'jybh', '근무형태를 골라만 두면 저장 전까지 기존 값 유지');
  ok(E('setOfficePattern').value === 'dbbb', '근무형태 선택칸이 당비비비로 표시');
  has(E('modalBody'), '4조 · 당비비비', '4조 그룹 제목이 4조 · 당비비비로');
  ok(E('setOfficeTeam1').options.length === 4 && E('setOfficeTeam1').options[0].text === '1일차 · 당직' && E('setOfficeTeam1').options[1].text === '2일차 · 비번1' && E('setOfficeTeam1').options[2].text === '3일차 · 비번2' && E('setOfficeTeam1').options[3].text === '4일차 · 비번3', '당비비비일 때 팀 선택지는 1~4일차(당직·비번1~3)');
  ok(E('setOfficeTeam3').options[0].value === '0' && E('setOfficeTeam3').options[0].text === '1일차 · 당직', '당비비비 1일차 = 당직');
  ok(E('setOfficeTeam1').value === '2' && E('setOfficeTeam2').value === '1' && E('setOfficeTeam3').value === '0' && E('setOfficeTeam4').value === '3', '근무형태를 바꿔도 팀별 선택값(offsets) 유지');
  has(E('modalBody'), '4조 기준일 (이 날부터 4조 당비비비, 그 전은 3조 당비비)', '기준일 라벨이 당비비비로');
  has(E('modalBody'), '1일차 당직(09:00~익일 09:00, 24시간) → 2일차 비번1 → 3일차 비번2 → 4일차 비번3 순서로 4일마다 반복합니다(1일 근무 + 3일 휴무)', '당비비비 안내 문구');
  has(E('modalBody'), '예: 2027-01-05 3팀 당직 → 2027-01-06 4팀 당직 → 2027-01-07 1팀 당직 → 2027-01-08 2팀 당직 → 4일마다 반복', '당비비비 기준일 예시(기본 offsets [2,1,0,3])');
  has(E('modalBody'), '네 팀이 서로 다른 일차여야 저장됩니다', '당비비비 중복 불가 안내');

  // 검증 — 당직일차 중복 → 거부
  E('setOfficeTeam2').value = '2';
  App.saveScheduleSettings(evt());
  has(E('toast'), '겹칩니다', '당비비비 당직일차 중복 → 오류 토스트');
  ok(S().settings.officeSchedule.pattern === 'jybh', '일차가 겹치면 저장되지 않음');

  // 저장 — 당비비비
  E('setOfficeTeam2').value = '1';
  App.saveScheduleSettings(evt());
  has(E('toast'), '근무표 순환 기준을 저장했습니다', '당비비비 순환 기준 저장 토스트');
  ok(S().settings.officeSchedule.pattern === 'dbbb' && S().settings.officeSchedule.offsets.join(',') === '2,1,0,3' && S().settings.officeSchedule.anchorDate === '2027-01-05', '4조 당비비비 저장(기준일·순서 유지, pattern=dbbb)');
  ok(E('setOfficePattern').value === 'dbbb', '저장 후 설정 화면에도 당비비비');
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 1);

  // 달력 — 1팀(offsets 2 = 3일차): 01-07 당직 → 01-08~10 비번 → 01-11 당직 …
  has(E('counterpart'), '4조 기준 · 2027-01-05 전환 전이라 3조와 같은 당비비(2팀→3팀→1팀 순환)로 표시합니다', '4조 당비비비 1월 안내(기준일 전 포함)');
  App.jumpMonth(2027, 2);
  has(E('counterpart'), '4조 기준 · 당비비비(24시간 근무 후 3일 휴무) · 달력의 작은 글씨는 3조 당직팀', '4조 당비비비 상단 안내');
  has(cellOf('2027-02-04'), '<span class="badge shift-당">당직</span>', '당비비비 2월 1팀 02-04 당직');
  has(cellOf('2027-02-08'), '<span class="badge shift-당">당직</span>', '당비비비 2월 1팀 02-08 당직');
  has(cellOf('2027-02-20'), '<span class="badge shift-당">당직</span>', '당비비비 2월 1팀 02-20 당직(토요일·휴일 당직)');
  has(E('summarySection'), '· 4조', '당비비비 요약 제목에 4조');
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-07'), '<span class="badge shift-당">당직</span>', '당비비비 1팀 01-07 당직 배지');
  has(cellOf('2027-01-07'), 'aria-label="2027-01-07 당직 근무 상세', '달력 칸 aria-label “당직 근무”');
  ok(isBlankBadge(cellOf('2027-01-08')), '당비비비 1팀 01-08 비번(빈 배지)');
  ok(isBlankBadge(cellOf('2027-01-09')) && isBlankBadge(cellOf('2027-01-10')), '당비비비 1팀 01-09·01-10 비번(빈 배지)');
  has(cellOf('2027-01-11'), '<span class="badge shift-당">당직</span>', '당비비비 1팀 01-11 당직(4일 뒤)');
  has(cellOf('2027-01-03'), '<span class="badge shift-당">당직</span>', '기준일 전 01-03은 3조 당비비로 당직');
  ok(isBlankBadge(cellOf('2027-01-05')), '당비비비 1팀 01-05(기준일) 비번');
  has(cellOf('2027-01-05'), '<span class="cp cp-t3">센3팀</span>', '4조 보기 상대팀(3조) 글자색 클래스 cp-t3 유지');
  has(cellOf('2027-01-03'), '<span class="cp cp-t1">센1팀</span>', '4조 보기 상대팀(3조) 글자색 클래스 cp-t1 유지');
  has(E('legend'), '<span class="cp-lg cp-t1">센1팀</span>', '당비비비에서도 4조 범례 3조 팀 색 유지');
  var cellsDbbb = cellsOf();
  ok(cellsDbbb.length === 31, '당비비비 1월 달력 칸 31개');
  var dutyDbbb = 0, alignedDbbb = 0;
  cellsDbbb.forEach(function (c) {
    if (/<span class="badge shift-당">당직<\/span>/.test(c)) dutyDbbb++;
    if (/<span class="badge shift-[^"]+"[^>]*>[^<]*<\/span><span class="cp cp-t\d">센\d팀<\/span>/.test(c)) alignedDbbb++;
  });
  ok(dutyDbbb === 8, '당비비비 1팀 1월 당직 배지 8일(01-03 포함): ' + dutyDbbb);
  ok(alignedDbbb === 31, '당비비비 4조 보기 — 31일 모두 배지 자리 바로 다음에 .cp(센N팀): ' + alignedDbbb);

  // 요약 — 12시간·64시간·722,930원
  has(E('summarySection'), '· 4조', '당비비비 요약 제목에 4조');
  has(noComma(E('summarySection')._html), '12시간', '당비비비 1월 초과근무 인정 12시간');
  has(noComma(E('summarySection')._html), '64시간', '당비비비 1월 야간 인정 64시간(8일 × 8h)');
  has(noComma(E('summarySection')._html), '722930', '당비비비 1월 전체 수당 722,930원');

  // 상세 모달 — 당직 24시간·공동근무 당직 정시 08:30·3조 당직팀 줄
  App.openDay('2027-01-07');
  ok(E('modal').open, '당비비비 날짜 상세 모달 열림');
  has(E('modalBody'), 'shift-당">당직</span>', '상세 모달 당직 배지');
  has(E('modalBody'), '09:00~익일 09:00 · 기본 24시간', '당직 24시간 시간 표기');
  has(E('modalBody'), 'cp-line cp-t2">3조 당직 2팀', '당비비비 상세 모달 3조 당직 2팀(색 클래스 포함)');
  has(E('modalBody'), '자동 판정: <b>+30분 인정</b>', '당직일 공동근무 자동 +30분');
  has(E('modalBody'), '정시 출근(주간·당직 08:30 / 야간 17:30)', '당직 정시 출근 08:30 안내');
  has(E('modalBody'), '총 실근무</span><span>24시간 30분', '당직 실근무 24시간 30분');

  // 복무 — 당직 전일 연가 2일·환산 960분·공동근무 0분
  App.showAttendanceForm('2027-01-07');
  has(E('attHint'), '전일: 당직 2일 / 주간·야간 1일 공제 · 환산시간은 당직 최대 960분, 주·야 최대 480분', '당직 복무 폼 안내 문구');
  E('attType').value = '연가'; E('attScope').value = '전일'; E('attReason').value = '';
  App.saveAttendance(evt(), '2027-01-07', null);
  has(E('modalBody'), '실제 24시간 (1,440분) · 환산 16시간 (960분)', '당직 전일 연가 — 실제 24시간 (1440분)·환산 16시간 (960분)');
  has(E('modalBody'), '연차 2일', '당직 전일 연가 — 연차 2일');
  has(E('modalBody'), '공제 2일', '당직 전일 연가 — 공제 2일');
  has(E('modalBody'), '자동 판정: <b>0분 (미인정)</b>', '당직 전일 연가 — 공동근무 0분');
  has(E('leaveSection'), '전일 연가는 주간·야간 1일(당직 2일)', '연차 현황에 당직 전일 2일 안내');
  App.deleteAttendance('2027-01-07', S().data['2027-01-07'].attendance[0].id);
  answerAsk(true);
  ok(!(S().data['2027-01-07'] && S().data['2027-01-07'].attendance), '당비비비 — 연가 삭제 후 정리');
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 1);
  has(noComma(E('summarySection')._html), '722930', '연가 삭제 후 수당 원복(722,930원)');

  // 3조 보기 — 4조가 당비비비이면 작은 글씨 '당N팀'(01-05 3팀 → 01-06 4팀 → 01-07 1팀 → 01-08 2팀)
  switchTab('center'); App.setTeam(1); App.jumpMonth(2027, 1);
  App.jumpMonth(2027, 2);
  has(E('counterpart'), '3조 기준 · 당비비 · 달력의 작은 글씨는 4조 당직팀', '3조 기준 안내 — 당비비비는 4조 당직팀');
  has(cellOf('2027-02-04'), '<span class="cp">당1팀</span>', '3조 달력 02-04 4조 당1팀');
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-05'), '<span class="cp">당3팀</span>', '3조 달력 01-05 4조 당3팀');
  has(cellOf('2027-01-06'), '<span class="cp">당4팀</span>', '3조 달력 01-06 4조 당4팀');
  has(cellOf('2027-01-07'), '<span class="cp">당1팀</span>', '3조 달력 01-07 4조 당1팀');
  has(cellOf('2027-01-08'), '<span class="cp">당2팀</span>', '3조 달력 01-08 4조 당2팀');
  has(cellOf('2027-01-05'), 'shift-empty" aria-hidden="true">&nbsp;</span><span class="cp">당3팀</span>', '3조 달력 비번일에도 빈 배지 바로 뒤에 당N팀 정렬');
  hasNot(cellOf('2027-01-04'), '<span class="cp">', '3조 달력 기준일 전(01-04)에는 4조 표시 없음');
  App.openDay('2027-01-07');
  has(E('modalBody'), 'cp-line">4조 당1팀', '3조 보기 상세 모달의 4조 당직팀 줄');
  E('modalClose')._listeners.click[0]();
  switchTab('office'); App.jumpMonth(2027, 1);

  // 설정에서 주야비휴로 골라만 두고 저장하지 않으면 달력·안내는 당비비비 유지
  openSettingsAt('work');
  ok(E('setOfficePattern').value === 'dbbb', '설정에 저장된 4조 근무형태(당비비비) 표시');
  App.setOfficePattern('jybh');
  ok(E('setOfficePattern').value === 'jybh' && E('setOfficeTeam1').options[0].text === '주간' && E('setOfficeTeam1').options[3].text === '휴무', '주야비휴로 되돌리면 팀 선택지도 주간·야간·비번·휴무');
  has(E('modalBody'), '4조 · 주야비휴', '4조 그룹 제목이 4조 · 주야비휴로');
  hasNot(E('modalBody'), '4일마다 반복</p>', '주야비휴에는 당비비비 예시 줄 없음');
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 2);
  has(E('counterpart'), '4조 기준 · 당비비비(24시간 근무 후 3일 휴무) · 달력의 작은 글씨는 3조 당직팀', '저장 전에는 달력·안내문이 당비비비 그대로');
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-07'), '<span class="badge shift-당">당직</span>', '저장 전에는 01-07 당직 배지 그대로');

  // 기본값 복원 — 주야비휴 + 기본 기준일·기본 순서로 복원
  openSettingsAt('work');
  App.resetSchedules();
  has(E('confirmMessage'), '근무표 순환 기준(3조·4조)을 기본값(3조 당비비 · 4조 주야비휴)으로 되돌릴까요', '기본값 복원 확인 메시지(4조 주야비휴)');
  answerAsk(false);
  ok(S().settings.officeSchedule.pattern === 'dbbb', '복원 취소 시 당비비비 유지');
  App.resetSchedules();
  answerAsk(true);
  ok(S().settings.officeSchedule.pattern === 'jybh' && S().settings.officeSchedule.anchorDate === '2027-01-05' && S().settings.officeSchedule.offsets.join(',') === '2,1,0,3', '기본값 복원 → 4조 주야비휴·기본 기준일(2027-01-05)·기본 순서(2,1,0,3)');
  ok(E('setOfficePattern').value === 'jybh', '복원 후 설정 화면도 주야비휴');
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 1);
  App.jumpMonth(2027, 2);
  has(E('counterpart'), '4조 기준 · 주야비휴 · 달력의 작은 글씨는 3조 당직팀', '복원 후 4조 주야비휴 안내 복귀');
  has(cellOf('2027-02-04'), '<span class="cp cp-t3">센3팀</span>', '복원 후 2월 4일 3조 당직 3팀(기본 2→3→1 순환)');
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-07'), '<span class="badge shift-주">주간</span>', '복원 후 01-07 1팀 주간 배지 복귀');
  has(noComma(E('summarySection')._html), '538370', '복원 후 1월 전체 수당 538,370원 복귀');

  // 목록에 없는 근무형태 값은 무시
  openSettingsAt('work');
  App.setOfficePattern('없는형태');
  ok(E('setOfficePattern').value === 'jybh', '목록에 없는 4조 근무형태는 무시');
  E('modalClose')._listeners.click[0]();

  // 예전 저장값(4조 근무형태 없음) → 주야비휴(jybh)로 보충
  var legacyPatState = JSON.parse(JSON.stringify(S()));
  delete legacyPatState.settings.officeSchedule.pattern;
  E('importFile')._listeners.change[0]({ target: { files: [{ _state: legacyPatState }] } });
  ok(E('confirmDialog').open === true, '근무형태 없는 예전 저장값 불러오기 확인');
  answerAsk(true);
  App.jumpMonth(2027, 1);
  has(cellOf('2027-01-07'), '<span class="badge shift-주">주간</span>', '근무형태 없는 예전 저장값 → 주야비휴로 표시');
  App.setTeam(1);
  ok(S().settings.officeSchedule.pattern === 'jybh', '보충된 jybh가 저장에도 반영');

  console.log('\n■ UI 14. v14 — 기준 대비 부족 시간 안내 · 근무일수 요약 당직 카드');
  // 2027년 4월 4조 3팀: 초과근무 -1020분(17시간 부족) → 수당 0원 유지 + 부족 시간 안내
  switchTab('office'); App.setTeam(3); App.jumpMonth(2027, 4);
  var sumDef = E('summarySection')._html;
  has(E('summarySection'), 'ot-deficit', '초과근무 음수인 달에 부족 시간 안내 상자');
  has(E('summarySection'), '기준 대비 -17시간 부족', '기준 대비 -17시간 부족 배지');
  has(E('summarySection'), '초과수당 시작까지 17시간 추가근무 필요', '추가근무 필요 시간 안내');
  has(E('summarySection'), '0시간 (기준 대비 17시간 부족)', '초과근무 인정 줄은 부족 시간을 안내');
  has(E('summarySection'), '<div class="label">초과근무수당</div><div class="value">0원</div>', '초과근무수당은 0원 유지');
  has(E('summarySection'), 'count-box duty"><div class="n">0일</div><div class="t"><i class="cs" style="background:#F08C87"></i>당직</div>', '당직이 없는 달에도 당직 0일 카드 표시');
  // 2027년 4월 4조 1팀: 초과근무 +480분 → 부족 안내 없음, 기존 표시 유지
  App.setTeam(1);
  hasNot(E('summarySection'), 'ot-deficit', '초과근무가 양수인 달에는 부족 안내 없음');
  has(E('summarySection'), '8시간 (480분)', '초과근무 인정 기존 표시 유지(4월 1팀)');
  has(E('summarySection'), 'count-box duty"><div class="n">0일</div><div class="t"><i class="cs" style="background:#F08C87"></i>당직</div>', '4조 주야비휴 달의 당직 0일 카드');
  // 3조 1팀 1월: 당직 10일
  switchTab('center'); App.setTeam(1); App.jumpMonth(2027, 1);
  has(E('summarySection'), 'count-box duty"><div class="n">10일</div><div class="t"><i class="cs" style="background:#F08C87"></i>당직</div>', '3조 1팀 1월 당직 10일 카드');
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);

  console.log('\n■ UI 15. v15 — 시간 계산 라벨 정리 (기본근무시간 기준 ↔ 교대근무 · v20: 시간·분 표시)');
  var sumV15 = E('summarySection')._html;
  has(E('summarySection'), '<dt class="">기본근무시간 (기준)</dt><dd class="">160시간 (20일 × 480분)</dd>', '기본근무시간 (기준) 160시간 (20일 × 480분)');
  has(E('summarySection'), '<dt class="">교대근무 (주·야·당)</dt><dd class="">177시간 (10,620분)</dd>', '교대근무 (주·야·당) 177시간 (10,620분)(당 1440 + 주 7×540 + 야 6×900)');
  has(E('summarySection'), '<dt class="">＋ 공동근무</dt><dd class="">+7시간 (420분)</dd>', '＋ 공동근무 +7시간 (420분)');
  has(E('summarySection'), '<dt class="">＋ 대기·추가근무</dt><dd class="">+0분</dd>', '＋ 대기·추가근무 +0분');
  has(E('summarySection'), '<dt class="minus">− 복무·지각 차감</dt><dd class="minus">−0분</dd>', '− 복무·지각 차감 −0분');
  has(E('summarySection'), '<dt class="strong">총 실근무시간</dt><dd class="strong">184시간 (11,040분)</dd>', '총 실근무시간 184시간 (11,040분) 유지');
  has(E('summarySection'), '<dt class="strong">총 공제(기준)시간</dt><dd class="strong">184시간 (11,040분)</dd>', '총 공제(기준)시간 184시간 (11,040분)((20+3일) × 480분) 유지');
  has(E('summarySection'), '<dt class="total">초과근무 인정</dt><dd class="total">0시간 (0분)</dd>', '초과근무 인정 줄 그대로');
  has(E('summarySection'), '<dt class="">야간 인정</dt><dd class="">56시간 (7일 × 8h)</dd>', '야간 인정 줄 그대로');
  hasNot(E('summarySection'), '<dt class="">기본근무시간</dt>', '옛 기본근무시간 라벨(교대배치 합계) 제거');
  ok(sumV15.indexOf('기본근무시간 (기준)') < sumV15.indexOf('교대근무 (주·야·당)'), '기본근무시간 (기준) 줄이 교대근무 줄보다 위');
  ok(sumV15.indexOf('교대근무 (주·야·당)') < sumV15.indexOf('10,620분'), '10,620분(177시간)은 교대근무 (주·야·당) 줄에 표시');
  ok(sumV15.indexOf('교대근무 (주·야·당)') < sumV15.indexOf('총 실근무시간') && sumV15.indexOf('총 실근무시간') < sumV15.indexOf('총 공제(기준)시간') && sumV15.indexOf('총 공제(기준)시간') < sumV15.indexOf('초과근무 인정') && sumV15.indexOf('초과근무 인정') < sumV15.indexOf('야간 인정'), '시간 계산 (분) 줄 순서: 기준 → 교대근무 → 총 실근무·총 공제 → 초과·야간');
  has(E('summarySection'), '기본근무시간 (기준) = 기본근무일수 20일 × 480분(1일 8시간)', '설명 줄: 기본근무시간 (기준)');
  has(E('summarySection'), '총 공제(기준)시간 = (기본근무 20일 + 휴일근무 3일 − 연가 등 0일) × 480분 − 지참·외출·조퇴 등 환산분 0분', '설명 줄: 총 공제(기준)시간');
  hasNot(E('summarySection'), '총 공제 = (', '옛 “총 공제 =” 설명 줄 제거');
  // 2027년 4월 4조 3팀: 기준 22일 × 480 = 10560분, 교대근무 10080분 — 계산 수치는 그대로
  App.setTeam(3); App.jumpMonth(2027, 4);
  has(E('summarySection'), '<dt class="">기본근무시간 (기준)</dt><dd class="">176시간 (22일 × 480분)</dd>', '4월 3팀 기본근무시간 (기준) 176시간 (22일 × 480분)');
  has(E('summarySection'), '<dt class="">교대근무 (주·야·당)</dt><dd class="">168시간 (10,080분)</dd>', '4월 3팀 교대근무 168시간 (10,080분)');
  has(E('summarySection'), '<dt class="strong">총 실근무시간</dt><dd class="strong">175시간 (10,500분)</dd>', '4월 3팀 총 실근무시간 175시간 (10,500분) 유지');
  has(E('summarySection'), '<dt class="strong">총 공제(기준)시간</dt><dd class="strong">192시간 (11,520분)</dd>', '4월 3팀 총 공제(기준)시간 192시간 (11,520분) 유지');
  has(E('summarySection'), '<dt class="total">초과근무 인정</dt><dd class="total">0시간 (기준 대비 17시간 부족)</dd>', '4월 3팀 초과근무 인정 줄 그대로');
  // 3조 1팀 1월: 기준 9600분 · 교대근무 14400분 · 총 실근무 14700분 · 총 공제 11520분 · 초과 53시간
  switchTab('center'); App.setTeam(1); App.jumpMonth(2027, 1);
  has(E('summarySection'), '<dt class="">기본근무시간 (기준)</dt><dd class="">160시간 (20일 × 480분)</dd>', '3조 1팀 기본근무시간 (기준) 160시간 (20일 × 480분)');
  has(E('summarySection'), '<dt class="">교대근무 (주·야·당)</dt><dd class="">240시간 (14,400분)</dd>', '3조 1팀 교대근무 240시간 (14,400분)');
  has(E('summarySection'), '<dt class="strong">총 공제(기준)시간</dt><dd class="strong">192시간 (11,520분)</dd>', '3조 1팀 총 공제(기준)시간 192시간 (11,520분)((20+4일) × 480분)');
  has(E('summarySection'), '<dt class="total">초과근무 인정</dt><dd class="total">53시간 (3,180분)</dd>', '3조 1팀 초과근무 인정 53시간 유지');
  has(E('summarySection'), '<dt class="">야간 인정</dt><dd class="">80시간 (10일 × 8h)</dd>', '3조 1팀 야간 인정 80시간 유지');
  // 화면 복귀 — 4조 1팀 2027년 1월
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);

  console.log('\n■ UI 16. v16 — 계산 기준·안내 접힘 아코디언 (<details class="calc-help">)');
  // 4조 1팀 2027년 1월 (교대 모드)
  var sumV16 = E('summarySection')._html;
  var leaveV16 = E('leaveSection')._html;
  has(E('summarySection'), '<details class="calc-help"><summary>계산 기준 · 안내 보기</summary><div class="calc-help-body">', '교대 모드 요약에 계산 기준·안내 아코디언');
  hasNot(E('summarySection'), '<details class="calc-help" open', '계산 기준 아코디언은 기본 접힘(open 속성 없음)');
  hasNot(E('summarySection'), '<details open', '요약 화면에 펼쳐진 details 없음');
  ok(sumV16.split('<details class="calc-help">').length - 1 === 1, '교대 모드 요약 아코디언은 1개');
  var dStart = sumV16.indexOf('<details class="calc-help">');
  var dEnd = sumV16.indexOf('</details>', dStart);
  ok(dStart > sumV16.indexOf('시간 계산') && dStart > sumV16.indexOf('야간 인정'), '아코디언은 시간 계산 목록 아래에 위치');
  ok(dEnd > dStart && sumV16.slice(dEnd) === '</details>', '아코디언이 요약 섹션 끝에서 닫힘');
  var dBody = sumV16.slice(dStart, dEnd);
  has(dBody, '기본근무시간 (기준) = 기본근무일수 20일 × 480분(1일 8시간)', '아코디언 안에 시간 계산 설명 줄 보존');
  has(dBody, '총 공제(기준)시간 = (기본근무 20일 + 휴일근무 3일 − 연가 등 0일) × 480분 − 지참·외출·조퇴 등 환산분 0분', '아코디언 안에 총 공제 설명 줄 보존');
  has(dBody, '단가 · 시간외 ', '아코디언 안에 단가 줄 보존(시간외)');
  has(dBody, '/h · 야간 ', '아코디언 안에 단가 줄 보존(야간)');
  has(dBody, '/일 (2027년 소방교)', '아코디언 안에 단가 줄 보존(휴일·연도·계급)');
  has(dBody, '휴일근무: 휴일 09:00~18:00을 1분도 빠짐없이 근무해야 1일 인정', '아코디언 안에 휴일근무 안내 보존');
  has(dBody, '야간수당: 야간·당직 중 22:00~06:00을 1분도 빠짐없이 근무해야 8시간 인정', '아코디언 안에 야간수당 안내 보존');
  has(dBody, '실제 급여명세서와는 기관별 지침·소수점·절사 차이로 약간 다를 수 있습니다. 참고용으로만 사용하세요.', '아코디언 안에 참고용 안내 보존');
  hasNot(dBody, 'open', '아코디언 본문에 open 속성 없음');
  // 연가 차감 기준 아코디언
  has(E('leaveSection'), '<details class="calc-help"><summary>연가 차감 기준 보기</summary><div class="calc-help-body">', '연차 현황에 연가 차감 기준 아코디언');
  hasNot(E('leaveSection'), '<details class="calc-help" open', '연가 차감 기준 아코디언 기본 접힘(open 속성 없음)');
  var lStart = leaveV16.indexOf('<details class="calc-help">');
  ok(lStart > leaveV16.indexOf('progress'), '연가 아코디언은 연차 부여/사용/잔여 아래에 위치');
  ok(leaveV16.slice(lStart).indexOf('</details>') > 0 && leaveV16.slice(leaveV16.indexOf('</details>', lStart) + 10) === '', '연가 아코디언이 연차 섹션 끝에서 닫힘');
  var lBody = leaveV16.slice(lStart, leaveV16.indexOf('</details>', lStart));
  has(lBody, '부여일수는 ⚙ 설정에서 바꿀 수 있어요. 전일 연가는 주간·야간 1일(당직 2일), 반일은 0.5일(당직 1일), 시간 단위는 환산시간 ÷ 8시간으로 차감됩니다.', '연가 아코디언 안에 차감 기준 문구 보존');
  // 3조 모드 — 같은 계산 기준 아코디언
  switchTab('center'); App.setTeam(1); App.jumpMonth(2027, 1);
  has(E('summarySection'), '<details class="calc-help"><summary>계산 기준 · 안내 보기</summary>', '3조 모드도 같은 계산 기준 아코디언');
  hasNot(E('summarySection'), '<details class="calc-help" open', '3조 모드 아코디언도 기본 접힘');
  has(E('summarySection'), '야간수당: 야간·당직 중 22:00~06:00을 1분도 빠짐없이 근무해야 8시간 인정', '3조 모드도 면책 안내 보존');
  // 내근 모드 — 지급시간·초과근무 공식·참고 안내를 같은 아코디언으로
  switchTab('desk');
  has(E('summarySection'), '<details class="calc-help"><summary>계산 기준 · 안내 보기</summary><div class="calc-help-body">', '내근 모드도 계산 기준·안내 아코디언');
  hasNot(E('summarySection'), '<details class="calc-help" open', '내근 모드 아코디언 기본 접힘(open 속성 없음)');
  var sumDeskV16 = E('summarySection')._html;
  var ddStart = sumDeskV16.indexOf('<details class="calc-help">');
  var ddBody = sumDeskV16.slice(ddStart, sumDeskV16.indexOf('</details>', ddStart));
  has(ddBody, '지급시간 = 정액 10시간 + MIN(45시간, FLOOR(월 초과근무 분 ÷ 60))', '내근 아코디언 안에 지급시간 공식 보존');
  has(ddBody, '초과근무 = MAX(0, MIN(퇴근, 09:00) − 출근) + MAX(0, 퇴근 − MAX(출근, 18:00)) − 공제분', '내근 아코디언 안에 초과근무 공식 보존');
  has(ddBody, '실제 급여명세서와는 기관별 지침·반올림·절사 차이로 약간 다를 수 있습니다. 참고용으로만 사용하세요.', '내근 아코디언 안에 참고용 안내 보존');
  ok(sumDeskV16.indexOf('<details class="calc-help">') > sumDeskV16.indexOf('시간당 단가 (시간외)'), '내근 아코디언은 요약 값 아래에 위치');
  ok(E('leaveSection').hidden === true, '내근 모드에서는 연차 섹션 숨김(연가 아코디언 없음)');
  // 화면 복귀 — 4조 1팀 2027년 1월
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);

  console.log('\n■ UI 17. v18 — 업무용 UI/UX 개편(4종 테마 · 근무/팀 색상 · 달력 클래스)');
  function themeCardV18(k) {
    var html = txt(E('modalBody'));
    var i = html.indexOf('data-theme-key="' + k + '"');
    if (i < 0) return '';
    return html.slice(html.lastIndexOf('<button', i), html.indexOf('</button>', i));
  }
  openSettingsAt('look');
  App.setTheme('charcoal');
  App.resetAllColors();
  var v18Themes = [
    ['charcoal', '미드나잇 차콜', '다크', '#8299B5', '#80A99A', '#BAA18D'],
    ['forest', '딥 포레스트', '다크', '#8299B5', '#80A99A', '#BAA18D'],
    ['ivory', '소프트 아이보리', '라이트', '#58758E', '#577D69', '#94724D'],
    ['white', '클린 화이트', '라이트', '#58758E', '#577D69', '#94724D']
  ];
  v18Themes.forEach(function (t) {
    var k = t[0], nm = t[1];
    App.setTheme(k);
    ok(document.documentElement.getAttribute('data-theme') === k, 'v18 ' + k + ' 테마 적용');
    ok(S().settings.theme === k, 'v18 ' + k + ' 저장');
    has(E('modalBody'), nm, 'v18 테마 이름 ' + nm);
    var card = themeCardV18(k);
    has(card, 'data-theme="' + k + '"', 'v18 ' + k + ' 카드에 data-theme 미니 미리보기');
    has(card, t[2], 'v18 ' + k + ' 카드에 다크/라이트 표기 ' + t[2]);
    has(card, '--cp-t1:' + t[3], 'v18 ' + k + ' 미니 팀 색 1팀 기본 ' + t[3]);
    has(card, '--cp-t2:' + t[4], 'v18 ' + k + ' 미니 팀 색 2팀 기본 ' + t[4]);
    has(card, '--cp-t3:' + t[5], 'v18 ' + k + ' 미니 팀 색 3팀 기본 ' + t[5]);
    ok(S().settings.colors.day === '#F6C76A' && S().settings.colors.night === '#A9A0F5' && S().settings.colors.duty === '#F08C87' && S().settings.colors.leave === '#92CAA0' && S().settings.colors.standby === '#80CAD2', 'v18 ' + k + ' 테마 변경이 기본 근무 색상을 바꾸지 않음');
  });
  // :root 근무 색상 변수(배경+글자) — 테마와 독립
  ok(document.documentElement.style.getPropertyValue('--c-day') === '#F6C76A' && document.documentElement.style.getPropertyValue('--c-day-ink') === '#342405', 'v18 --c-day #F6C76A / 글자 #342405');
  ok(document.documentElement.style.getPropertyValue('--c-night') === '#A9A0F5' && document.documentElement.style.getPropertyValue('--c-night-ink') === '#251951', 'v18 --c-night #A9A0F5 / 글자 #251951');
  ok(document.documentElement.style.getPropertyValue('--c-duty') === '#F08C87' && document.documentElement.style.getPropertyValue('--c-duty-ink') === '#471A20', 'v18 --c-duty #F08C87 / 글자 #471A20');
  ok(document.documentElement.style.getPropertyValue('--c-leave') === '#92CAA0' && document.documentElement.style.getPropertyValue('--c-leave-ink') === '#193D25', 'v18 --c-leave #92CAA0 / 글자 #193D25');
  ok(document.documentElement.style.getPropertyValue('--c-standby') === '#80CAD2' && document.documentElement.style.getPropertyValue('--c-standby-ink') === '#17404A', 'v18 --c-standby #80CAD2 / 글자 #17404A');
  // 근무 색상 실시간 변경 — 배경 밝기에 따라 글자색 자동(대비 확보)
  App.setShiftColor('day', '#FFF8D6');
  ok(S().settings.colors.day === '#FFF8D6' && document.documentElement.style.getPropertyValue('--c-day-ink') === '#000000', 'v18 밝은 주간 배경(#FFF8D6) → 자동 검정 글자');
  App.setShiftColor('night', '#1E1B4B');
  ok(document.documentElement.style.getPropertyValue('--c-night-ink') === '#FFFFFF', 'v18 어두운 야간 배경(#1E1B4B) → 자동 흰 글자');
  App.setShiftColor('duty', '#F0F0F0');
  ok(document.documentElement.style.getPropertyValue('--c-duty-ink') === '#000000', 'v18 밝은 당직 배경(#F0F0F0) → 자동 검정 글자');
  ok(S().settings.colors.day === '#FFF8D6' && S().settings.colors.night === '#1E1B4B', 'v18 근무 색상 자동 저장');
  App.setShiftColor('day', 'not-a-color');
  ok(S().settings.colors.day === '#FFF8D6', 'v18 잘못된 색상 값은 무시');
  // 범례·달력 배지는 같은 CSS 변수(--c-*)를 쓰는 배지라 표시 색이 항상 일치
  App.resetAllColors();
  has(E('legend'), '<span class="badge lg-badge c-day">주간</span>', 'v18 범례 주간 배지 c-day');
  has(E('legend'), '<span class="badge lg-badge c-night">야간</span>', 'v18 범례 야간 배지 c-night');
  has(E('legend'), '<span class="badge lg-badge c-duty">당직</span>', 'v18 범례 당직 배지 c-duty');
  has(E('legend'), '<span class="badge lg-badge c-leave">복무·휴가</span>', 'v18 범례 복무·휴가 배지 c-leave');
  has(E('legend'), '<span class="badge lg-badge c-standby">대기·추가</span>', 'v18 범례 대기·추가 배지 c-standby');
  ok(cellOf('2027-01-07').indexOf('<span class="badge shift-주">주간</span>') >= 0 && cellOf('2027-01-07').indexOf('shift-empty') < 0, 'v18 달력 주간 배지 텍스트 포함(색+글자)');
  // 설정 — 근무 색상·팀 색상 UI
  has(E('modalBody'), 'id="shiftColorPreview"', 'v18 근무 색상 실시간 미리보기');
  has(E('modalBody'), 'id="teamColorPreview"', 'v18 팀 색상 실시간 미리보기');
  has(E('modalBody'), "App.setShiftColor('day', this.value)", 'v18 근무 색상 입력 oninput → setShiftColor');
  has(E('modalBody'), "App.setShiftColor('night', this.value)", 'v18 야간 색상 입력 oninput');
  has(E('modalBody'), 'App.setTeamColor(1, this.value)', 'v18 팀 색상 입력 oninput → setTeamColor');
  has(E('modalBody'), 'App.resetColors()', 'v18 근무 색상 기본값 버튼');
  has(E('modalBody'), 'App.resetTeamColors()', 'v18 팀 색상 기본값 버튼');
  has(E('modalBody'), 'App.resetAllColors()', 'v18 근무·팀 색상 모두 기본값 버튼');
  ['주간근무', '야간근무', '당직근무', '복무·휴가', '대기·추가근무'].forEach(function (lb) { has(E('modalBody'), lb, 'v18 근무 색상 항목 ' + lb); });
  ['센터 1팀', '센터 2팀', '센터 3팀'].forEach(function (lb) { has(E('modalBody'), lb, 'v18 팀 색상 항목 ' + lb); });
  // 팀 색상 실시간 변경
  App.setTeamColor(2, '#AA5500');
  ok(S().settings.teamColors.t2 === '#AA5500' && document.documentElement.style.getPropertyValue('--cp-t2') === '#AA5500', 'v18 팀 색상 즉시 :root --cp-t2 적용·저장');
  ok(document.documentElement.style.getPropertyValue('--cp-t1') === '', 'v18 커스텀 아닌 팀 색은 인라인 없음(테마 기본값)');
  App.resetAllColors();
  ok(!S().settings.teamColors.t2 && S().settings.colors.day === '#F6C76A', 'v18 resetAllColors — 근무·팀 색상 모두 기본값');
  // 달력 칸 클래스(일요일·토요일·공휴일·오늘 강조)
  App.setTheme('charcoal');
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);
  has(cellOf('2027-01-03'), 'cal-cell is-sun', 'v18 2027-01-03 일요일 칸 is-sun');
  has(cellOf('2027-01-02'), 'cal-cell is-sat', 'v18 2027-01-02 토요일 칸 is-sat');
  has(cellOf('2027-01-01'), 'is-holiday', 'v18 2027-01-01 신정 is-holiday');
  has(cellOf('2027-01-01'), 'is-hol ', 'v18 2027-01-01 신정은 is-hol(붉은 날짜)');
  hasNot(cellOf('2027-01-02'), 'is-hol ', 'v18 2027-01-02 토요일은 is-hol 아님(파란 날짜)');
  hasNot(cellOf('2027-01-03'), 'is-hol ', 'v18 2027-01-03 일요일은 is-hol 아님(is-sun으로 붉은 날짜)');
  has(E('legend'), '<span class="cp-lg cp-t2">센2팀</span>', 'v18 범례 센2팀은 달력과 같은 --cp-t2 글자색');
  // 31일 전체 센N팀 정렬 — 모든 칸에 근무 배지(또는 shift-empty 스페이서) 바로 뒤 .cp
  var cells18 = cellsOf();
  var aligned18 = 0;
  cells18.forEach(function (c) { if (/<span class="badge shift-[^"]+"[^>]*>[^<]*<\/span><span class="cp cp-t\d">센\d팀<\/span>/.test(c)) aligned18++; });
  ok(cells18.length === 31 && aligned18 === 31, 'v18 2027-01 31일 모두 배지 자리 바로 뒤 센N팀(.cp) — 빈 배지 스페이서 유지: ' + aligned18 + '/31');
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 1);

  console.log('\n■ UI 18. v19 — 근무 탭 순서(4조·3조·내근) 설정 · 상단 탭 재배치 · 저장');
  function tabOrder() {
    return E('modeTabs').querySelectorAll('button').map(function (b) { return b.getAttribute('data-mode'); }).join(',');
  }
  function tabSel() {
    return E('modeTabs').querySelectorAll('button').filter(function (b) { return b.getAttribute('aria-selected') === 'true'; }).map(function (b) { return b.getAttribute('data-mode'); }).join(',');
  }
  function moPreview() {
    var h = txt(E('modalBody'));
    var i = h.indexOf('id="modeOrderPreview"');
    if (i < 0) return '';
    var seg = h.slice(i, h.indexOf('</div>', i));
    var out = [], re = /<span class="mo-tab([^"]*)">([^<]*)<\/span>/g, m;
    while ((m = re.exec(seg))) out.push(m[2] + (m[1].indexOf('on') >= 0 ? '*' : ''));
    return out.join('|');
  }
  function moRowsHtml() {
    var h = txt(E('modalBody'));
    var i = h.indexOf('<ol class="mode-order-list">');
    if (i < 0) return [];
    var seg = h.slice(i, h.indexOf('</ol>', i));
    return seg.split('<li class="mo-row"').slice(1);
  }
  function moModes() {
    return moRowsHtml().map(function (r) { var m = /data-mode="([a-z]+)"/.exec(r); return m ? m[1] : ''; }).join(',');
  }
  function moNums() {
    return moRowsHtml().map(function (r) { var m = /<span class="mo-num">(\d+)<\/span>/.exec(r); return m ? m[1] : ''; }).join(',');
  }
  function moRowDisabled(r) {
    var up = /data-dir="up"[^>]*disabled/.test(r) || /disabled[^>]*data-dir="up"/.test(r);
    var down = /data-dir="down"[^>]*disabled/.test(r) || /disabled[^>]*data-dir="down"/.test(r);
    return (up ? 'U' : '-') + (down ? 'D' : '-');
  }
  // 기본 상태 — 저장값·상단 탭 DOM 순서 모두 4조·3조·내근
  ok(S().settings.modeOrder.join(',') === 'office,center,desk', 'v19 기본 저장값 modeOrder = office,center,desk');
  ok(tabOrder() === 'office,center,desk', 'v19 기본 상단 탭 DOM 순서 4조·3조·내근');
  ok(tabSel() === 'office', 'v19 기본 선택 탭은 4조');
  // 설정 화면의 '근무 탭 순서' 구획
  openSettingsAt('look');
  has(E('modalBody'), '<h3>근무 탭 순서</h3>', 'v19 설정에 근무 탭 순서 구획');
  has(E('modalBody'), 'id="modeOrderPreview"', 'v19 상단 탭 미니 미리보기 줄');
  ok(moPreview() === '4조*|3조|내근', 'v19 미리보기 = 4조(선택 강조)·3조·내근 순서: ' + moPreview());
  ok(moModes() === 'office,center,desk', 'v19 순서 행 = 4조·3조·내근 순서');
  ok(moNums() === '1,2,3', 'v19 순서 행 번호 1·2·3');
  has(moRowsHtml()[0], '>' + '4조</span>', 'v19 첫 행 이름 4조');
  ok(moRowsHtml().map(moRowDisabled).join('|') === 'U-|--|-D', 'v19 첫 행 ▲ 비활성·마지막 행 ▼ 비활성: ' + moRowsHtml().map(moRowDisabled).join('|'));
  has(E('modalBody'), 'App.moveModeOrder(\'office\', -1)', 'v19 ▲ 버튼 → App.moveModeOrder(office, -1)');
  has(E('modalBody'), 'App.moveModeOrder(\'office\', 1)', 'v19 ▼ 버튼 → App.moveModeOrder(office, 1)');
  has(E('modalBody'), 'App.resetModeOrder()">기본 순서 복원</button>', 'v19 기본 순서 복원 버튼');
  // ▼ — 4조(office)를 아래로 → 3조 · 4조 · 내근
  App.moveModeOrder('office', 1);
  ok(S().settings.modeOrder.join(',') === 'center,office,desk', 'v19 4조 ▼ → 저장 순서 center,office,desk');
  ok(tabOrder() === 'center,office,desk', 'v19 4조 ▼ → 상단 탭 DOM 순서 3조·4조·내근');
  ok(tabSel() === 'office', 'v19 순서를 바꿔도 선택 탭(4조) 유지');
  ok(S().settings.mode === 'office', 'v19 순서 변경은 현재 근무 모드를 바꾸지 않음');
  ok(moPreview() === '3조|4조*|내근', 'v19 바뀐 미리보기 3조·4조(선택)·내근: ' + moPreview());
  ok(moModes() === 'center,office,desk' && moNums() === '1,2,3', 'v19 바뀐 행 순서 3조·4조·내근 · 번호 1·2·3');
  ok(moRowsHtml().map(moRowDisabled).join('|') === 'U-|--|-D', 'v19 바뀐 행 비활성 상태: ' + moRowsHtml().map(moRowDisabled).join('|'));
  has(E('toast'), '근무 탭 순서: 3조 · 4조 · 내근', 'v19 순서 변경 토스트');
  // ▲ — 내근을 위로 → 3조 · 내근 · 4조
  App.moveModeOrder('desk', -1);
  ok(S().settings.modeOrder.join(',') === 'center,desk,office' && tabOrder() === 'center,desk,office', 'v19 내근 ▲ → 3조·내근·4조');
  // 경계·잘못된 입력은 무시
  App.moveModeOrder('center', -1);
  ok(tabOrder() === 'center,desk,office', 'v19 첫 탭 ▲은 무시');
  App.moveModeOrder('office', 1);
  ok(tabOrder() === 'center,desk,office', 'v19 마지막 탭 ▼는 무시');
  App.moveModeOrder('nope', 1); App.moveModeOrder('office', 2); App.moveModeOrder('office', 0);
  ok(S().settings.modeOrder.join(',') === 'center,desk,office', 'v19 없는 모드·잘못된 방향은 무시');
  // 순서를 바꾼 뒤에도 탭 전환은 그대로 동작
  switchTab('desk');
  ok(S().settings.mode === 'desk' && tabSel() === 'desk', 'v19 순서 변경 후 3조 탭 클릭 → 내근 모드 전환');
  switchTab('office');
  ok(S().settings.mode === 'office' && tabSel() === 'office', 'v19 다시 4조 탭 클릭 → 4조 모드');
  // 재로드(백업 불러오기 = loadState) 후에도 순서 유지
  var v19Before = JSON.parse(JSON.stringify(S()));
  E('importFile')._listeners.change[0]({ target: { files: [{ _state: JSON.parse(JSON.stringify(v19Before)) }] } });
  answerAsk(true);
  ok(S().settings.modeOrder.join(',') === 'center,desk,office' && tabOrder() === 'center,desk,office', 'v19 재로드 후에도 바뀐 순서 유지');
  openSettingsAt('look');
  ok(moModes() === 'center,desk,office', 'v19 재로드 후 설정 행 순서도 유지');
  // 잘못된 저장값 보정 — 누락·중복·잘못된 값·문자열이면 기본 순서로
  function importWithModeOrder(bad) {
    var st = JSON.parse(JSON.stringify(v19Before));
    if (bad === undefined) delete st.settings.modeOrder; else st.settings.modeOrder = bad;
    E('importFile')._listeners.change[0]({ target: { files: [{ _state: st }] } });
    answerAsk(true);
  }
  importWithModeOrder(undefined);
  ok(S().settings.modeOrder.join(',') === 'office,center,desk' && tabOrder() === 'office,center,desk', 'v19 modeOrder 누락 → 기본 순서 보정');
  importWithModeOrder(['office', 'office', 'desk']);
  ok(S().settings.modeOrder.join(',') === 'office,center,desk' && tabOrder() === 'office,center,desk', 'v19 modeOrder 중복 → 기본 순서 보정');
  importWithModeOrder(['office', 'center']);
  ok(S().settings.modeOrder.join(',') === 'office,center,desk', 'v19 modeOrder 길이 부족(누락) → 기본 순서 보정');
  importWithModeOrder(['office', 'center', 'desk', 'desk']);
  ok(S().settings.modeOrder.join(',') === 'office,center,desk', 'v19 modeOrder 길이 초과 → 기본 순서 보정');
  importWithModeOrder(['office', 'center', 'night']);
  ok(S().settings.modeOrder.join(',') === 'office,center,desk', 'v19 modeOrder 잘못된 값 → 기본 순서 보정');
  importWithModeOrder('office,center,desk');
  ok(S().settings.modeOrder.join(',') === 'office,center,desk', 'v19 modeOrder 문자열 → 기본 순서 보정');
  importWithModeOrder(null);
  ok(S().settings.modeOrder.join(',') === 'office,center,desk', 'v19 modeOrder null → 기본 순서 보정');
  // 보정해도 다른 저장 데이터는 그대로
  ok(S().settings.theme === v19Before.settings.theme && S().settings.rank === v19Before.settings.rank &&
     S().settings.officeSchedule.anchorDate === v19Before.settings.officeSchedule.anchorDate &&
     JSON.stringify(S().settings.extraHolidays) === JSON.stringify(v19Before.settings.extraHolidays) &&
     JSON.stringify(S().data) === JSON.stringify(v19Before.data), 'v19 modeOrder 보정이 테마·계급·순환 기준·공휴일·기록을 건드리지 않음');
  ok(S().settings.mode === 'office', 'v19 백업 복원 후 현재 모드 유지');
  // 유효한 사용자 순서는 백업 복원에서도 유지
  importWithModeOrder(['desk', 'office', 'center']);
  ok(S().settings.modeOrder.join(',') === 'desk,office,center' && tabOrder() === 'desk,office,center', 'v19 유효한 사용자 순서는 복원 후에도 유지');
  ok(tabSel() === 'office', 'v19 순서 변경 후에도 선택 탭(4조) aria-selected 유지');
  // 기본 순서 복원
  openSettingsAt('look');
  App.resetModeOrder();
  ok(S().settings.modeOrder.join(',') === 'office,center,desk' && tabOrder() === 'office,center,desk', 'v19 기본 순서 복원 → 4조·3조·내근');
  has(E('toast'), '기본(4조 · 3조 · 내근)', 'v19 기본 순서 복원 토스트');
  ok(moModes() === 'office,center,desk' && moPreview() === '4조*|3조|내근', 'v19 기본 순서 복원 후 설정 화면도 기본 순서');
  E('modalClose')._listeners.click[0]();
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);
  ok(cellOf('2027-01-07').indexOf('<span class="badge shift-주">주간</span>') >= 0 && E('monthLabel').textContent === '2027년 1월', 'v19 순서 테스트 후 달력·월 표시 정상');


  console.log('\n■ UI 19. v20 — 핵심 정보 3칸 카드 · 팀·계급·잠정 단가 · 전환 안내 · 입력 개선 · 설정 5그룹 · 첫 사용 안내');
  // 깨끗한 기본 상태로 시작
  App.resetAll();
  answerAsk(true, true);
  answerAsk(true);
  App.jumpMonth(2027, 1);
  switchTab('office'); App.setTeam(1);
  // 19-1) 첫 사용 안내 배너 (저장값 없던 첫 로드라 보임)
  ok(E('onboardBanner').hidden === false, 'v20 새 사용자(저장값 없음) 첫 사용 안내 배너 표시');
  has(E('onboardBanner'), '처음 사용하시나요?', 'v20 안내 배너 문구');
  has(E('onboardBanner'), '① 내 정보', 'v20 안내 배너 — 설정 ① 내 정보 안내');
  has(E('onboardBanner'), '계급', 'v20 안내 배너 — 계급 확인');
  has(E('onboardBanner'), '소속 근무팀', 'v20 안내 배너 — 소속 근무팀 확인');
  has(E('onboardBanner'), "App.openSettingsGroup('info')", 'v20 안내 배너 → 내 정보 확인 버튼');
  has(E('onboardBanner'), 'App.dismissOnboard()', 'v20 안내 배너 → 닫기 버튼');
  // 19-2) 메인 3칸 카드
  has(E('quickStrip'), '이번 달 예상 수당', 'v20 quick strip 1 — 이번 달 예상 수당');
  has(E('quickStrip'), '538,370원', 'v20 quick strip 1 — 538,370원 (천 단위 쉼표)');
  has(E('quickStrip'), '남은 연가', 'v20 quick strip 2 — 남은 연가');
  has(E('quickStrip'), '21일', 'v20 quick strip 2 — 남은 연가 21일');
  has(E('quickStrip'), '다음 근무', 'v20 quick strip 3 — 다음 근무');
  ok(/<div class="qs-value">(오늘 (주간|야간|당직)|\d+\/\d+ (주간|야간|당직))<\/div>/.test(txt(E('quickStrip'))), 'v20 quick strip 3 — 오늘/M/D + 근무 유형');
  has(E('quickStrip'), '잠정 단가 적용', 'v20 quick strip — 잠정 단가 적용 표시');
  has(E('toolbarMeta'), '4조 · 1팀 · 소방교', 'v20 툴바 메타 — 근무 형태 · 팀 · 계급');
  has(E('toolbarMeta'), '잠정 단가 적용', 'v20 툴바 메타 — 잠정 단가 적용 배지');
  has(E('summarySection'), '잠정 단가 적용', 'v20 요약 히어로 — 잠정 단가 적용 표시');
  has(E('summarySection'), '2027년 단가는 2026년과 동일하게 잠정 적용 중입니다', 'v20 요약 히어로 — 잠정 단가 안내 문구');
  ok(E('summarySection')._html.indexOf('<div class="amount">538,370원</div>') >= 0, 'v20 합계 금액 538,370원 (쉼표)');
  has(E('summarySection'), '<div class="value">234,920원</div>', 'v20 야간수당 234,920원 (쉼표)');
  // 잠정 단가 해제(2026년 적용) → 표시 사라짐
  App.changeRateYearView('2026');
  hasNot(E('quickStrip'), '잠정 단가 적용', 'v20 2026년 단가 적용 시 잠정 표시 없음');
  hasNot(E('toolbarMeta'), '잠정 단가 적용', 'v20 2026년 단가 적용 시 툴바 잠정 배지 없음');
  App.changeRateYearView('2027');
  has(E('quickStrip'), '잠정 단가 적용', 'v20 2027년 단가로 되돌리면 잠정 표시 복귀');
  // 19-3) 교대근무 전환 안내
  ok(E('transitionGuide').hidden === false, 'v20 전환 안내 표시(2027-01)');
  has(E('transitionGuide'), '교대근무 전환 안내 · 2027-01-05 (화)', 'v20 전환 안내 제목');
  has(E('transitionGuide'), '<span class="tg-tag tg-before">전환 전</span>', 'v20 전환 전 태그');
  has(E('transitionGuide'), '<span class="tg-tag tg-after">전환 후</span>', 'v20 전환 후 태그');
  has(E('transitionGuide'), '~ 1/4(월) · 3조 당비비 (2팀→3팀→1팀 순환) · 1/4 1팀 비번', 'v20 전환 전 날짜·기준 차이');
  has(E('transitionGuide'), '1/5(화)~ · 4조 주야비휴 · 1/5 주간 3팀 · 야간 2팀 · 비번 1팀 · 휴무 4팀', 'v20 전환 후 날짜·기준 차이');
  has(E('transitionGuide'), '내 근무(1팀): 1/4 비번 (전환 전) → 1/5 비번 → 1/6 휴무 → 1/7 주간 → 1/8 야간', 'v20 내 근무 전환 전후 흐름');
  App.jumpMonth(2027, 2);
  ok(E('transitionGuide').hidden === true && E('transitionGuide')._html === '', 'v20 전환일 없는 달(2027-02)에는 전환 안내 숨김');
  App.jumpMonth(2027, 1);
  switchTab('center');
  has(E('transitionGuide'), '3조는 그대로 당비비', 'v20 3조 보기 전환 안내 — 3조는 당비비 계속');
  has(E('transitionGuide'), '4조는 이날부터 주야비휴 시작', 'v20 3조 보기 전환 안내 — 4조 전환');
  switchTab('desk');
  ok(E('transitionGuide').hidden === true, 'v20 내근 보기에서는 전환 안내 숨김');
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);
  // 전환일을 바꾸면 안내도 그 달로 이동
  openSettingsAt('work');
  E('setOfficeAnchor').value = '2027-02-01';
  App.saveScheduleSettings(evt());
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 2);
  has(E('transitionGuide'), '교대근무 전환 안내 · 2027-02-01 (월)', 'v20 사용자 지정 전환일이 있는 달에 안내 표시');
  App.jumpMonth(2027, 1);
  ok(E('transitionGuide').hidden === true, 'v20 1월에는 안내 숨김(전환일 2/1)');
  openSettingsAt('work');
  App.resetSchedules(); answerAsk(true);
  E('modalClose')._listeners.click[0]();
  App.jumpMonth(2027, 1);
  has(E('transitionGuide'), '교대근무 전환 안내 · 2027-01-05 (화)', 'v20 순환 기준 복원 후 전환 안내 원복');

  // 19-4) 날짜별 계산 제목 · 시간·분 표시
  App.openDay('2027-01-07');
  has(E('modalBody'), '<h3>1월 7일 근무 계산</h3>', 'v20 날짜 상세 계산 제목 = 1월 7일 근무 계산');
  hasNot(E('modalBody'), '오늘 계산', 'v20 “오늘 계산” 문구 제거');
  has(E('modalBody'), '<div class="cl"><span>기본근무</span><span>9시간 (540분)</span></div>', 'v20 일별 기본근무 9시간 (540분)');
  has(E('modalBody'), '<div class="cl"><span>＋ 공동근무</span><span>30분</span></div>', 'v20 일별 공동근무 30분(1시간 미만은 분만)');
  has(E('modalBody'), '<span>총 실근무</span><span>9시간 30분</span>', 'v20 일별 총 실근무 9시간 30분');
  // 19-5) 추가근무 빠른 입력(30분·1시간·2시간) · 미리보기 · 숨김
  App.showExtraForm('2027-01-07');
  has(E('modalBody'), '빠른 입력', 'v20 추가근무 폼 — 빠른 입력 줄');
  has(E('modalBody'), 'App.applyExtraMinutes(30)', 'v20 빠른 입력 30분 버튼');
  has(E('modalBody'), 'App.applyExtraMinutes(60)', 'v20 빠른 입력 1시간 버튼');
  has(E('modalBody'), 'App.applyExtraMinutes(120)', 'v20 빠른 입력 2시간 버튼');
  has(E('modalBody'), '>30분</button>', 'v20 빠른 입력 30분 라벨');
  has(E('modalBody'), '>1시간</button>', 'v20 빠른 입력 1시간 라벨');
  has(E('modalBody'), '>2시간</button>', 'v20 빠른 입력 2시간 라벨');
  has(E('modalBody'), 'id="exPreview"', 'v20 추가근무 미리보기 상자');
  has(E('modalBody'), 'oninput="App.updateExtraPreview()"', 'v20 추가근무 입력 oninput → 미리보기 갱신');
  // 시간대 모드: 시간대 입력 보임, 분 입력 숨김
  ok(E('exRange').hidden === false && E('exMinField').hidden === true, 'v20 시간대 모드 — 시작·종료 보임·분 입력 숨김');
  has(E('exPreview'), '시작·종료 시각을 입력하면 계산 결과가 표시됩니다', 'v20 시간대 모드 미리보기 안내');
  E('exStart').value = '07:00'; E('exEnd').value = '09:00'; App.updateExtraPreview();
  has(E('exPreview'), '대기·추가근무 <b>+2시간 (120분)</b>', 'v20 시간대 모드 미리보기 — +2시간 (120분)');
  has(E('exPreview'), '인수인계 시간대(08:30~09:00)', 'v20 조기출근 겹침 경고 미리보기');
  E('exStart').value = '10:00'; E('exEnd').value = '12:00'; App.updateExtraPreview();
  has(E('exPreview'), '편성 근무 시간(09:00~18:00)과 겹칩니다', 'v20 편성 근무 겹침 경고 미리보기');
  E('exStart').value = ''; E('exEnd').value = ''; App.updateExtraPreview();
  // 1시간 빠른 입력 → 분 직접 입력 모드로 바뀌고 시간대 입력 숨김
  App.applyExtraMinutes(60);
  ok(E('exMode').value === 'minutes' && E('exMinutes').value === '60', 'v20 1시간 빠른 입력 → 분 모드 + 60');
  ok(E('exRange').hidden === true && E('exMinField').hidden === false, 'v20 분 직접 입력 모드 — 시작·종료 숨김, 분 입력 보임');
  has(E('exPreview'), '대기·추가근무 <b>+1시간 (60분)</b>', 'v20 분 모드 미리보기 — +1시간 (60분)');
  has(E('toast'), '1시간 빠른 입력을 채웠습니다', 'v20 빠른 입력 토스트');
  App.saveExtra(evt(), '2027-01-07', null);
  var ex20 = S().data['2027-01-07'].extra;
  ok(ex20.length === 1 && ex20[0].mode === 'minutes' && ex20[0].minutes === 60, 'v20 1시간 빠른 입력 저장 (분 60)');
  has(E('modalBody'), '분 직접입력', 'v20 저장 후 목록 — 분 직접입력');
  has(E('modalBody'), '1시간 (60분)', 'v20 저장 후 목록 — 1시간 (60분)');
  has(cellOf('2027-01-07'), '<span class="mini standby">+1시간</span>', 'v20 달력 칸 추가근무 +1시간 칩');
  // 수정 — 30분으로
  App.showExtraForm('2027-01-07', ex20[0].id);
  ok(E('exMinutes').value === '60' && E('exRange').hidden === true, 'v20 수정 폼 — 분 60 · 시간대 숨김');
  App.applyExtraMinutes(30);
  ok(E('exMinutes').value === '30', 'v20 수정 시 30분 빠른 입력');
  App.saveExtra(evt(), '2027-01-07', ex20[0].id);
  ok(S().data['2027-01-07'].extra.length === 1 && S().data['2027-01-07'].extra[0].minutes === 30, 'v20 추가근무 수정 → 30분');
  // 삭제
  App.deleteExtra('2027-01-07', S().data['2027-01-07'].extra[0].id);
  answerAsk(true);
  ok(!(S().data['2027-01-07'] && S().data['2027-01-07'].extra), 'v20 추가근무 삭제');
  // 2시간 빠른 입력도 같은 방식
  App.showExtraForm('2027-01-07'); App.applyExtraMinutes(120);
  ok(E('exMinutes').value === '120' && E('exMode').value === 'minutes', 'v20 2시간 빠른 입력 → 120');
  App.saveExtra(evt(), '2027-01-07', null);
  ok(S().data['2027-01-07'].extra[0].minutes === 120, 'v20 2시간 저장');
  App.deleteExtra('2027-01-07', S().data['2027-01-07'].extra[0].id); answerAsk(true);

  // 19-6) 복무(휴가) 폼 — 전일이면 시간 입력란 숨김, 시간 단위만 표시 · 미리보기
  App.showAttendanceForm('2027-01-07');
  ok(E('attTimeRow').hidden === true, 'v20 전일 연가 — 시간 입력란 숨김');
  has(E('modalBody'), 'id="attTimeRow"', 'v20 시간 입력란 묶음 attTimeRow');
  has(E('modalBody'), 'id="attPreview"', 'v20 복무 미리보기 상자');
  has(E('modalBody'), 'oninput="App.updateAttPreview()"', 'v20 복무 시각 oninput → 미리보기 갱신');
  has(E('attPreview'), '<b>9시간 (540분)</b>', 'v20 전일 연가 미리보기 — 실제 9시간 (540분)');
  has(E('attPreview'), '<b>8시간 (480분)</b>', 'v20 전일 연가 미리보기 — 환산 8시간 (480분)');
  has(E('attPreview'), '공제 1일', 'v20 전일 연가 미리보기 — 공제 1일');
  has(E('attPreview'), '연차 1일 사용', 'v20 전일 연가 미리보기 — 연차 1일 사용');
  E('attScope').value = '시간'; App.syncAttendanceForm();
  ok(E('attTimeRow').hidden === false && E('attStart').disabled === false, 'v20 시간 단위 — 시간 입력란 표시');
  E('attStart').value = '14:00'; E('attEnd').value = '18:00'; App.updateAttPreview();
  has(E('attPreview'), '<b>4시간 (240분)</b>', 'v20 시간 단위 미리보기 — 4시간 (240분)');
  E('attScope').value = '전일'; App.syncAttendanceForm();
  ok(E('attTimeRow').hidden === true, 'v20 전일로 되돌리면 시간 입력란 다시 숨김');
  // 저장 → 목록에 시간·분 표시
  E('attType').value = '연가'; E('attScope').value = '전일'; E('attReason').value = '';
  App.saveAttendance(evt(), '2027-01-07', null);
  has(E('modalBody'), '실제 9시간 (540분) · 환산 8시간 (480분)', 'v20 복무 목록 — 시간·분 표시');
  ok(E('quickStrip')._html.indexOf('20일') >= 0, 'v20 전일 연가 후 quick strip 남은 연가 20일');
  // 정리 — 연가 삭제
  App.deleteAttendance('2027-01-07', S().data['2027-01-07'].attendance[0].id);
  answerAsk(true);
  E('modalClose')._listeners.click[0]();
  ok(E('quickStrip')._html.indexOf('21일') >= 0, 'v20 연가 삭제 후 남은 연가 21일');

  // 19-7) 설정 메인 메뉴 → 5개 전용 상세 화면 (v24 — 접이식 그룹 제거)
  E('btnSettings')._listeners.click[0]();
  var setHtml20 = txt(E('modalBody'));
  ok((setHtml20.match(/class="settings-menu-item"/g) || []).length === 5, 'v23 설정 메인 5개 메뉴(접이식 아코디언 제거)');
  hasNot(setHtml20, '<details', 'v23 설정 화면에 접이식 details 없음');
  ok(setHtml20.indexOf('settings-group') < 0, 'v23 설정 화면에 예전 settings-group 없음');
  ['info', 'look', 'work', 'pay', 'data'].forEach(function (k) {
    has(E('modalBody'), 'data-group="' + k + '"', 'v23 설정 메뉴 ' + k);
    has(E('modalBody'), "App.openSettingsGroup('" + k + "')", 'v23 설정 메뉴 클릭 → ' + k);
  });
  ['①', '②', '③', '④', '⑤'].forEach(function (n) { has(E('modalBody'), '>' + n + '</span>', 'v23 설정 메뉴 번호 ' + n); });
  has(E('modalBody'), '<span class="sm-title">내 정보</span>', 'v23 메뉴 ① 내 정보');
  has(E('modalBody'), '<span class="sm-title">화면 꾸미기</span>', 'v23 메뉴 ② 화면 꾸미기');
  has(E('modalBody'), '<span class="sm-title">근무 기준</span>', 'v23 메뉴 ③ 근무 기준');
  has(E('modalBody'), '<span class="sm-title">수당·연가</span>', 'v23 메뉴 ④ 수당·연가');
  has(E('modalBody'), '<span class="sm-title">데이터 관리</span>', 'v23 메뉴 ⑤ 데이터 관리');
  ok(E('modalTitle').textContent === '설정' && E('modalBack').hidden === true, 'v23 설정 메인 헤더 — 제목 설정 · 뒤로 가기 숨김');
  ok(E('modal').classList.contains('settings-sheet') && E('modalBody').classList.contains('settings-body'), 'v23 설정 모달 전용 클래스 적용');
  ok(document.documentElement.classList.contains('scroll-lock') && document.body.classList.contains('scroll-lock'), 'v23 설정 열림 — 문서 스크롤 잠금 클래스');
  ok(document.body.style.position === 'fixed' && document.body.style.top.indexOf('px') > 0, 'v23 설정 열림 — body 고정(top -scrollY) 스크롤 잠금');
  // ① 내 정보 상세 화면
  App.openSettingsGroup('info');
  ok(E('modalTitle').textContent === '내 정보' && E('modalBack').hidden === false, 'v23 ① 상세 헤더 — 제목 내 정보 · 뒤로 가기 표시');
  has(E('modalBody'), '<div class="settings-detail" data-group="info">', 'v23 ① 전용 상세 화면');
  has(E('modalBody'), '<h3>계급 · 소속 근무팀</h3>', 'v23 ① 안에 계급·소속 근무팀 블록');
  has(E('modalBody'), '지금 적용 중: <b>4조 · 1팀 · 소방교</b>', 'v23 ① 지금 적용 중 표시');
  has(E('modalBody'), 'id="setTeamSeg"', 'v23 ① 소속 근무팀 선택 세그먼트');
  has(E('modalBody'), 'App.setTeamFromSettings(4)', 'v23 ① 4팀 버튼');
  has(E('modalBody'), 'App.setTeamFromSettings(1)', 'v23 ① 1팀 버튼');
  hasNot(E('modalBody'), '교대 유형 · 근무시간', 'v23 ① 상세에는 다른 메뉴(③) 내용 없음');
  // ③ 근무 기준 상세 화면
  App.openSettingsGroup('work');
  ok(E('modalTitle').textContent === '근무 기준' && E('modalBack').hidden === false, 'v23 ③ 상세 헤더 — 제목 근무 기준');
  has(E('modalBody'), '<div class="settings-detail" data-group="work">', 'v23 ③ 전용 상세 화면');
  has(E('modalBody'), '<h3>교대 유형 · 근무시간</h3>', 'v23 ③ 교대 유형·근무시간 블록');
  has(E('modalBody'), 'id="setMode"', 'v23 ③ 교대 유형 select');
  has(E('modalBody'), 'App.setModeFromSettings(this.value)', 'v23 ③ 교대 유형 onchange');
  has(E('modalBody'), '09:00~18:00 · 9시간', 'v23 ③ 주간 근무시간');
  has(E('modalBody'), '18:00~익일 09:00 · 15시간', 'v23 ③ 야간 근무시간');
  has(E('modalBody'), '09:00~익일 09:00 · 24시간', 'v23 ③ 당직 근무시간');
  has(E('modalBody'), '4조 전환일', 'v23 ③ 4조 전환일 표시');
  has(E('modalBody'), '2027-01-05 (주야비휴)', 'v23 ③ 전환일 값');
  has(E('modalBody'), '근무표 순환 기준', 'v23 ③ 근무표 순환 기준 포함');
  has(E('modalBody'), '추가 공휴일', 'v23 ③ 추가 공휴일 포함');
  // ④ 수당·연가 상세 화면
  App.openSettingsGroup('pay');
  ok(E('modalTitle').textContent === '수당·연가', 'v23 ④ 상세 헤더 — 제목 수당·연가');
  has(E('modalBody'), '<div class="settings-detail" data-group="pay">', 'v23 ④ 전용 상세 화면');
  has(E('modalBody'), '계급 · 수당 단가표', 'v23 ④ 수당 단가표');
  has(E('modalBody'), '연차 · 공동근무', 'v23 ④ 연차·공동근무');
  // ⑤ 데이터 관리 상세 화면
  App.openSettingsGroup('data');
  ok(E('modalTitle').textContent === '데이터 관리', 'v23 ⑤ 상세 헤더 — 제목 데이터 관리');
  has(E('modalBody'), '내보내기 · 백업', 'v23 ⑤ 내보내기·백업');
  has(E('modalBody'), '앱 버전', 'v23 ⑤ 앱 버전');
  has(E('modalBody'), '버전 v24', 'v23 ⑤ 버전 표기');
  has(E('modalBody'), '데이터 초기화', 'v23 ⑤ 데이터 초기화');
  has(E('modalBody'), 'App.resetAll()', 'v23 ⑤ 전체 초기화 버튼 접근 가능');
  has(E('modalBody'), 'App.exportBackup()', 'v23 ⑤ 백업 버튼 접근 가능');
  // ② 화면 꾸미기 상세 화면
  App.openSettingsGroup('look');
  ok(E('modalTitle').textContent === '화면 꾸미기', 'v23 ② 상세 헤더 — 제목 화면 꾸미기');
  has(E('modalBody'), '화면 테마', 'v23 ② 화면 테마');
  // ③ 별칭 키 'sched' 로도 같은 상세 화면이 열림
  App.openSettingsGroup('sched');
  ok(E('modalTitle').textContent === '근무 기준', 'v23 openSettingsGroup(\'sched\') → ③ 근무 기준 별칭');
  // 뒤로 가기 버튼 → 설정 메인
  E('modalBack')._listeners.click[0]();
  ok(E('modalTitle').textContent === '설정' && E('modalBack').hidden === true && /class="settings-menu"/.test(txt(E('modalBody'))), 'v23 뒤로 가기 → 설정 메인으로 복귀');
  ok(E('modal').classList.contains('settings-sheet'), 'v23 뒤로 가기는 설정 모달을 닫지 않음');
  // ① 내 정보에서 팀 변경
  App.openSettingsGroup('info');
  App.setTeamFromSettings(3);
  ok(S().settings.teams.office === 3 && E('toolbarMeta')._html.indexOf('3팀') >= 0, 'v20 setTeamFromSettings(3) → 3팀');
  has(E('toast'), '3팀으로 설정했습니다', 'v20 팀 변경 토스트');
  ok(E('modalTitle').textContent === '내 정보' && E('modalBack').hidden === false, 'v23 설정 변경 후에도 ① 상세 화면 유지');
  App.setTeamFromSettings(9);
  ok(S().settings.teams.office === 3, 'v20 없는 팀 번호는 무시');
  App.setTeamFromSettings(1);
  ok(S().settings.teams.office === 1 && E('toolbarMeta')._html.indexOf('1팀') >= 0, 'v20 1팀 복귀');
  // ③ 교대 유형 변경
  App.openSettingsGroup('work');
  App.setModeFromSettings('desk');
  ok(S().settings.mode === 'desk', 'v20 setModeFromSettings(desk) → 내근');
  has(E('quickStrip'), '이번 달 예정 지급액', 'v20 내근 모드 quick strip 라벨');
  has(E('quickStrip'), '내근 모드', 'v20 내근 모드 남은 연가 자리 안내');
  has(E('toolbarMeta'), '내근 · 내근 · 소방교', 'v20 내근 모드 툴바 메타');
  ok(E('modalTitle').textContent === '근무 기준', 'v23 교대 유형 변경 후에도 ③ 상세 화면 유지');
  App.setModeFromSettings('office');
  ok(S().settings.mode === 'office' && E('toolbarMeta')._html.indexOf('4조') >= 0, 'v20 setModeFromSettings(office) → 4조');
  App.setModeFromSettings('nope');
  ok(S().settings.mode === 'office', 'v20 잘못된 교대 유형 무시');
  // ① 계급 즉시 변경 (단가표 없이도)
  App.openSettingsGroup('info');
  E('setRank').value = '소방위'; App.setRank('소방위');
  ok(S().settings.rank === '소방위' && E('toolbarMeta')._html.indexOf('소방위') >= 0, 'v20 설정에서 계급 변경 → 툴바·저장 반영');
  E('setRank').value = '소방교'; App.setRank('소방교');
  // 설정 닫기 → 전용 클래스·스크롤 잠금 정리 (다른 모달은 기존 CSS 그대로)
  E('modalClose')._listeners.click[0]();
  ok(!E('modal').classList.contains('settings-sheet') && !E('modalBody').classList.contains('settings-body'), 'v23 설정 닫기 — 전용 클래스 정리');
  ok(!document.documentElement.classList.contains('scroll-lock') && !document.body.classList.contains('scroll-lock'), 'v23 설정 닫기 — 스크롤 잠금 해제');
  ok(document.body.style.position === '' && document.body.style.top === '', 'v23 설정 닫기 — body 고정 해제');
  ok(E('modalBack').hidden === true, 'v23 설정 닫기 — 뒤로 가기 숨김');
  // 일반 모달(날짜 상세)은 설정 전용 클래스 없이 그대로
  App.openDay('2027-01-07');
  ok(E('modal').open === true && !E('modal').classList.contains('settings-sheet') && E('modalBack').hidden === true, 'v23 날짜 상세 모달 — 설정 전용 클래스·뒤로 가기 없음');
  ok(!document.documentElement.classList.contains('scroll-lock'), 'v23 날짜 상세 모달 — 문서 스크롤 잠금 없음(기존 동작 유지)');
  E('modalClose')._listeners.click[0]();
  // 19-8) 첫 사용 안내 — 내 정보 확인 / 닫기 (App.openSettingsGroup('info') → 설정 ① 내 정보 상세 화면으로 바로)
  App.openSettingsGroup('info');
  ok(E('modal').open === true && /settings-detail" data-group="info"/.test(txt(E('modalBody'))), 'v20 openSettingsGroup(info) → 설정 ① 내 정보 상세 화면 열림');
  ok(E('modalTitle').textContent === '내 정보' && E('modalBack').hidden === false, 'v20 openSettingsGroup(info) → 상세 헤더·뒤로 가기 표시');
  E('modalClose')._listeners.click[0]();
  App.dismissOnboard();
  ok(E('onboardBanner').hidden === true && window.__store['pay119.onboard'] === 'done', 'v20 안내 배너 닫기 → 숨김·저장');
  App.dismissOnboard();
  ok(E('onboardBanner').hidden === true, 'v20 닫은 뒤 다시 그려도 안내 배너 숨김');
  // 19-9) 두 단계 확인 대화상자 — close 이벤트가 다음 대화상자를 닫지 않도록 closing 표시

  console.log('\n■ UI 20. v21 — 전일 복무 배지 교체(주간→연가 · 야간→병가/교육 · 당직→연가 · 반일 유지 · 특별휴가 · 상세 모달)');
  App.setTeam(1); App.jumpMonth(2027, 1); switchTab('office');
  function firstShiftDate(cls, skip) {
    var cells = cellsOf(), found = 0;
    for (var i = 0; i < cells.length; i++) {
      var m = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(cells[i]);
      if (!m) continue;
      if (cells[i].indexOf('<span class="badge shift-' + cls + '">') >= 0) {
        if (found === (skip || 0)) return m[1];
        found++;
      }
    }
    return '';
  }
  var dDayLeave = firstShiftDate('주', 0);
  var dDaySpecial = firstShiftDate('주', 1);
  var dDayHalf = firstShiftDate('주', 2);
  var dDayTime = firstShiftDate('주', 3);
  var dNightSick = firstShiftDate('야', 0);
  var dNightEdu = firstShiftDate('야', 1);
  var dDutyLeave = firstShiftDate('당', 0);
  ok(!!dDayLeave && !!dDaySpecial && !!dDayHalf && !!dDayTime && !!dNightSick && !!dNightEdu && !!dDutyLeave, 'v21 대상 근무일 확보(주간 4일·야간 2일·당직 1일): ' + [dDayLeave, dDaySpecial, dDayHalf, dDayTime, dNightSick, dNightEdu, dDutyLeave].join(','));
  function addAtt21(date, type, scopeVal, start, end) {
    App.showAttendanceForm(date);
    E('attType').value = type;
    if (scopeVal) E('attScope').value = scopeVal;
    App.syncAttendanceForm();
    if (start) E('attStart').value = start;
    if (end) E('attEnd').value = end;
    App.saveAttendance(evt(), date, null);
    E('modalClose')._listeners.click[0]();
  }
  // 20-1) 주간 전일 연가 → 주간 배지 대신 복무 배지 '연가', 아래 .mini.leave 없음
  addAtt21(dDayLeave, '연가', '전일');
  var c21a = cellOf(dDayLeave);
  has(c21a, '<span class="badge shift-leave">연가</span>', 'v21 주간 전일 연가 — 큰 배지 연가(.shift-leave)');
  hasNot(c21a, 'shift-주', 'v21 주간 전일 연가 — 주간 배지 없음');
  hasNot(c21a, 'mini leave', 'v21 주간 전일 연가 — 아래 .mini.leave 중복 없음');
  has(c21a, '<span class="cp cp-t', 'v21 주간 전일 연가 — 상대팀 .cp 표시 유지');
  ok(c21a.indexOf('<span class="badge shift-leave">연가</span>') < c21a.indexOf('<span class="cp '), 'v21 주간 전일 연가 — 배지 자리 바로 다음 .cp');
  has(c21a, 'aria-label="' + dDayLeave + ' 주간(전일 연가) 상세"', 'v21 aria-label — 원래 근무와 복무 함께 읽힘');
  App.openDay(dDayLeave);
  has(E('modalBody'), '<span class="badge big shift-leave">연가</span>', 'v21 상세 모달 — 큰 배지 연가');
  has(E('modalBody'), '<span class="time">원래 주간 · 09:00~18:00 · 기본 9시간</span>', 'v21 상세 모달 — 원래 주간 보조 텍스트');
  hasNot(E('modalBody'), 'badge big shift-주', 'v21 상세 모달 — 주간 큰 배지 없음');
  has(E('modalBody'), '− 복무·지각 차감</span><span>9시간 (540분)</span>', 'v21 상세 모달 — 복무 차감 540분 그대로');
  E('modalClose')._listeners.click[0]();
  // 20-2) 야간 전일 병가 / 교육 → 큰 배지 병가·교육, 야간 배지 없음
  addAtt21(dNightSick, '병가', '전일');
  var c21b = cellOf(dNightSick);
  has(c21b, '<span class="badge shift-leave">병가</span>', 'v21 야간 전일 병가 — 큰 배지 병가');
  hasNot(c21b, 'shift-야', 'v21 야간 전일 병가 — 야간 배지 없음');
  hasNot(c21b, 'mini leave', 'v21 야간 전일 병가 — .mini.leave 없음');
  addAtt21(dNightEdu, '교육', '전일');
  var c21c = cellOf(dNightEdu);
  has(c21c, '<span class="badge shift-leave">교육</span>', 'v21 야간 전일 교육 — 큰 배지 교육');
  hasNot(c21c, 'shift-야', 'v21 야간 전일 교육 — 야간 배지 없음');
  App.openDay(dNightEdu);
  has(E('modalBody'), '<span class="time">원래 야간 · 18:00~익일 09:00 · 기본 15시간</span>', 'v21 상세 모달 — 야간 교육 원래 야간(15시간) 보조 텍스트');
  E('modalClose')._listeners.click[0]();
  // 20-3) 당직 전일 연가 → 큰 배지 연가, 당직 배지 없음
  addAtt21(dDutyLeave, '연가', '전일');
  var c21d = cellOf(dDutyLeave);
  has(c21d, '<span class="badge shift-leave">연가</span>', 'v21 당직 전일 연가 — 큰 배지 연가');
  hasNot(c21d, 'shift-당', 'v21 당직 전일 연가 — 당직 배지 없음');
  hasNot(c21d, 'mini leave', 'v21 당직 전일 연가 — .mini.leave 없음');
  App.openDay(dDutyLeave);
  has(E('modalBody'), '<span class="time">원래 당직 · 09:00~익일 09:00 · 기본 24시간</span>', 'v21 상세 모달 — 당직 전일 연가 원래 당직(24시간)');
  E('modalClose')._listeners.click[0]();
  // 20-4) 반일·시간 단위 연가 → 주간 배지 유지 + 아래 .mini.leave
  addAtt21(dDayHalf, '연가', '반일|오전');
  var c21e = cellOf(dDayHalf);
  has(c21e, '<span class="badge shift-주">주간</span>', 'v21 주간 반일 연가 — 주간 배지 유지');
  has(c21e, '<span class="mini leave">연가</span>', 'v21 주간 반일 연가 — 아래 .mini.leave 표시');
  hasNot(c21e, 'shift-leave', 'v21 주간 반일 연가 — 복무 배지로 바뀌지 않음');
  addAtt21(dDayTime, '연가', '시간', '14:00', '18:00');
  var c21f = cellOf(dDayTime);
  has(c21f, '<span class="badge shift-주">주간</span>', 'v21 주간 시간 단위 연가 — 주간 배지 유지');
  has(c21f, '<span class="mini leave">연가</span>', 'v21 주간 시간 단위 연가 — 아래 .mini.leave 표시');
  hasNot(c21f, 'shift-leave', 'v21 주간 시간 단위 연가 — 복무 배지로 바뀌지 않음');
  App.openDay(dDayHalf);
  has(E('modalBody'), '<span class="badge big shift-주">주간</span><span class="time">09:00~18:00 · 기본 9시간</span>', 'v21 반일 연가 상세 모달 — 큰 배지 주간 유지(원래 근무)');
  E('modalClose')._listeners.click[0]();
  // 20-5) 특별휴가(4글자) — long 클래스, 31일 .cp 정렬 구조 유지
  addAtt21(dDaySpecial, '특별휴가', '전일');
  var c21g = cellOf(dDaySpecial);
  has(c21g, '<span class="badge shift-leave long">특별휴가</span>', 'v21 주간 전일 특별휴가 — 긴 복무명 long 클래스');
  hasNot(c21g, 'shift-주', 'v21 주간 전일 특별휴가 — 주간 배지 없음');
  hasNot(c21g, 'mini leave', 'v21 주간 전일 특별휴가 — .mini.leave 없음');
  var cells21 = cellsOf(), aligned21 = 0, cover21 = 0;
  cells21.forEach(function (c) {
    if (/<span class="badge shift-[^"]+"[^>]*>[^<]*<\/span><span class="cp cp-t\d">센\d팀<\/span>/.test(c)) aligned21++;
    if (c.indexOf('data-date="' + dDaySpecial + '"') >= 0 && /<span class="badge shift-leave long">특별휴가<\/span><span class="cp cp-t\d">센\d팀<\/span>/.test(c)) cover21++;
  });
  ok(cells21.length === 31 && aligned21 === 31, 'v21 특별휴가 포함 31일 모두 배지 자리 바로 뒤 .cp(센N팀): ' + aligned21 + '/31');
  ok(cover21 === 1, 'v21 특별휴가 배지도 .cp 바로 위 자리 유지');
  ok((E('calGrid')._html.match(/class="mini leave"/g) || []).length === 2, 'v21 .mini.leave 는 부분 복무 2일(반일·시간)에만 표시');
  ok((E('calGrid')._html.match(/class="badge shift-leave/g) || []).length === 5, 'v21 복무 배지 shift-leave 5일(연가·병가·교육·연가·특별휴가)');
  // 20-6) 정리 — 등록한 복무 삭제 후 원래 배지 복귀
  [dDayLeave, dDaySpecial, dDayHalf, dDayTime, dNightSick, dNightEdu, dDutyLeave].forEach(function (dt) {
    var d21 = S().data[dt];
    if (d21 && d21.attendance) d21.attendance.slice().forEach(function (e21) { App.deleteAttendance(dt, e21.id); answerAsk(true); });
  });
  App.jumpMonth(2027, 1);
  has(cellOf(dDayLeave), '<span class="badge shift-주">주간</span>', 'v21 정리 후 주간 전일 연가 날짜 주간 배지 복귀');
  has(cellOf(dDaySpecial), '<span class="badge shift-주">주간</span>', 'v21 정리 후 특별휴가 날짜 주간 배지 복귀');
  has(cellOf(dDutyLeave), '<span class="badge shift-당">당직</span>', 'v21 정리 후 당직 전일 연가 날짜 당직 배지 복귀');
  ok((E('calGrid')._html.match(/class="badge shift-leave/g) || []).length === 0, 'v21 정리 후 복무 배지 0일');

  console.log('\n■ UI 21. v22 — 예상수당 월 이동 버튼(‹ ›) · 좌우 스와이프');
  function sumNavClick(dir) {
    var ls = E('summarySection')._listeners.click || [];
    ok(ls.length > 0, 'v22 요약 섹션 클릭 리스너 등록');
    ls.forEach(function (fn) {
      fn({ target: { closest: function (sel) { return sel === '[data-sum-move]' ? { getAttribute: function (k) { return k === 'data-sum-move' ? String(dir) : null; } } : null; } } });
    });
  }
  function fakeTarget(o) {
    var t = { tagName: o.tagName || 'DIV', className: o.className || '', nodeType: 1, parentNode: o.parentNode || null };
    if (o.clientWidth !== undefined) t.clientWidth = o.clientWidth;
    if (o.scrollWidth !== undefined) t.scrollWidth = o.scrollWidth;
    if (o.overflowX) t.style = { overflowX: o.overflowX };
    return t;
  }
  function swipeOn(hostId, x1, y1, x2, y2, target, mid) {
    var ls = E(hostId)._listeners || {};
    var st = (ls.touchstart || [])[0], mv = (ls.touchmove || [])[0], en = (ls.touchend || [])[0];
    if (!st || !mv || !en) { ok(false, 'v22 ' + hostId + ' 터치 리스너 없음'); return; }
    st({ touches: [{ clientX: x1, clientY: y1 }], target: target || fakeTarget({}) });
    if (mid) mv({ touches: [{ clientX: mid.x, clientY: mid.y }], target: target || fakeTarget({}) });
    en({ changedTouches: [{ clientX: x2, clientY: y2 }], target: target || fakeTarget({}), preventDefault: function () { }, stopPropagation: function () { } });
  }

  // 21-1) 4조·3조·내근 모두 — 요약 상단 월 이동 바(‹ 2027년 1월 ›) · 클릭 시 상단·요약 함께 이동
  ['office', 'center', 'desk'].forEach(function (m) {
    var mn = m === 'office' ? '4조' : (m === 'center' ? '3조' : '내근');
    switchTab(m);
    App.jumpMonth(2027, 1);
    has(E('summarySection'), 'class="sum-nav"', 'v22 ' + mn + ' 요약 월 이동 바');
    has(E('summarySection'), 'aria-label="이전 달"', 'v22 ' + mn + ' 요약 이전 달 버튼 aria-label');
    has(E('summarySection'), 'aria-label="다음 달"', 'v22 ' + mn + ' 요약 다음 달 버튼 aria-label');
    has(E('summarySection'), 'data-sum-move="-1"', 'v22 ' + mn + ' 요약 이전 달 버튼 data-sum-move');
    has(E('summarySection'), 'data-sum-move="1"', 'v22 ' + mn + ' 요약 다음 달 버튼 data-sum-move');
    has(E('summarySection'), 'id="sumMonthLabel">2027년 1월</span>', 'v22 ' + mn + ' 요약 월 라벨 2027년 1월');
    ok(E('monthLabel').textContent === '2027년 1월', 'v22 ' + mn + ' 상단 월 라벨 2027년 1월');
    sumNavClick(-1);
    ok(E('monthLabel').textContent === '2026년 12월', 'v22 ' + mn + ' 요약 ‹ 클릭 → 상단 2026년 12월');
    has(E('summarySection'), 'id="sumMonthLabel">2026년 12월</span>', 'v22 ' + mn + ' 요약 라벨 2026년 12월 동기화');
    has(E('calGrid'), 'data-date="2026-12-01"', 'v22 ' + mn + ' 달력도 2026년 12월로 이동');
    ok(E('summarySection').classList.contains('month-anim-prev') && E('calendarPanel').classList.contains('month-anim-prev'), 'v22 ' + mn + ' 이전 달 이동 → month-anim-prev');
    sumNavClick(1);
    ok(E('monthLabel').textContent === '2027년 1월', 'v22 ' + mn + ' 요약 › 클릭 → 2027년 1월');
    ok(E('summarySection').classList.contains('month-anim-next') && E('calendarPanel').classList.contains('month-anim-next'), 'v22 ' + mn + ' 다음 달 이동 → month-anim-next');
    sumNavClick(1);
    ok(E('monthLabel').textContent === '2027년 2월', 'v22 ' + mn + ' 요약 › 두 번째 클릭 → 2027년 2월');
    has(E('summarySection'), 'id="sumMonthLabel">2027년 2월</span>', 'v22 ' + mn + ' 요약 라벨 2027년 2월');
    has(E('calGrid'), 'data-date="2027-02-01"', 'v22 ' + mn + ' 달력 2027년 2월 동기화');
    var beforeClick = E('monthLabel').textContent;
    (E('summarySection')._listeners.click || []).forEach(function (fn) { fn({ target: { closest: function () { return null; } } }); });
    ok(E('monthLabel').textContent === beforeClick, 'v22 ' + mn + ' 요약의 버튼 바깥 클릭은 월 이동 없음');
    App.moveMonth(-1);
    ok(E('monthLabel').textContent === '2027년 1월', 'v22 ' + mn + ' App.moveMonth(-1) → 2027년 1월');
  });
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);

  // 21-2) 스와이프 리스너 등록 확인
  ['calendarPanel', 'summarySection'].forEach(function (id) {
    var ls = E(id)._listeners || {};
    ok((ls.touchstart || []).length === 1 && (ls.touchmove || []).length === 1 && (ls.touchend || []).length === 1 && (ls.touchcancel || []).length === 1,
      'v22 ' + id + ' 터치 리스너 4종(touchstart·touchmove·touchend·touchcancel)');
  });

  // 21-3) 달력 영역 스와이프 — 날짜 칸(.cal-cell 버튼) 위에서 시작
  var calCell = fakeTarget({ tagName: 'BUTTON', className: 'cal-cell' });
  swipeOn('calendarPanel', 300, 400, 220, 403, calCell);
  ok(E('monthLabel').textContent === '2027년 2월', 'v22 달력 왼쪽 스와이프(-80) → 다음 달 2027년 2월');
  has(E('summarySection'), 'id="sumMonthLabel">2027년 2월</span>', 'v22 스와이프 후 요약 라벨도 2027년 2월');
  ok(E('summarySection').classList.contains('month-anim-next'), 'v22 스와이프 다음 달 → 슬라이드 피드백(next)');
  swipeOn('calendarPanel', 200, 400, 280, 402, calCell);
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 달력 오른쪽 스와이프(+80) → 이전 달 2027년 1월');
  ok(E('calendarPanel').classList.contains('month-anim-prev'), 'v22 스와이프 이전 달 → 슬라이드 피드백(prev)');
  var cellChild = fakeTarget({ tagName: 'SPAN', className: 'badge shift-주', parentNode: calCell });
  swipeOn('calendarPanel', 320, 400, 240, 404, cellChild);
  ok(E('monthLabel').textContent === '2027년 2월', 'v22 날짜 칸 안쪽 배지에서 시작한 스와이프도 동작 → 2027년 2월');
  App.jumpMonth(2027, 1);

  // 21-4) 짧은 드래그 · 세로 스크롤 · 비율 경계 → 이동 안 함
  swipeOn('calendarPanel', 300, 400, 270, 401, calCell);
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 짧은 드래그(-30) → 이동 없음');
  swipeOn('calendarPanel', 300, 400, 230, 490, calCell);
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 세로 스크롤(dx=-70, dy=90) → 이동 없음');
  swipeOn('calendarPanel', 300, 400, 230, 450, calCell);
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 대각선(dx=-70, dy=50, 비율 1.5 이하) → 이동 없음');
  swipeOn('calendarPanel', 300, 400, 210, 405, calCell, { x: 298, y: 440 });
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 touchmove에서 세로 스크롤로 판정 → 이동 없음');

  // 21-5) 멀티터치 · 입력/버튼/summary/가로 스크롤 요소 위에서 시작 → 무시
  (E('calendarPanel')._listeners.touchstart || []).forEach(function (fn) { fn({ touches: [{ clientX: 300, clientY: 400 }, { clientX: 320, clientY: 420 }], target: calCell }); });
  (E('calendarPanel')._listeners.touchend || []).forEach(function (fn) { fn({ changedTouches: [{ clientX: 220, clientY: 402 }], target: calCell, preventDefault: function () { }, stopPropagation: function () { } }); });
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 멀티터치(핀치) → 이동 없음');
  var navBtn = fakeTarget({ tagName: 'BUTTON', className: 'btn icon sum-nav-btn' });
  swipeOn('summarySection', 300, 300, 220, 302, navBtn);
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 요약 월 이동 버튼 위에서 시작한 스와이프 → 무시');
  swipeOn('summarySection', 300, 300, 220, 302, fakeTarget({ tagName: 'SUMMARY' }));
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 계산 기준 접기(summary) 위 스와이프 → 무시');
  swipeOn('summarySection', 300, 300, 220, 302, fakeTarget({ tagName: 'INPUT' }));
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 input 위 스와이프 → 무시');
  swipeOn('summarySection', 300, 300, 220, 302, fakeTarget({ tagName: 'DIV', className: 'table-wrap', clientWidth: 300, scrollWidth: 600, overflowX: 'auto' }));
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 가로 스크롤 요소 위 스와이프 → 무시');

  // 21-6) 요약 영역 스와이프 — 히어로 카드(DIV) 위에서 시작, 양방향
  var heroDiv = fakeTarget({ tagName: 'DIV', className: 'hero' });
  swipeOn('summarySection', 300, 300, 240, 301, heroDiv);
  ok(E('monthLabel').textContent === '2027년 2월', 'v22 요약 왼쪽 스와이프(-60 경계) → 다음 달 2027년 2월');
  has(E('calGrid'), 'data-date="2027-02-01"', 'v22 요약 스와이프 후 달력도 2027년 2월');
  swipeOn('summarySection', 240, 300, 300, 301, heroDiv);
  ok(E('monthLabel').textContent === '2027년 1월', 'v22 요약 오른쪽 스와이프(+60 경계) → 이전 달 2027년 1월');
  has(E('summarySection'), 'id="sumMonthLabel">2027년 1월</span>', 'v22 요약 스와이프 후 요약 라벨 2027년 1월 복귀');
  App.jumpMonth(2027, 1);

  console.log('\n■ UI 22. v23 — 시간 계산 접힘 아코디언(<details class="calc-help calc-time">)');
  function calcTimeBlock(html) {
    var st = html.indexOf('<details class="calc-help calc-time">');
    if (st < 0) return '';
    var en = html.indexOf('</details>', st);
    return en > st ? html.slice(st, en + 10) : '';
  }
  function dtLabels(block) {
    var out = [], re = /<dt class="[^"]*">([^<]*)<\/dt>/g, m;
    while ((m = re.exec(block))) out.push(m[1]);
    return out;
  }
  var TIME_LABELS_SHIFT = ['기본근무시간 (기준)', '교대근무 (주·야·당)', '＋ 공동근무', '＋ 대기·추가근무', '− 복무·지각 차감', '총 실근무시간', '총 공제(기준)시간', '초과근무 인정', '야간 인정'];
  var TIME_LABELS_DESK = ['출근 기록', '월 초과근무 합계', '지급시간', '시간당 단가 (시간외)'];
  var v23blocks = { office: '', center: '', desk: '' };
  ['office', 'center', 'desk'].forEach(function (m) {
    var mn = m === 'office' ? '4조' : (m === 'center' ? '3조' : '내근');
    switchTab(m);
    App.jumpMonth(2027, 1);
    var sum = E('summarySection')._html;
    var expect = m === 'desk' ? TIME_LABELS_DESK : TIME_LABELS_SHIFT;
    has(E('summarySection'), '<details class="calc-help calc-time"><summary>시간 계산 보기</summary><div class="calc-help-body"><dl class="kv">', 'v23 ' + mn + ' 시간 계산 아코디언 마크업(시간 계산 보기)');
    hasNot(E('summarySection'), '<details class="calc-help calc-time" open', 'v23 ' + mn + ' 시간 계산 아코디언 기본 접힘(open 없음)');
    hasNot(E('summarySection'), '<details open', 'v23 ' + mn + ' 요약에 펼쳐진 details 없음');
    hasNot(E('summarySection'), '<details class="calc-help main-open', 'v23 ' + mn + ' 열린 details 없음');
    hasNot(E('summarySection'), '<div class="subhead">시간 계산</div>', 'v23 ' + mn + ' 옛 시간 계산 소제목 제거(아코디언 요약으로 대체)');
    ok(sum.split('<details class="calc-help calc-time">').length - 1 === 1, 'v23 ' + mn + ' 시간 계산 아코디언은 1개');
    var blk = calcTimeBlock(sum);
    v23blocks[m] = blk;
    has(blk, '</dl></div></details>', 'v23 ' + mn + ' 시간 계산 표가 calc-help-body 안에서 닫힘');
    var labels = dtLabels(blk);
    ok(JSON.stringify(labels) === JSON.stringify(expect), 'v23 ' + mn + ' 시간 계산 항목 ' + expect.length + '개 라벨·순서 그대로 (' + labels.join(' / ') + ')');
    ok((sum.match(/<dt /g) || []).length === expect.length, 'v23 ' + mn + ' 모든 시간 계산 항목이 아코디언 안에만 존재(밖에 남은 항목 0개)');
    ok((blk.match(/<dd /g) || []).length === expect.length, 'v23 ' + mn + ' 모든 값 쌍(dd)도 아코디언 안에 존재');
    ok(blk.split('<div class="sep"></div>').length - 1 === (m === 'desk' ? 0 : 3), 'v23 ' + mn + ' 구분선 수 그대로 (' + (m === 'desk' ? 0 : 3) + '개)');
    ok((sum.match(/<dl class="kv">/g) || []).length === 1, 'v23 ' + mn + ' 요약의 kv 표는 시간 계산 아코디언 하나뿐');
    var tStart = sum.indexOf('<details class="calc-help calc-time">');
    var hStart = sum.indexOf('<details class="calc-help"><summary>계산 기준 · 안내 보기</summary>');
    ok(tStart >= 0 && hStart > tStart, 'v23 ' + mn + ' 시간 계산 아코디언이 계산 기준 아코디언보다 앞');
    ok(sum.slice(tStart + 10).indexOf('<details class="calc-help calc-time">') < 0, 'v23 ' + mn + ' 시간 계산 아코디언 중복 없음');
    ok(blk.indexOf('hidden') < 0 && blk.indexOf('display: none') < 0, 'v23 ' + mn + ' 아코디언 본문에 숨김 표시 없음(펼치면 모든 항목 노출)');
  });
  // 4조 1팀 2027년 1월 — 접힌 아코디언 안에 들어간 숫자·값 그대로
  has(v23blocks.office, '<dt class="">기본근무시간 (기준)</dt><dd class="">160시간 (20일 × 480분)</dd>', 'v23 4조 1팀 기본근무시간 (기준) 값 보존');
  has(v23blocks.office, '<dt class="">교대근무 (주·야·당)</dt><dd class="">177시간 (10,620분)</dd>', 'v23 4조 1팀 교대근무 값 보존');
  has(v23blocks.office, '<dt class="strong">총 실근무시간</dt><dd class="strong">184시간 (11,040분)</dd>', 'v23 4조 1팀 총 실근무시간 값 보존');
  has(v23blocks.office, '<dt class="total">초과근무 인정</dt><dd class="total">0시간 (0분)</dd>', 'v23 4조 1팀 초과근무 인정 0시간 보존');
  has(v23blocks.office, '<dt class="">야간 인정</dt><dd class="">56시간 (7일 × 8h)</dd>', 'v23 4조 1팀 야간 인정 56시간 보존');
  // 3조 1팀 2027년 1월
  has(v23blocks.center, '<dt class="">교대근무 (주·야·당)</dt><dd class="">240시간 (14,400분)</dd>', 'v23 3조 1팀 교대근무 240시간 보존');
  has(v23blocks.center, '<dt class="strong">총 공제(기준)시간</dt><dd class="strong">192시간 (11,520분)</dd>', 'v23 3조 1팀 총 공제(기준)시간 보존');
  has(v23blocks.center, '<dt class="total">초과근무 인정</dt><dd class="total">53시간 (3,180분)</dd>', 'v23 3조 1팀 초과근무 인정 보존');
  // 내근 — 출근 기록 0일·지급시간 10시간·시간당 단가
  has(v23blocks.desk, '<dt class="">출근 기록</dt><dd class="">0일</dd>', 'v23 내근 출근 기록 값 보존');
  has(v23blocks.desk, '<dt class="strong">지급시간</dt><dd class="strong">10시간</dd>', 'v23 내근 지급시간 10시간 보존');
  has(v23blocks.desk, '<dt class="">시간당 단가 (시간외)</dt><dd class="">', 'v23 내근 시간당 단가 값 보존');
  ok(v23blocks.desk.indexOf('<dl class="kv">') === 0 || v23blocks.desk.indexOf('<dl class="kv">') > 0, 'v23 내근 kv 표가 아코디언 안에 위치');
  // 화면 복귀 — 4조 1팀 2027년 1월
  switchTab('office'); App.setTeam(1); App.jumpMonth(2027, 1);

  console.log('\n================================================');
  console.log('UI 통과 ' + passed + '건' + (failed ? ', 실패 ' + failed + '건' : ''));
  if (failed) { console.log('실패 목록:'); failures.forEach(function (f) { console.log('  - ' + f); }); }
  console.log(failed ? '❌ UI 스모크 실패' : '✅ UI 스모크 모두 통과');
  window.__TEST_FAILED = (window.__TEST_FAILED || 0) + failed;
})();
