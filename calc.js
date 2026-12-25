// 2027년 기준 수치. 매년 1월에 갱신할 것.
const RATES = {
  year: 2027,
  minWage: 10700,
  pension: 0.05,          // 국민연금 근로자 몫 (총 10%의 절반, 2025 연금개혁 법정 인상분)
  health: 0.03595,        // 건강보험 근로자 몫 (7.19% 동결)
  ltcOfHealth: 0.139,     // 장기요양 = 건강보험료 × 13.90%
  employment: 0.009,      // 고용보험 근로자 몫
  freelance: 0.033,       // 사업소득 원천징수 3% + 지방소득세 0.3%
  // 병 의무복무기간(개월). 병무청 FAQ 기준, 2021년 12월 단축 완료 후 변동 없음
  serviceMonths: { 육군: 18, 해병대: 18, 해군: 20, 공군: 21, 사회복무요원: 21 },
};
const WEEKS_PER_MONTH = 365 / 7 / 12; // ≈ 4.345

const won = n => Math.round(n).toLocaleString('ko-KR') + '원';

// 주휴시간: 주 15시간 이상일 때 (주 근로시간 / 40) × 8, 최대 8시간
function juhyuHours(weeklyHours) {
  if (weeklyHours < 15) return 0;
  return Math.min(weeklyHours, 40) / 40 * 8;
}

function juhyuPay(hourly, weeklyHours) {
  return hourly * juhyuHours(weeklyHours);
}

// shortcut: 4대보험만 빼고 근로소득세(간이세액표)는 계산하지 않음, 연봉 실수령액 계산기를 만들 때 세액표 추가
function insurance(monthly) {
  const pension = monthly * RATES.pension;
  const health = monthly * RATES.health;
  const ltc = health * RATES.ltcOfHealth;
  const employment = monthly * RATES.employment;
  return { pension, health, ltc, employment, total: pension + health + ltc + employment };
}

function monthlyWage(hourly, weeklyHours, deduction) {
  const paidWeekly = weeklyHours + juhyuHours(weeklyHours);
  // 월 유급시간은 정수로 반올림하는 게 관행 (주 40시간 → 209시간)
  const monthlyHours = Math.round(paidWeekly * WEEKS_PER_MONTH);
  const gross = hourly * monthlyHours;
  let deduct = 0, detail = null;
  if (deduction === 'freelance') deduct = gross * RATES.freelance;
  if (deduction === 'insurance') { detail = insurance(gross); deduct = detail.total; }
  return { gross, deduct, net: gross - deduct, detail, paidWeekly, monthlyHours };
}

const DAY = 86400000;
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((b - a) / DAY);
function minusMonths(t, n) {
  const d = new Date(t);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime();
}

// 퇴직일 = 마지막 근무일의 다음 날. 평균임금 = (3개월 임금 + 상여·연차수당의 3/12) / 3개월 총일수
function severance(startStr, endStr, wage3m, bonusYear = 0, leavePayYear = 0) {
  const start = parseDate(startStr), end = parseDate(endStr);
  const serviceDays = daysBetween(start, end);
  const days3m = daysBetween(minusMonths(end, 3), end);
  const avgDaily = (wage3m + (bonusYear + leavePayYear) * 3 / 12) / days3m;
  const eligible = serviceDays >= 365;
  return { serviceDays, days3m, avgDaily, eligible, amount: eligible ? avgDaily * 30 * serviceDays / 365 : 0 };
}

// 입사일과 기준일로 이번 해에 생기는 연차 (개근 가정)
function annualLeave(startStr, refStr) {
  const start = new Date(parseDate(startStr)), ref = new Date(parseDate(refStr));
  let months = (ref.getUTCFullYear() - start.getUTCFullYear()) * 12 + ref.getUTCMonth() - start.getUTCMonth();
  if (ref.getUTCDate() < start.getUTCDate()) months--;
  if (months < 0) return { years: 0, months: 0, days: 0 };
  const years = Math.floor(months / 12);
  if (years < 1) return { years, months, days: Math.min(months, 11) };
  return { years, months, days: Math.min(15 + Math.floor((years - 1) / 2), 25) };
}

// 만 나이: 출생일 0살, 생일마다 +1 (민법 제158조). 연 나이: 기준연도 - 출생연도 (병역법·청소년보호법)
function manAge(birthStr, refStr) {
  const b = new Date(parseDate(birthStr)), r = new Date(parseDate(refStr));
  const by = b.getUTCFullYear(), bm = b.getUTCMonth(), bd = b.getUTCDate();
  const ry = r.getUTCFullYear();
  const passed = r.getUTCMonth() > bm || (r.getUTCMonth() === bm && r.getUTCDate() >= bd);
  const age = ry - by - (passed ? 0 : 1);
  // 다음 생일: 2월 29일생은 평년엔 3월 1일 (Date.UTC가 자동으로 넘김)
  const next = Date.UTC(passed ? ry + 1 : ry, bm, bd);
  return { age, yearAge: ry - by, daysToBirthday: daysBetween(r.getTime(), next) };
}

// 전역일: 입영일부터 n개월 (민법 제160조). 만료일에 해당하는 날의 전날, 그 달에 그날이 없으면 그 달 말일
function discharge(enlistStr, months, refStr) {
  const start = parseDate(enlistStr), d = new Date(start);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + months, day = d.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const end = day > last ? Date.UTC(y, m, last) : Date.UTC(y, m, day - 1);
  const totalDays = daysBetween(start, end) + 1;
  const served = Math.min(Math.max(daysBetween(start, parseDate(refStr)) + 1, 0), totalDays);
  return { end: new Date(end).toISOString().slice(0, 10), totalDays, served, left: totalDays - served, percent: served / totalDays * 100 };
}

// 대출 상환: 월 이자율 = 연이율 / 12. 원리금균등 월 납입 = P·r(1+r)^n / ((1+r)^n − 1)
function loan(principal, annualRatePct, months, method) {
  const r = annualRatePct / 100 / 12;
  const rows = [];
  let bal = principal;
  const level = r === 0 ? principal / months : principal * r * (1 + r) ** months / ((1 + r) ** months - 1);
  for (let i = 1; i <= months; i++) {
    const interest = bal * r;
    const princ = method === 'equalPrincipal' ? principal / months
      : method === 'bullet' ? (i === months ? bal : 0)
      : level - interest;
    bal -= princ;
    rows.push({ month: i, payment: princ + interest, principal: princ, interest, balance: Math.max(bal, 0) });
  }
  const totalInterest = rows.reduce((a, x) => a + x.interest, 0);
  return { rows, totalInterest, totalPayment: principal + totalInterest };
}

if (typeof module !== 'undefined') module.exports = { RATES, juhyuHours, juhyuPay, insurance, monthlyWage, severance, annualLeave, manAge, discharge, loan, won };
