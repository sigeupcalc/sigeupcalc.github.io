// node calc.test.js
const assert = require('assert');
const c = require('./calc.js');
const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

// 주 40시간 최저임금 월급 = 209시간 × 10,700 = 2,236,300 (공식 월 환산액)
assert.strictEqual(c.monthlyWage(10700, 40).gross, 2236300);
assert.strictEqual(c.juhyuHours(14), 0);
assert.strictEqual(c.juhyuHours(20), 4);
assert.strictEqual(c.juhyuHours(50), 8);
near(c.juhyuPay(10700, 20), 42800);
near(c.monthlyWage(10000, 20, 'freelance').deduct, c.monthlyWage(10000, 20).gross * 0.033);

const s = c.severance('2025-01-01', '2026-01-01', 9000000);
assert.ok(s.eligible);
assert.strictEqual(s.serviceDays, 365);
assert.strictEqual(s.days3m, 92); // 10/1~12/31
near(s.amount, 9000000 / 92 * 30);
assert.ok(!c.severance('2025-06-01', '2026-01-01', 9000000).eligible);

assert.strictEqual(c.annualLeave('2026-01-15', '2026-06-15').days, 5);
assert.strictEqual(c.annualLeave('2026-01-15', '2026-06-14').days, 4);
assert.strictEqual(c.annualLeave('2025-01-01', '2026-01-01').days, 15);
assert.strictEqual(c.annualLeave('2023-01-01', '2026-01-01').days, 16);
assert.strictEqual(c.annualLeave('1990-01-01', '2026-01-01').days, 25);

// 만 나이
assert.strictEqual(c.manAge('2000-05-10', '2027-05-09').age, 26);
assert.strictEqual(c.manAge('2000-05-10', '2027-05-10').age, 27);
assert.strictEqual(c.manAge('2000-05-10', '2027-05-09').yearAge, 27);
assert.strictEqual(c.manAge('2000-05-10', '2027-05-09').daysToBirthday, 1);
assert.strictEqual(c.manAge('2000-05-10', '2027-05-10').daysToBirthday, 366); // 2027-05-10 → 2028-05-10 (2028 윤년)
assert.strictEqual(c.manAge('2026-12-31', '2027-01-01').age, 0);
assert.strictEqual(c.manAge('2026-12-31', '2027-01-01').yearAge, 1);
assert.strictEqual(c.manAge('2004-02-29', '2027-02-28').age, 22);
assert.strictEqual(c.manAge('2004-02-29', '2027-03-01').age, 23);
assert.strictEqual(c.manAge('2004-02-29', '2027-02-28').daysToBirthday, 1);

// 전역일
assert.strictEqual(c.discharge('2026-01-05', 18, '2026-01-05').end, '2027-07-04'); // 육군
assert.strictEqual(c.discharge('2026-03-02', 21, '2026-03-02').end, '2027-12-01'); // 공군
assert.strictEqual(c.discharge('2026-08-31', 18, '2026-08-31').end, '2028-02-29'); // 2028-02-31 없음 → 말일
assert.strictEqual(c.discharge('2026-04-01', 20, '2026-04-01').end, '2027-11-30'); // 해군, 1일 입영 → 전달 말일
const dc = c.discharge('2027-01-01', 18, '2027-01-10');
assert.strictEqual(dc.totalDays, 547); // 2027-01-01 ~ 2028-06-30: 365 + 182(2028 윤년 1~6월)
assert.strictEqual(dc.served, 10);
assert.strictEqual(dc.left, 537);
assert.strictEqual(c.discharge('2027-01-01', 18, '2026-12-01').served, 0);
console.log('ok');
