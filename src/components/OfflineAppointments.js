// Barber dashboard: appointments made outside the app (phone, WhatsApp, in
// person). Logging them keeps the live wait estimate honest and shows the
// owner the salon's real volume.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow, spacing } from '../theme/colors';
import { api } from '../api/client';

const SOURCES = [
  { key: 'phone', label: 'Phone', icon: 'call' },
  { key: 'whatsapp', label: 'WhatsApp', icon: 'logo-whatsapp' },
  { key: 'in_person', label: 'In person', icon: 'person' },
];
const STATUS_LABEL = { upcoming: 'Upcoming', done: 'Done', cancelled: 'Cancelled', no_show: 'No-show' };

function fmt(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ap}`;
}

// Next half-hour slots for quick picking: e.g. "Now", 6:30 PM, 7:00 PM…
function quickTimes() {
  const d = new Date();
  const now = d.getHours() * 60 + d.getMinutes();
  const first = Math.ceil((now + 1) / 30) * 30;
  const out = [{ label: 'Now', value: fmt(now) }];
  for (let i = 0; i < 8; i++) out.push({ label: fmt(first + i * 30), value: fmt(first + i * 30) });
  return out;
}

export default function OfflineAppointments({ salon }) {
  const [items, setItems] = useState(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ clientName: '', clientPhone: '', serviceId: null, time: '', source: 'phone' });
  const services = salon.services || [];
  const times = useMemo(quickTimes, [adding]);

  const load = useCallback(async () => {
    try {
      const r = await api.offlineAppointments();
      setItems(r.appointments || []);
    } catch {
      setItems([]);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setError(null);
    if (!form.clientName.trim()) return setError("Add the client's name");
    if (!form.time) return setError('Pick a time');
    setSaving(true);
    try {
      await api.addOfflineAppointment(form);
      setForm({ clientName: '', clientPhone: '', serviceId: null, time: '', source: form.source });
      setAdding(false);
      load();
    } catch (e) {
      setError(e.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (id, status) => {
    try {
      await api.setOfflineAppointmentStatus(id, status);
      load();
    } catch (e) {
      Alert.alert('Could not update', e.message);
    }
  };

  const upcoming = (items || []).filter((a) => a.status === 'upcoming');
  const finished = (items || []).filter((a) => a.status !== 'upcoming');

  return (
    <View style={[styles.card, shadow.card]}>
      <View style={styles.headRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Phone & WhatsApp bookings</Text>
          <Text style={styles.sub}>Log bookings made outside the app so wait times stay accurate</Text>
        </View>
        {!adding ? (
          <Pressable onPress={() => setAdding(true)} style={styles.addBtn}>
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={styles.addText}>Add</Text>
          </Pressable>
        ) : null}
      </View>

      {adding ? (
        <View style={styles.form}>
          <View style={styles.sources}>
            {SOURCES.map((s) => {
              const on = form.source === s.key;
              return (
                <Pressable key={s.key} onPress={() => set('source', s.key)} style={[styles.chip, on && styles.chipOn]}>
                  <Ionicons name={s.icon} size={13} color={on ? '#fff' : colors.primary} />
                  <Text style={[styles.chipText, on && { color: '#fff' }]}>{s.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            placeholder="Client name"
            placeholderTextColor={colors.textMuted}
            value={form.clientName}
            onChangeText={(v) => set('clientName', v)}
            style={styles.input}
          />
          <TextInput
            placeholder="Phone (optional)"
            placeholderTextColor={colors.textMuted}
            keyboardType="phone-pad"
            value={form.clientPhone}
            onChangeText={(v) => set('clientPhone', v)}
            style={styles.input}
          />
          {services.length ? (
            <>
              <Text style={styles.label}>Service</Text>
              <View style={styles.wrap}>
                {services.map((sv) => {
                  const on = form.serviceId === sv.id;
                  return (
                    <Pressable key={sv.id} onPress={() => set('serviceId', on ? null : sv.id)} style={[styles.chip, on && styles.chipOn]}>
                      <Text style={[styles.chipText, on && { color: '#fff' }]}>{sv.title} · {sv.duration}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}
          <Text style={styles.label}>Time today</Text>
          <View style={styles.wrap}>
            {times.map((t) => {
              const on = form.time === t.value;
              return (
                <Pressable key={t.label} onPress={() => set('time', t.value)} style={[styles.chip, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && { color: '#fff' }]}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            placeholder="Or type a time, e.g. 9:15 PM"
            placeholderTextColor={colors.textMuted}
            value={times.some((t) => t.value === form.time) ? '' : form.time}
            onChangeText={(v) => set('time', v)}
            style={styles.input}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.formBtns}>
            <Pressable onPress={() => { setAdding(false); setError(null); }} style={styles.ghostBtn}>
              <Text style={styles.ghostText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={save} disabled={saving} style={[styles.saveBtn, saving && { opacity: 0.6 }]}>
              {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveText}>Save booking</Text>}
            </Pressable>
          </View>
        </View>
      ) : null}

      {items === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 12 }} />
      ) : !upcoming.length && !finished.length ? (
        !adding ? <Text style={styles.empty}>No phone or WhatsApp bookings logged today.</Text> : null
      ) : (
        <View style={{ marginTop: 6 }}>
          {[...upcoming, ...finished].map((a) => (
            <View key={a.id} style={styles.item}>
              <View style={styles.timeBox}>
                <Text style={styles.time}>{a.time.replace(' ', '\n')}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.client}>{a.clientName}</Text>
                <Text style={styles.meta}>
                  {a.service} · {a.durationMin} min{a.clientPhone ? ` · ${a.clientPhone}` : ''}
                </Text>
                {a.status !== 'upcoming' ? <Text style={styles.status}>{STATUS_LABEL[a.status]}</Text> : null}
              </View>
              {a.status === 'upcoming' ? (
                <View style={styles.actions}>
                  <Pressable onPress={() => setStatus(a.id, 'done')} style={[styles.act, { backgroundColor: '#1FA45A' }]} accessibilityLabel="Mark done">
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      Alert.alert('Not coming?', `${a.clientName} — mark as no-show?`, [
                        { text: 'Keep', style: 'cancel' },
                        { text: 'No-show', onPress: () => setStatus(a.id, 'no_show') },
                      ])
                    }
                    style={[styles.act, styles.actGhost]}
                    accessibilityLabel="Mark no-show"
                  >
                    <Ionicons name="close" size={16} color={colors.danger} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  headRow: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12, color: colors.textMuted, marginTop: 2, marginRight: 8 },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  addText: { color: '#fff', fontWeight: '800', marginLeft: 4 },
  form: { marginTop: spacing.md, padding: spacing.md, backgroundColor: colors.bg, borderRadius: radius.md },
  sources: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3, marginBottom: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  chip: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, margin: 3,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '700', color: colors.text, marginLeft: 4 },
  input: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.text, marginTop: 8,
  },
  label: { fontSize: 12, fontWeight: '800', color: colors.textMuted, marginTop: 12, marginBottom: 2 },
  error: { color: colors.danger, marginTop: 8, fontSize: 13, fontWeight: '600' },
  formBtns: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 },
  ghostBtn: { paddingHorizontal: 14, paddingVertical: 10, marginRight: 8 },
  ghostText: { color: colors.textMuted, fontWeight: '700' },
  saveBtn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 10, minWidth: 120, alignItems: 'center' },
  saveText: { color: '#fff', fontWeight: '800' },
  empty: { color: colors.textMuted, marginTop: 12, fontSize: 13 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  timeBox: { width: 58, marginRight: 10 },
  time: { fontSize: 13, fontWeight: '800', color: colors.primary, lineHeight: 16 },
  client: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  status: { fontSize: 11, fontWeight: '800', color: colors.textMuted, marginTop: 3, textTransform: 'uppercase' },
  actions: { flexDirection: 'row' },
  act: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  actGhost: { borderWidth: 1, borderColor: colors.border },
});
