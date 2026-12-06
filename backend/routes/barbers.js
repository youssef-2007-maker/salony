const express = require('express');
const { db } = require('../db');
const { auth, requireRole } = require('../middleware/auth');
const { hasEmail } = require('../lib/validate');

const { liveForSalons, MANUAL_STATUS_HOURS } = require('../lib/live');
const { MANUAL_STATUSES, parseDurationMin, parseClockMin } = require('../lib/waitTime');
const { localNow } = require('../lib/live');

const router = express.Router();

// GET /barbers/me/salon — the salon this barber owns (or null)
router.get('/me/salon', auth(), requireRole('barber'), (req, res) => {
  const salon = db.prepare('SELECT * FROM salons WHERE owner_user_id = ?').get(req.user.sub);
  if (!salon) return res.json(null);
  const services = db
    .prepare('SELECT id, title, duration, details, price FROM services WHERE salon_id = ?')
    .all(salon.id);
  const barbers = db
    .prepare('SELECT id, name, initial, tint, is_any AS isAny FROM barbers WHERE salon_id = ?')
    .all(salon.id)
    .map((b) => ({ ...b, isAny: !!b.isAny }));
  res.json({
    ...salon,
    tags: JSON.parse(salon.tags || '[]'),
    services,
    barbers,
    live: liveForSalons([salon]).get(salon.id),
  });
});

// PATCH /barbers/me/live — the barber's live status for walk-ins.
// Body (all optional):
//   status: 'auto' | 'free' | 'busy' | 'very_busy' | 'closed'
//           (manual statuses expire after a few hours so they never go stale)
//   queue:  number of walk-ins waiting (0–50)
//   chairs: chairs / barbers working (1–20)
router.patch('/me/live', auth(), requireRole('barber'), (req, res) => {
  const salon = db.prepare('SELECT * FROM salons WHERE owner_user_id = ?').get(req.user.sub);
  if (!salon) return res.status(404).json({ error: 'No salon owned' });
  const { status, queue, chairs } = req.body || {};
  const now = new Date();
  const nowIso = now.toISOString();

  if (status !== undefined) {
    if (status !== 'auto' && !MANUAL_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Unknown status' });
    }
    const until = status === 'auto'
      ? null
      : new Date(now.getTime() + MANUAL_STATUS_HOURS * 3600 * 1000).toISOString();
    db.prepare('UPDATE salons SET live_status = ?, live_status_until = ?, live_updated_at = ? WHERE id = ?')
      .run(status === 'auto' ? null : status, until, nowIso, salon.id);
  }
  if (queue !== undefined) {
    const q = parseInt(queue, 10);
    if (!Number.isFinite(q) || q < 0 || q > 50) return res.status(400).json({ error: 'Queue must be 0–50' });
    db.prepare('UPDATE salons SET walkin_queue = ?, walkin_updated_at = ? WHERE id = ?').run(q, nowIso, salon.id);
  }
  if (chairs !== undefined) {
    const c = parseInt(chairs, 10);
    if (!Number.isFinite(c) || c < 1 || c > 20) return res.status(400).json({ error: 'Chairs must be 1–20' });
    db.prepare('UPDATE salons SET chairs = ? WHERE id = ?').run(c, salon.id);
  }

  const fresh = db.prepare('SELECT * FROM salons WHERE id = ?').get(salon.id);
  res.json({
    live: liveForSalons([fresh]).get(fresh.id),
    status: fresh.live_status && fresh.live_status_until && new Date(fresh.live_status_until) > now ? fresh.live_status : 'auto',
    statusUntil: fresh.live_status_until,
    queue: fresh.walkin_queue,
    chairs: fresh.chairs,
  });
});

// ── Walk-ins and appointments made outside the app ────────────────────────

// Start of today in the salon's city, as a UTC timestamp SQLite can compare.
const localDayStartUtc = () => new Date(Date.now() - localNow().minutes * 60000 - (Date.now() % 60000)).toISOString();
const servedToday = (salonId) =>
  db.prepare('SELECT COUNT(*) AS n FROM walkin_log WHERE salon_id = ? AND datetime(served_at) >= datetime(?)')
    .get(salonId, localDayStartUtc()).n;

const mySalonId = (userId) => {
  const s = db.prepare('SELECT id FROM salons WHERE owner_user_id = ?').get(userId);
  return s ? s.id : null;
};

