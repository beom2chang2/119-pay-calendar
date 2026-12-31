/*
 * 119근무수당 계산 엔진 단위 테스트
 * Node.js 18+에서 실행:  node tests/calc.test.mjs
 * (같은 파일을 tests/run_tests.py가 QuickJS로도 실행할 수 있도록 NODE_ONLY 표시 줄은 그 줄만 제거합니다.)
 */
import { createRequire } from 'node:module';          // NODE_ONLY
const require = createRequire(import.meta.url);       // NODE_ONLY
const C = (typeof globalThis.ShiftCalc !== 'undefined') ? globalThis.ShiftCalc : require('../calc.js');

let passed = 0, failed = 0;
const failures = [];
function ok(cond, msg) {
  if (cond) { passed++; } else { failed++; failures.push(msg); console.log('  ✗ ' + msg); }
}
function eq(actual, expected, msg) {
  const okk = actual === expected;
  ok(okk, msg + (okk ? '' : ' — expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual)));
}
function deepEq(actual, expected, msg) {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  ok(a === b, msg + (a === b ? '' : ' — expected ' + b + ', got ' + a));
}
function section(name) { console.log('\n■ ' + name); }

const HOL = C.mergeHolidays();
function ctxOf(mode, team, data, extra) {
  return Object.assign({
    mode, team, rank: '소방교', rates: C.DEFAULT_RATES, rateYear: 2027,
    holidays: HOL, data: data || {}, jointMinutes: 30
  }, extra || {});
}

/* ================================================================== *
 * 1. 근무표 엔진 (2027-01-05 전환)
 * ================================================================== */
section('1. 근무표 — 2027-01-05 전환 (3조 당비비 → 상황실 4조 주야비휴)');
eq(C.dow('2027-01-01'), 5, '2027-01-01은 금요일');
eq(C.dow('2027-01-03'), 0, '2027-01-03은 일요일');

// 전환 전: 상황실·센터 모두 3조 당비비 (01-03 1팀, 01-04 2팀, 01-05 3팀 당직)
eq(C.getShift('2027-01-03', 'office', 1), '당', '상황실 01-03 1팀 당직');
eq(C.getShift('2027-01-03', 'office', 2), '비', '상황실 01-03 2팀 비번');
eq(C.getShift('2027-01-03', 'office', 3), '비', '상황실 01-03 3팀 비번');
eq(C.getShift('2027-01-03', 'office', 4), '미', '상황실 01-03 4팀 편성 전');
eq(C.getShift('2027-01-04', 'office', 2), '당', '상황실 01-04 2팀 당직');
eq(C.getShift('2027-01-04', 'office', 1), '비', '상황실 01-04 1팀 비번');
eq(C.getShift('2027-01-04', 'center', 2), '당', '센터 01-04 2팀 당직');
eq(C.getShift('2027-01-05', 'office', 4), '휴', '상황실 01-05 4팀 휴무(전환일)');

// 전환 후: 상황실 4조 (01-05: 3팀 주간 · 2팀 야간 · 1팀 비번 · 4팀 휴무)
eq(C.getShift('2027-01-05', 'office', 3), '주', '상황실 01-05 3팀 주간');
eq(C.getShift('2027-01-05', 'office', 2), '야', '상황실 01-05 2팀 야간');
eq(C.getShift('2027-01-05', 'office', 1), '비', '상황실 01-05 1팀 비번');
eq(C.getShift('2027-01-06', 'office', 3), '야', '상황실 01-06 3팀 야간');
eq(C.getShift('2027-01-06', 'office', 2), '비', '상황실 01-06 2팀 비번');
eq(C.getShift('2027-01-06', 'office', 4), '주', '상황실 01-06 4팀 주간');
eq(C.getShift('2027-01-06', 'office', 1), '휴', '상황실 01-06 1팀 휴무');

deepEq(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10', '2027-01-11']
  .map(d => C.getShift(d, 'office', 1)), ['비', '휴', '주', '야', '비', '휴', '주'],
  '1팀 01-05~11: 비·휴·주·야·비·휴·주 (01-07 주간, 01-08 야간, 01-11 주간)');
eq(C.getShift('2027-01-07', 'office', 1), '주', '1팀 01-07 주간');
eq(C.getShift('2027-01-08', 'office', 1), '야', '1팀 01-08 야간');
eq(C.getShift('2027-01-11', 'office', 1), '주', '1팀 01-11 주간');

// 전환 후: 센터 3조 당비비 유지 (01-05 3팀, 01-06 1팀, 01-07 2팀, 01-08 3팀)
eq(C.getShift('2027-01-05', 'center', 3), '당', '센터 01-05 3팀 당직');
eq(C.getShift('2027-01-05', 'center', 1), '비', '센터 01-05 1팀 비번');
eq(C.getShift('2027-01-06', 'center', 1), '당', '센터 01-06 1팀 당직');
eq(C.getShift('2027-01-07', 'center', 2), '당', '센터 01-07 2팀 당직');
eq(C.getShift('2027-01-08', 'center', 3), '당', '센터 01-08 3팀 당직');
eq(C.getShift('2027-01-08', 'center', 1), '비', '센터 01-08 1팀 비번');

// 양방향 보기: 반대편 근무 정보
eq(C.getCounterpart('2027-01-05', 'office').text, '3조 당직 3팀', '4조 보기에서 3조 당직 팀 표시');
eq(C.getCounterpart('2027-01-05', 'center').text, '4조 주3 / 야2', '3조 보기에서 4조 주3/야2 표시');
eq(C.getCounterpart('2027-01-04', 'center').text, '', '전환 전 3조 보기에는 4조 주야 정보 없음');

/* ================================================================== *
 * 2. 공동근무 30분
 * ================================================================== */
section('2. 공동근무(인수인계 30분) — 인정·미인정·이중산정 방지');
{
  const c = ctxOf('office', 1, {});
  let d = C.computeDay('2027-01-07', c);          // 1팀 주간 09:00~18:00
  eq(d.shift, '주', '01-07 1팀은 주간');
  eq(d.baseMin, 540, '주간 기본근무 9시간(540분)');
  eq(d.jointMin, 30, '정시 출근 시 공동근무 +30분');
  eq(d.workedMin, 570, '주간 정시 출근 실근무 570분(9시간 30분)');

  d = C.computeDay('2027-01-08', c);              // 1팀 야간 18:00~익일 09:00
  eq(d.shift, '야', '01-08 1팀은 야간');
  eq(d.baseMin, 900, '야간 기본근무 15시간(900분)');
  eq(d.jointMin, 30, '야간 정시 출근(17:30) 공동근무 +30분');
  eq(d.workedMin, 930, '야간 정시 출근 실근무 930분(15시간 30분)');

  d = C.computeDay('2027-01-03', ctxOf('office', 1, {})); // 3조 당직 09:00~익일 09:00
  eq(d.shift, '당', '01-03 1팀은 당직');
  eq(d.baseMin, 1440, '당직 기본근무 24시간(1440분)');
  eq(d.jointMin, 30, '당직 정시 출근(08:30) 공동근무 +30분');
  eq(d.workedMin, 1470, '당직 정시 출근 실근무 1470분(24시간 30분)');
}
// 지참 / 지각 / 반가(오전) / 근무 시작 시각을 덮는 결근 → 0분
{
  const mk = (att, date) => ctxOf('office', 1, { [date || '2027-01-07']: { attendance: att } });
  let d = C.computeDay('2027-01-07', mk([{ type: '지참', scope: '시간', start: '09:00', end: '09:30' }]));
  eq(d.jointMin, 0, '지참 09:00~09:30 → 공동근무 0분');
  eq(d.lostMin, 30, '지참 30분은 복무 차감');
  d = C.computeDay('2027-01-07', mk([{ type: '지각', scope: '시간', start: '09:00', end: '10:00' }]));
  eq(d.jointMin, 0, '지각 → 공동근무 0분');
  d = C.computeDay('2027-01-07', mk([{ type: '반가(오전)' }]));
  eq(d.jointMin, 0, '반가(오전) → 공동근무 0분');
  eq(d.lostMin, 270, '반가(오전)은 주간 근무의 절반 270분 차감');
  eq(d.leaveDays, 0, '반가(오전)은 연가 등 일수 0(환산분으로 공제)');
  eq(d.partialCreditMin, 270, '반가(오전) 환산시간 270분은 지참·외출·조퇴 환산분으로 공제');
  d = C.computeDay('2027-01-07', mk([{ type: '기타', scope: '시간', start: '09:00', end: '09:20' }]));
  eq(d.jointMin, 0, '09:00에 시작하는 시간대 결근 → 공동근무 0분');
  d = C.computeDay('2027-01-07', mk([{ type: '반가(오후)' }]));
  eq(d.jointMin, 30, '반가(오후)는 정시 출근이므로 공동근무 인정');
  eq(d.lostMin, 270, '반가(오후) 270분 차감');
  d = C.computeDay('2027-01-08', mk([{ type: '지각', scope: '시간', start: '18:00', end: '18:30' }], '2027-01-08'));
  eq(d.jointMin, 0, '야간 18:00 지각 → 공동근무 0분');
  d = C.computeDay('2027-01-08', mk([{ type: '기타', scope: '시간', start: '18:00', end: '18:10' }], '2027-01-08'));
  eq(d.jointMin, 0, '야간 18:00에 시작하는 시간대 결근 → 공동근무 0분');
}
// 연속근무(전날 야간·당직 → 다음 날 주간) — 엑셀 AH열 누락 오류 보정: 모든 날짜 전환 검사
{
  deepEq(C.jointDutySequence(['당', '주', '주'], 30), [30, 0, 30],
    '당→주→주: 29→30→31 연속근무는 0분, 30→31(주→주)은 인정');
  const seq = new Array(31).fill('비');
  seq[28] = '당'; seq[29] = '주'; seq[30] = '주';           // 29일 당직 → 30일 주간 → 31일 주간
  const out = C.jointDutySequence(seq, 30);
  eq(out[29], 0, '29일 당직 → 30일 주간 공동근무 0분');
  eq(out[30], 30, '30일 주간 → 31일 주간(주→주)은 공동근무 30분 인정');

  const seq2 = new Array(31).fill('비');
  seq2[29] = '야'; seq2[30] = '주';                         // 엑셀 AH(30일)→AI(31일) 누락 구간
  const out2 = C.jointDutySequence(seq2, 30);
  eq(out2[30], 0, '30일 야간 → 31일 주간(엑셀 AH→AI 누락 구간) 공동근무 0분');

  eq(C.jointDutySequence(['야', '야', '야'], 30)[1], 30, '야간 다음 날 야간은 연속근무로 보지 않음(9시간 휴식)');
  eq(C.jointDutyAuto({ shift: '주', attendance: [], extras: [], prevShift: '당', prevEndedEarly: true }).minutes, 30,
    '전날 당직이라도 전일 연가 등으로 익일 09:00까지 못 나갔으면 연속근무 아님');
  eq(C.jointDutyAuto({ shift: '주', attendance: [], extras: [], prevShift: '야', prevEndedEarly: false }).minutes, 0,
    '전날 야간(15h)에 이어 주간 근무 → 0분');
  eq(C.jointDutyAuto({ shift: '당', attendance: [], extras: [], prevShift: '당', prevEndedEarly: false }).minutes, 0,
    '전날 당직(24h)에 이어 당직 근무 → 0분');
}
// 조기출근(추가근무)이 인수인계 시간대와 겹치면 이중 산정 방지
{
  const c = ctxOf('office', 1, { '2027-01-07': { extra: [{ id: 'x', mode: 'time', start: '07:00', end: '09:00', memo: '조기출근' }] } });
  let d = C.computeDay('2027-01-07', c);
  eq(d.jointMin, 0, '주간 07:00~09:00 조기출근 → 공동근무 0분(08:30~09:00 중복)');
  eq(d.earlyOverlap, true, '조기출근 겹침 플래그');
  eq(d.extraMin, 120, '조기출근 추가근무 120분');
  eq(d.workedMin, 660, '주간 07:00~09:00 조기출근: 540 + 120 = 660분(공동근무 0)');

  const c2 = ctxOf('office', 1, { '2027-01-07': { extra: [{ id: 'x', mode: 'time', start: '07:00', end: '08:20', memo: '' }] } });
  d = C.computeDay('2027-01-07', c2);
  eq(d.earlyOverlap, false, '08:20 종료 조기출근은 인수인계 시간대와 겹치지 않음');
  eq(d.jointMin, 30, '겹치지 않는 조기출근은 공동근무 30분 유지');
  eq(d.extraMin, 80, '조기출근 80분');
  eq(d.workedMin, 650, '540 + 30 + 80 = 650분');

  const c3 = ctxOf('office', 1, { '2027-01-08': { extra: [{ id: 'x', mode: 'time', start: '17:00', end: '18:00', memo: '' }] } });
  d = C.computeDay('2027-01-08', c3);
  eq(d.jointMin, 0, '야간 17:00~18:00 조기출근(17:30~18:00 겹침) → 공동근무 0분');
  eq(d.extraMin, 60, '야간 조기출근 60분');
  eq(d.workedMin, 960, '야간 900 + 60 = 960분');
}
// 수동 토글(auto / 인정 / 미인정)
{
  let d = C.computeDay('2027-01-07', ctxOf('office', 1, {
    '2027-01-07': { attendance: [{ type: '지참', scope: '시간', start: '09:00', end: '09:30' }], jointOverride: 'yes' }
  }));
  eq(d.jointMin, 30, '지참이어도 수동 "인정" → 공동근무 30분');
  eq(d.jointAuto, 0, '자동 판정은 0분 그대로 보관');
  eq(d.jointForced, true, '수동 보정 표시');
  d = C.computeDay('2027-01-07', ctxOf('office', 1, { '2027-01-07': { jointOverride: 'no' } }));
  eq(d.jointMin, 0, '정시 출근이어도 수동 "미인정" → 공동근무 0분');
  eq(d.jointAuto, 30, '자동 판정은 30분');
}
// 공동근무 시간 설정(jointMinutes)에 따른 인수인계 구간 동적 연동
{
  deepEq(C.handoverWindow('주', 30), [510, 540], '주간·30분 인수인계 08:30~09:00');
  deepEq(C.handoverWindow('야', 30), [1050, 1080], '야간·30분 인수인계 17:30~18:00');
  deepEq(C.handoverWindow('당', 30), [510, 540], '당직·30분 인수인계 08:30~09:00');
  deepEq(C.handoverWindow('주', null), [510, 540], 'jointMinutes 생략 시 30분 기본값');
  deepEq(C.handoverWindow('주', 20), [520, 540], '주간·20분 인수인계 08:40~09:00');
  deepEq(C.handoverWindow('야', 20), [1060, 1080], '야간·20분 인수인계 17:40~18:00');
  eq(C.handoverWindow('주', 0), null, '0분이면 인수인계 구간 없음');
  eq(C.handoverWindow('주', -10), null, '음수면 인수인계 구간 없음');
  eq(C.handoverWindow('비', 30), null, '근무일이 아니면 인수인계 구간 없음');

  const exAt = (date, start, end) => ({ [date]: { extra: [{ id: 'x', mode: 'time', start, end, memo: '' }] } });
  const ctx20 = (data) => ctxOf('office', 1, data, { jointMinutes: 20 });

  // 30분(기본): 인수인계 08:30~09:00
  let d = C.computeDay('2027-01-07', ctxOf('office', 1, exAt('2027-01-07', '08:00', '08:30')));
  eq(d.earlyOverlap, false, '30분: 08:00~08:30 조기출근은 인수인계와 겹치지 않음');
  eq(d.jointMin, 30, '30분: 08:00~08:30 조기출근 → 공동근무 30분 유지');
  d = C.computeDay('2027-01-07', ctxOf('office', 1, exAt('2027-01-07', '08:00', '08:45')));
  eq(d.earlyOverlap, true, '30분: 08:00~08:45 조기출근은 인수인계와 겹침');
  eq(d.jointMin, 0, '30분: 08:00~08:45 조기출근 → 공동근무 0분');
  ok(d.jointReasons.indexOf('조기출근이 인수인계 시간대(08:30~09:00)와 겹침') >= 0, '30분: 겹침 사유 문구 08:30~09:00');

  // 20분: 주간·당직 08:40~09:00 / 야간 17:40~18:00
  d = C.computeDay('2027-01-07', ctx20(exAt('2027-01-07', '08:00', '08:40')));
  eq(d.earlyOverlap, false, '20분: 주간 08:00~08:40 조기출근은 인수인계와 겹치지 않음');
  eq(d.jointMin, 20, '20분: 주간 08:00~08:40 → 공동근무 20분 인정');
  eq(d.workedMin, 540 + 20 + 40, '20분: 주간 540 + 공동 20 + 추가 40 = 600분');
  d = C.computeDay('2027-01-07', ctx20(exAt('2027-01-07', '08:00', '08:45')));
  eq(d.earlyOverlap, true, '20분: 주간 08:00~08:45 조기출근은 인수인계와 겹침(08:40~09:00)');
  eq(d.jointMin, 0, '20분: 주간 08:00~08:45 → 공동근무 0분');
  ok(d.jointReasons.indexOf('조기출근이 인수인계 시간대(08:40~09:00)와 겹침') >= 0, '20분: 주간 겹침 사유 문구 08:40~09:00');
  d = C.computeDay('2027-01-08', ctx20(exAt('2027-01-08', '17:00', '17:40')));
  eq(d.shift, '야', '01-08 1팀은 야간');
  eq(d.earlyOverlap, false, '20분: 야간 17:00~17:40 조기출근은 인수인계와 겹치지 않음');
  eq(d.jointMin, 20, '20분: 야간 17:00~17:40 → 공동근무 20분 인정');
  d = C.computeDay('2027-01-08', ctx20(exAt('2027-01-08', '17:30', '17:50')));
  eq(d.earlyOverlap, true, '20분: 야간 17:30~17:50 조기출근은 인수인계와 겹침(17:40~18:00)');
  eq(d.jointMin, 0, '20분: 야간 17:30~17:50 → 공동근무 0분');
  ok(d.jointReasons.indexOf('조기출근이 인수인계 시간대(17:40~18:00)와 겹침') >= 0, '20분: 야간 겹침 사유 문구 17:40~18:00');
  // 20분 설정에서도 정시 출근만 하면 +20분
  d = C.computeDay('2027-01-07', ctx20({}));
  eq(d.jointMin, 20, '20분 설정: 정시 출근 시 공동근무 +20분');
  eq(d.workedMin, 560, '20분 설정: 주간 실근무 540 + 20 = 560분');
  d = C.computeDay('2027-01-03', ctxOf('office', 1, {}, { jointMinutes: 20 }));
  eq(d.shift, '당', '01-03 1팀은 당직');
  eq(d.jointMin, 20, '20분 설정: 당직 정시 출근 시 공동근무 +20분');

  // 0분: 자동 인정하지 않음
  d = C.computeDay('2027-01-07', ctxOf('office', 1, {}, { jointMinutes: 0 }));
  eq(d.jointMin, 0, '0분 설정: 공동근무 0분');
  eq(d.jointAuto, 0, '0분 설정: 자동 판정도 0분');
  eq(d.workedMin, 540, '0분 설정: 주간 실근무 540분');
  deepEq(C.jointDutyAuto({ shift: '주', attendance: [], extras: [], prevShift: null, jointMinutes: 0 }), { minutes: 0, reasons: ['공동근무 설정 0분'] },
    '0분 설정: jointDutyAuto → { minutes: 0, reasons: ["공동근무 설정 0분"] }');
  eq(C.jointDuty({ shift: '주', attendance: [], extras: [], prevShift: null, override: 'auto', jointMinutes: 0 }).minutes, 0, '0분 설정: jointDuty 0분');
  eq(C.jointDuty({ shift: '주', attendance: [], extras: [], prevShift: null, override: 'yes', jointMinutes: 0 }).minutes, 0, '0분 설정: 수동 인정이어도 0분');
  eq(C.jointDutySequence(['주', '주'], 0)[0], 0, '0분 설정: jointDutySequence 0분');
}

/* ================================================================== *
 * 3. 휴일근무 규칙
 * ================================================================== */
section('3. 휴일근무 — 09:00~18:00 무결근 1일 + 480분 / 1분이라도 빠지면 0일·실제시간은 초과근무');
{
  // 2027-01-09(토) 3팀 주간
  let d = C.computeDay('2027-01-09', ctxOf('office', 3, {}));
  eq(d.shift, '주', '01-09 3팀 주간');
  eq(d.isHoliday, true, '01-09는 토요일(휴일)');
  eq(d.holidayWork, 1, '휴일 09:00~18:00 무결근 → 휴일근무 1일');
  eq(d.workedMin, 570, '휴일 주간 worked = 540 + 30');

  d = C.computeDay('2027-01-09', ctxOf('office', 3, { '2027-01-09': { attendance: [{ type: '외출', scope: '시간', start: '14:00', end: '14:30' }] } }));
  eq(d.holidayWork, 0, '휴일 09:00~18:00 중 30분 외출 → 휴일근무 0일');
  eq(d.lostMin, 30, '외출 30분 차감');
  eq(d.workedMin, 540, '실제 근무 540분(540 − 30 + 30)');

  // 2027-01-03(일) 1팀 당직 → 휴일근무 1일 + 야간 8시간
  d = C.computeDay('2027-01-03', ctxOf('office', 1, {}));
  eq(d.holidayWork, 1, '일요일 당직: 09:00~18:00 무결근 → 휴일근무 1일');
  eq(d.nightHours, 8, '당직 야간(22:00~06:00) 무결근 → 야간 8시간');

  // 휴일 당직에 전일 연가 → 휴일 0일, 야간 0시간, 공동근무 0분, 연가 2일
  d = C.computeDay('2027-01-03', ctxOf('office', 1, { '2027-01-03': { attendance: [{ type: '연가', scope: '전일' }] } }));
  eq(d.holidayWork, 0, '당직 전일 연가 → 휴일근무 0일');
  eq(d.nightHours, 0, '당직 전일 연가 → 야간 0시간');
  eq(d.jointMin, 0, '전일 연가 → 공동근무 0분');
  eq(d.lostMin, 1440, '당직 전일 연가 → 1440분 차감');
  eq(d.leaveDays, 2, '당직 전일 연가는 2일');
  eq(d.creditMin, 960, '당직 전일 연가 환산시간 MIN(1440, 960) = 960분');
  eq(d.useDays, 2, '연차 사용 2일');
  eq(d.workedMin, 0, '당직 전일 연가 → 실근무 0분');

  // 주간 전일 연가 → 1일, 480분 환산
  d = C.computeDay('2027-01-07', ctxOf('office', 1, { '2027-01-07': { attendance: [{ type: '연가', scope: '전일' }] } }));
  eq(d.leaveDays, 1, '주간 전일 연가는 1일');
  eq(d.creditMin, 480, '주간 전일 연가 환산시간 MIN(540, 480) = 480분');
  eq(d.workedMin, 0, '주간 전일 연가 → 실근무 0분');
  // 야간 전일 연가 → 1일, 480분 환산
  d = C.computeDay('2027-01-08', ctxOf('office', 1, { '2027-01-08': { attendance: [{ type: '특별휴가', scope: '전일' }] } }));
  eq(d.leaveDays, 1, '야간 전일 특별휴가는 1일');
  eq(d.creditMin, 480, '야간 전일 특별휴가 환산시간 MIN(900, 480) = 480분');
  eq(d.useDays, 0, '연가가 아닌 특별휴가는 연차 사용 0일');
  // 시간 단위 연가(4시간) → 환산 240분, 연차 0.5일
  d = C.computeDay('2027-01-07', ctxOf('office', 1, { '2027-01-07': { attendance: [{ type: '연가', scope: '시간', start: '14:00', end: '18:00' }] } }));
  eq(d.creditMin, 240, '시간 단위 연가 4시간 → 환산 240분');
  eq(d.useDays, 0.5, '시간 단위 연가 4시간 → 연차 0.5일');
  eq(d.lostMin, 240, '시간 단위 연가 240분 차감');
  eq(d.partialCreditMin, 240, '시간 단위 연가는 환산분으로 공제');
  eq(d.jointMin, 30, '14:00~18:00 연가는 정시 출근이므로 공동근무 인정');

  // 월 단위 검증: 2027년 1월 3팀 — 01-02(토) 3조 당직 포함, 01-09(토) 외출 시 휴일 1일 + 초과근무 23시간
  const base = C.computeMonth(2027, 1, ctxOf('office', 3, {}));
  eq(base.basicWorkDays, 20, '3팀 1월 기본근무일수 20일');
  eq(base.holidayWorkDays, 3, '3팀 1월 기본 휴일근무 3일(01-02 당직, 01-09·01-17 주간)');
  eq(base.dutyShiftDays, 1, '3팀 1월 당직 1일(01-02 3조 당비비 당직)');
  eq(base.nightDays, 8, '3팀 1월 야간 인정 8일(야간 7 + 01-02 당직 1)');
  eq(base.nightHours, 64, '3팀 1월 야간 인정 64시간');
  eq(base.baseWorkMin, 11520, '3팀 1월 기본근무 1440 + 7×540 + 7×900 = 11520분');
  eq(base.jointMin, 450, '3팀 1월 공동근무 15일 × 30분 = 450분');
  eq(base.totalWorkedMin, 11970, '3팀 1월 총 실근무 11520 + 450 = 11970분');
  eq(base.totalDeductMin, 11040, '3팀 1월 총 공제 (20 + 3) × 480 = 11040분');
  eq(base.overtimeMin, 930, '3팀 1월 초과근무 11970 − 11040 = 930분');
  eq(base.overtimeHours, 15, '3팀 1월 초과근무 15시간');
  eq(base.pay.overtime, 188760, '3팀 1월 초과수당 15 × 12,584 = 188,760원');
  eq(base.pay.night, 268480, '3팀 1월 야간수당 64 × 4,195 = 268,480원');
  eq(base.pay.holiday, 303450, '3팀 1월 휴일수당 3 × 101,153 = 303,459 → 303,450원');
  eq(base.pay.total, 760690, '3팀 1월 전체 수당 760,690원');

  const withOut = C.computeMonth(2027, 1, ctxOf('office', 3, { '2027-01-09': { attendance: [{ type: '외출', scope: '시간', start: '14:00', end: '14:30' }] } }));
  eq(withOut.holidayWorkDays, 2, '01-09 30분 외출 → 휴일근무 3일 → 2일');
  eq(withOut.lostMin, 30, '월 복무 차감 30분');
  eq(withOut.partialCreditMin, 30, '월 환산분 공제 30분');
  eq(withOut.totalDeductMin, (withOut.basicWorkDays + 2) * 480 - 30, '총 공제 = (기본 20 + 휴일 2) × 480 − 30 = 10530');
  eq(withOut.totalWorkedMin, 11940, '총 실근무 11970 − 30 = 11940분');
  eq(withOut.overtimeMin, 1410, '초과근무 = 11940 − 10530 = 1410분');
  eq(withOut.overtimeHours, 23, '휴일 1일이 빠지며 초과근무 23시간으로 전환');
  eq(withOut.nightHours, 64, '14:00~14:30 외출은 야간 시간대 밖 → 야간 64시간 유지');
}

/* ================================================================== *
 * 4. 야간수당 규칙 (22:00~06:00)
 * ================================================================== */
section('4. 야간수당 — 야간·당직 중 22:00~06:00 무결근 → 8시간');
{
  let d = C.computeDay('2027-01-08', ctxOf('office', 1, {}));
  eq(d.nightHours, 8, '야간 무결근 → 8시간');
  d = C.computeDay('2027-01-08', ctxOf('office', 1, { '2027-01-08': { attendance: [{ type: '외출', scope: '시간', start: '22:00', end: '22:30' }] } }));
  eq(d.nightHours, 0, '22:00~22:30 외출 → 야간 0시간');
  d = C.computeDay('2027-01-08', ctxOf('office', 1, { '2027-01-08': { attendance: [{ type: '외출', scope: '시간', start: '21:00', end: '22:00' }] } }));
  eq(d.nightHours, 8, '21:00~22:00 외출은 야간 시간대 밖 → 야간 8시간 유지');
  d = C.computeDay('2027-01-08', ctxOf('office', 1, { '2027-01-08': { attendance: [{ type: '조퇴', scope: '시간', start: '05:00', end: '06:00' }] } }));
  eq(d.nightHours, 0, '익일 05:00~06:00 조퇴(09:00 이전 시각은 익일) → 야간 0시간');
  d = C.computeDay('2027-01-08', ctxOf('office', 1, { '2027-01-08': { attendance: [{ type: '지각', scope: '시간', start: '18:00', end: '18:30' }] } }));
  eq(d.nightHours, 8, '18:00 지각은 22:00~06:00 밖 → 야간 8시간 유지');
  d = C.computeDay('2027-01-09', ctxOf('office', 3, {}));
  eq(d.nightHours, 0, '주간 근무는 야간수당 없음');
  d = C.computeDay('2027-01-03', ctxOf('office', 1, {}));
  eq(d.nightHours, 8, '당직 무결근 → 야간 8시간');
  d = C.computeDay('2027-01-03', ctxOf('office', 1, { '2027-01-03': { attendance: [{ type: '기타', scope: '시간', start: '23:00', end: '23:10' }] } }));
  eq(d.nightHours, 0, '당직 중 23:00~23:10 결근 → 야간 0시간');
}

/* ================================================================== *
 * 5. 월간 요약 & 3대 수당 (2027년 1월 1팀 손계산 검증)
 * ================================================================== */
section('5. 월간 요약·수당 — 2027년 1월 상황실 1팀(소방교, 결근 없음)');
{
  const res = C.computeMonth(2027, 1, ctxOf('office', 1, {}));
  eq(res.basicWorkDays, 20, '기본근무일수 20일(1월 평일 21일 − 신정 1일)');
  eq(res.dayShiftDays, 7, '주간 7일(01-07,11,15,19,23,27,31)');
  eq(res.nightShiftDays, 6, '야간 6일(01-08,12,16,20,24,28)');
  eq(res.dutyShiftDays, 1, '당직 1일(01-03 전환기 3조 당비비 당직)');
  eq(res.holidayWorkDays, 3, '휴일근무 3일(01-03 당직, 01-23·01-31 주간)');
  eq(res.nightDays, 7, '야간 인정 7일(야간 6 + 당직 1)');
  eq(res.nightHours, 56, '야간 인정시간 56시간');
  eq(res.baseWorkMin, 10620, '기본근무시간 1440 + 7×540 + 6×900 = 10620분');
  eq(res.jointMin, 420, '공동근무 14일 × 30분 = 420분');
  eq(res.lostMin, 0, '복무 차감 0');
  eq(res.extraMin, 0, '대기·추가근무 0');
  eq(res.totalWorkedMin, 11040, '총 실근무시간 10620 + 420 = 11040분');
  eq(res.totalDeductMin, 11040, '총 공제(기준)시간 (20 + 3 − 0) × 480 = 11040분');
  eq(res.overtimeMin, 0, '초과근무 0분');
  eq(res.overtimeHours, 0, '초과근무 0시간');
  eq(res.pay.overtime, 0, '초과근무수당 0원');
  eq(res.pay.night, 234920, '야간수당 56h × 4,195 = 234,920원');
  eq(res.pay.holiday, 303450, '휴일수당 3일 × 101,153 = 303,459 → 10원 미만 절사 303,450원');
  eq(res.pay.total, 538370, '전체 수당 538,370원');
  eq(res.rateYear, 2027, '적용 연도 2027');
}

/* ================================================================== *
 * 6. 10원 미만 절사
 * ================================================================== */
section('6. 10원 미만 절사(ROUNDDOWN -1)');
eq(C.floor10(16959), 16950, '16,959 → 16,950');
eq(C.floor10(16960), 16960, '16,960 → 16,960');
eq(C.floor10(12345), 12340, '12,345 → 12,340');
eq(C.floor10(0), 0, '0 → 0');
{
  // 각 수당을 따로 절사한 뒤 합산하는지 확인(임의 단가)
  const rates = { '2027': { '소방교': { overtime: 11111, night: 1111, holiday: 11111 } } };
  const res = C.computeMonth(2027, 1, ctxOf('office', 3, { '2027-01-09': { attendance: [{ type: '외출', scope: '시간', start: '14:00', end: '14:30' }] } }, { rates, rateYear: 2027 }));
  eq(res.overtimeHours, 23, '초과근무 23시간');
  eq(res.nightDays, 8, '야간 인정 8일');
  eq(res.holidayWorkDays, 2, '휴일 2일');
  eq(res.pay.overtime, 255550, '23 × 11,111 = 255,553 → 255,550');
  eq(res.pay.night, 71100, '64 × 1,111 = 71,104 → 71,100');
  eq(res.pay.holiday, 22220, '2 × 11,111 = 22,222 → 22,220');
  eq(res.pay.total, 348870, '합계 = 절사된 세 수당의 합 348,870');
  // 단가표에 없는 계급/연도 → 0원, 연도 보정
  eq(C.getRate(rates, 2027, '소방령').overtime, 0, '단가 없는 계급은 0원');
  eq(C.rateYearFor(C.DEFAULT_RATES, 2027), 2027, '2027 단가 존재');
  eq(C.rateYearFor(C.DEFAULT_RATES, 2028), 2027, '2028년은 2027년 단가로 보정');
  eq(C.getRate(C.DEFAULT_RATES, 2026, '소방령').holiday, 136331, '2026 소방령 휴일단가');
  eq(C.getRate(C.DEFAULT_RATES, 2027, '소방사').night, 3725, '2027 소방사 야간단가(잠정 동일)');
}

/* ================================================================== *
 * 7. 내근 모드
 * ================================================================== */
section('7. 내근(desk) 모드 — 09시 이전·18시 이후, 10 + MIN(45, FLOOR(초과분/60))');
{
  let o = C.deskOvertime({ in: '08:00', out: '19:00', deductMin: 0 });
  eq(o.early, 60, '08:00 출근 → 조기 60분');
  eq(o.late, 60, '19:00 퇴근 → 잔업 60분');
  eq(o.total, 120, '초과근무 120분');
  o = C.deskOvertime({ in: '09:00', out: '18:00', deductMin: 0 });
  eq(o.total, 0, '09:00~18:00 → 초과 0분');
  o = C.deskOvertime({ in: '08:30', out: '20:00', deductMin: 30 });
  eq(o.early, 30, '08:30 → 조기 30분');
  eq(o.late, 120, '20:00 → 잔업 120분');
  eq(o.total, 120, '150 − 공제 30 = 120분');
  o = C.deskOvertime({ in: '10:00', out: '17:00', deductMin: 0 });
  eq(o.total, 0, '10:00~17:00(지각·조퇴) → 초과 0분');
  o = C.deskOvertime({ in: '07:00', out: '09:00', deductMin: 0 });
  eq(o.early, 120, '07:00~09:00 → 조기 120분');
  eq(o.late, 0, '18시 이후 없음');
  eq(o.total, 120, '초과 120분');
  o = C.deskOvertime({ in: '19:00', out: '08:00', deductMin: 0 });
  eq(o.valid, false, '퇴근이 출근보다 빠르면 잘못된 입력');
  o = C.deskOvertime({ in: '08:00', out: '19:00', deductMin: 500 });
  eq(o.total, 0, '공제분이 초과시간보다 크면 0분(음수 불가)');

  eq(C.deskPaidHours(0), 10, '초과 0분 → 10시간');
  eq(C.deskPaidHours(59), 10, '59분 → 10시간(1시간 미만 절사)');
  eq(C.deskPaidHours(60), 11, '60분 → 11시간');
  eq(C.deskPaidHours(1200), 30, '1200분(20h) → 10 + 20 = 30시간');
  eq(C.deskPaidHours(2700), 55, '2700분(45h) → 10 + 45 = 55시간');
  eq(C.deskPaidHours(3000), 55, '3000분(50h) → 상한 45시간 → 55시간');
  eq(C.deskPaidHours(2999), 55, '2999분 → FLOOR 49 → 상한 45 → 55시간');

  // 한 달 10일 × 120분 → 1200분 → 지급시간 30시간 × 소방교 시간외 단가
  const data = {};
  ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08',
   '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15'].forEach(d => {
    data[d] = { desk: { in: '08:00', out: '19:00', deductMin: 0 } };
  });
  const res = C.computeMonth(2027, 1, ctxOf('desk', null, data));
  eq(res.desk.workDays, 10, '내근 근무일 10일');
  eq(res.desk.totalOvertimeMin, 1200, '내근 월 초과근무 1200분');
  eq(res.desk.paidHours, 30, '지급시간 30시간');
  eq(res.desk.hourlyRate, 12584, '시간당 단가 12,584원(소방교)');
  eq(res.desk.estimatedPay, 377520, '예상 지급액 30 × 12,584 = 377,520원');
  eq(res.pay.total, 377520, '내근 pay.total = 예상 지급액');

  // 내근 표기 — 주말·공휴일이 아닌 평일은 '주간', 주말·공휴일은 '휴무' (계산 수치는 그대로)
  let dd = C.computeDay('2027-01-04', ctxOf('desk', null, {}));   // 월요일
  eq(dd.shift, '주', '내근 평일 → shift 주');
  eq(dd.label, '주간', '내근 평일 → label 주간');
  dd = C.computeDay('2027-01-02', ctxOf('desk', null, {}));       // 토요일
  eq(dd.shift, '휴', '내근 토요일 → shift 휴');
  eq(dd.label, '휴무', '내근 토요일 → label 휴무');
  eq(dd.desk, null, '내근 주말 기록 없음 → desk null');
  dd = C.computeDay('2027-01-03', ctxOf('desk', null, {}));       // 일요일
  eq(dd.shift, '휴', '내근 일요일 → shift 휴');
  eq(dd.label, '휴무', '내근 일요일 → label 휴무');
  dd = C.computeDay('2027-01-01', ctxOf('desk', null, {}));       // 신정(평일 공휴일)
  eq(dd.isHoliday, true, '2027-01-01은 공휴일');
  eq(dd.shift, '휴', '내근 공휴일 → shift 휴');
  eq(dd.label, '휴무', '내근 공휴일 → label 휴무');
  eq(dd.holidayLabel, '신정', '내근 공휴일 이름은 그대로 유지');
  // 주말·공휴일에 출퇴근을 기록해도 초과근무 계산은 기존과 같음
  const deskHolidayData = { '2027-01-02': { desk: { in: '08:00', out: '19:00', deductMin: 0 } } };
  dd = C.computeDay('2027-01-02', ctxOf('desk', null, deskHolidayData));
  eq(dd.shift, '휴', '내근 주말(기록 있음) → shift 휴');
  eq(dd.label, '휴무', '내근 주말(기록 있음) → label 휴무');
  eq(dd.desk.total, 120, '내근 주말 기록 초과근무 120분 그대로');
  eq(dd.extraMin, 120, '내근 주말 extraMin 그대로');
  // 월간 내근 요약의 주간·야간 일수는 기존처럼 0
  eq(res.dayShiftDays, 0, '내근 월간 요약 dayShiftDays 0 유지');
  eq(res.nightShiftDays, 0, '내근 월간 요약 nightShiftDays 0 유지');
  eq(res.dutyShiftDays, 0, '내근 월간 요약 dutyShiftDays 0 유지');
  eq(res.days[0].label, '휴무', '내근 월간 1일(신정) label 휴무');
  eq(res.days[3].label, '주간', '내근 월간 1월 4일 label 주간');
  eq(C.getShift('2027-01-04', 'desk', 1), '미', 'getShift(desk)는 기존처럼 미');
}

/* ================================================================== *
 * 8. 반복 일정 펼치기 (매주 / 매월)
 * ================================================================== */
section('8. 반복 일정 — 매주·매월 펼치기');
{
  const weekly = { id: 'w1', date: '2027-01-07', title: '주간 회의', allDay: false, start: '10:00', end: '11:00', repeat: 'weekly', repeatUntil: '2027-01-31' };
  let occ = C.expandEvents([weekly], '2027-01-01', '2027-01-31');
  deepEq(occ.map(o => o.date), ['2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28'], '매주 반복: 4회');
  eq(occ[0].sourceDate, '2027-01-07', '발생 항목은 원본 날짜를 가짐');
  occ = C.expandEvents([weekly], '2027-01-01', '2027-01-21');
  deepEq(occ.map(o => o.date), ['2027-01-07', '2027-01-14', '2027-01-21'], '조회 범위가 끝나면 거기까지만');
  occ = C.expandEvents([Object.assign({}, weekly, { repeatUntil: '' })], '2027-02-01', '2027-02-28');
  deepEq(occ.map(o => o.date), ['2027-02-04', '2027-02-11', '2027-02-18', '2027-02-25'], '종료일 없는 매주 반복은 계속 이어짐');
  occ = C.expandEvents([Object.assign({}, weekly, { repeatUntil: '' })], '2026-12-01', '2026-12-31');
  eq(occ.length, 0, '시작일 전에는 발생하지 않음');

  const monthly = { id: 'm1', date: '2027-01-31', title: '월말 정산', allDay: true, repeat: 'monthly', repeatUntil: '' };
  occ = C.expandEvents([monthly], '2027-01-01', '2027-04-30');
  deepEq(occ.map(o => o.date), ['2027-01-31', '2027-03-31'], '매월 31일 반복: 2월(31일 없음)은 건너뛰고 1·3월');
  const monthly15 = { id: 'm2', date: '2027-01-15', title: '월급날', allDay: true, repeat: 'monthly', repeatUntil: '2027-02-28' };
  occ = C.expandEvents([monthly15], '2027-01-01', '2027-12-31');
  deepEq(occ.map(o => o.date), ['2027-01-15', '2027-02-15'], '매월 반복 + 종료일(2027-02-28)');

  const once = { id: 'o1', date: '2027-01-20', title: '병원', allDay: false, start: '15:00', end: '16:00', repeat: 'none' };
  occ = C.expandEvents([once, weekly], '2027-01-01', '2027-01-31');
  eq(occ.filter(o => o.id === 'o1').length, 1, '반복 없는 일정은 1회');
  eq(occ[0].id, 'w1', '같은 날은 시간순 정렬(10:00 일정이 15:00보다 먼저)');

  eq(C.eventOverlapsShift({ allDay: false, start: '10:00', end: '11:00' }, '주'), true, '10:00~11:00 일정은 주간 근무(09~18)와 겹침');
  eq(C.eventOverlapsShift({ allDay: false, start: '19:00', end: '20:00' }, '주'), false, '19:00~20:00 일정은 주간 근무와 안 겹침');
  eq(C.eventOverlapsShift({ allDay: false, start: '19:00', end: '20:00' }, '야'), true, '19:00~20:00 일정은 야간 근무(18~09)와 겹침');
  eq(C.eventOverlapsShift({ allDay: true, start: '', end: '' }, '주'), false, '종일 일정은 근무 시간 겹침 표시 안 함');
}

/* ================================================================== *
 * 9. 연차(연가) 잔여일수
 * ================================================================== */
section('9. 연차 잔여일수 — 부여 / 사용 / 잔여');
{
  const data = {
    '2027-01-07': { attendance: [{ type: '연가', scope: '전일' }] },                          // 주간 전일 = 1일
    '2027-01-11': { attendance: [{ type: '연가', scope: '반일', half: '오전' }] },             // 주간 반일 = 0.5일
    '2027-01-15': { attendance: [{ type: '연가', scope: '시간', start: '14:00', end: '18:00' }] }, // 4시간 = 0.5일
    '2027-01-19': { attendance: [{ type: '특별휴가', scope: '전일' }] },                       // 연가 아님
    '2027-01-20': { attendance: [{ type: '연가', scope: '전일' }] }                            // 01-20 야간 전일 = 1일
  };
  const s = C.annualLeaveSummary(2027, { mode: 'office', team: 1, data, annualGrant: 21 });
  eq(s.grant, 21, '부여 21일');
  eq(s.used, 3, '사용 3일(1 + 0.5 + 0.5 + 1)');
  eq(s.remaining, 18, '잔여 18일');
  const s2 = C.annualLeaveSummary(2027, { mode: 'office', team: 1, data: {}, annualGrant: 21 });
  eq(s2.used, 0, '기록 없으면 사용 0일');
  eq(s2.remaining, 21, '기록 없으면 잔여 21일');
}

/* ================================================================== *
 * 10. 공휴일 (2026·2027 내장 + 추가 공휴일)
 * ================================================================== */
section('10. 공휴일 내장(2026·2027)과 추가 공휴일');
eq(HOL['2026-01-01'], '신정', '2026 신정');
eq(HOL['2026-06-03'], '지방선거일', '2026 지방선거일');
eq(HOL['2026-05-01'], '노동절', '2026 노동절');
eq(HOL['2026-05-25'], '부처님오신날 대체공휴일', '2026 부처님오신날 대체공휴일');
eq(HOL['2026-07-17'], '제헌절', '2026 제헌절');
eq(HOL['2026-09-25'], '추석', '2026 추석');
eq(HOL['2026-10-05'], '개천절 대체공휴일', '2026 개천절 대체공휴일');
eq(HOL['2027-02-07'], '설날', '2027 설날');
eq(HOL['2027-02-09'], '설 대체공휴일', '2027 설 대체공휴일');
eq(HOL['2027-05-03'], '노동절 대체공휴일', '2027 노동절 대체공휴일');
eq(HOL['2027-07-19'], '제헌절 대체공휴일', '2027 제헌절 대체공휴일');
eq(HOL['2027-08-16'], '광복절 대체공휴일', '2027 광복절 대체공휴일');
eq(HOL['2027-09-15'], '추석', '2027 추석');
eq(HOL['2027-10-11'], '한글날 대체공휴일', '2027 한글날 대체공휴일');
eq(HOL['2027-12-27'], '성탄절 대체공휴일', '2027 성탄절 대체공휴일');

eq(C.countBasicWorkDays(2026, 11, {}), 21, '2026년 11월 기본근무일수 21일(엑셀 NETWORKDAYS와 일치)');
deepEq([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => C.countBasicWorkDays(2026, m, {})),
  [21, 17, 21, 22, 18, 21, 22, 20, 20, 20, 21, 22],
  '2026년 월별 기본근무일수(노동절·지방선거일·제헌절 포함 기준)');
eq(C.countBasicWorkDays(2027, 1, {}), 20, '2027년 1월 기본근무일수 20일');
eq(C.countBasicWorkDays(2027, 1, { '2027-01-05': '임시휴일' }), 19, '추가 공휴일 01-05 → 19일');
eq(C.mergeHolidays({ '2027-01-05': '임시휴일' })['2027-01-05'], '임시휴일', '추가 공휴일 병합');
// 추가 공휴일이 휴일근무 판정에도 반영
{
  const c = ctxOf('office', 3, {}, { holidays: C.mergeHolidays({ '2027-01-05': '임시휴일' }) });
  const d = C.computeDay('2027-01-05', c);   // 3팀 주간
  eq(d.isHoliday, true, '추가 공휴일은 휴일로 판정');
  eq(d.holidayWork, 1, '추가 공휴일 주간 근무 → 휴일근무 1일');
}

/* ================================================================== *
 * 11. 내보내기 (CSV / XLSX)
 * ================================================================== */
section('11. CSV·XLSX 내보내기 — 3개 양식, 개인정보(성명·주민번호) 빈칸');
function containsBytes(hay, needle) {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}
function containsText(bytes, str) { return containsBytes(bytes, C.utf8Bytes(str)); }
{
  const sampleState = {
    settings: { mode: 'office', team: 1, rank: '소방교', rateYear: 2027, rates: C.DEFAULT_RATES, extraHolidays: {}, jointMinutes: 30 },
    data: {
      '2027-01-07': { attendance: [{ id: 'a1', type: '연가', scope: '전일', reason: '개인 사정' }] },
      '2027-01-08': { attendance: [{ id: 'a2', type: '외출', scope: '시간', start: '22:00', end: '22:30', reason: '' }] },
      '2027-01-09': { extra: [{ id: 'e1', mode: 'time', start: '10:00', end: '12:00', memo: '훈련' }] }
    },
    events: []
  };
  const sheets = C.buildExportSheets(sampleState, 2027, 1);
  deepEq(sheets.map(s => s.name), ['1. 근무상황', '3. 비번일 시간외근무', '5. 시스템 업로드'], '시트 3종 이름');
  deepEq(sheets[0].rows[0], ['연번', '계급', '성명', '일자', '구분', '휴가일수', '근무구분', '실제시간(m)', '환산시간(m)'], '1. 근무상황 헤더');
  deepEq(sheets[1].rows[0], ['연번', '계급', '성명', '근무일자', '시작시간', '종료시간', '수당시간(m)', '근무내역', '비고'], '3. 비번일 시간외근무 헤더');
  deepEq(sheets[2].rows[0], ['연번', '성명', '주민번호', '출근미달일수', '시간외수당(실적시간)', '휴일근무수당(일수)', '야간근무수당(시간)'], '5. 시스템 업로드 헤더(주민번호 열 포함)');

  deepEq(sheets[0].rows[1], [1, '소방교', '', '2027-01-07', '연가', 1, '전일', 540, 480], '1. 근무상황 — 주간 전일 연가 행');
  deepEq(sheets[0].rows[2], [2, '소방교', '', '2027-01-08', '외출', '', '시간', 30, 30], '1. 근무상황 — 야간 외출 행');
  eq(sheets[0].rows.length, 3, '1. 근무상황 데이터 2행');
  deepEq(sheets[1].rows[1], [1, '소방교', '', '2027-01-09', '10:00', '12:00', 120, '훈련', ''], '3. 비번일 시간외근무 행(비번일 01-09)');
  eq(sheets[1].rows.length, 2, '3. 비번일 데이터 1행');
  deepEq(sheets[2].rows[1], [1, '', '', 0, 0, 3, 48], '5. 시스템 업로드 행 — 실적 0h, 휴일 3일, 야간 48h(외출로 01-08 야간 제외)');

  // 개인정보(성명·주민번호)가 항상 빈칸인지
  const s1 = sheets[0].rows.slice(1).every(r => r[2] === '');
  const s3 = sheets[1].rows.slice(1).every(r => r[2] === '');
  const s5 = sheets[2].rows.slice(1).every(r => r[1] === '' && r[2] === '');
  ok(s1 && s3 && s5, '모든 내보내기 행에서 성명·주민번호가 빈칸');

  // CSV
  const csv = C.toCSV(sheets[0].rows);
  const csvLines = csv.split('\r\n');
  eq(csvLines[0], '연번,계급,성명,일자,구분,휴가일수,근무구분,실제시간(m),환산시간(m)', 'CSV 헤더 줄');
  eq(csvLines[1], '1,소방교,,2027-01-07,연가,1,전일,540,480', 'CSV 데이터 줄(성명 빈칸)');
  eq(C.csvEscape('=1+1'), "'=1+1", 'CSV 수식 주입 방지');
  eq(C.csvEscape('a,b'), '"a,b"', 'CSV 쉼표 이스케이프');

  // XLSX
  const bytes = C.buildXlsx(sheets);
  ok(bytes.length > 800, 'XLSX 바이트 생성(' + bytes.length + ' bytes)');
  eq(bytes[0], 0x50, 'XLSX ZIP 시그니처 PK(1)');
  eq(bytes[1], 0x4B, 'XLSX ZIP 시그니처 PK(2)');
  ok(containsText(bytes, '1. 근무상황'), 'XLSX에 시트 이름 "1. 근무상황" 포함');
  ok(containsText(bytes, '3. 비번일 시간외근무'), 'XLSX에 시트 이름 "3. 비번일 시간외근무" 포함');
  ok(containsText(bytes, '5. 시스템 업로드'), 'XLSX에 시트 이름 "5. 시스템 업로드" 포함');
  ok(containsText(bytes, '주민번호'), 'XLSX에 주민번호 헤더 포함');
  ok(containsText(bytes, '2027-01-07'), 'XLSX에 일자 데이터 포함');
  ok(containsText(bytes, '연가'), 'XLSX에 복무 데이터 포함');
  ok(containsText(bytes, '[Content_Types].xml'), 'XLSX 패키지에 [Content_Types].xml 포함');
  ok(containsText(bytes, 'xl/worksheets/sheet3.xml'), 'XLSX 패키지에 sheet3.xml 포함');
  // ZIP 끝 레코드(EOCD) 확인
  ok(bytes[bytes.length - 22] === 0x50 && bytes[bytes.length - 21] === 0x4B && bytes[bytes.length - 20] === 0x05 && bytes[bytes.length - 19] === 0x06, 'ZIP EOCD 레코드 존재');
}

/* ================================================================== *
 * 12. 근무표 순환 기준 설정 (센터 3조 · 상황실 4조)
 * ================================================================== */
section('12. 근무표 순환 기준 설정 — 기본값 동일 · 사용자 지정 · 잘못된 값 보정');
{
  const S = (cs, os) => ({ centerSchedule: cs, officeSchedule: os });
  const defs = S(C.DEFAULT_CENTER_SCHEDULE, C.DEFAULT_OFFICE_SCHEDULE);

  // 기본값 상수와 생략 시 동작 동일
  deepEq(C.DEFAULT_CENTER_SCHEDULE, { anchorDate: '2027-01-01', order: [2, 3, 1] }, '기본 센터 순환 기준');
  deepEq(C.DEFAULT_OFFICE_SCHEDULE, { anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: 'jybh' }, '기본 4조 순환 기준(주야비휴)');
  eq(C.centerDutyTeam('2027-01-01'), 2, 'centerDutyTeam 기본 01-01 = 2팀');
  eq(C.centerDutyTeam('2027-01-03'), 1, 'centerDutyTeam 기본 01-03 = 1팀');
  eq(C.centerDutyTeam('2027-01-05', C.DEFAULT_CENTER_SCHEDULE), 3, 'centerDutyTeam 기본값 명시 01-05 = 3팀');
  [['2027-01-03', 1], ['2027-01-05', 1], ['2027-01-07', 1], ['2027-01-08', 1], ['2027-01-09', 3]].forEach(function (p) {
    eq(C.getShift(p[0], 'office', p[1], defs), C.getShift(p[0], 'office', p[1]), '기본 기준 명시 = 생략 office (' + p[0] + ' ' + p[1] + '팀)');
    eq(C.getShift(p[0], 'center', p[1], defs), C.getShift(p[0], 'center', p[1]), '기본 기준 명시 = 생략 center (' + p[0] + ' ' + p[1] + '팀)');
  });
  eq(C.getShift('2027-01-07', 'office', 1, null), '주', 'schedules null → 기본 기준');
  eq(C.getShift('2027-01-07', 'office', 1, {}), '주', 'schedules {} → 기본 기준');
  eq(C.getShift('2027-01-07', 'office', 1, { centerSchedule: null, officeSchedule: null }), '주', 'schedules 안 값이 null → 기본 기준');
  eq(C.getCounterpart('2027-01-05', 'center', defs).text, '4조 주3 / 야2', 'getCounterpart 기본값 명시 = 생략');
  eq(C.getCounterpart('2027-01-05', 'center', null).text, '4조 주3 / 야2', 'getCounterpart schedules 생략');

  // 사용자 지정 센터 — order [1,2,3]
  const c123 = { anchorDate: '2027-01-01', order: [1, 2, 3] };
  deepEq(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05'].map(d => C.centerDutyTeam(d, c123)),
    [1, 2, 3, 1, 2], '센터 [1,2,3] 01-01~05 = 1·2·3·1·2');
  eq(C.getShift('2027-01-01', 'center', 1, S(c123)), '당', '센터 [1,2,3] 01-01 1팀 당직');
  eq(C.getShift('2027-01-02', 'center', 2, S(c123)), '당', '센터 [1,2,3] 01-02 2팀 당직');
  eq(C.getShift('2027-01-02', 'center', 1, S(c123)), '비', '센터 [1,2,3] 01-02 1팀 비번');
  eq(C.getShift('2027-01-03', 'office', 3, S(c123)), '당', '상황실 전환 전에는 센터 기준을 따라 01-03 3팀 당직');
  eq(C.getShift('2027-01-03', 'office', 4, S(c123)), '미', '전환 전 4팀은 편성 전');

  // 사용자 지정 센터 — order [1,3,2]
  const c132 = { anchorDate: '2027-01-01', order: [1, 3, 2] };
  deepEq(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'].map(d => C.centerDutyTeam(d, c132)),
    [1, 3, 2, 1], '센터 [1,3,2] 01-01~04 = 1·3·2·1');

  // 과거 날짜(기준일 이전)도 음수 나머지 처리
  eq(C.centerDutyTeam('2026-12-31', c123), 3, '기준일 전날 2026-12-31 = 3팀');
  eq(C.centerDutyTeam('2026-12-30', c123), 2, '기준일 이튿날 전 = 2팀');
  eq(C.centerDutyTeam('2026-12-29', c123), 1, '기준일 사흘 전 = 1팀');

  // 기준일이 다를 때
  const cFeb = { anchorDate: '2027-02-01', order: [3, 1, 2] };
  eq(C.centerDutyTeam('2027-02-01', cFeb), 3, '센터 2/1 기준 3팀');
  eq(C.centerDutyTeam('2027-02-02', cFeb), 1, '센터 2/2 1팀');
  eq(C.centerDutyTeam('2027-02-03', cFeb), 2, '센터 2/3 2팀');
  eq(C.centerDutyTeam('2027-01-31', cFeb), 2, '센터 기준일 전날은 역순으로 2팀');
  eq(C.getCounterpart('2027-02-01', 'office', S(cFeb)).text, '3조 당직 3팀', '사용자 지정 3조 [3,1,2] 2/1 → 3조 당직 3팀');

  // 상황실 전환일 전에는 센터 기준(사용자 지정 포함)을 따름
  const oJan10 = { anchorDate: '2027-01-10', offsets: [0, 1, 2, 3] };
  eq(C.getShift('2027-01-09', 'office', 3, S(c123, oJan10)), '당', '상황실 전환일 전(01-09)에는 사용자 지정 센터 기준([1,2,3], idx 2) → 3팀 당직');
  eq(C.getShift('2027-01-09', 'office', 1, S(c123, oJan10)), '비', '상황실 전환일 전 사용자 지정 센터 기준 → 1팀 비번(기본 기준의 당직과 다름)');
  eq(C.getShift('2027-01-09', 'office', 1, S(null, oJan10)), '당', '기본 센터 기준에서도 01-09 1팀 당직');
  eq(C.getShift('2027-01-09', 'office', 2, S(null, oJan10)), '비', '01-09 2팀 비번(기본 센터)');
  eq(C.getShift('2027-01-04', 'office', 4, S(null, oJan10)), '미', '전환일 전 4팀 편성 전');
  eq(C.getShift('2027-01-04', 'office', 4, S(c123, oJan10)), '미', '전환일 전 4팀은 센터 기준이 바뀌어도 편성 전');

  // 사용자 지정 상황실 — anchor 2027-01-10, offsets [0,1,2,3]: 1팀 주·2팀 야·3팀 비·4팀 휴
  deepEq(['2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14'].map(d => C.getShift(d, 'office', 1, S(null, oJan10))),
    ['주', '야', '비', '휴', '주'], '상황실 [0,1,2,3] 01-10~14 1팀: 주·야·비·휴·주');
  eq(C.getShift('2027-01-10', 'office', 2, S(null, oJan10)), '야', '상황실 [0,1,2,3] 01-10 2팀 야간');
  eq(C.getShift('2027-01-10', 'office', 3, S(null, oJan10)), '비', '상황실 [0,1,2,3] 01-10 3팀 비번');
  eq(C.getShift('2027-01-10', 'office', 4, S(null, oJan10)), '휴', '상황실 [0,1,2,3] 01-10 4팀 휴무');
  eq(C.getShift('2027-01-11', 'office', 4, S(null, oJan10)), '주', '상황실 [0,1,2,3] 01-11 4팀 주간');

  // 다른 배열 [3,2,1,0]
  const oRev = { anchorDate: '2027-01-10', offsets: [3, 2, 1, 0] };
  deepEq([1, 2, 3, 4].map(t => C.getShift('2027-01-10', 'office', t, S(null, oRev))),
    ['휴', '비', '야', '주'], '상황실 [3,2,1,0] 01-10 = 1팀 휴·2팀 비·3팀 야·4팀 주');

  // getCounterpart — 사용자 지정 기준 반영
  eq(C.getCounterpart('2027-01-09', 'center', S(null, oJan10)).text, '', '전환일 전 3조 보기에는 4조 주야 없음');
  eq(C.getCounterpart('2027-01-10', 'center', S(null, oJan10)).text, '4조 주1 / 야2', '사용자 지정 4조 → 3조 보기 주1·야2');
  eq(C.getCounterpart('2027-01-10', 'center', S(null, oRev)).text, '4조 주4 / 야3', '4조 [3,2,1,0] → 3조 보기 주4·야3');
  deepEq(C.getCounterpart('2027-01-10', 'center', S(null, oJan10)).day, [1], 'getCounterpart day 배열에 사용자 지정 기준 반영');

  // 잘못된 값 → 기본값으로 보정
  eq(C.centerDutyTeam('2027-01-01', { anchorDate: '2027-01-01', order: [1, 1, 2] }), 2, '중복 order → 기본 순서로 보정');
  eq(C.centerDutyTeam('2027-01-01', { anchorDate: '2027-01-01', order: [0, 1, 2] }), 2, '범위 밖 order → 기본 순서로 보정');
  eq(C.centerDutyTeam('2027-01-01', { anchorDate: '2027-01-01', order: [1, 2] }), 2, '길이 2 order → 기본 순서로 보정');
  eq(C.centerDutyTeam('2027-01-01', { anchorDate: '2027-01-01', order: 'abc' }), 2, '문자열 order → 기본 순서로 보정');
  eq(C.centerDutyTeam('2027-01-01', { anchorDate: 'nope', order: [1, 2, 3] }), 1, '잘못된 기준일은 기본 기준일로, 유효한 순서는 유지');
  eq(C.getShift('2027-01-05', 'office', 3, S(null, { anchorDate: '2027-01-05', offsets: [0, 1, 2] })), '주', '길이 3 offsets → 기본 offsets');
  eq(C.getShift('2027-01-05', 'office', 3, S(null, { anchorDate: '2027-01-05', offsets: [0, 1, 2, 4] })), '주', '범위 밖 offsets → 기본 offsets');
  eq(C.getShift('2027-01-05', 'office', 3, S(null, { anchorDate: '2027-01-05', offsets: ['a', 1, 2, 3] })), '주', '숫자 아닌 offsets → 기본 offsets');
  eq(C.getShift('2027-01-05', 'office', 3, S(null, { anchorDate: '2027-01-05', offsets: [0, 1, 2.5, 3] })), '주', '정수 아닌 offsets → 기본 offsets');
  eq(C.isValidCenterOrder([1, 2, 3]), true, 'isValidCenterOrder([1,2,3]) 참');
  eq(C.isValidCenterOrder([1, 1, 2]), false, 'isValidCenterOrder([1,1,2]) 거짓');
  eq(C.isValidOfficeOffsets([0, 1, 2, 3]), true, 'isValidOfficeOffsets([0,1,2,3]) 참');
  eq(C.isValidOfficeOffsets([0, 1, 2]), false, 'isValidOfficeOffsets(길이 3) 거짓');
  const nd = C.normalizeCenterSchedule(); nd.order[0] = 9; nd.anchorDate = '2000-01-01';
  const nod = C.normalizeOfficeSchedule(); nod.offsets[0] = 9; nod.anchorDate = '2000-01-01';
  deepEq(C.DEFAULT_CENTER_SCHEDULE, { anchorDate: '2027-01-01', order: [2, 3, 1] }, '기본 센터 상수는 정규화 결과에 영향받지 않음');
  deepEq(C.DEFAULT_OFFICE_SCHEDULE, { anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: 'jybh' }, '기본 4조 상수는 정규화 결과에 영향받지 않음');

  // computeMonth — 사용자 지정 기준 반영
  const customCenterMonth = C.computeMonth(2027, 1, ctxOf('center', 1, {}, { centerSchedule: c123 }));
  eq(customCenterMonth.nightDays, 11, '사용자 지정 센터 [1,2,3] 1팀 1월 당직 11일');
  eq(customCenterMonth.holidayWorkDays, 4, '사용자 지정 센터 1팀 1월 휴일근무 4일(01-01·10·16·31)');
  eq(customCenterMonth.baseWorkMin, 15840, '사용자 지정 센터 1팀 1월 기본근무 11 × 1440 = 15840분');
  eq(customCenterMonth.overtimeHours, 77, '사용자 지정 센터 1팀 1월 초과근무 77시간');
  eq(customCenterMonth.pay.total, 1742730, '사용자 지정 센터 1팀 1월 전체 수당 1,742,730원');
  const defCenterMonth = C.computeMonth(2027, 1, ctxOf('center', 1, {}));
  eq(defCenterMonth.nightDays, 10, '기본 센터 1팀 1월 당직 10일');
  eq(defCenterMonth.baseWorkMin, 14400, '기본 센터 1팀 1월 기본근무 14400분');
  eq(defCenterMonth.pay.total, 1407160, '기본 센터 1팀 1월 전체 수당 1,407,160원');

  const customOfficeMonth = C.computeMonth(2027, 1, ctxOf('office', 1, {}, { officeSchedule: oJan10 }));
  eq(customOfficeMonth.dayShiftDays, 6, '사용자 지정 상황실 1팀 1월 주간 6일');
  eq(customOfficeMonth.nightShiftDays, 6, '사용자 지정 상황실 1팀 1월 야간 6일');
  eq(customOfficeMonth.nightDays, 9, '사용자 지정 상황실 1팀 1월 야간 인정 9일(야간 6 + 전환일 전 당직 3)');
  eq(customOfficeMonth.holidayWorkDays, 4, '사용자 지정 상황실 1팀 1월 휴일근무 4일');
  eq(customOfficeMonth.baseWorkMin, 12960, '사용자 지정 상황실 1팀 1월 기본근무 12960분');
  eq(customOfficeMonth.pay.total, 1096750, '사용자 지정 상황실 1팀 1월 전체 수당 1,096,750원');

  // annualLeaveSummary — 사용자 지정 기준 반영
  const leaveJan1 = { '2027-01-01': { attendance: [{ type: '연가', scope: '전일' }] } };
  eq(C.annualLeaveSummary(2027, { mode: 'center', team: 1, data: leaveJan1, annualGrant: 21 }).used, 0, '기본 센터: 01-01 1팀은 비번 → 연가 집계 없음');
  eq(C.annualLeaveSummary(2027, { mode: 'center', team: 1, data: leaveJan1, annualGrant: 21, centerSchedule: c123 }).used, 2, '사용자 지정 센터 [1,2,3]: 01-01 1팀 당직 → 전일 연가 2일');
  const leaveJan10 = { '2027-01-10': { attendance: [{ type: '연가', scope: '전일' }] } };
  eq(C.annualLeaveSummary(2027, { mode: 'office', team: 1, data: leaveJan10, annualGrant: 21 }).used, 0, '기본 상황실: 01-10 1팀은 휴무 → 연가 집계 없음');
  eq(C.annualLeaveSummary(2027, { mode: 'office', team: 1, data: leaveJan10, annualGrant: 21, officeSchedule: oJan10 }).used, 1, '사용자 지정 상황실: 01-10 1팀 주간 → 전일 연가 1일');

  // buildExportSheets — state.settings의 기준을 따름(없으면 기본값)
  const customState = {
    settings: { mode: 'office', team: 1, rank: '소방교', rateYear: 2027, rates: C.DEFAULT_RATES, extraHolidays: {}, jointMinutes: 30, officeSchedule: oJan10 },
    data: leaveJan10, events: []
  };
  const sheetsCustom = C.buildExportSheets(customState, 2027, 1);
  eq(sheetsCustom[0].rows.length, 2, '사용자 지정 기준 내보내기 — 01-10 1팀 주간 연가 1행');
  deepEq(sheetsCustom[0].rows[1], [1, '소방교', '', '2027-01-10', '연가', 1, '전일', 540, 480], '사용자 지정 기준 내보내기 — 연가 행');
  deepEq(sheetsCustom[2].rows[1], [1, '', '', 0, 38, 3, 72], '사용자 지정 기준 내보내기 — 시스템 업로드(실적 38h·휴일 3일·야간 72h)');
  const legacyState = {
    settings: { mode: 'office', team: 1, rank: '소방교', rateYear: 2027, rates: C.DEFAULT_RATES, extraHolidays: {}, jointMinutes: 30 },
    data: leaveJan10, events: []
  };
  const sheetsLegacy = C.buildExportSheets(legacyState, 2027, 1);
  eq(sheetsLegacy[0].rows.length, 1, '기준이 없는 예전 state → 기본값: 01-10 1팀은 휴무라 연가 행 없음');
  deepEq(sheetsLegacy[2].rows[1], [1, '', '', 0, 0, 3, 56], '기준이 없는 예전 state → 기본값: 실적 0h·휴일 3일·야간 56h');
}

/* ================================================================== *
 * 13. 4조 근무형태 — 주야비휴 / 당비비비(당직 24시간 + 3일 휴무)
 * ================================================================== */
section('13. 4조 근무형태 — 주야비휴(기본) / 당비비비(당직 24시간 → 비번 → 비번 → 비번)');
{
  const S = (os) => ({ officeSchedule: os });
  const dbbbDef = { anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: 'dbbb' };
  const dbbb0123 = { anchorDate: '2027-01-05', offsets: [0, 1, 2, 3], pattern: 'dbbb' };

  // 상수
  deepEq(C.OFFICE_PATTERN_LABELS, { jybh: '주야비휴', dbbb: '당비비비' }, '4조 근무형태 이름표 — 주야비휴·당비비비');
  deepEq(C.FOUR_PATTERNS.jybh, ['주', '야', '비', '휴'], '주야비휴 패턴 [주,야,비,휴]');
  deepEq(C.FOUR_PATTERNS.dbbb, ['당', '비', '비', '비'], '당비비비 패턴 [당,비,비,비]');
  eq(C.DEFAULT_OFFICE_PATTERN, 'jybh', '기본 4조 근무형태는 주야비휴');
  eq(C.isValidOfficePattern('dbbb'), true, 'isValidOfficePattern(dbbb) 참');
  eq(C.isValidOfficePattern('jybh'), true, 'isValidOfficePattern(jybh) 참');
  eq(C.isValidOfficePattern('xxxx'), false, 'isValidOfficePattern(없는 값) 거짓');
  eq(C.isValidOfficePattern(undefined), false, 'isValidOfficePattern(undefined) 거짓');
  eq(C.normalizeOfficePattern('dbbb'), 'dbbb', 'normalizeOfficePattern(dbbb) 유지');

  // 잘못된/누락된 pattern 값 → 안전 기본값 jybh 복원
  eq(C.normalizeOfficeSchedule(dbbbDef).pattern, 'dbbb', '유효한 pattern dbbb 유지');
  eq(C.normalizeOfficeSchedule({ anchorDate: '2027-01-05', offsets: [2, 1, 0, 3] }).pattern, 'jybh', 'pattern 누락 → jybh 복원');
  eq(C.normalizeOfficeSchedule({ anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: 'bad' }).pattern, 'jybh', '잘못된 pattern 문자열 → jybh 복원');
  eq(C.normalizeOfficeSchedule({ anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: 123 }).pattern, 'jybh', '숫자 pattern → jybh 복원');
  eq(C.normalizeOfficeSchedule({ anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: null }).pattern, 'jybh', 'null pattern → jybh 복원');
  eq(C.normalizeOfficeSchedule(null).pattern, 'jybh', 'schedules 없음 → jybh');
  deepEq(C.normalizeOfficeSchedule({ anchorDate: 'nope', offsets: [9, 9], pattern: 'dbbb' }), { anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: 'dbbb' }, 'pattern dbbb는 유지하고 기준일·offsets만 기본값으로');
  // 잘못된 pattern으로 저장된 기준은 주야비휴로 계산
  eq(C.getShift('2027-01-07', 'office', 1, S({ anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: 'nope' })), '주', 'pattern 잘못된 값 → 주야비휴 기본값으로 계산');
  eq(C.getShift('2027-01-07', 'office', 1, S({ anchorDate: '2027-01-05', offsets: [2, 1, 0, 3] })), '주', 'pattern 없는 예전 저장값 → 주야비휴로 계산');
  eq(C.getShift('2027-01-07', 'office', 1, S(dbbbDef)), '당', 'pattern dbbb → 01-07 1팀 당직');

  // 당비비비 4일 순환 — offsets [0,1,2,3]: 기준일 1팀 당직 → 4팀 → 3팀 → 2팀 → 1팀 …
  deepEq(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09'].map(d => C.getShift(d, 'office', 1, S(dbbb0123))),
    ['당', '비', '비', '비', '당'], '당비비비 1팀 01-05~09: 당·비·비·비·당 (4일 순환)');
  eq(C.getShift('2027-01-05', 'office', 2, S(dbbb0123)), '비', '당비비비 01-05 2팀 비번');
  eq(C.getShift('2027-01-05', 'office', 3, S(dbbb0123)), '비', '당비비비 01-05 3팀 비번');
  eq(C.getShift('2027-01-05', 'office', 4, S(dbbb0123)), '비', '당비비비 01-05 4팀 비번');
  eq(C.getShift('2027-01-06', 'office', 4, S(dbbb0123)), '당', '당비비비 01-06 4팀 당직(다음 날)');
  eq(C.getShift('2027-01-07', 'office', 3, S(dbbb0123)), '당', '당비비비 01-07 3팀 당직');
  eq(C.getShift('2027-01-08', 'office', 2, S(dbbb0123)), '당', '당비비비 01-08 2팀 당직');
  // 하루에 당직은 한 팀뿐
  ['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'].forEach(function (d) {
    var duty = [1, 2, 3, 4].filter(t => C.getShift(d, 'office', t, S(dbbb0123)) === '당');
    eq(duty.length, 1, '당비비비 ' + d + ' 당직 팀은 정확히 한 팀');
  });
  // 당비비비 기본 offsets [2,1,0,3]: 01-05 3팀 · 01-06 4팀 · 01-07 1팀 · 01-08 2팀
  deepEq(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'].map(d => C.getShift(d, 'office', 1, S(dbbbDef))),
    ['비', '비', '당', '비'], '당비비비 기본 offsets 1팀 01-05~08: 비·비·당·비');
  eq(C.getShift('2027-01-11', 'office', 1, S(dbbbDef)), '당', '당비비비 1팀 01-11 당직(01-07 다음 4일 뒤)');

  // 기준일 전은 3조 당비비 그대로, 4팀은 편성 전
  eq(C.getShift('2027-01-04', 'office', 2, S(dbbbDef)), '당', '당비비비 기준일 전(01-04)은 3조 당비비(2팀 당직)');
  eq(C.getShift('2027-01-04', 'office', 1, S(dbbbDef)), '비', '당비비비 기준일 전 1팀 비번');
  eq(C.getShift('2027-01-04', 'office', 4, S(dbbbDef)), '미', '당비비비 기준일 전 4팀은 편성 전');

  // getCounterpart — 3조 보기에서 4조가 당비비비이면 '4조 당N팀'
  deepEq(C.getCounterpart('2027-01-05', 'center', S(dbbbDef)), { type: 'office', day: [], night: [], duty: [3], text: '4조 당3팀' }, '당비비비 01-05 3조 보기 → 4조 당3팀');
  eq(C.getCounterpart('2027-01-06', 'center', S(dbbbDef)).text, '4조 당4팀', '당비비비 01-06 → 4조 당4팀');
  eq(C.getCounterpart('2027-01-07', 'center', S(dbbbDef)).text, '4조 당1팀', '당비비비 01-07 → 4조 당1팀');
  eq(C.getCounterpart('2027-01-08', 'center', S(dbbbDef)).text, '4조 당2팀', '당비비비 01-08 → 4조 당2팀');
  eq(C.getCounterpart('2027-01-06', 'center', S(dbbb0123)).text, '4조 당4팀', '당비비비 offsets [0,1,2,3] 01-06 → 4조 당4팀');
  eq(C.getCounterpart('2027-01-04', 'center', S(dbbbDef)).text, '', '당비비비 기준일 전 3조 보기에는 4조 표시 없음');
  eq(C.getCounterpart('2027-01-07', 'office', S(dbbbDef)).text, '3조 당직 2팀', '당비비비여도 4조 보기의 3조 당직팀 표시는 그대로');
  eq(C.getCounterpart('2027-01-07', 'office', S(dbbbDef)).type, 'center', '4조 보기 상대 표시 type=center');

  // 하루 계산 — 01-07 1팀 당직(24시간, 09:00~익일 09:00)
  const ctxD = ctxOf('office', 1, {}, { officeSchedule: dbbbDef });
  const d7 = C.computeDay('2027-01-07', ctxD);
  eq(d7.shift, '당', '당비비비 01-07 1팀 근무 = 당');
  eq(d7.label, '당직', '당비비비 01-07 배지 이름 = 당직');
  eq(d7.baseMin, 1440, '당직 기본근무 1440분(24시간)');
  eq(d7.jointMin, 30, '당직 정시 출근 공동근무 +30분(전날 비번 → 연속근무 아님)');
  eq(d7.workedMin, 1470, '당직 총 실근무 1470분(24시간 30분)');
  eq(d7.nightHours, 8, '당직 야간(22:00~06:00) 8시간 인정');
  eq(d7.holidayWork, 0, '평일 당직은 휴일근무 아님');
  eq(C.shiftTimeText('당'), '09:00~익일 09:00', '당직 시간 표기 09:00~익일 09:00');
  const d9 = C.computeDay('2027-01-09', ctxD);
  eq(d9.shift, '비', '당비비비 01-09 1팀 비번');
  eq(d9.baseMin, 0, '비번일 기본근무 0분');
  const d31 = C.computeDay('2027-01-31', ctxD);
  eq(d31.shift, '당', '당비비비 01-31(일) 1팀 당직');
  eq(d31.holidayWork, 1, '휴일 당직 09:00~18:00 근무 → 휴일근무 1일');
  eq(d31.nightHours, 8, '휴일 당직도 야간 8시간');

  // 당직 복무 환산 — 전일 연가 2일·최대 960분 / 반일 1일·최대 480분
  const spFull = C.attendanceSpec({ type: '연가', scope: '전일' }, '당');
  eq(spFull.actualMin, 1440, '당직 전일 연가 실제 1440분');
  eq(spFull.creditMin, 960, '당직 전일 연가 환산 최대 960분');
  eq(spFull.leaveDays, 2, '당직 전일 연가 공제 2일');
  eq(spFull.useDays, 2, '당직 전일 연가 연차 2일');
  const spHalf = C.attendanceSpec({ type: '연가', scope: '반일', half: '오전' }, '당');
  eq(spHalf.actualMin, 720, '당직 반일(오전) 연가 실제 720분');
  eq(spHalf.creditMin, 480, '당직 반일 연가 환산 최대 480분');
  eq(spHalf.leaveDays, 1, '당직 반일 연가 공제 1일');

  // 당직일에 전일 연가 → 공동근무 0분, 실근무 0
  const dataLeave = { '2027-01-07': { attendance: [{ type: '연가', scope: '전일' }] } };
  const d7l = C.computeDay('2027-01-07', ctxOf('office', 1, dataLeave, { officeSchedule: dbbbDef }));
  eq(d7l.lostMin, 1440, '당직 전일 연가는 1440분 차감');
  eq(d7l.leaveDays, 2, '당직 전일 연가 공제 2일');
  eq(d7l.useDays, 2, '당직 전일 연가 연차 2일');
  eq(d7l.creditMin, 960, '당직 전일 연가 환산 960분');
  eq(d7l.jointMin, 0, '당직 전일 연가 → 공동근무 0분');
  eq(d7l.workedMin, 0, '당직 전일 연가 → 실근무 0분');
  eq(C.annualLeaveSummary(2027, { mode: 'office', team: 1, data: dataLeave, annualGrant: 21, officeSchedule: dbbbDef }).used, 2, '당비비비 연차 집계 — 당직 전일 연가 2일');

  // 당직일 추가근무(대기·추가근무): 편성 밖 시간대면 그대로 더함
  const dataExtra = { '2027-01-07': { extra: [{ mode: 'minutes', minutes: 60, memo: '대기' }] } };
  const d7x = C.computeDay('2027-01-07', ctxOf('office', 1, dataExtra, { officeSchedule: dbbbDef }));
  eq(d7x.extraMin, 60, '당직일 추가근무 60분');
  eq(d7x.workedMin, 1530, '당직 실근무 1470 + 60 = 1530분');
  // 비번일 시간외근무
  const dataOff = { '2027-01-08': { extra: [{ mode: 'time', start: '09:00', end: '18:00', memo: '훈련' }] } };
  const d8x = C.computeDay('2027-01-08', ctxOf('office', 1, dataOff, { officeSchedule: dbbbDef }));
  eq(d8x.shift, '비', '01-08 1팀은 비번');
  eq(d8x.extraMin, 540, '비번일 시간외근무 540분');
  eq(d8x.workedMin, 540, '비번일은 시간외근무만 실근무로 인정');

  // 월간 — 2027년 1월 4조 당비비비 1팀(기본 offsets [2,1,0,3], 공동근무 30분)
  const mon = C.computeMonth(2027, 1, ctxOf('office', 1, {}, { officeSchedule: dbbbDef }));
  eq(mon.dayShiftDays, 0, '당비비비 월간 주간 0일');
  eq(mon.nightShiftDays, 0, '당비비비 월간 야간 0일');
  eq(mon.dutyShiftDays, 8, '당비비비 월간 당직 8일(01-03 전환기 포함)');
  eq(mon.nightDays, 8, '당비비비 월간 야간 인정 8일(당직 8일)');
  eq(mon.nightHours, 64, '당비비비 월간 야간 64시간');
  eq(mon.holidayWorkDays, 3, '당비비비 월간 휴일근무 3일(01-03·23·31)');
  eq(mon.baseWorkMin, 11520, '당비비비 월간 기본근무 8 × 1440 = 11520분');
  eq(mon.jointMin, 240, '당비비비 월간 공동근무 8 × 30 = 240분');
  eq(mon.totalWorkedMin, 11760, '당비비비 월간 총 실근무 11760분');
  eq(mon.totalDeductMin, 11040, '당비비비 월간 총 공제 (20+3)×480 = 11040분');
  eq(mon.overtimeMin, 720, '당비비비 월간 초과근무 인정 720분');
  eq(mon.overtimeHours, 12, '당비비비 월간 초과근무 12시간');
  eq(mon.pay.overtime, 151000, '당비비비 월간 초과근무수당 151,000원');
  eq(mon.pay.night, 268480, '당비비비 월간 야간수당 268,480원');
  eq(mon.pay.holiday, 303450, '당비비비 월간 휴일수당 303,450원');
  eq(mon.pay.total, 722930, '당비비비 월간 전체 수당 722,930원');
  // 3조 보기에서 달력에 '당N팀'이 매일 정확히 하나씩
  const dutyTeamsByDay = C.computeMonth(2027, 1, ctxOf('office', 2, {}, { officeSchedule: dbbb0123 })).days;
  eq(dutyTeamsByDay.filter(d => d.shift === '당').length, 8, '당비비비 offsets [0,1,2,3] 2팀 1월 당직 8일(01-01 기준일 전 포함)');

  // 내보내기 — 당직 연가 1440/960·2일, 시스템 업로드 실적·휴일·야간
  const expState = {
    settings: { mode: 'office', team: 1, rank: '소방교', rateYear: 2027, rates: C.DEFAULT_RATES, extraHolidays: {}, jointMinutes: 30, officeSchedule: dbbbDef },
    data: dataLeave, events: []
  };
  const expSheets = C.buildExportSheets(expState, 2027, 1);
  deepEq(expSheets[0].rows[1], [1, '소방교', '', '2027-01-07', '연가', 2, '전일', 1440, 960], '당비비비 내보내기 — 당직 전일 연가 행(2일·1440·960)');
  deepEq(expSheets[2].rows[1], [1, '', '', 0, 3, 3, 56], '당비비비 내보내기 — 시스템 업로드(실적 3h·휴일 3일·야간 56h)');
}

/* ================================================================== *
 * 14. v14 — 당직 일수(dutyShiftDays) · 기준 대비 부족 시간(수당은 0원 유지)
 * ================================================================== */
section('14. v14 — 당직 일수(dutyShiftDays) · 기준 대비 부족 시간');
{
  // 2027-01 4조 1팀(전환기): 01-03 3조 당비비 당직 1일
  const jan1 = C.computeMonth(2027, 1, ctxOf('office', 1, {}));
  eq(jan1.dutyShiftDays, 1, '4조 1팀 1월 전환기 당직 1일');
  eq(jan1.overtimeMin, 0, '4조 1팀 1월 초과근무 0분');
  // 3조 1팀 2027-01: 당직 10일 (주간·야간 0일 그대로)
  const cen1 = C.computeMonth(2027, 1, ctxOf('center', 1, {}));
  eq(cen1.dutyShiftDays, 10, '3조 1팀 1월 당직 10일');
  eq(cen1.dayShiftDays, 0, '3조 월간 주간 0일');
  eq(cen1.nightShiftDays, 0, '3조 월간 야간 0일');
  // 4조 당비비비 1팀 2027-02: 당직 7일
  const dbbbDef = { anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: 'dbbb' };
  const febD = C.computeMonth(2027, 2, ctxOf('office', 1, {}, { officeSchedule: dbbbDef }));
  eq(febD.dutyShiftDays, 7, '당비비비 1팀 2월 당직 7일');

  // 2027-04 4조 3팀: 기준보다 1020분 부족 → 초과근무 -1020분, 시간 0, 수당 0원 유지
  const apr3 = C.computeMonth(2027, 4, ctxOf('office', 3, {}));
  eq(apr3.totalWorkedMin - apr3.totalDeductMin, -1020, '4월 3팀 기준 대비 -1020분(17시간 부족)');
  eq(apr3.overtimeMin, -1020, '4월 3팀 초과근무 -1020분(음수 유지)');
  eq(apr3.overtimeHours, 0, '4월 3팀 초과근무 시간 0');
  eq(apr3.pay.overtime, 0, '4월 3팀 초과근무수당 0원 유지');
  eq(apr3.dutyShiftDays, 0, '4월 3팀 주야비휴 당직 0일');
  eq(C.minutesToText(-apr3.overtimeMin), '17시간', '부족 시간 문구 17시간');
  // 양수인 달(2027-04 4조 1팀)은 초과근무 480분·8시간, 기존 그대로
  const apr1 = C.computeMonth(2027, 4, ctxOf('office', 1, {}));
  eq(apr1.overtimeMin, 480, '4월 1팀 초과근무 480분');
  eq(apr1.overtimeHours, 8, '4월 1팀 초과근무 8시간');
  eq(apr1.pay.overtime, 100670, '4월 1팀 초과근무수당 8 × 12,584 = 100,672 → 100,670원');
  ok(apr1.overtimeMin >= 0, '4월 1팀은 부족 안내 대상 아님');
}

/* ================================================================== *
 * 결과
 * ================================================================== */
console.log('\n================================================');
console.log('통과 ' + passed + '건' + (failed ? ', 실패 ' + failed + '건' : ''));
if (failed) {
  console.log('실패 목록:');
  for (const f of failures) console.log('  - ' + f);
}
console.log(failed ? '❌ 테스트 실패' : '✅ 모든 테스트 통과');
globalThis.__TEST_FAILED = failed;
if (typeof process !== 'undefined') process.exitCode = failed ? 1 : 0;
