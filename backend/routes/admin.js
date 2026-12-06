// Owner / admin API — the app owner's view of the whole business.
//
// Access: any account whose email is listed in ADMIN_EMAILS (comma-separated
// env var). Admins sign in with their normal Salony email + password. Nobody
// else can reach these endpoints, and nothing here is exposed to the app.
const express = require('express');
const { db } = require('../db');
const { auth } = require('../middleware/auth');
const { liveForSalons, localNow } = require('../lib/live');
const { normalizeContactPhone, hasEmail } = require('../lib/validate');

const router = express.Router();

const adminEmails = () =>
  (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

function requireAdmin(req, res, next) {
  const user = db.prepare('SELECT id, email FROM users WHERE id = ?').get(req.user && req.user.sub);
  if (!user || !adminEmails().includes(String(user.email).toLowerCase())) {
    return res.status(403).json({ error: 'Admins only' });
  }
  next();
}

router.use(auth(), requireAdmin);

const num = (v) => Number(v || 0);
const slug = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'salon';

// GET /admin/me — confirms admin access
router.get('/me', (req, res) => {
  res.json({ ok: true, email: req.user.email, name: req.user.name });
});

// GET /admin/stats?days=30
router.get('/stats', (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days || '30', 10) || 30, 7), 365);
  const since = `-${days - 1} days`;

  const users = db.prepare(`SELECT
      SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) AS customers,
      SUM(CASE WHEN role = 'barber' THEN 1 ELSE 0 END) AS barbers,
      SUM(CASE WHEN date(created_at) >= date('now', ?) THEN 1 ELSE 0 END) AS newUsers
    FROM users`).get(since);

  const salons = db.prepare(`SELECT COUNT(*) AS total,
      SUM(CASE WHEN EXISTS (SELECT 1 FROM services sv WHERE sv.salon_id = s.id) THEN 1 ELSE 0 END) AS bookable
    FROM salons s`).get();

  const bookings = db.prepare(`SELECT COUNT(*) AS total,
      SUM(CASE WHEN status = 'upcoming' THEN 1 ELSE 0 END) AS upcoming,
      SUM(CASE WHEN status = 'past' THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN status IN ('cancelled','declined') THEN 1 ELSE 0 END) AS cancelled,
      SUM(CASE WHEN status = 'past' THEN price ELSE 0 END) AS completedValue,
      SUM(CASE WHEN status = 'upcoming' THEN price ELSE 0 END) AS upcomingValue,
      SUM(CASE WHEN date(created_at) >= date('now', ?) THEN 1 ELSE 0 END) AS recent
    FROM bookings`).get(since);

  const offline = db.prepare(`SELECT COUNT(*) AS total,
      SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done,
      SUM(CASE WHEN status = 'done' THEN price ELSE 0 END) AS doneValue,
      SUM(CASE WHEN date(created_at) >= date('now', ?) THEN 1 ELSE 0 END) AS recent
    FROM offline_appointments`).get(since);
  const walkins = db.prepare(`SELECT COUNT(*) AS total,
      SUM(CASE WHEN date(served_at) >= date('now', ?) THEN 1 ELSE 0 END) AS recent
    FROM walkin_log`).get(since);
  const walkinsByDay = db.prepare(`SELECT date(served_at) AS day, COUNT(*) AS n FROM walkin_log
    WHERE date(served_at) >= date('now', ?) GROUP BY day`).all(since);
  const offlineByDay = db.prepare(`SELECT date AS day, COUNT(*) AS n FROM offline_appointments
    WHERE date >= date('now', ?) AND date <= date('now') AND status != 'cancelled' GROUP BY day`).all(since);

  const signupsByDay = db.prepare(`SELECT date(created_at) AS day, COUNT(*) AS n FROM users
    WHERE date(created_at) >= date('now', ?) GROUP BY day`).all(since);
  const bookingsByDay = db.prepare(`SELECT date(created_at) AS day, COUNT(*) AS n FROM bookings
    WHERE date(created_at) >= date('now', ?) GROUP BY day`).all(since);

  // Fill missing days with 0 so charts have a continuous axis.
  const series = (rows) => {
    const map = new Map(rows.map((r) => [r.day, r.n]));
    const out = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
      const key = d.toISOString().slice(0, 10);
      out.push({ day: key, n: num(map.get(key)) });
    }
    return out;
  };

  const topSalons = db.prepare(`SELECT s.id, s.name, COUNT(b.id) AS bookings,
      SUM(CASE WHEN b.status = 'past' THEN b.price ELSE 0 END) AS value
    FROM salons s LEFT JOIN bookings b ON b.salon_id = s.id
    GROUP BY s.id ORDER BY bookings DESC, s.name LIMIT 5`).all();

  const salonRows = db.prepare('SELECT * FROM salons').all();
  const live = liveForSalons(salonRows);
  const liveCounts = { free: 0, short: 0, busy: 0, very_busy: 0, closed: 0 };
  for (const l of live.values()) liveCounts[l.level] = (liveCounts[l.level] || 0) + 1;

  res.json({
    days,
    users: { customers: num(users.customers), barbers: num(users.barbers), newUsers: num(users.newUsers) },
    salons: { total: num(salons.total), bookable: num(salons.bookable) },
    bookings: {
      total: num(bookings.total),
      upcoming: num(bookings.upcoming),
      completed: num(bookings.completed),
      cancelled: num(bookings.cancelled),
      completedValue: num(bookings.completedValue),
      upcomingValue: num(bookings.upcomingValue),
      recent: num(bookings.recent),
    },
    offline: { total: num(offline.total), done: num(offline.done), doneValue: num(offline.doneValue), recent: num(offline.recent) },
    walkins: { total: num(walkins.total), recent: num(walkins.recent) },
    visitsByDay: (() => {
      // Customer visits outside the app: walk-ins served + offline appointments.
      const w = series(walkinsByDay), o = series(offlineByDay);
      return w.map((d, i) => ({ day: d.day, n: d.n + o[i].n }));
    })(),
    signupsByDay: series(signupsByDay),
    bookingsByDay: series(bookingsByDay),
    topSalons: topSalons.map((s) => ({ ...s, bookings: num(s.bookings), value: num(s.value) })),
    liveCounts,
    localNow: localNow(),
  });
});