// POST /barbers/me/walkins/served — a walk-in finished: log it and take one
// off the waiting count (if any are waiting).
router.post('/me/walkins/served', auth(), requireRole('barber'), (req, res) => {
  const salonId = mySalonId(req.user.sub);
  if (!salonId) return res.status(404).json({ error: 'No salon owned' });
  const nowIso = new Date().toISOString();
  db.transaction(() => {
    db.prepare('INSERT INTO walkin_log (salon_id) VALUES (?)').run(salonId);
    db.prepare(`UPDATE salons SET walkin_queue = MAX(0, walkin_queue - 1), walkin_updated_at = ? WHERE id = ?`)
      .run(nowIso, salonId);
  })();
  const fresh = db.prepare('SELECT * FROM salons WHERE id = ?').get(salonId);
  res.json({ queue: fresh.walkin_queue, servedToday: servedToday(salonId), live: liveForSalons([fresh]).get(salonId) });
});

function shapeAppt(a) {
  return {
    id: a.id, clientName: a.client_name, clientPhone: a.client_phone, serviceId: a.service_id,
    service: a.service_title, durationMin: a.duration_min, price: a.price, date: a.date,
    time: a.time, source: a.source, status: a.status,
  };
}

// GET /barbers/me/appointments?date=YYYY-MM-DD (default: today, salon time)
router.get('/me/appointments', auth(), requireRole('barber'), (req, res) => {
  const salonId = mySalonId(req.user.sub);
  if (!salonId) return res.json({ date: null, appointments: [], servedToday: 0 });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || '')) ? req.query.date : localNow().date;
  const rows = db.prepare('SELECT * FROM offline_appointments WHERE salon_id = ? AND date = ?').all(salonId, date)
    .map(shapeAppt)
    .sort((a, b) => (parseClockMin(a.time) ?? 0) - (parseClockMin(b.time) ?? 0));
  res.json({ date, appointments: rows, servedToday: servedToday(salonId) });
});

