// Walk-in wait-time estimator.
//
// Answers "if I walk into this salon now, how long until I'm in the chair?"
// from what we know:
//   • walk-ins already waiting (the barber taps + / − on their dashboard)
//   • booked appointments in the next hours (they take priority over walk-ins)
//   • how long this salon's services take on average
//   • how many chairs / barbers are working
//   • opening hours
//   • the barber's own status (Free / Busy / Very busy / Closed), which always
//     wins over the maths and expires on its own so it never goes stale.
//
// Pure functions only — no DB access — so it is easy to test.

const LEVELS = ['free', 'short', 'busy', 'very_busy'];
const MANUAL_STATUSES = ['free', 'busy', 'very_busy', 'closed'];
const QUEUE_STALE_MIN = 180; // a queue count older than 3h is ignored
const DEFAULT_SERVICE_MIN = 30;

// "45 min", "1 hr", "1h 30m", "1.5 hours", "90" → minutes
function parseDurationMin(text) {
  if (text == null) return null;
  const s = String(text).toLowerCase();
  let total = 0;
  let found = false;
  const h = s.match(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours)\b/);
  if (h) { total += parseFloat(h[1]) * 60; found = true; }
  const m = s.match(/(\d+)\s*(m|min|mins|minute|minutes)\b/);
  if (m) { total += parseInt(m[1], 10); found = true; }
  if (!found) {
    const n = s.match(/^\s*(\d+)\s*$/);
    if (n) { total = parseInt(n[1], 10); found = true; }
  }
  return found && total > 0 ? Math.round(total) : null;
}