// GET /admin/salons?q=
router.get('/salons', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  let rows = db.prepare(`SELECT s.*, u.email AS owner_email, u.name AS owner_name,
      (SELECT COUNT(*) FROM services sv WHERE sv.salon_id = s.id) AS service_count,
      (SELECT COUNT(*) FROM bookings b WHERE b.salon_id = s.id) AS booking_count,
      (SELECT COUNT(DISTINCT b.customer_id) FROM bookings b WHERE b.salon_id = s.id) AS customer_count,
      (SELECT COALESCE(SUM(b.price),0) FROM bookings b WHERE b.salon_id = s.id AND b.status = 'past') AS completed_value,
      (SELECT COUNT(*) FROM offline_appointments o WHERE o.salon_id = s.id AND o.status != 'cancelled') AS offline_count,
      (SELECT COUNT(*) FROM walkin_log w WHERE w.salon_id = s.id) AS walkin_count
    FROM salons s LEFT JOIN users u ON u.id = s.owner_user_id
    ORDER BY s.name`).all();
  if (q) {
    rows = rows.filter((s) =>
      [s.name, s.address, s.category, s.owner_email, s.owner_name].some((v) => String(v || '').toLowerCase().includes(q))
    );
  }
  const live = liveForSalons(rows);
  res.json(rows.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    address: s.address,
    hours: s.hours,
    isVerified: !!s.is_verified,
    isHidden: !!s.is_hidden,
    logoUrl: s.logo_image_id ? `/salon-images/${s.logo_image_id}` : null,
    ownerEmail: s.owner_email || null,
    ownerName: s.owner_name || null,
    services: num(s.service_count),
    bookings: num(s.booking_count),
    customers: num(s.customer_count),
    completedValue: num(s.completed_value),
    offlineAppointments: num(s.offline_count),
    walkinsServed: num(s.walkin_count),
    rating: s.rating,
    reviewCount: s.review_count,
    live: live.get(s.id) || null,
  })));
});

