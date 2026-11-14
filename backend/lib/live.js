// Live status for salons: loads what the wait-time estimator needs for many
// salons at once (three queries total, however many salons are listed — every
// query is a network round trip to the hosted database).
const { db } = require('../db');
const { estimateWait, parseDurationMin, parseClockMin, DEFAULT_SERVICE_MIN } = require('./waitTime');

const TZ = process.env.SALONY_TZ || 'Africa/Cairo';
const MANUAL_STATUS_HOURS = 3; // a manual status expires after this long

// Local date (YYYY-MM-DD) and minutes since local midnight in the salon's city.
function localNow(nowMs = Date.now()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    })
      .formatToParts(new Date(nowMs))
      .map((x) => [x.type, x.value])
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: parseInt(parts.hour, 10) * 60 + parseInt(parts.minute, 10),
  };
}

function median(nums) {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

/** @returns {Map<string, object>} salonId → live status */
function liveForSalons(salonRows, nowMs = Date.now()) {
  const out = new Map();
  if (!salonRows || !salonRows.length) return out;
  const ids = salonRows.map((s) => s.id);
  const marks = ids.map(() => '?').join(',');
  const { date, minutes } = localNow(nowMs);

  const durationsBySalon = new Map();
  for (const row of db.prepare(`SELECT salon_id, duration FROM services WHERE salon_id IN (${marks})`).all(...ids)) {
    const d = parseDurationMin(row.duration);
    if (!d) continue;
    if (!durationsBySalon.has(row.salon_id)) durationsBySalon.set(row.salon_id, []);
    durationsBySalon.get(row.salon_id).push(d);
  }

  const bookingsBySalon = new Map();
  const bookingRows = db
    .prepare(
      `SELECT b.salon_id, b.time, s.duration
         FROM bookings b LEFT JOIN services s ON s.id = b.service_id
        WHERE b.date = ? AND b.status = 'upcoming' AND b.salon_id IN (${marks})`
    )
    .all(date, ...ids);
  // Appointments the barber logged from phone / WhatsApp / in person count
  // exactly like app bookings.
  const offlineRows = db
    .prepare(
      `SELECT salon_id, time, duration_min AS duration FROM offline_appointments
        WHERE date = ? AND status = 'upcoming' AND salon_id IN (${marks})`
    )
    .all(date, ...ids);
  for (const row of [...bookingRows, ...offlineRows]) {
    const startMin = parseClockMin(row.time);
    if (startMin == null) continue;
    if (!bookingsBySalon.has(row.salon_id)) bookingsBySalon.set(row.salon_id, []);
    const durationMin = typeof row.duration === 'number' ? row.duration : parseDurationMin(row.duration);
    bookingsBySalon.get(row.salon_id).push({ startMin, durationMin });
  }

  for (const s of salonRows) {
    const avg = median(durationsBySalon.get(s.id) || []) || DEFAULT_SERVICE_MIN;
    const live = estimateWait({
      nowMin: minutes,
      nowMs,
      hours: s.hours,
      manualStatus: s.live_status,
      manualUntil: s.live_status_until,
      queue: s.walkin_queue,
      queueUpdatedAt: s.walkin_updated_at,
      chairs: s.chairs,
      avgServiceMin: avg,
      bookings: bookingsBySalon.get(s.id) || [],
    });
    out.set(s.id, {
      ...live,
      updatedAt: latest(s.live_updated_at, s.walkin_updated_at),
      manualStatus: live.manual ? s.live_status : null,
    });
  }
  return out;
}

function latest(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return new Date(a) > new Date(b) ? a : b;
}

module.exports = { liveForSalons, localNow, MANUAL_STATUS_HOURS };