// "11:00 AM" / "2:30 pm" / "14:30" → minutes since midnight
function parseClockMin(text) {
  if (!text) return null;
  const t = String(text).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i);
  if (!t) return null;
  let h = parseInt(t[1], 10);
  const min = t[2] ? parseInt(t[2], 10) : 0;
  const ap = t[3] ? t[3][0].toLowerCase() : null;
  if (ap === 'p' && h < 12) h += 12;
  if (ap === 'a' && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

// "Open daily 10:00 AM – 11:00 PM" → { open: 600, close: 1380 }
// Handles closing after midnight ("12 PM – 2 AM"). Returns null if unparseable.
function parseHours(text) {
  if (!text) return null;
  const re = /(\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?)/gi;
  const times = String(text).match(re);
  if (!times || times.length < 2) return null;
  const open = parseClockMin(times[0].replace(/\./g, ''));
  const close = parseClockMin(times[1].replace(/\./g, ''));
  if (open == null || close == null) return null;
  return { open, close };
}

function isOpenAt(hours, nowMin) {
  if (!hours) return null; // unknown
  const { open, close } = hours;
  if (open === close) return true; // 24h
  if (close > open) return nowMin >= open && nowMin < close;
  return nowMin >= open || nowMin < close; // crosses midnight
}

function minutesSince(iso, nowMs) {
  if (!iso) return Infinity;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? (nowMs - t) / 60000 : Infinity;
}

function round5(n) {
  return Math.max(0, Math.round(n / 5) * 5);
}

function levelFor(waitMin) {
  if (waitMin <= 10) return 'free';
  if (waitMin <= 30) return 'short';
  if (waitMin <= 60) return 'busy';
  return 'very_busy';
}

function formatWait(min) {
  if (min <= 0) return 'No wait';
  if (min < 60) return `~${min} min wait`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `~${h}h ${m}m wait` : `~${h}h wait`;
}

function labelFor(level, waitMin) {
  switch (level) {
    case 'closed': return 'Closed now';
    case 'free': return waitMin > 0 ? formatWait(waitMin) : 'Free now';
    case 'very_busy': return `Very busy · ${formatWait(waitMin).replace(' wait', '')}`;
    default: return formatWait(waitMin);
  }
}

/**
 * @param {object} p
 * @param {number} p.nowMin           minutes since local midnight
 * @param {number} p.nowMs            epoch ms (for staleness checks)
 * @param {string} [p.hours]          salon opening-hours text
 * @param {string} [p.manualStatus]   'free' | 'busy' | 'very_busy' | 'closed' | null
 * @param {string} [p.manualUntil]    ISO time the manual status expires
 * @param {number} [p.queue]          walk-ins waiting
 * @param {string} [p.queueUpdatedAt] ISO time the queue was last set
 * @param {number} [p.chairs]         chairs / barbers working
 * @param {number} [p.avgServiceMin]  typical service length
 * @param {{startMin:number,durationMin:number}[]} [p.bookings] today's upcoming bookings
 */
function estimateWait(p) {
  const nowMin = p.nowMin;
  const nowMs = p.nowMs ?? Date.now();
  const chairs = Math.max(1, Math.min(20, parseInt(p.chairs, 10) || 1));
  const avg = Math.max(5, Math.min(240, p.avgServiceMin || DEFAULT_SERVICE_MIN));

  const manualActive =
    MANUAL_STATUSES.includes(p.manualStatus) &&
    (!p.manualUntil || new Date(p.manualUntil).getTime() > nowMs);
  const manual = manualActive ? p.manualStatus : null;

  const queueFresh = minutesSince(p.queueUpdatedAt, nowMs) <= QUEUE_STALE_MIN;
  const queue = queueFresh ? Math.max(0, Math.min(50, parseInt(p.queue, 10) || 0)) : 0;

  const hours = parseHours(p.hours);
  const open = isOpenAt(hours, nowMin);

  const bookings = (p.bookings || [])
    .filter((b) => b && Number.isFinite(b.startMin))
    .map((b) => ({ start: b.startMin, dur: Math.max(5, b.durationMin || avg) }))
    .filter((b) => b.start + b.dur > nowMin) // ignore ones already finished
    .sort((a, b) => a.start - b.start);

  const details = {
    queue,
    chairs,
    avgServiceMin: avg,
    upcomingBookings: bookings.filter((b) => b.start >= nowMin && b.start < nowMin + 120).length,
  };

  // Closed: barber said so, or outside opening hours (unless the barber has
  // explicitly marked themselves open right now).
  if (manual === 'closed' || (open === false && !manual)) {
    return { level: 'closed', waitMin: null, label: labelFor('closed'), manual: manual === 'closed', open: false, details };
  }

  // ── Simulate the chairs ────────────────────────────────────────────────
  // Every chair is free "now" unless someone is in it. If people are waiting
  // or the barber says they're busy, assume each chair is mid-cut.
  const chairFree = new Array(chairs).fill(nowMin);
  if (queue > 0 || manual === 'busy' || manual === 'very_busy') {
    for (let i = 0; i < chairs; i++) chairFree[i] = nowMin + avg / 2;
  }
  // Bookings in progress right now occupy a chair until they end.
  const pending = [];
  for (const b of bookings) {
    if (b.start <= nowMin) {
      const i = chairFree.indexOf(Math.min(...chairFree));
      chairFree[i] = Math.max(chairFree[i], b.start + b.dur);
    } else {
      pending.push(b);
    }
  }

  // Walk-ins ahead of you, then you. Booked customers keep their slot: if a
  // walk-in wouldn't finish before the next booking starts, the booking
  // goes first on that chair.
  let walkInsLeft = queue + 1;
  let yourStart = nowMin;
  let guard = 0;
  while (walkInsLeft > 0 && guard++ < 500) {
    let c = 0;
    for (let i = 1; i < chairs; i++) if (chairFree[i] < chairFree[c]) c = i;
    const t = chairFree[c];
    const next = pending[0];
    if (next && next.start < t + avg) {
      pending.shift();
      chairFree[c] = Math.max(t, next.start) + next.dur;
      continue;
    }
    walkInsLeft -= 1;
    if (walkInsLeft === 0) yourStart = t;
    else chairFree[c] = t + avg;
  }

  let waitMin = round5(yourStart - nowMin);

  // ── The barber's own status always wins ─────────────────────────────────
  if (manual === 'free') waitMin = queue === 0 ? 0 : waitMin;
  if (manual === 'busy') waitMin = Math.max(waitMin, 25);
  if (manual === 'very_busy') waitMin = Math.max(waitMin, 60);

  let level = levelFor(waitMin);
  if (manual === 'busy' && LEVELS.indexOf(level) < LEVELS.indexOf('busy')) level = 'busy';
  if (manual === 'very_busy') level = 'very_busy';

  return { level, waitMin, label: labelFor(level, waitMin), manual: !!manual, open: open !== false, details };
}

module.exports = {
  estimateWait,
  parseDurationMin,
  parseClockMin,
  parseHours,
  isOpenAt,
  MANUAL_STATUSES,
  DEFAULT_SERVICE_MIN,
};