// GET /admin/salons/:id — full detail incl. services, customers, recent bookings
router.get('/salons/:id', (req, res) => {
  const s = db.prepare(`SELECT s.*, u.email AS owner_email, u.name AS owner_name, u.phone AS owner_phone
    FROM salons s LEFT JOIN users u ON u.id = s.owner_user_id WHERE s.id = ?`).get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Salon not found' });
  const services = db.prepare('SELECT id, title, duration, details, price FROM services WHERE salon_id = ? ORDER BY price').all(s.id);
  const customers = db.prepare(`SELECT u.id, u.name, u.email, u.phone, COUNT(b.id) AS bookings,
      MAX(b.date) AS lastVisit, SUM(CASE WHEN b.status = 'past' THEN b.price ELSE 0 END) AS spent
    FROM bookings b JOIN users u ON u.id = b.customer_id
    WHERE b.salon_id = ? GROUP BY u.id ORDER BY lastVisit DESC LIMIT 200`).all(s.id);
  const bookings = db.prepare(`SELECT b.id, b.date, b.time, b.service_title AS service, b.price, b.status,
      u.name AS customer FROM bookings b LEFT JOIN users u ON u.id = b.customer_id
    WHERE b.salon_id = ? ORDER BY b.date DESC, b.id DESC LIMIT 100`).all(s.id);
  const offline = db.prepare(`SELECT id, date, time, client_name AS client, client_phone AS phone, service_title AS service,
      price, status, source FROM offline_appointments WHERE salon_id = ? ORDER BY date DESC, id DESC LIMIT 100`).all(s.id);
  const walkinsServed = db.prepare('SELECT COUNT(*) AS n FROM walkin_log WHERE salon_id = ?').get(s.id).n;
  res.json({
    offline,
    walkinsServed: num(walkinsServed),
    id: s.id,
    name: s.name,
    category: s.category,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    hours: s.hours,
    about: s.about,
    isVerified: !!s.is_verified,
    isHidden: !!s.is_hidden,
    chairs: s.chairs,
    phone: s.phone || null,
    ownerPhone: s.owner_phone || null,
    logoUrl: s.logo_image_id ? `/salon-images/${s.logo_image_id}` : null,
    coverUrl: s.cover_image_id ? `/salon-images/${s.cover_image_id}` : null,
    photos: db.prepare("SELECT id FROM salon_images WHERE salon_id = ? AND kind = 'photo' ORDER BY position, id").all(s.id)
      .map((p) => ({ id: p.id, url: `/salon-images/${p.id}` })),
    ownerEmail: s.owner_email || null,
    ownerName: s.owner_name || null,
    services,
    customers: customers.map((c) => ({ ...c, spent: num(c.spent) })),
    bookings,
    live: liveForSalons([s]).get(s.id),
  });
});

function ownerIdFor(email) {
  if (email === undefined) return undefined; // not changing
  if (email === null || String(email).trim() === '') return null; // unassign
  const u = db.prepare('SELECT id, role FROM users WHERE lower(email) = lower(?)').get(String(email).trim());
  if (!u) {
    const err = new Error('No account with that email. Ask the barber to sign up as a Barber first.');
    err.status = 400;
    throw err;
  }
  if (u.role !== 'barber') {
    const err = new Error('That account is a customer account. The owner must sign up as a Barber.');
    err.status = 400;
    throw err;
  }
  const owns = db.prepare('SELECT id FROM salons WHERE owner_user_id = ?').get(u.id);
  return { id: u.id, ownsSalonId: owns ? owns.id : null };
}

function cleanSalonInput(body, { requireAll }) {
  const out = {};
  const str = (k, max = 300) => {
    if (body[k] === undefined) return;
    out[k] = String(body[k] || '').trim().slice(0, max);
  };
  str('name', 80); str('category', 60); str('address', 200); str('hours', 120); str('about', 1000);
  for (const k of ['lat', 'lng']) {
    if (body[k] === undefined || body[k] === '') continue;
    const v = parseFloat(body[k]);
    if (!Number.isFinite(v)) { const e = new Error(`${k} must be a number`); e.status = 400; throw e; }
    out[k] = v;
  }
  if (body.isVerified !== undefined) out.is_verified = body.isVerified ? 1 : 0;
  if (body.isHidden !== undefined) out.is_hidden = body.isHidden ? 1 : 0;
  if (body.phone !== undefined) {
    if (body.phone === null || String(body.phone).trim() === '') out.phone = null;
    else {
      out.phone = normalizeContactPhone(String(body.phone));
      if (!out.phone) { const e = new Error('Salon phone must be a valid number, e.g. 01012345678 or 0223456789'); e.status = 400; throw e; }
    }
  }
  if (['name', 'address', 'about'].some((k) => hasEmail(out[k]))) {
    const e = new Error("Don't put an email address in the name, address or about. Customers would see it."); e.status = 400; throw e;
  }
  if (body.chairs !== undefined) out.chairs = Math.max(1, Math.min(20, parseInt(body.chairs, 10) || 1));
  if (requireAll) {
    for (const k of ['name', 'category', 'address']) {
      if (!out[k]) { const e = new Error(`${k} is required`); e.status = 400; throw e; }
    }
    if (out.lat === undefined || out.lng === undefined) {
      const e = new Error('Location (lat, lng) is required'); e.status = 400; throw e;
    }
  }
  return out;
}