// POST /barbers/me/appointments — log a phone / WhatsApp / in-person booking
router.post('/me/appointments', auth(), requireRole('barber'), (req, res) => {
  const salonId = mySalonId(req.user.sub);
  if (!salonId) return res.status(404).json({ error: 'Create your salon first' });
  const b = req.body || {};
  const clientName = String(b.clientName || '').trim().slice(0, 80);
  const time = String(b.time || '').trim();
  if (!clientName) return res.status(400).json({ error: "Add the client's name" });
  if (parseClockMin(time) == null) return res.status(400).json({ error: 'Pick a time, e.g. 6:30 PM' });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || '')) ? b.date : localNow().date;

  let serviceTitle = String(b.service || '').trim().slice(0, 80);
  let duration = parseInt(b.durationMin, 10) || null;
  let price = Number.isFinite(parseFloat(b.price)) ? parseFloat(b.price) : null;
  let serviceId = null;
  if (b.serviceId) {
    const sv = db.prepare('SELECT * FROM services WHERE id = ? AND salon_id = ?').get(String(b.serviceId), salonId);
    if (!sv) return res.status(400).json({ error: 'Unknown service' });
    serviceId = sv.id;
    serviceTitle = serviceTitle || sv.title;
    duration = duration || parseDurationMin(sv.duration);
    price = price ?? sv.price;
  }
  if (!serviceTitle) serviceTitle = 'Appointment';
  duration = Math.max(5, Math.min(480, duration || 30));
  const source = ['phone', 'whatsapp', 'in_person'].includes(b.source) ? b.source : 'phone';

  const r = db.prepare(`INSERT INTO offline_appointments
      (salon_id, client_name, client_phone, service_id, service_title, duration_min, price, date, time, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(salonId, clientName, String(b.clientPhone || '').trim().slice(0, 30) || null, serviceId, serviceTitle,
      duration, price ?? 0, date, time, source);
  const row = db.prepare('SELECT * FROM offline_appointments WHERE id = ?').get(r.lastInsertRowid);
  res.json(shapeAppt(row));
});

// PATCH /barbers/me/appointments/:id — { status: 'done' | 'cancelled' | 'no_show' | 'upcoming' }
router.patch('/me/appointments/:id', auth(), requireRole('barber'), (req, res) => {
  const salonId = mySalonId(req.user.sub);
  const status = String((req.body || {}).status || '');
  if (!['upcoming', 'done', 'cancelled', 'no_show'].includes(status)) return res.status(400).json({ error: 'Unknown status' });
  const r = db.prepare('UPDATE offline_appointments SET status = ? WHERE id = ? AND salon_id = ?').run(status, req.params.id, salonId);
  if (!r.changes) return res.status(404).json({ error: 'Appointment not found' });
  res.json(shapeAppt(db.prepare('SELECT * FROM offline_appointments WHERE id = ?').get(req.params.id)));
});

// DELETE /barbers/me/appointments/:id
router.delete('/me/appointments/:id', auth(), requireRole('barber'), (req, res) => {
  const salonId = mySalonId(req.user.sub);
  const r = db.prepare('DELETE FROM offline_appointments WHERE id = ? AND salon_id = ?').run(req.params.id, salonId);
  if (!r.changes) return res.status(404).json({ error: 'Appointment not found' });
  res.json({ ok: true });
});

// PATCH /barbers/me/salon — update salon profile (incl. location)
router.patch('/me/salon', auth(), requireRole('barber'), (req, res) => {
  const salon = db.prepare('SELECT * FROM salons WHERE owner_user_id = ?').get(req.user.sub);
  if (!salon) return res.status(404).json({ error: 'No salon owned' });
  const { name, category, address, lat, lng, hours, about, priceLabel, tags } = req.body || {};
  if ([name, address, about].some(hasEmail)) {
    return res.status(400).json({ error: "Please don't put an email address in the salon's name, address or about text." });
  }
  db.prepare(
    `UPDATE salons SET
       name = COALESCE(?, name),
       category = COALESCE(?, category),
       address = COALESCE(?, address),
       lat = COALESCE(?, lat),
       lng = COALESCE(?, lng),
       hours = COALESCE(?, hours),
       about = COALESCE(?, about),
       price_label = COALESCE(?, price_label),
       tags = COALESCE(?, tags)
     WHERE id = ?`
  ).run(
    name ?? null,
    category ?? null,
    address ?? null,
    lat ?? null,
    lng ?? null,
    hours ?? null,
    about ?? null,
    priceLabel ?? null,
    tags ? JSON.stringify(tags) : null,
    salon.id
  );
  res.json({ ok: true });
});

// POST /barbers/me/salon — create a new salon for this barber if they don't have one
router.post('/me/salon', auth(), requireRole('barber'), (req, res) => {
  const existing = db.prepare('SELECT id FROM salons WHERE owner_user_id = ?').get(req.user.sub);
  if (existing) return res.status(409).json({ error: 'Already owns a salon', id: existing.id });

  const { id, name, category, address, lat, lng, hours, about } = req.body || {};
  if ([name, address, about].some(hasEmail)) {
    return res.status(400).json({ error: "Please don't put an email address in the salon's name, address or about text." });
  }
  if (!id || !name || !category || !address || lat == null || lng == null) {
    return res.status(400).json({ error: 'id, name, category, address, lat, lng required' });
  }
  db.prepare(
    `INSERT INTO salons (id, owner_user_id, name, category, address, lat, lng, hours, about)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, req.user.sub, name, category, address, lat, lng, hours || null, about || null);

  // Auto-add a default "Any" barber + the owner as a barber
  db.prepare(
    `INSERT INTO barbers (id, salon_id, user_id, name, initial, tint, is_any)
     VALUES (?, ?, NULL, 'Any', '👤', 0, 1)`
  ).run(`any-${id}`, id);

  const owner = db.prepare('SELECT name FROM users WHERE id = ?').get(req.user.sub);
  db.prepare(
    `INSERT INTO barbers (id, salon_id, user_id, name, initial, tint, is_any)
     VALUES (?, ?, ?, ?, ?, 0, 0)`
  ).run(`${id}-owner`, id, req.user.sub, owner.name, owner.name[0].toUpperCase());

  res.json({ ok: true, id });
});

// POST /barbers/me/services — add a service
router.post('/me/services', auth(), requireRole('barber'), (req, res) => {
  const salon = db.prepare('SELECT id FROM salons WHERE owner_user_id = ?').get(req.user.sub);
  if (!salon) return res.status(400).json({ error: 'No salon yet' });
  const { id, title, duration, details, price } = req.body || {};
  if (!id || !title || !duration || price == null) {
    return res.status(400).json({ error: 'id, title, duration, price required' });
  }
  db.prepare('INSERT INTO services (id, salon_id, title, duration, details, price) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, salon.id, title, duration, details || '', price);
  res.json({ ok: true });
});

// DELETE /barbers/me/services/:id
router.delete('/me/services/:id', auth(), requireRole('barber'), (req, res) => {
  const salon = db.prepare('SELECT id FROM salons WHERE owner_user_id = ?').get(req.user.sub);
  if (!salon) return res.status(400).json({ error: 'No salon yet' });
  db.prepare('DELETE FROM services WHERE id = ? AND salon_id = ?').run(req.params.id, salon.id);
  res.json({ ok: true });
});

module.exports = router;
