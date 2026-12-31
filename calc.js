/*
 * 119근무수당 — 순수 계산 엔진 (DOM/저장소/네트워크 접근 없음)
 * 브라우저에서는 window.ShiftCalc, Node.js에서는 module.exports로 사용합니다.
 *
 * 포함 기능
 *  - 교대근무표(2027-01-05 전환: 3조 당비비 → 4조 주야비휴 / 3조 당비비 유지 · 4조는 당비비비로 변경 가능)
 *  - 공휴일(2026·2027년 내장 + 사용자 추가 공휴일)
 *  - 복무사항(연가·특별휴가·교육·출장·지참·지각·외출·조퇴·반가 등) 환산시간·일수
 *  - 공동근무(인수인계, 설정한 공동근무 분) 자동 인정/미인정(연속근무·지참·조기출근 중복 등)
 *  - 휴일근무·야간근무 인정 규칙
 *  - 월간 요약과 3대 수당(초과·야간·휴일), 10원 미만 절사
 *  - 내근 모드(출근/퇴근/공제분 → 지급시간 10 + MIN(45, FLOOR(초과분/60)))
 *  - 반복 일정(매주·매월) 펼치기
 *  - 내보내기 양식(1. 근무상황 / 3. 비번일 시간외근무 / 5. 시스템 업로드) CSV·XLSX 생성
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ShiftCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * 상수
   * ------------------------------------------------------------------ */
  // 근무표 순환 기준(설정에서 변경 가능). 아래 기본값은 2027-01-05 전환 당시 값 그대로입니다.
  //  3조(당비비): 기준일 2팀 → 3팀 → 1팀 → 2팀 … (3일 주기)
  var DEFAULT_CENTER_SCHEDULE = { anchorDate: '2027-01-01', order: [2, 3, 1] };
  // 4조 근무형태(설정에서 선택): jybh = 주야비휴, dbbb = 당비비비(당직 24시간 → 비번 → 비번 → 비번, 1일 근무 + 3일 휴무)
  //  주야비휴: offsets 인덱스가 곧 그날의 근무(0=주간, 1=야간, 2=비번, 3=휴무)
  //  당비비비: offsets 인덱스가 곧 당직일차(0=1일차 당직, 1=2일차 비번1, 2=3일차 비번2, 3=4일차 비번3)
  var OFFICE_PATTERN_LABELS = { jybh: '주야비휴', dbbb: '당비비비' };
  var FOUR_PATTERNS = { jybh: ['주', '야', '비', '휴'], dbbb: ['당', '비', '비', '비'] };
  var DEFAULT_OFFICE_PATTERN = 'jybh';
  // 4조(주야비휴): 기준일 각 팀의 패턴 위치(주간=0, 야간=1, 비번=2, 휴무=3)
  //   기본값 1팀=비번(2), 2팀=야간(1), 3팀=주간(0), 4팀=휴무(3)
  //   → 01-05: 3팀 주간 · 2팀 야간 · 1팀 비번 · 4팀 휴무, 1팀은 01-07 주간 · 01-08 야간 · 01-09~10 비/휴 · 01-11 주간
  var DEFAULT_OFFICE_SCHEDULE = { anchorDate: '2027-01-05', offsets: [2, 1, 0, 3], pattern: DEFAULT_OFFICE_PATTERN };
  var BASE_DAY = DEFAULT_CENTER_SCHEDULE.anchorDate;        // 3조 당비비 기본 기준일(인덱스 0)
  var TRANSITION = DEFAULT_OFFICE_SCHEDULE.anchorDate;      // 4조 기본 전환일
  var FOUR_PATTERN = ['주', '야', '비', '휴'];
  var FOUR_OFFSETS = DEFAULT_OFFICE_SCHEDULE.offsets.slice();

  var SHIFT_LABELS = { '주': '주간', '야': '야간', '당': '당직', '비': '비번', '휴': '휴무', '미': '편성 전' };
  var SHIFT_MIN = { '주': 540, '야': 900, '당': 1440 };            // 기본근무시간(분)
  var SHIFT_WINDOW = { '주': [540, 1080], '야': [1080, 1980], '당': [540, 1980] }; // 근무 구간(자정 기준 분)
  var HANDOVER = { '주': [510, 540], '야': [1050, 1080], '당': [510, 540] };       // 인수인계(공동근무) 30분 기본값(참고용) — 실제 구간은 handoverWindow(shift, jointMinutes)
  var NIGHT_WINDOW = [1320, 1800];    // 22:00 ~ 익일 06:00
  var HOLIDAY_WINDOW = [540, 1080];   // 09:00 ~ 18:00
  var DAY_MINUTES = 480;              // 1일 기준 시간(분)
  var OT_UNIT_MIN = 960;              // 전일(당직) 휴가 환산 상한(16시간)
  var PARTIAL_UNIT_MIN = 480;         // 주간·야간·시간단위 휴가 환산 상한(8시간)

  var DAY_LEAVE_TYPES = ['연가', '특별휴가', '교육', '교육휴가', '출장', '관외출장', '병가', '공가', '기타'];
  var PARTIAL_TYPES = ['지참', '지각', '외출', '조퇴', '반가(오전)', '반가(오후)'];
  var ATTENDANCE_TYPES = ['연가', '특별휴가', '교육', '교육휴가', '출장', '관외출장', '병가', '공가',
    '지참', '지각', '외출', '조퇴', '반가(오전)', '반가(오후)', '기타'];
  var FULL_DAY_TYPES = ['연가', '특별휴가', '교육', '교육휴가', '출장', '관외출장', '병가', '공가', '기타'];
  var TIME_ONLY_TYPES = ['지참', '지각', '외출', '조퇴'];

  var RANKS = ['소방령', '소방경', '소방위', '소방장', '소방교', '소방사'];

  // 2026년 단가표(원본 엑셀 '단가표, 복무일수' 검증값). 2027년은 잠정 동일 적용, 설정에서 수정 가능.
  var RATE_TABLE_2026 = {
    '소방령': { overtime: 16960, night: 5653, holiday: 136331 },
    '소방경': { overtime: 15082, night: 5027, holiday: 121237 },
    '소방위': { overtime: 13779, night: 4593, holiday: 110763 },
    '소방장': { overtime: 12934, night: 4311, holiday: 103969 },
    '소방교': { overtime: 12584, night: 4195, holiday: 101153 },
    '소방사': { overtime: 11175, night: 3725, holiday: 89830 }
  };
  function cloneRateTable(t) {
    var out = {};
    Object.keys(t).forEach(function (k) { out[k] = { overtime: t[k].overtime, night: t[k].night, holiday: t[k].holiday }; });
    return out;
  }
  var DEFAULT_RATES = { '2026': cloneRateTable(RATE_TABLE_2026), '2027': cloneRateTable(RATE_TABLE_2026) };

  // 공휴일(2026·2027). 토·일요일 공휴일도 라벨 표시용으로 포함되어 있으며, 휴일 판정은 주말 OR 공휴일입니다.
  var DEFAULT_HOLIDAYS = {
    '2026-01-01': '신정',
    '2026-02-16': '설 연휴', '2026-02-17': '설날', '2026-02-18': '설 연휴',
    '2026-03-01': '삼일절', '2026-03-02': '삼일절 대체공휴일',
    '2026-05-01': '노동절', '2026-05-05': '어린이날', '2026-05-24': '부처님오신날', '2026-05-25': '부처님오신날 대체공휴일',
    '2026-06-03': '지방선거일', '2026-06-06': '현충일',
    '2026-07-17': '제헌절',
    '2026-08-15': '광복절', '2026-08-17': '광복절 대체공휴일',
    '2026-09-24': '추석 연휴', '2026-09-25': '추석', '2026-09-26': '추석 연휴',
    '2026-10-03': '개천절', '2026-10-05': '개천절 대체공휴일', '2026-10-09': '한글날',
    '2026-12-25': '성탄절',
    '2027-01-01': '신정',
    '2027-02-06': '설 연휴', '2027-02-07': '설날', '2027-02-08': '설 연휴', '2027-02-09': '설 대체공휴일',
    '2027-03-01': '삼일절',
    '2027-05-01': '노동절', '2027-05-03': '노동절 대체공휴일', '2027-05-05': '어린이날', '2027-05-13': '부처님오신날',
    '2027-06-06': '현충일',
    '2027-07-17': '제헌절', '2027-07-19': '제헌절 대체공휴일',
    '2027-08-15': '광복절', '2027-08-16': '광복절 대체공휴일',
    '2027-09-14': '추석 연휴', '2027-09-15': '추석', '2027-09-16': '추석 연휴',
    '2027-10-03': '개천절', '2027-10-04': '개천절 대체공휴일', '2027-10-09': '한글날', '2027-10-11': '한글날 대체공휴일',
    '2027-12-25': '성탄절', '2027-12-27': '성탄절 대체공휴일'
  };

  var DEFAULT_COLORS = {
    day: '#2563eb', night: '#334155', duty: '#ea580c', leave: '#16a34a', standby: '#0d9488'
  };

  /* ------------------------------------------------------------------ *
   * 날짜·시간 유틸 (모두 UTC 정수 연산으로 시간대 영향 없음)
   * ------------------------------------------------------------------ */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function pad4(n) { return String(n).padStart(4, '0'); }

  function ymd(y, m, d) { return pad4(y) + '-' + pad2(m) + '-' + pad2(d); }

  function dateToNum(s) {
    var p = String(s).split('-');
    return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }
  function numToDate(n) {
    var d = new Date(n * 86400000);
    return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  function addDays(s, n) { return numToDate(dateToNum(s) + n); }
  function dow(s) { return (((dateToNum(s) + 4) % 7) + 7) % 7; }  // 0=일 … 6=토 (1970-01-01=목)
  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function monthDates(y, m) {
    var out = [], n = daysInMonth(y, m);
    for (var d = 1; d <= n; d++) out.push(ymd(y, m, d));
    return out;
  }
  function isValidDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s)); }

  function toMin(hhmm) {
    if (hhmm == null || hhmm === '') return null;
    var p = String(hhmm).split(':');
    if (p.length < 2) return null;
    var h = +p[0], m = +p[1];
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  }
  function minToHHMM(mins) {
    var m = ((Math.round(mins) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }
  function minutesToText(mins) {
    var sign = mins < 0 ? '−' : '';
    var a = Math.abs(Math.round(mins));
    var h = Math.floor(a / 60), m = a % 60;
    if (h && m) return sign + h + '시간 ' + m + '분';
    if (h) return sign + h + '시간';
    return sign + m + '분';
  }

  /* ------------------------------------------------------------------ *
   * 근무표 엔진
   * ------------------------------------------------------------------ */
  function dayIndex(date) { return dateToNum(date) - dateToNum(BASE_DAY); }

  // ---- 근무표 순환 기준 검증·정규화 ----
  function isStrictDate(s) {
    if (!isValidDate(s)) return false;
    var p = String(s).split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return d.getUTCFullYear() === +p[0] && d.getUTCMonth() + 1 === +p[1] && d.getUTCDate() === +p[2];
  }
  function toShiftInt(v) {
    if (typeof v === 'number') return v;
    if (typeof v === 'string' && /^\s*\d+\s*$/.test(v)) return +v;
    return NaN;
  }
  // order 는 [1,2,3] 의 순열이어야 함
  function isValidCenterOrder(order) {
    if (!order || order.length !== 3) return false;
    var seen = {};
    for (var k = 0; k < 3; k++) {
      var n = toShiftInt(order[k]);
      if (n !== 1 && n !== 2 && n !== 3) return false;
      if (seen[n]) return false;
      seen[n] = true;
    }
    return true;
  }
  // offsets 는 0..3 정수 4개여야 함
  function isValidOfficeOffsets(offsets) {
    if (!offsets || offsets.length !== 4) return false;
    for (var k = 0; k < 4; k++) {
      var n = toShiftInt(offsets[k]);
      if (!(n >= 0 && n <= 3) || Math.floor(n) !== n) return false;
    }
    return true;
  }
  // 잘못된 값은 기본값으로 되돌려 항상 유효한 사본을 돌려줍니다.
  function normalizeCenterSchedule(s) {
    var src = s && typeof s === 'object' ? s : {};
    var anchor = isStrictDate(src.anchorDate) ? String(src.anchorDate) : DEFAULT_CENTER_SCHEDULE.anchorDate;
    var order = isValidCenterOrder(src.order) ? src.order.map(toShiftInt) : DEFAULT_CENTER_SCHEDULE.order.slice();
    return { anchorDate: anchor, order: order };
  }
  // 4조 근무형태 값 보정 — 없거나 잘못된 값이면 기본값(jybh 주야비휴)으로 되돌립니다.
  function normalizeOfficePattern(p) {
    return (typeof p === 'string' && Object.prototype.hasOwnProperty.call(FOUR_PATTERNS, p)) ? p : DEFAULT_OFFICE_PATTERN;
  }
  function isValidOfficePattern(p) {
    return typeof p === 'string' && Object.prototype.hasOwnProperty.call(FOUR_PATTERNS, p);
  }
  function normalizeOfficeSchedule(s) {
    var src = s && typeof s === 'object' ? s : {};
    var anchor = isStrictDate(src.anchorDate) ? String(src.anchorDate) : DEFAULT_OFFICE_SCHEDULE.anchorDate;
    var offsets = isValidOfficeOffsets(src.offsets) ? src.offsets.map(toShiftInt) : DEFAULT_OFFICE_SCHEDULE.offsets.slice();
    var pattern = normalizeOfficePattern(src.pattern);
    return { anchorDate: anchor, offsets: offsets, pattern: pattern };
  }
  function normalizeSchedules(schedules) {
    var src = schedules && typeof schedules === 'object' ? schedules : {};
    return {
      centerSchedule: normalizeCenterSchedule(src.centerSchedule),
      officeSchedule: normalizeOfficeSchedule(src.officeSchedule)
    };
  }

  // 3조 당비비: 기준일부터 order 순서를 3일 주기로 반복 (기본: 2027-01-01 2팀 → 01-02 3팀 → 01-03 1팀 → 01-04 2팀 …)
  function centerDutyTeam(date, centerSchedule) {
    var sc = normalizeCenterSchedule(centerSchedule);
    var i = dateToNum(date) - dateToNum(sc.anchorDate);
    var idx = ((i % 3) + 3) % 3;
    return sc.order[idx];
  }

  /**
   * date의 내 근무 구분.
   * @param {string} date 'YYYY-MM-DD'
   * @param {string} mode 'office'(4조) | 'center'(3조) | 'desk'(내근)
   * @param {number} team 1..4 (3조는 1..3)
   * @param {object} [schedules] { centerSchedule, officeSchedule } — 생략하면 기본 기준
   * @returns {string} '주'|'야'|'당'|'비'|'휴'|'미'
   */
  function getShift(date, mode, team, schedules) {
    if (mode === 'desk') return '미';
    var sc = normalizeSchedules(schedules);
    if (mode === 'center') {
      if (team < 1 || team > 3) return '미';
      return centerDutyTeam(date, sc.centerSchedule) === team ? '당' : '비';
    }
    // 4조 (주야비휴 또는 당비비비)
    var anchor = dateToNum(sc.officeSchedule.anchorDate);
    var dayNum = dateToNum(date);
    if (dayNum < anchor) { // 기준일 전: 3조와 같은 3조 당비비, 4팀은 편성 전
      if (team === 4) return '미';
      if (team < 1 || team > 3) return '미';
      return centerDutyTeam(date, sc.centerSchedule) === team ? '당' : '비';
    }
    if (team < 1 || team > 4) return '미';
    var pos = (((dayNum - anchor + sc.officeSchedule.offsets[team - 1]) % 4) + 4) % 4;
    return FOUR_PATTERNS[sc.officeSchedule.pattern][pos];
  }

  // 반대편(다른 화면) 근무 정보
  function getCounterpart(date, mode, schedules) {
    var sc = normalizeSchedules(schedules);
    if (mode === 'center') {
      if (dateToNum(date) < dateToNum(sc.officeSchedule.anchorDate)) return { type: 'none', text: '' }; // 기준일 전에는 4조=3조 동일
      if (sc.officeSchedule.pattern === 'dbbb') {
        // 당비비비: 그날 당직인 4조 팀 한 곳 → '4조 당N팀'
        var duties = [];
        for (var dt = 1; dt <= 4; dt++) {
          if (getShift(date, 'office', dt, sc) === '당') duties.push(dt);
        }
        return {
          type: 'office', day: [], night: [], duty: duties,
          text: '4조 당' + duties.join(',') + '팀'
        };
      }
      var days = [], nights = [];
      for (var t = 1; t <= 4; t++) {
        var s = getShift(date, 'office', t, sc);
        if (s === '주') days.push(t);
        if (s === '야') nights.push(t);
      }
      return {
        type: 'office', day: days, night: nights,
        text: '4조 주' + days.join(',') + ' / 야' + nights.join(',')
      };
    }
    if (mode === 'office') {
      var ct = centerDutyTeam(date, sc.centerSchedule);
      return { type: 'center', centerTeam: ct, text: '3조 당직 ' + ct + '팀' };
    }
    return { type: 'none', text: '' };
  }

  function shiftTimeText(shift) {
    if (shift === '주') return '09:00~18:00';
    if (shift === '야') return '18:00~익일 09:00';
    if (shift === '당') return '09:00~익일 09:00';
    return '';
  }

  function shiftHoursHours(shift) {
    return SHIFT_MIN[shift] ? SHIFT_MIN[shift] / 60 : 0;
  }

  /* ------------------------------------------------------------------ *
   * 공휴일
   * ------------------------------------------------------------------ */
  function mergeHolidays(extra) {
    var out = {};
    Object.keys(DEFAULT_HOLIDAYS).forEach(function (k) { out[k] = DEFAULT_HOLIDAYS[k]; });
    if (extra) Object.keys(extra).forEach(function (k) { if (extra[k]) out[k] = String(extra[k]); });
    return out;
  }
  function isWeekend(date) { var w = dow(date); return w === 0 || w === 6; }
  function isHoliday(date, holidays) {
    if (isWeekend(date)) return true;
    var h = holidays || DEFAULT_HOLIDAYS;
    return Object.prototype.hasOwnProperty.call(h, date);
  }
  function holidayName(date, holidays) {
    var h = holidays || DEFAULT_HOLIDAYS;
    return Object.prototype.hasOwnProperty.call(h, date) ? h[date] : '';
  }
  // 엑셀 NETWORKDAYS(월초, 월말, 공휴일)와 동일: 주말·공휴일을 제외한 평일 수
  function countBasicWorkDays(year, month, extraHolidays) {
    var hol = mergeHolidays(extraHolidays);
    return monthDates(year, month).filter(function (d) { return !isWeekend(d) && !hol[d]; }).length;
  }

  /* ------------------------------------------------------------------ *
   * 복무사항(출결) 해석
   * ------------------------------------------------------------------ */
  function isDayLeaveType(type) { return FULL_DAY_TYPES.indexOf(type) >= 0; }
  function isPartialType(type) { return PARTIAL_TYPES.indexOf(type) >= 0; }

  /**
   * 복무 1건을 근무 구간(분)으로 환산.
   * 반환: { type, scope, half, a, b, actualMin, creditMin, leaveDays, useDays, partial }
   *  - a,b: 자정 기준 분(야간·당직은 익일 09:00 = 1980)
   *  - creditMin(환산시간): 전일(당직) MIN(실제,960) / 그 외 MIN(실제,480)
   *  - leaveDays: 공제식의 '연가 등 일수'(전일: 당직 2, 주·야 1 / 반일: 당직 1, 주·야 0.5 / 시간단위 0)
   *  - useDays: 연차 사용일수(연가일 때만; 시간단위는 credit/480)
   *  - partial: 공제식에서 '지참·외출·조퇴 등 환산분'으로 빼는 금액 여부
   */
  function attendanceSpec(entry, shift) {
    var base = SHIFT_MIN[shift] || 0;
    if (!base) return null;
    var win = SHIFT_WINDOW[shift];
    var type = entry.type || '기타';
    var partialType = isPartialType(type);
    var scope = entry.scope || '전일';
    if (type === '반가(오전)' || type === '반가(오후)') scope = '반일';
    if (TIME_ONLY_TYPES.indexOf(type) >= 0) scope = '시간'; // 지참·지각·외출·조퇴는 시간대(HH:MM~HH:MM)로 입력
    var half = entry.half || (type === '반가(오후)' ? '오후' : '오전');
    var a, b;
    if (scope === '전일') {
      a = win[0]; b = win[1];
    } else if (scope === '반일') {
      if (half === '오후') { a = win[1] - base / 2; b = win[1]; }
      else { a = win[0]; b = win[0] + base / 2; }
    } else { // 시간 (HH:MM~HH:MM)
      a = toMin(entry.start); b = toMin(entry.end);
      if (a == null || b == null) return null;
      if (win[1] > 1440 && a < win[0]) a += 1440; // 야간·당직의 09:00 이전 시각은 익일
      if (b <= a) b += 1440;
      a = Math.max(a, win[0]); b = Math.min(b, win[1]);
      if (b <= a) return null;
    }
    var actual = b - a;
    var credit = (scope === '전일' && shift === '당') ? Math.min(actual, OT_UNIT_MIN) : Math.min(actual, PARTIAL_UNIT_MIN);
    var leaveDays = 0;
    if (!partialType) {
      if (scope === '전일') leaveDays = (shift === '당') ? 2 : 1;
      else if (scope === '반일') leaveDays = (shift === '당') ? 1 : 0.5;
      else leaveDays = 0;
    }
    var useDays = 0;
    if (type === '연가') {
      if (scope === '시간') useDays = credit / PARTIAL_UNIT_MIN;
      else useDays = leaveDays;
    }
    return {
      type: type, scope: scope, half: scope === '반일' ? half : null,
      a: a, b: b, actualMin: actual, creditMin: credit,
      leaveDays: leaveDays, useDays: useDays, partial: leaveDays === 0
    };
  }

  // 여러 결근 구간의 합집합 길이(분)
  function unionLength(intervals) {
    if (!intervals.length) return 0;
    var arr = intervals.slice().sort(function (x, y) { return x.a - y.a; });
    var total = 0, curA = arr[0].a, curB = arr[0].b;
    for (var i = 1; i < arr.length; i++) {
      if (arr[i].a <= curB) { if (arr[i].b > curB) curB = arr[i].b; }
      else { total += curB - curA; curA = arr[i].a; curB = arr[i].b; }
    }
    total += curB - curA;
    return total;
  }
  function overlapsAny(intervals, a, b) {
    for (var i = 0; i < intervals.length; i++) {
      if (intervals[i].a < b && intervals[i].b > a) return true;
    }
    return false;
  }

  /* ------------------------------------------------------------------ *
   * 추가근무(대기근무) 해석
   * ------------------------------------------------------------------ */
  function extraSpec(x) {
    if (!x) return null;
    var hasRange = x.start != null && x.start !== '' && x.end != null && x.end !== '';
    if (x.mode === 'minutes' || !hasRange) {
      var mins = Math.max(0, Math.round(+x.minutes || 0));
      if (!mins) return null;
      return { minutes: mins, a: null, b: null };
    }
    var a = toMin(x.start), b = toMin(x.end);
    if (a == null || b == null) return null;
    if (b <= a) b += 1440;
    return { minutes: b - a, a: a, b: b };
  }

  /* ------------------------------------------------------------------ *
   * 공동근무(인수인계) — 설정한 공동근무 분만큼 근무 시작 전 구간
   * ------------------------------------------------------------------ */
  /**
   * 근무 시작(주간·당직 09:00 / 야간 18:00) 직전 공동근무(인수인계) 시간대 [시작, 종료](자정 기준 분).
   * 예: jointMinutes 30 → 주간 [510, 540](08:30~09:00), 20 → [520, 540](08:40~09:00), 야간 20 → [1060, 1080](17:40~18:00)
   * @returns {number[]|null} jointMinutes가 0 이하이거나 근무 구분이 아니면 null
   */
  function handoverWindow(shift, jointMinutes) {
    var win = SHIFT_WINDOW[shift];
    if (!win || !SHIFT_MIN[shift]) return null;
    var jm = jointMinutes == null ? 30 : +jointMinutes;
    if (!(jm > 0)) return null;
    var end = win[0];
    return [end - jm, end];
  }

  /**
   * @param {object} p
   *   shift: '주'|'야'|'당'
   *   attendance: attendanceSpec 배열(같은 날)
   *   extras: extraSpec 배열(같은 날)
   *   prevShift: 전날 내 근무 구분(없으면 null)
   *   prevEndedEarly: 전날 결근 구간이 익일 09:00(1980)까지 덮었는지 (= 야간·당직을 끝까지 못 나갔으면 연속근무 아님)
   *   override: 'auto'|'yes'|'no'
   *   jointMinutes: 기본 공동근무 분(기본 30)
   * 반환: { minutes, auto, reasons: [] }
   */
  function jointDuty(p) {
    var shift = p.shift;
    var jointMinutes = p.jointMinutes == null ? 30 : +p.jointMinutes;
    if (!SHIFT_MIN[shift]) return { minutes: 0, auto: 0, reasons: ['근무일이 아님'] };
    var jm = jointMinutes > 0 ? jointMinutes : 0;
    var override = p.override || 'auto';
    if (override === 'yes') return { minutes: jm, auto: jointDutyAuto(p).minutes, forced: true };
    if (override === 'no') return { minutes: 0, auto: jointDutyAuto(p).minutes, forced: true };
    var r = jointDutyAuto(p);
    return { minutes: r.minutes, auto: r.minutes, reasons: r.reasons };
  }

  function jointDutyAuto(p) {
    var shift = p.shift;
    var jointMinutes = p.jointMinutes == null ? 30 : +p.jointMinutes;
    if (!SHIFT_MIN[shift]) return { minutes: 0, reasons: ['근무일이 아님'] };
    var win = SHIFT_WINDOW[shift];
    var shiftStart = win[0];
    var ho = handoverWindow(shift, jointMinutes);
    if (!ho) return { minutes: 0, reasons: ['공동근무 설정 0분'] };
    var attendance = p.attendance || [];
    var extras = p.extras || [];
    var reasons = [];

    // 1·3. 정시 출근 누락: 지참·지각·반가(오전), 또는 근무 시작 시각을 덮는 결근(전일 연가·교육·출장·09:00/18:00 시작 시간대 포함)
    var missedStart = attendance.some(function (s) {
      return s.type === '지참' || s.type === '지각' || s.type === '반가(오전)' || (s.a <= shiftStart && s.b > shiftStart);
    });
    if (missedStart) reasons.push('정시 출근 누락(지참·지각·반가·휴가·교육·출장 등)');

    // 2. 전날 야간(15h)·당직(24h)에 이어 근무(야간 시작은 제외). 모든 날짜 전환을 검사(엑셀 AH 열 누락 오류 보정).
    var continuous = (p.prevShift === '야' || p.prevShift === '당') && shift !== '야' && !p.prevEndedEarly;
    if (continuous) reasons.push('전날 야간·당직 연속근무');

    // 4. 조기출근(추가근무)이 인수인계 시간대와 겹치면 이중 산정 방지
    var earlyOverlap = extras.some(function (x) {
      return x.a != null && x.a < ho[1] && x.b > ho[0];
    });
    if (earlyOverlap) reasons.push('조기출근이 인수인계 시간대(' + minToHHMM(ho[0]) + '~' + minToHHMM(ho[1]) + ')와 겹침');

    if (reasons.length) return { minutes: 0, reasons: reasons };
    return { minutes: jointMinutes, reasons: [] };
  }

  /**
   * 연속된 근무 구분 배열(날짜순)로 날마다의 공동근무 인정분을 계산.
   * shifts[i]는 그날의 근무('주'|'야'|'당'|'비'|'휴'|'미'), 결근·추가근무가 없다고 가정.
   */
  function jointDutySequence(shifts, jointMinutes) {
    var out = [];
    for (var i = 0; i < shifts.length; i++) {
      var prev = i > 0 ? shifts[i - 1] : null;
      out.push(jointDuty({ shift: shifts[i], attendance: [], extras: [], prevShift: prev, override: 'auto', jointMinutes: jointMinutes == null ? 30 : jointMinutes }).minutes);
    }
    return out;
  }

  /* ------------------------------------------------------------------ *
   * 내근 모드
   * ------------------------------------------------------------------ */
  /**
   * 초과근무 = MAX(0, MIN(퇴근, 09:00) − 출근) + MAX(0, 퇴근 − MAX(출근, 18:00)) − 공제분
   * times: { in:'HH:MM', out:'HH:MM', deductMin:number }
   */
  function deskOvertime(times) {
    var a = toMin(times && times.in), b = toMin(times && times.out);
    if (a == null || b == null) return { early: 0, late: 0, deduct: 0, total: 0, valid: false };
    var deduct = Math.max(0, Math.round(+((times && times.deductMin) || 0)));
    if (b <= a) return { early: 0, late: 0, deduct: deduct, total: 0, valid: false };
    var early = Math.max(0, Math.min(b, 540) - a);
    var late = Math.max(0, b - Math.max(a, 1080));
    var total = Math.max(0, early + late - deduct);
    return { early: early, late: late, deduct: deduct, total: total, valid: true };
  }
  // 내근 지급시간 = 10 + MIN(45, FLOOR(월 초과근무 분 / 60))
  function deskPaidHours(totalOvertimeMin) {
    return 10 + Math.min(45, Math.floor(Math.max(0, totalOvertimeMin) / 60));
  }

  /* ------------------------------------------------------------------ *
   * 수당 단가
   * ------------------------------------------------------------------ */
  function floor10(n) { return Math.floor(n / 10) * 10; }

  function rateYearFor(rates, year) {
    var yrs = Object.keys(rates || {}).map(Number).filter(function (y) { return !isNaN(y); }).sort(function (a, b) { return a - b; });
    if (!yrs.length) return null;
    if (yrs.indexOf(+year) >= 0) return +year;
    var pick = null;
    yrs.forEach(function (y) { if (y <= +year) pick = y; });
    return pick != null ? pick : yrs[0];
  }
  function getRate(rates, year, rank) {
    var y = rateYearFor(rates, year);
    var table = y != null ? rates[y] : null;
    var r = table && table[rank];
    if (!r) return { overtime: 0, night: 0, holiday: 0 };
    return { overtime: +r.overtime || 0, night: +r.night || 0, holiday: +r.holiday || 0 };
  }

  /* ------------------------------------------------------------------ *
   * 하루 계산
   * ------------------------------------------------------------------ */
  /**
   * ctx = {
   *   mode: 'office'|'center'|'desk',
   *   team: 1..4,
   *   data: { 'YYYY-MM-DD': { attendance:[], extra:[], jointOverride, desk:{in,out,deductMin,memo}, memo } },
   *   holidays: { 'YYYY-MM-DD': '이름' } (mergeHolidays 결과),
   *   jointMinutes: 30
   * }
   */
  function computeDay(date, ctx) {
    ctx = ctx || {};
    var data = ctx.data || {};
    var daily = data[date] || {};
    var mode = ctx.mode || 'office';
    var holidays = ctx.holidays || DEFAULT_HOLIDAYS;
    var jointMinutes = ctx.jointMinutes == null ? 30 : +ctx.jointMinutes;

    var res = {
      date: date, dow: dow(date), shift: null, label: '',
      isWeekend: isWeekend(date), isHoliday: isHoliday(date, holidays), holidayLabel: holidayName(date, holidays),
      baseMin: 0, lostMin: 0, jointMin: 0, extraMin: 0, workedMin: 0,
      holidayWork: 0, nightHours: 0, leaveDays: 0, useDays: 0, creditMin: 0, partialCreditMin: 0,
      prevShift: null, prevEndedEarly: false, continuous: false, missedStart: false, earlyOverlap: false,
      jointAuto: 0, jointOverride: 'auto', jointReasons: [], jointForced: false,
      specs: [], extras: [], desk: null
    };

    if (mode === 'desk') {
      // 내근 근무자: 주말·공휴일이 아닌 평일은 주간(09:00~18:00), 주말·공휴일은 휴무로 표기합니다.
      // 초과근무 계산(res.desk·extraMin·workedMin)은 기존과 그대로입니다.
      if (!res.isHoliday) { res.shift = '주'; res.label = '주간'; }
      else { res.shift = '휴'; res.label = '휴무'; }
      var d = daily.desk;
      if (d && d.in && d.out) {
        var o = deskOvertime(d);
        if (o.valid) {
          res.desk = { in: d.in, out: d.out, deductMin: o.deduct, early: o.early, late: o.late, total: o.total };
          res.extraMin = o.total;
          res.workedMin = o.total;
        }
      }
      return res;
    }

    var schedules = { centerSchedule: ctx.centerSchedule, officeSchedule: ctx.officeSchedule };
    var shift = getShift(date, mode, ctx.team, schedules);
    res.shift = shift;
    res.label = SHIFT_LABELS[shift];
    res.jointOverride = daily.jointOverride || 'auto';

    // 추가근무(근무일이면 대기·추가근무, 비번·휴무일이면 비번일 시간외근무)
    var extras = [];
    (daily.extra || []).forEach(function (x) { var sp = extraSpec(x); if (sp) extras.push(sp); });
    res.extras = extras;
    res.extraMin = extras.reduce(function (s, x) { return s + x.minutes; }, 0);

    if (!SHIFT_MIN[shift]) {
      // 비번·휴무·편성 전: 추가근무만 인정
      res.workedMin = res.extraMin;
      return res;
    }

    var base = SHIFT_MIN[shift];
    var win = SHIFT_WINDOW[shift];
    res.baseMin = base;

    // 복무사항
    var specs = [];
    var invalid = [];
    (daily.attendance || []).forEach(function (e) {
      var sp = attendanceSpec(e, shift);
      if (sp) specs.push(sp);
    });
    res.specs = specs;
    var intervals = specs.map(function (s) { return { a: s.a, b: s.b }; });
    res.lostMin = Math.min(base, unionLength(intervals));
    res.leaveDays = specs.reduce(function (s, x) { return s + x.leaveDays; }, 0);
    res.useDays = specs.reduce(function (s, x) { return s + x.useDays; }, 0);
    res.creditMin = specs.reduce(function (s, x) { return s + x.creditMin; }, 0);
    res.partialCreditMin = specs.reduce(function (s, x) { return s + (x.partial ? x.creditMin : 0); }, 0);

    // 전날 정보(연속근무 판정)
    var prevDate = addDays(date, -1);
    var prevShift = getShift(prevDate, mode, ctx.team, schedules);
    res.prevShift = prevShift;
    var prevSpecs = [];
    if (SHIFT_MIN[prevShift]) {
      var prevDaily = data[prevDate] || {};
      (prevDaily.attendance || []).forEach(function (e) { var sp = attendanceSpec(e, prevShift); if (sp) prevSpecs.push(sp); });
    }
    var prevEnd = SHIFT_MIN[prevShift] ? SHIFT_WINDOW[prevShift][1] : 0;
    res.prevEndedEarly = prevSpecs.some(function (s) { return s.b >= prevEnd; });

    // 공동근무: 자동 판정 결과와 사유를 항상 보관하고, 수동 토글(auto/yes/no)로 최종값 결정
    var jdInput = {
      shift: shift, attendance: specs, extras: extras, prevShift: prevShift,
      prevEndedEarly: res.prevEndedEarly, override: 'auto', jointMinutes: jointMinutes
    };
    var autoRes = jointDutyAuto(jdInput);
    res.jointAuto = autoRes.minutes;
    res.jointReasons = autoRes.reasons || [];
    res.missedStart = res.jointReasons.some(function (r) { return r.indexOf('정시 출근 누락') === 0; });
    res.continuous = res.jointReasons.some(function (r) { return r.indexOf('전날') === 0; });
    res.earlyOverlap = res.jointReasons.some(function (r) { return r.indexOf('조기출근') === 0; });
    if (res.jointOverride === 'yes') { res.jointMin = jointMinutes; res.jointForced = true; }
    else if (res.jointOverride === 'no') { res.jointMin = 0; res.jointForced = true; }
    else res.jointMin = autoRes.minutes;

    // 총 실근무시간 = 기본 + 공동 + 추가 − 복무·지각 차감
    res.workedMin = Math.max(0, base - res.lostMin + res.jointMin + res.extraMin);

    // 휴일근무: 휴일(주말·공휴일)에 주간·당직으로 09:00~18:00을 1분도 빠짐없이 근무
    if (res.isHoliday && (shift === '주' || shift === '당') && !overlapsAny(intervals, HOLIDAY_WINDOW[0], HOLIDAY_WINDOW[1])) {
      res.holidayWork = 1;
    }
    // 야간수당: 야간·당직 중 22:00~익일 06:00을 1분도 빠짐없이 근무 → 8시간
    if ((shift === '야' || shift === '당') && !overlapsAny(intervals, NIGHT_WINDOW[0], NIGHT_WINDOW[1])) {
      res.nightHours = 8;
    }
    return res;
  }

  /* ------------------------------------------------------------------ *
   * 월간 계산
   * ------------------------------------------------------------------ */
  function computeMonth(year, month, ctx) {
    ctx = ctx || {};
    var mode = ctx.mode || 'office';
    var holidays = ctx.holidays || mergeHolidays(ctx.extraHolidays);
    var data = ctx.data || {};
    var dates = monthDates(year, month);

    var days = dates.map(function (d) {
      return computeDay(d, {
        mode: mode, team: ctx.team, data: data, holidays: holidays, jointMinutes: ctx.jointMinutes,
        centerSchedule: ctx.centerSchedule, officeSchedule: ctx.officeSchedule
      });
    });

    var basicWorkDays = dates.filter(function (d) { return !isWeekend(d) && !holidays[d]; }).length;
    var dayShiftDays = 0, nightShiftDays = 0, dutyShiftDays = 0, holidayWorkDays = 0, nightDays = 0;
    var baseWorkMin = 0, lostMin = 0, jointMin = 0, extraMin = 0, totalWorkedMin = 0;
    var leaveDays = 0, partialCreditMin = 0;

    days.forEach(function (r) {
      if (r.shift === '주') dayShiftDays++;
      if (r.shift === '야') nightShiftDays++;
      if (r.shift === '당') dutyShiftDays++;
      holidayWorkDays += r.holidayWork;
      if (r.nightHours) nightDays++;
      baseWorkMin += r.baseMin;
      lostMin += r.lostMin;
      jointMin += r.jointMin;
      extraMin += r.extraMin;
      totalWorkedMin += r.workedMin;
      leaveDays += r.leaveDays;
      partialCreditMin += r.partialCreditMin;
    });

    var rateYear = rateYearFor(ctx.rates, ctx.rateYear != null ? ctx.rateYear : year);
    var rate = getRate(ctx.rates || DEFAULT_RATES, rateYear, ctx.rank);
    var nightHours = nightDays * 8;

    if (mode === 'desk') {
      var totalOt = days.reduce(function (s, r) { return s + (r.desk ? r.desk.total : 0); }, 0);
      var workDays = days.filter(function (r) { return !!r.desk; }).length;
      var paidHours = deskPaidHours(totalOt);
      var estimated = floor10(paidHours * rate.overtime);
      return {
        year: year, month: month, mode: mode, rateYear: rateYear, rank: ctx.rank || '',
        days: days, basicWorkDays: basicWorkDays,
        dayShiftDays: 0, nightShiftDays: 0, dutyShiftDays: 0, holidayWorkDays: 0, nightDays: 0, nightHours: 0,
        baseWorkMin: 0, lostMin: 0, jointMin: 0, extraMin: totalOt, totalWorkedMin: totalOt,
        leaveDays: 0, partialCreditMin: 0, totalDeductMin: 0, overtimeMin: totalOt, overtimeHours: 0,
        pay: { overtime: 0, night: 0, holiday: 0, total: estimated },
        rate: rate,
        desk: { workDays: workDays, totalOvertimeMin: totalOt, paidHours: paidHours, hourlyRate: rate.overtime, estimatedPay: estimated }
      };
    }

    // 총 공제(기준)시간 = (기본근무일수 + 휴일근무일수 − 연가 등 일수) × 480 − 지참·외출·조퇴 등 환산분
    var totalDeductMin = (basicWorkDays + holidayWorkDays - leaveDays) * DAY_MINUTES - partialCreditMin;
    var overtimeMin = totalWorkedMin - totalDeductMin;
    var overtimeHours = Math.max(0, Math.floor(overtimeMin / 60));
    var overtimePay = floor10(overtimeHours * rate.overtime);
    var nightPay = floor10(nightHours * rate.night);
    var holidayPay = floor10(holidayWorkDays * rate.holiday);

    return {
      year: year, month: month, mode: mode, rateYear: rateYear, rank: ctx.rank || '',
      days: days, basicWorkDays: basicWorkDays,
      dayShiftDays: dayShiftDays, nightShiftDays: nightShiftDays, dutyShiftDays: dutyShiftDays,
      holidayWorkDays: holidayWorkDays, nightDays: nightDays, nightHours: nightHours,
      baseWorkMin: baseWorkMin, lostMin: lostMin, jointMin: jointMin, extraMin: extraMin,
      totalWorkedMin: totalWorkedMin, leaveDays: leaveDays, partialCreditMin: partialCreditMin,
      totalDeductMin: totalDeductMin, overtimeMin: overtimeMin, overtimeHours: overtimeHours,
      pay: {
        overtime: overtimePay, night: nightPay, holiday: holidayPay,
        total: overtimePay + nightPay + holidayPay
      },
      rate: rate, desk: null
    };
  }

  /* ------------------------------------------------------------------ *
   * 연간 연가 현황
   * ------------------------------------------------------------------ */
  function annualLeaveSummary(year, ctx) {
    ctx = ctx || {};
    var grant = +ctx.annualGrant || 0;
    var data = ctx.data || {};
    var mode = ctx.mode || 'office';
    var team = ctx.team;
    var used = 0;
    for (var m = 1; m <= 12; m++) {
      monthDates(year, m).forEach(function (date) {
        var daily = data[date]; if (!daily || !daily.attendance || !daily.attendance.length) return;
        if (mode === 'desk') return;
        var shift = getShift(date, mode, team, { centerSchedule: ctx.centerSchedule, officeSchedule: ctx.officeSchedule });
        if (!SHIFT_MIN[shift]) return;
        daily.attendance.forEach(function (e) {
          if (e.type !== '연가') return;
          var sp = attendanceSpec(e, shift);
          if (sp) used += sp.useDays;
        });
      });
    }
    used = Math.round(used * 100) / 100;
    return { year: year, grant: grant, used: used, remaining: Math.round((grant - used) * 100) / 100 };
  }

  /* ------------------------------------------------------------------ *
   * 반복 일정 펼치기
   * ------------------------------------------------------------------ */
  function addMonthsAnchored(dateStr, k) {
    var p = String(dateStr).split('-');
    var y = +p[0], mo = (+p[1] - 1) + k, d = +p[2];
    var yy = y + Math.floor(mo / 12);
    var mm = ((mo % 12) + 12) % 12 + 1;
    if (d > daysInMonth(yy, mm)) return null; // 그 달에 없는 날짜(예: 31일)는 건너뜀
    return ymd(yy, mm, d);
  }

  /**
   * events: [{ id, date, title, allDay, start, end, memo, color, repeat:'none'|'weekly'|'monthly', repeatUntil }]
   * fromDate..toDate(포함) 사이의 발생 목록을 날짜·시간순으로 반환.
   */
  function expandEvents(events, fromDate, toDate) {
    var from = dateToNum(fromDate), to = dateToNum(toDate);
    var out = [];
    (events || []).forEach(function (ev) {
      if (!ev || !isValidDate(ev.date)) return;
      var start = dateToNum(ev.date);
      var until = ev.repeatUntil && isValidDate(ev.repeatUntil) ? dateToNum(ev.repeatUntil) : Infinity;
      var limit = Math.min(to, until);
      if (start > to) return;
      var repeat = ev.repeat || 'none';
      if (repeat !== 'weekly' && repeat !== 'monthly') {
        if (start >= from) out.push(makeOcc(ev, ev.date));
        return;
      }
      if (repeat === 'weekly') {
        for (var n = start; n <= limit; n += 7) {
          if (n >= from) out.push(makeOcc(ev, numToDate(n)));
        }
      } else {
        var k = 0;
        var guard = 0;
        while (guard++ < 2400) {
          var ds = addMonthsAnchored(ev.date, k);
          if (ds == null) { k++; if (k > 2400) break; continue; }
          var n2 = dateToNum(ds);
          if (n2 > limit) break;
          if (n2 >= from) out.push(makeOcc(ev, ds));
          k++;
        }
      }
    });
    out.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      var as = a.allDay ? -1 : (toMin(a.start) == null ? 0 : toMin(a.start));
      var bs = b.allDay ? -1 : (toMin(b.start) == null ? 0 : toMin(b.start));
      return as - bs;
    });
    return out;
  }
  function makeOcc(ev, date) {
    return {
      id: ev.id, date: date, sourceDate: ev.date, title: ev.title || '(제목 없음)', allDay: !!ev.allDay,
      start: ev.start || '', end: ev.end || '', memo: ev.memo || '', color: ev.color || '',
      repeat: ev.repeat || 'none', repeatUntil: ev.repeatUntil || ''
    };
  }

  // 일정이 내 근무 시간 안에 겹치는지(종일 일정 제외)
  function eventOverlapsShift(occ, shift) {
    if (!occ || occ.allDay || !SHIFT_MIN[shift]) return false;
    var a = toMin(occ.start); if (a == null) return false;
    var b = toMin(occ.end); if (b == null) b = a + 60;
    if (b <= a) b += 1440;
    var win = SHIFT_WINDOW[shift];
    return a < win[1] && b > win[0];
  }

  /* ------------------------------------------------------------------ *
   * 내보내기 양식 (1. 근무상황 / 3. 비번일 시간외근무 / 5. 시스템 업로드)
   *  - 성명·주민번호는 항상 빈칸(개인정보 미포함)
   * ------------------------------------------------------------------ */
  function buildExportSheets(state, year, month) {
    var s = (state && state.settings) || {};
    var ctx = {
      mode: s.mode || 'office', team: s.team || 1, rank: s.rank || '',
      rates: s.rates || DEFAULT_RATES, rateYear: s.rateYear, rank2: s.rank,
      holidays: mergeHolidays(s.extraHolidays), data: (state && state.data) || {},
      jointMinutes: s.jointMinutes == null ? 30 : s.jointMinutes,
      centerSchedule: s.centerSchedule, officeSchedule: s.officeSchedule
    };
    var res = computeMonth(year, month, ctx);
    var rank = s.rank || '';

    var sheet1 = [['연번', '계급', '성명', '일자', '구분', '휴가일수', '근무구분', '실제시간(m)', '환산시간(m)']];
    var sheet3 = [['연번', '계급', '성명', '근무일자', '시작시간', '종료시간', '수당시간(m)', '근무내역', '비고']];
    var sheet5 = [['연번', '성명', '주민번호', '출근미달일수', '시간외수당(실적시간)', '휴일근무수당(일수)', '야간근무수당(시간)']];

    if (res.mode !== 'desk') {
      var n1 = 0, n3 = 0;
      res.days.forEach(function (day) {
        var daily = (ctx.data[day.date]) || {};
        if (SHIFT_MIN[day.shift]) {
          (daily.attendance || []).forEach(function (e) {
            var sp = attendanceSpec(e, day.shift);
            if (!sp) return;
            n1++;
            sheet1.push([
              n1, rank, '', day.date, sp.type,
              sp.leaveDays ? sp.leaveDays : '',
              sp.scope === '반일' ? '반일(' + sp.half + ')' : sp.scope,
              sp.actualMin, sp.creditMin
            ]);
          });
        } else {
          (daily.extra || []).forEach(function (x) {
            var sp = extraSpec(x);
            if (!sp) return;
            n3++;
            sheet3.push([n3, rank, '', day.date, x.start || '', x.end || '', sp.minutes, x.memo || '', '']);
          });
        }
      });
      sheet5.push([1, '', '', 0, res.overtimeHours, res.holidayWorkDays, res.nightHours]);
    } else {
      sheet5.push([1, '', '', 0, res.desk.paidHours, 0, 0]);
    }

    return [
      { name: '1. 근무상황', rows: sheet1 },
      { name: '3. 비번일 시간외근무', rows: sheet3 },
      { name: '5. 시스템 업로드', rows: sheet5 }
    ];
  }

  function csvEscape(v) {
    var s = v == null ? '' : String(v);
    if (/^[=+@-]/.test(s)) s = "'" + s;
    if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function toCSV(rows) {
    return rows.map(function (r) { return r.map(csvEscape).join(','); }).join('\r\n');
  }

  /* -------------------------- 미니 XLSX 작성기 -------------------------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function utf8Bytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xC0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
        var c2 = str.charCodeAt(i + 1);
        var cp = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
        out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
        i++;
      } else { out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
    }
    return new Uint8Array(out);
  }
  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  function colName(i) {
    var s = ''; i++;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  function sheetXml(rows) {
    var out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
    rows.forEach(function (row, r) {
      out += '<row r="' + (r + 1) + '">';
      row.forEach(function (v, c) {
        if (v == null || v === '') return;
        var ref = colName(c) + (r + 1);
        if (typeof v === 'number' && isFinite(v)) out += '<c r="' + ref + '" t="n"><v>' + v + '</v></c>';
        else out += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>';
      });
      out += '</row>';
    });
    out += '</sheetData></worksheet>';
    return out;
  }
  function sanitizeSheetName(name, idx) {
    var n = String(name || ('시트' + (idx + 1))).replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31);
    return n || ('시트' + (idx + 1));
  }

  // ZIP(저장 방식) 작성 후 Uint8Array 반환
  function zipStore(files) {
    var parts = [], central = [], offset = 0;
    function d16(v) { return [v & 255, (v >> 8) & 255]; }
    function d32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var nameBytes = utf8Bytes(f.name), data = f.data, crc = crc32(data);
      var lh = [].concat(d32(0x04034b50), d16(20), d16(0x0800), d16(0), d16(0), d16(0),
        d32(crc), d32(data.length), d32(data.length), d16(nameBytes.length), d16(0));
      parts.push(new Uint8Array(lh), nameBytes, data);
      var ch = [].concat(d32(0x02014b50), d16(20), d16(20), d16(0x0800), d16(0), d16(0), d16(0),
        d32(crc), d32(data.length), d32(data.length), d16(nameBytes.length), d16(0), d16(0), d16(0), d16(0),
        d32(0), d32(offset));
      central.push(new Uint8Array(ch), nameBytes);
      offset += lh.length + nameBytes.length + data.length;
    });
    var cdSize = central.reduce(function (s, a) { return s + a.length; }, 0);
    var end = new Uint8Array([].concat(d32(0x06054b50), d16(0), d16(0), d16(files.length), d16(files.length),
      d32(cdSize), d32(offset), d16(0)));
    var all = parts.concat(central, [end]);
    var total = all.reduce(function (s, a) { return s + a.length; }, 0);
    var out = new Uint8Array(total), pos = 0;
    all.forEach(function (a) { out.set(a, pos); pos += a.length; });
    return out;
  }

  // sheets: [{ name, rows }] → xlsx(Uint8Array)
  function buildXlsx(sheets) {
    var n = sheets.length;
    var names = sheets.map(function (s, i) { return sanitizeSheetName(s.name, i); });
    var files = [];
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
    for (var i = 0; i < n; i++) {
      ct += '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    }
    ct += '</Types>';
    files.push({ name: '[Content_Types].xml', data: utf8Bytes(ct) });
    files.push({
      name: '_rels/.rels',
      data: utf8Bytes('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>')
    });

    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>';
    for (var j = 0; j < n; j++) {
      wb += '<sheet name="' + xmlEsc(names[j]) + '" sheetId="' + (j + 1) + '" r:id="rId' + (j + 1) + '"/>';
    }
    wb += '</sheets></workbook>';
    files.push({ name: 'xl/workbook.xml', data: utf8Bytes(wb) });

    var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    for (var k = 0; k < n; k++) {
      wbRels += '<Relationship Id="rId' + (k + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (k + 1) + '.xml"/>';
    }
    wbRels += '<Relationship Id="rId' + (n + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
    wbRels += '</Relationships>';
    files.push({ name: 'xl/_rels/workbook.xml.rels', data: utf8Bytes(wbRels) });

    files.push({
      name: 'xl/styles.xml',
      data: utf8Bytes('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="1"><font><sz val="11"/><name val="맑은 고딕"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
        '</styleSheet>')
    });

    for (var m = 0; m < n; m++) {
      files.push({ name: 'xl/worksheets/sheet' + (m + 1) + '.xml', data: utf8Bytes(sheetXml(sheets[m].rows)) });
    }
    return zipStore(files);
  }

  /* ------------------------------------------------------------------ *
   * 공개 API
   * ------------------------------------------------------------------ */
  return {
    // 상수
    BASE_DAY: BASE_DAY, TRANSITION: TRANSITION, FOUR_PATTERN: FOUR_PATTERN, FOUR_OFFSETS: FOUR_OFFSETS,
    SHIFT_LABELS: SHIFT_LABELS, SHIFT_MIN: SHIFT_MIN, SHIFT_WINDOW: SHIFT_WINDOW, HANDOVER: HANDOVER,
    NIGHT_WINDOW: NIGHT_WINDOW, HOLIDAY_WINDOW: HOLIDAY_WINDOW, DAY_MINUTES: DAY_MINUTES,
    DAY_LEAVE_TYPES: DAY_LEAVE_TYPES, PARTIAL_TYPES: PARTIAL_TYPES, ATTENDANCE_TYPES: ATTENDANCE_TYPES,
    TIME_ONLY_TYPES: TIME_ONLY_TYPES, RANKS: RANKS,
    DEFAULT_RATES: DEFAULT_RATES, DEFAULT_HOLIDAYS: DEFAULT_HOLIDAYS, DEFAULT_COLORS: DEFAULT_COLORS,

    // 날짜 유틸
    ymd: ymd, dateToNum: dateToNum, numToDate: numToDate, addDays: addDays, dow: dow,
    daysInMonth: daysInMonth, monthDates: monthDates, isValidDate: isValidDate,
    toMin: toMin, minToHHMM: minToHHMM, minutesToText: minutesToText,

    // 근무표
    DEFAULT_CENTER_SCHEDULE: DEFAULT_CENTER_SCHEDULE, DEFAULT_OFFICE_SCHEDULE: DEFAULT_OFFICE_SCHEDULE,
    OFFICE_PATTERN_LABELS: OFFICE_PATTERN_LABELS, FOUR_PATTERNS: FOUR_PATTERNS, DEFAULT_OFFICE_PATTERN: DEFAULT_OFFICE_PATTERN,
    normalizeCenterSchedule: normalizeCenterSchedule, normalizeOfficeSchedule: normalizeOfficeSchedule,
    normalizeOfficePattern: normalizeOfficePattern, isValidOfficePattern: isValidOfficePattern,
    normalizeSchedules: normalizeSchedules, isValidCenterOrder: isValidCenterOrder, isValidOfficeOffsets: isValidOfficeOffsets,
    dayIndex: dayIndex, centerDutyTeam: centerDutyTeam, getShift: getShift, getCounterpart: getCounterpart,
    shiftTimeText: shiftTimeText, shiftHoursHours: shiftHoursHours,

    // 공휴일
    mergeHolidays: mergeHolidays, isWeekend: isWeekend, isHoliday: isHoliday, holidayName: holidayName,
    countBasicWorkDays: countBasicWorkDays,

    // 복무·추가근무·공동근무
    attendanceSpec: attendanceSpec, extraSpec: extraSpec, unionLength: unionLength,
    handoverWindow: handoverWindow, jointDuty: jointDuty, jointDutyAuto: jointDutyAuto, jointDutySequence: jointDutySequence,

    // 내근
    deskOvertime: deskOvertime, deskPaidHours: deskPaidHours,

    // 단가·계산
    floor10: floor10, rateYearFor: rateYearFor, getRate: getRate,
    computeDay: computeDay, computeMonth: computeMonth, annualLeaveSummary: annualLeaveSummary,

    // 일정
    expandEvents: expandEvents, eventOverlapsShift: eventOverlapsShift, addMonthsAnchored: addMonthsAnchored,

    // 내보내기
    buildExportSheets: buildExportSheets, toCSV: toCSV, csvEscape: csvEscape,
    buildXlsx: buildXlsx, utf8Bytes: utf8Bytes, crc32: crc32
  };
});