// POST /admin/salons — add a salon (optionally owned by a barber account)
router.post('/salons', (req, res) => {
  try {
    const body = req.body || {};
    const data = cleanSalonInput(body, { requireAll: true });
    const owner = ownerIdFor(body.ownerEmail);
    if (owner && owner.ownsSalonId) {
      return res.status(400).json({ error: 'That barber already owns a salon.' });
    }
    let id = slug(data.name);
    while (db.prepare('SELECT 1 FROM salons WHERE id = ?').get(id)) id = `${slug(data.name)}-${Math.random().toString(36).slice(2, 6)}`;

    const services = Array.isArray(body.services) ? body.services : [];
    db.transaction(() => {
      db.prepare(`INSERT INTO salons (id, owner_user_id, name, category, address, lat, lng, hours, about, is_verified, chairs, phone)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        id, owner ? owner.id : null, data.name, data.category, data.address, data.lat, data.lng,
        data.hours || null, data.about || null, data.is_verified || 0, data.chairs || 1, data.phone || null
      );
      // Every salon needs an "Any barber" option for bookings, like barber-created salons.
      db.prepare(`INSERT INTO barbers (id, salon_id, user_id, name, initial, tint, is_any)
        VALUES (?, ?, NULL, 'Any', '👤', 0, 1)`).run(`any-${id}`, id);
      if (owner) addOwnerBarber(id, owner.id);
      insertServices(id, services);
    })();
    res.json({ ok: true, id });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Could not create salon' });
  }
});

// The salon's owner appears as a bookable barber (same as barber-created salons).
function addOwnerBarber(salonId, userId) {
  const exists = db.prepare('SELECT 1 FROM barbers WHERE salon_id = ? AND user_id = ?').get(salonId, userId);
  if (exists) return;
  const u = db.prepare('SELECT name FROM users WHERE id = ?').get(userId);
  if (!u) return;
  db.prepare(`INSERT INTO barbers (id, salon_id, user_id, name, initial, tint, is_any)
    VALUES (?, ?, ?, ?, ?, 0, 0)`).run(`${salonId}-owner-${userId}`, salonId, userId, u.name, u.name[0].toUpperCase());
}

function insertServices(salonId, services) {
  const ins = db.prepare('INSERT INTO services (id, salon_id, title, duration, details, price) VALUES (?, ?, ?, ?, ?, ?)');
  for (const sv of services) {
    const title = String(sv.title || '').trim().slice(0, 80);
    const duration = String(sv.duration || '').trim().slice(0, 30) || '30 min';
    const price = parseFloat(sv.price);
    if (!title || !Number.isFinite(price) || price < 0) {
      const e = new Error('Each service needs a title and a price'); e.status = 400; throw e;
    }
    ins.run(`${salonId}-${slug(title)}-${Math.random().toString(36).slice(2, 6)}`, salonId, title, duration,
      String(sv.details || '').slice(0, 200), price);
  }
}

// PATCH /admin/salons/:id — edit any salon
router.patch('/salons/:id', (req, res) => {
  try {
    const salon = db.prepare('SELECT id, owner_user_id FROM salons WHERE id = ?').get(req.params.id);
    if (!salon) return res.status(404).json({ error: 'Salon not found' });
    const body = req.body || {};
    const data = cleanSalonInput(body, { requireAll: false });
    const owner = ownerIdFor(body.ownerEmail);
    if (owner && owner.ownsSalonId && owner.ownsSalonId !== salon.id) {
      return res.status(400).json({ error: 'That barber already owns another salon.' });
    }
    if (owner !== undefined) data.owner_user_id = owner ? owner.id : null;
    const keys = Object.keys(data);
    if (keys.length) {
      db.prepare(`UPDATE salons SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`)
        .run(...keys.map((k) => data[k]), salon.id);
    }
    if (owner) addOwnerBarber(salon.id, owner.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Could not update salon' });
  }
});

// POST /admin/salons/:id/services — add services
router.post('/salons/:id/services', (req, res) => {
  try {
    const salon = db.prepare('SELECT id FROM salons WHERE id = ?').get(req.params.id);
    if (!salon) return res.status(404).json({ error: 'Salon not found' });
    const list = Array.isArray(req.body) ? req.body : [req.body || {}];
    db.transaction(() => insertServices(salon.id, list))();
    res.json({ ok: true });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Could not add service' });
  }
});

// DELETE /admin/salons/:id/services/:serviceId
router.delete('/salons/:id/services/:serviceId', (req, res) => {
  const r = db.prepare('DELETE FROM services WHERE id = ? AND salon_id = ?').run(req.params.serviceId, req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Service not found' });
  res.json({ ok: true });
});

// POST /admin/salons/:id/images  { kind: 'logo'|'cover'|'photo', dataUrl }
// The admin page shrinks pictures before sending them (logo 512px, others
// 1600px), so each is a few hundred KB at most.
const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const MAX_PHOTOS = 12;
router.post('/salons/:id/images', (req, res) => {
  const salon = db.prepare('SELECT id FROM salons WHERE id = ?').get(req.params.id);
  if (!salon) return res.status(404).json({ error: 'Salon not found' });
  const { kind, dataUrl } = req.body || {};
  if (!['logo', 'cover', 'photo'].includes(kind)) return res.status(400).json({ error: 'kind must be logo, cover or photo' });
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return res.status(400).json({ error: 'Upload a JPG, PNG or WebP picture.' });
  if (Buffer.byteLength(m[2], 'base64') > MAX_IMAGE_BYTES) return res.status(400).json({ error: 'That picture is too large (max 1.5 MB).' });
  if (kind === 'photo') {
    const n = db.prepare("SELECT COUNT(*) AS n FROM salon_images WHERE salon_id = ? AND kind = 'photo'").get(salon.id).n;
    if (n >= MAX_PHOTOS) return res.status(400).json({ error: `A salon can have up to ${MAX_PHOTOS} photos. Remove one first.` });
  }
  let id;
  db.transaction(() => {
    if (kind !== 'photo') db.prepare('DELETE FROM salon_images WHERE salon_id = ? AND kind = ?').run(salon.id, kind);
    const pos = db.prepare('SELECT COALESCE(MAX(position), 0) + 1 AS p FROM salon_images WHERE salon_id = ?').get(salon.id).p;
    id = Number(db.prepare('INSERT INTO salon_images (salon_id, kind, mime, data, position) VALUES (?, ?, ?, ?, ?)')
      .run(salon.id, kind, m[1], m[2], pos).lastInsertRowid);
    if (kind !== 'photo') db.prepare(`UPDATE salons SET ${kind}_image_id = ? WHERE id = ?`).run(id, salon.id);
  })();
  res.json({ ok: true, id, url: `/salon-images/${id}` });
});

// DELETE /admin/salons/:id/images/:imageId
router.delete('/salons/:id/images/:imageId', (req, res) => {
  const img = db.prepare('SELECT id, kind FROM salon_images WHERE id = ? AND salon_id = ?').get(parseInt(req.params.imageId, 10), req.params.id);
  if (!img) return res.status(404).json({ error: 'Picture not found' });
  db.transaction(() => {
    db.prepare('DELETE FROM salon_images WHERE id = ?').run(img.id);
    if (img.kind !== 'photo') db.prepare(`UPDATE salons SET ${img.kind}_image_id = NULL WHERE id = ? AND ${img.kind}_image_id = ?`).run(req.params.id, img.id);
  })();
  res.json({ ok: true });
});

// GET /admin/users?role=&q=
router.get('/users', (req, res) => {
  const role = ['customer', 'barber'].includes(req.query.role) ? req.query.role : null;
  const q = String(req.query.q || '').trim().toLowerCase();
  let rows = db.prepare(`SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at AS joined, u.points, u.is_disabled AS hidden,
      (SELECT COUNT(*) FROM bookings b WHERE b.customer_id = u.id) AS bookings,
      (SELECT MAX(b.date) FROM bookings b WHERE b.customer_id = u.id) AS lastBooking,
      (SELECT s.name FROM salons s WHERE s.owner_user_id = u.id) AS salonName
    FROM users u ${role ? 'WHERE u.role = ?' : ''} ORDER BY u.created_at DESC LIMIT 1000`).all(...(role ? [role] : []));
  if (q) rows = rows.filter((u) => [u.name, u.email, u.phone, u.salonName].some((v) => String(v || '').toLowerCase().includes(q)));
  res.json(rows.map((u) => ({ ...u, hidden: !!u.hidden, bookings: num(u.bookings), points: num(u.points) })));
});

// Finds the account an admin action targets. Admin accounts can't be hidden
// or deleted from here, so the owner can never lock themselves out.
function targetUser(req, res) {
  const u = db.prepare('SELECT id, email, name, role FROM users WHERE id = ?').get(parseInt(req.params.id, 10));
  if (!u) { res.status(404).json({ error: 'Account not found' }); return null; }
  if (adminEmails().includes(String(u.email).toLowerCase())) {
    res.status(400).json({ error: 'Admin accounts can\'t be hidden or deleted.' }); return null;
  }
  return u;
}

// POST /admin/users/:id/hide  { hidden: true|false }
// Hidden = suspended: can't sign in, and a barber's salon disappears from the
// app for customers. Everything is kept, so un-hiding restores it all.
router.post('/users/:id/hide', (req, res) => {
  const u = targetUser(req, res);
  if (!u) return;
  const hidden = req.body && req.body.hidden === false ? 0 : 1;
  db.transaction(() => {
    db.prepare(`UPDATE users SET is_disabled = ?, disabled_at = ${hidden ? "datetime('now')" : 'NULL'} WHERE id = ?`).run(hidden, u.id);
    db.prepare('UPDATE salons SET is_hidden = ? WHERE owner_user_id = ?').run(hidden, u.id);
  })();
  res.json({ ok: true, hidden: !!hidden });
});

// DELETE /admin/users/:id — permanent. A barber's salon is kept (hidden, no
// owner) so past bookings and your stats stay correct; you can reassign it
// or un-hide it from Salons.
router.delete('/users/:id', (req, res) => {
  const u = targetUser(req, res);
  if (!u) return;
  db.transaction(() => {
    db.prepare('UPDATE salons SET owner_user_id = NULL, is_hidden = 1 WHERE owner_user_id = ?').run(u.id);
    db.prepare('UPDATE barbers SET user_id = NULL WHERE user_id = ?').run(u.id);
    db.prepare('UPDATE users SET referred_by = NULL WHERE referred_by = ?').run(u.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(u.id);
  })();
  res.json({ ok: true, deleted: true });
});

// GET /admin/bookings?status=&salonId=
router.get('/bookings', (req, res) => {
  const where = [];
  const args = [];
  if (['upcoming', 'past', 'cancelled', 'declined'].includes(req.query.status)) { where.push('b.status = ?'); args.push(req.query.status); }
  if (req.query.salonId) { where.push('b.salon_id = ?'); args.push(String(req.query.salonId)); }
  const rows = db.prepare(`SELECT b.id, b.date, b.time, b.service_title AS service, b.price, b.status, b.created_at AS created,
      s.name AS salon, u.name AS customer, u.email AS customerEmail
    FROM bookings b LEFT JOIN salons s ON s.id = b.salon_id LEFT JOIN users u ON u.id = b.customer_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY b.date DESC, b.id DESC LIMIT 500`).all(...args);
  res.json(rows);
});

// POST /admin/bookings/:id/status  { status: 'cancelled' | 'declined' }
// Owner override for an upcoming booking. 'declined' = the salon can't take
// it; 'cancelled' = called off. Points the customer spent on it are refunded.
router.post('/bookings/:id/status', (req, res) => {
  const status = req.body && req.body.status;
  if (!['cancelled', 'declined'].includes(status)) return res.status(400).json({ error: 'status must be cancelled or declined' });
  const row = db.prepare('SELECT id, status, customer_id, salon_id, points_redeemed FROM bookings WHERE id = ?').get(parseInt(req.params.id, 10));
  if (!row) return res.status(404).json({ error: 'Booking not found' });
  if (row.status !== 'upcoming') return res.status(400).json({ error: `This booking is already ${row.status === 'past' ? 'completed' : row.status}.` });
  db.transaction(() => {
    db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, row.id);
    if (row.points_redeemed > 0) {
      db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(row.points_redeemed, row.customer_id);
      db.prepare(`INSERT INTO loyalty_ledger (user_id, salon_id, booking_id, delta, reason, note)
                  VALUES (?, ?, ?, ?, 'refund', ?)`)
        .run(row.customer_id, row.salon_id, row.id, row.points_redeemed,
          status === 'declined' ? 'Declined booking - points refunded' : 'Cancelled booking - points refunded');
    }
  })();
  res.json({ ok: true, status });
});

module.exports = router;
