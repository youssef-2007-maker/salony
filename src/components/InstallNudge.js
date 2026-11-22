// Small "add to home screen" card for people using Salony in a mobile
// browser. Hidden when already installed, on desktop, in native builds, and
// once dismissed. Tapping it opens the install page (/install), which shows
// the right steps for the phone and browser.
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme/colors';

const KEY = 'salony.installNudge.dismissed';

function shouldShow() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    return mobile && !standalone && window.localStorage.getItem(KEY) !== '1';
  } catch {
    return false;
  }
}

export default function InstallNudge() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(shouldShow()); }, []);
  if (!show) return null;

  const dismiss = () => {
    try { window.localStorage.setItem(KEY, '1'); } catch { /* private mode */ }
    setShow(false);
  };

  return (
    <View style={styles.card}>
      <Pressable
        style={styles.main}
        onPress={() => { window.location.href = '/install'; }}
        accessibilityRole="link"
        accessibilityLabel="Add Salony to your home screen"
      >
        <View style={styles.icon}>
          <Ionicons name="phone-portrait-outline" size={18} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Add Salony to your home screen</Text>
          <Text style={styles.sub}>Opens full screen, like any app</Text>
        </View>
      </Pressable>
      <Pressable onPress={dismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss" style={styles.close}>
        <Ionicons name="close" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: spacing.lg, marginTop: spacing.lg,
    backgroundColor: colors.surface, borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  icon: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: colors.surfaceMuted,
    alignItems: 'center', justifyContent: 'center', marginRight: spacing.md,
  },
  title: { color: colors.text, fontWeight: '700', fontSize: 14 },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  close: { padding: spacing.md },
});
