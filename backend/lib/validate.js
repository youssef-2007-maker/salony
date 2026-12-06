// Small, dependency-free input validation helpers used across routes.
// Throws { status, message } style errors that the route turns into 400s.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isEmail(v) {
  return typeof v === 'string' && v.length <= 254 && EMAIL_RE.test(v);
}

// Returns a trimmed, length-bounded string or null if invalid.
function str(v, { min = 0, max = 5000 } = {}) {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (t.length < min || t.length > max) return null;
  return t;
}

function intIn(v, { min = -Infinity, max = Infinity, def = null } = {}) {
  const n = parseInt(v, 10);
  if (Number.isNaN(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// ISO yyyy-mm-dd, and not in the past (date-only comparison).
function isFutureDate(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d.getTime() >= today.getTime();
}

// A minimal-but-real password policy. >= 8 chars, contains a letter and a digit.
function passwordIssue(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Password must be at least 8 characters.';
  if (pw.length > 200) return 'Password is too long.';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}

// Mobile number → normalised string, or null if it isn't a real number.
// Egyptian mobiles in any common form (01012345678, +20 10 1234 5678,
// 0020..., Arabic digits) become "01012345678". Other countries are accepted
// in international form (+ and 8–15 digits).
function normalizePhone(v) {
  if (typeof v !== 'string') return null;
  let s = v.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
           .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
           .replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  const eg = s.match(/^(?:\+?20)?0?(1[0125]\d{8})$/);
  if (eg) return '0' + eg[1];
  if (/^\+\d{8,15}$/.test(s) && !s.startsWith('+20')) return s;
  return null;
}

// A salon's number may also be an Egyptian landline (02 2345 6789 → 0223456789).
function normalizeContactPhone(v) {
  const mobile = normalizePhone(v);
  if (mobile) return mobile;
  if (typeof v !== 'string') return null;
  let s = v.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  const land = s.match(/^(?:\+?20)?0?([2-9]\d{7,8})$/);
  return land ? '0' + land[1] : null;
}

// Anything that looks like an email address inside free text.
const EMAIL_IN_TEXT = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}/gi;
const hasEmail = (v) => typeof v === 'string' && new RegExp(EMAIL_IN_TEXT.source, 'i').test(v);
const stripEmails = (v) =>
  typeof v === 'string' ? v.replace(EMAIL_IN_TEXT, '').replace(/\s{2,}/g, ' ').replace(/^[\s,·\-|]+|[\s,·\-|]+$/g, '') : v;

module.exports = { isEmail, str, intIn, num, isFutureDate, passwordIssue, normalizePhone, normalizeContactPhone, hasEmail, stripEmails };
