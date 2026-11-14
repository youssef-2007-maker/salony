// Unit tests for the walk-in wait-time estimator. Run: node test/waitTime.test.js
const assert = require('assert');
const { estimateWait, parseDurationMin, parseHours, parseClockMin } = require('../lib/waitTime');

let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log('ok -', name); };
const NOW = Date.parse('2026-11-14T18:00:00Z');
const at = (h, m = 0) => h * 60 + m;
const base = { nowMs: NOW, nowMin: at(20), hours: 'Open daily 10:00 AM – 11:00 PM', avgServiceMin: 30, chairs: 1 };
const fresh = new Date(NOW - 5 * 60000).toISOString();

t('parses durations', () => {
  assert.strictEqual(parseDurationMin('45 min'), 45);
  assert.strictEqual(parseDurationMin('1 hr'), 60);
  assert.strictEqual(parseDurationMin('1h 30m'), 90);
  assert.strictEqual(parseDurationMin('90'), 90);
  assert.strictEqual(parseDurationMin('soon'), null);
});
t('parses clock + hours', () => {
  assert.strictEqual(parseClockMin('11:00 AM'), 660);
  assert.strictEqual(parseClockMin('12:30 AM'), 30);
  assert.strictEqual(parseClockMin('12:00 PM'), 720);
  assert.deepStrictEqual(parseHours('Open daily 10:00 AM – 11:00 PM'), { open: 600, close: 1380 });
  assert.deepStrictEqual(parseHours('12 PM - 2 AM'), { open: 720, close: 120 });
});
t('empty salon is free now', () => {
  const r = estimateWait(base);
  assert.strictEqual(r.level, 'free'); assert.strictEqual(r.waitMin, 0); assert.strictEqual(r.label, 'Free now');
});
t('closed outside opening hours', () => {
  const r = estimateWait({ ...base, nowMin: at(8) });
  assert.strictEqual(r.level, 'closed'); assert.strictEqual(r.label, 'Closed now');
});
t('opening hours past midnight', () => {
  assert.strictEqual(estimateWait({ ...base, hours: '12 PM - 2 AM', nowMin: at(1) }).level, 'free');
  assert.strictEqual(estimateWait({ ...base, hours: '12 PM - 2 AM', nowMin: at(3) }).level, 'closed');
});
t('2 waiting, 1 chair, 30 min cuts ≈ 75 min', () => {
  // in chair: ~15 min left, then 2 × 30
  const r = estimateWait({ ...base, queue: 2, queueUpdatedAt: fresh });
  assert.strictEqual(r.waitMin, 75); assert.strictEqual(r.level, 'very_busy');
});
t('more chairs = shorter wait', () => {
  const r = estimateWait({ ...base, queue: 2, queueUpdatedAt: fresh, chairs: 3 });
  assert.ok(r.waitMin <= 20, r.waitMin); assert.ok(['free', 'short'].includes(r.level));
});
t('a booking about to start goes first', () => {
  const r = estimateWait({ ...base, bookings: [{ startMin: at(20, 10), durationMin: 45 }] });
  assert.strictEqual(r.waitMin, 55); // booking 20:10–20:55
});
t('booking far away does not block a quick walk-in', () => {
  const r = estimateWait({ ...base, bookings: [{ startMin: at(21, 30), durationMin: 30 }] });
  assert.strictEqual(r.waitMin, 0);
});
t('booking in progress occupies the chair', () => {
  const r = estimateWait({ ...base, bookings: [{ startMin: at(19, 45), durationMin: 30 }] });
  assert.strictEqual(r.waitMin, 15);
});
t('stale queue (older than 3h) is ignored', () => {
  const old = new Date(NOW - 4 * 3600000).toISOString();
  assert.strictEqual(estimateWait({ ...base, queue: 5, queueUpdatedAt: old }).waitMin, 0);
});
t('barber "very busy" wins over the maths', () => {
  const r = estimateWait({ ...base, manualStatus: 'very_busy', manualUntil: new Date(NOW + 3600000).toISOString() });
  assert.strictEqual(r.level, 'very_busy'); assert.ok(r.waitMin >= 60); assert.ok(r.manual);
});
t('barber "busy" sets at least busy', () => {
  const r = estimateWait({ ...base, manualStatus: 'busy', manualUntil: new Date(NOW + 3600000).toISOString() });
  assert.strictEqual(r.level, 'busy'); assert.ok(r.waitMin >= 25);
});
t('barber "free" with nobody waiting = no wait', () => {
  const r = estimateWait({ ...base, manualStatus: 'free', manualUntil: new Date(NOW + 3600000).toISOString(),
    bookings: [{ startMin: at(20, 5), durationMin: 30 }] });
  assert.strictEqual(r.waitMin, 0);
});
t('barber "closed" wins even inside hours', () => {
  const r = estimateWait({ ...base, manualStatus: 'closed', manualUntil: new Date(NOW + 3600000).toISOString() });
  assert.strictEqual(r.level, 'closed');
});
t('barber "free" opens outside listed hours', () => {
  const r = estimateWait({ ...base, nowMin: at(23, 30), manualStatus: 'free', manualUntil: new Date(NOW + 3600000).toISOString() });
  assert.strictEqual(r.level, 'free');
});
t('expired manual status falls back to automatic', () => {
  const r = estimateWait({ ...base, manualStatus: 'very_busy', manualUntil: new Date(NOW - 60000).toISOString() });
  assert.strictEqual(r.level, 'free'); assert.strictEqual(r.manual, false);
});
t('unknown hours text still estimates', () => {
  const r = estimateWait({ ...base, hours: 'Ask us', queue: 1, queueUpdatedAt: fresh });
  assert.strictEqual(r.waitMin, 45); assert.strictEqual(r.label, '~45 min wait');
});
console.log(`\n${passed} passed`);
