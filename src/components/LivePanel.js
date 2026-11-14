// Barber dashboard: "Live status" — tell customers how busy you are.
//  • one tap: Auto / Free / Busy / Very busy / Closed (manual ones last 3 hours)
//  • walk-ins waiting: − / +
//  • chairs working: − / +
// Shows exactly what customers see.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow, spacing } from '../theme/colors';
import { api } from '../api/client';
import LiveBadge, { LIVE_COLORS, liveDetailsText } from './LiveBadge';

const STATUSES = [
  { key: 'auto', label: 'Auto', icon: 'sparkles', color: colors.primary },
  { key: 'free', label: 'Free', icon: 'checkmark-circle', color: LIVE_COLORS.free.dot },
  { key: 'busy', label: 'Busy', icon: 'time', color: LIVE_COLORS.busy.dot },
  { key: 'very_busy', label: 'Very busy', icon: 'flame', color: LIVE_COLORS.very_busy.dot },
  { key: 'closed', label: 'Closed', icon: 'moon', color: LIVE_COLORS.closed.dot },
];

function currentStatus(salon) {
  const until = salon.live_status_until ? new Date(salon.live_status_until) : null;
  return salon.live_status && until && until > new Date() ? salon.live_status : 'auto';
}

function Stepper({ label, hint, value, min, max, onChange, disabled }) {
  return (
    <View style={styles.stepRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.stepLabel}>{label}</Text>
        {hint ? <Text style={styles.stepHint}>{hint}</Text> : null}
      </View>
      <Pressable
        accessibilityLabel={`Decrease ${label}`}
        disabled={disabled || value <= min}
        onPress={() => onChange(value - 1)}
        style={[styles.stepBtn, (disabled || value <= min) && styles.stepBtnOff]}
        hitSlop={6}
      >
        <Ionicons name="remove" size={20} color={colors.primary} />
      </Pressable>
      <Text style={styles.stepValue}>{value}</Text>
      <Pressable
        accessibilityLabel={`Increase ${label}`}
        disabled={disabled || value >= max}
        onPress={() => onChange(value + 1)}
        style={[styles.stepBtn, (disabled || value >= max) && styles.stepBtnOff]}
        hitSlop={6}
      >
        <Ionicons name="add" size={20} color={colors.primary} />
      </Pressable>
    </View>
  );
}

export default function LivePanel({ salon }) {
  const [status, setStatus] = useState(() => currentStatus(salon));
  const [queue, setQueue] = useState(() => {
    const fresh = salon.walkin_updated_at && Date.now() - new Date(salon.walkin_updated_at) < 3 * 3600000;
    return fresh ? salon.walkin_queue || 0 : 0;
  });
  const [chairs, setChairs] = useState(salon.chairs || 1);
  const [live, setLive] = useState(salon.live || null);
  const [saving, setSaving] = useState(false);
  const [servedToday, setServedToday] = useState(null);
  const [serving, setServing] = useState(false);
  const [error, setError] = useState(null);
  const pending = useRef({});
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Batch quick taps (e.g. + + +) into one request.
  const save = (patch) => {
    pending.current = { ...pending.current, ...patch };
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const body = pending.current;
      pending.current = {};
      setSaving(true);
      setError(null);
      try {
        const r = await api.updateLive(body);
        setLive(r.live);
        setStatus(r.status);
      } catch (e) {
        setError(e.message || 'Could not update');
      } finally {
        setSaving(false);
      }
    }, 400);
  };

  // A walk-in finished: log the visit and take one off the waiting count.
  const markServed = async () => {
    setServing(true);
    setError(null);
    try {
      const r = await api.walkinServed();
      setQueue(r.queue);
      setLive(r.live);
      setServedToday(r.servedToday);
    } catch (e) {
      setError(e.message || 'Could not update');
    } finally {
      setServing(false);
    }
  };

  return (
    <View style={[styles.card, shadow.card]}>
      <View style={styles.headRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Live status</Text>
          <Text style={styles.sub}>What customers see before walking in</Text>
        </View>
        {saving ? <ActivityIndicator size="small" color={colors.primary} /> : null}
      </View>

      <View style={styles.preview}>
        <LiveBadge live={live} size="lg" />
        {live && live.level !== 'closed' ? (
          <Text style={styles.previewDetails}>{liveDetailsText(live)}</Text>
        ) : null}
      </View>

      <View style={styles.chips}>
        {STATUSES.map((s) => {
          const on = status === s.key;
          return (
            <Pressable
              key={s.key}
              onPress={() => { setStatus(s.key); save({ status: s.key }); }}
              style={[styles.chip, on && { backgroundColor: s.color, borderColor: s.color }]}
            >
              <Ionicons name={s.icon} size={14} color={on ? '#fff' : s.color} />
              <Text style={[styles.chipText, on && { color: '#fff' }]}>{s.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.chipHint}>
        {status === 'auto'
          ? 'Auto: estimated from walk-ins, bookings and your service times.'
          : 'Your choice shows for 3 hours, then switches back to Auto.'}
      </Text>

      <Stepper
        label="Walk-ins waiting"
        hint="Tap + when someone sits down to wait"
        value={queue}
        min={0}
        max={50}
        onChange={(v) => { setQueue(v); save({ queue: v }); }}
      />
      <Pressable onPress={markServed} disabled={serving} style={[styles.servedBtn, serving && { opacity: 0.6 }]}>
        <Ionicons name="checkmark-done" size={16} color="#fff" />
        <Text style={styles.servedText}>Walk-in served</Text>
      </Pressable>
      <Text style={styles.servedHint}>
        {servedToday != null
          ? `${servedToday} walk-in${servedToday === 1 ? '' : 's'} served today. Counts customers who don't use the app.`
          : "Tap after each walk-in's cut — counts customers who don't use the app."}
      </Text>
      <Stepper
        label="Chairs working now"
        value={chairs}
        min={1}
        max={20}
        onChange={(v) => { setChairs(v); save({ chairs: v }); }}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  headRow: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  preview: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bg },
  previewDetails: { marginTop: 8, fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.md, marginHorizontal: -3 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    margin: 3,
    backgroundColor: colors.surface,
  },
  chipText: { marginLeft: 5, fontSize: 13, fontWeight: '700', color: colors.text },
  chipHint: { fontSize: 12, color: colors.textMuted, marginTop: 6, marginBottom: 4 },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 6,
  },
  stepLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
  stepHint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnOff: { opacity: 0.35 },
  stepValue: { width: 40, textAlign: 'center', fontSize: 18, fontWeight: '800', color: colors.text },
  error: { color: colors.danger, marginTop: 6, fontSize: 12 },
  servedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1FA45A',
    borderRadius: radius.md,
    paddingVertical: 10,
    marginTop: 2,
  },
  servedText: { color: '#fff', fontWeight: '800', marginLeft: 6, fontSize: 14 },
  servedHint: { fontSize: 11, color: colors.textMuted, marginTop: 6, marginBottom: 2 },
});
