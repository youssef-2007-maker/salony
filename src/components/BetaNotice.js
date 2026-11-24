// Home-screen card explaining that Salony is in early access: things may
// change, some salons/features are still being added, and feedback helps.
// Dismissible (remembered on web); the header pill stays visible regardless.
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme/colors';

const KEY = 'salony.betaNotice.dismissed.v1';
const extra = Constants?.expoConfig?.extra || {};

function wasDismissed() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try { return window.localStorage.getItem(KEY) === '1'; } catch { return false; }
}

export default function BetaNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(!wasDismissed()); }, []);
  if (!show) return null;

  const dismiss = () => {
    if (Platform.OS === 'web') {
      try { window.localStorage.setItem(KEY, '1'); } catch { /* private mode */ }
    }
    setShow(false);
  };

  const feedback = () => {
    if (extra.supportUrl) Linking.openURL(extra.supportUrl).catch(() => {});
  };

  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.top}>
        <View style={styles.icon}>
          <Ionicons name="flask-outline" size={18} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>You're using an early version of Salony</Text>
          <Text style={styles.body}>
            This is a beta, not the final app. We're still adding salons and features, so some
            things may change or not work perfectly yet. Thanks for being one of the first!
          </Text>
          {!!extra.supportUrl && (
            <Pressable onPress={feedback} hitSlop={6} accessibilityRole="link">
              <Text style={styles.link}>Send feedback</Text>
            </Pressable>
          )}
        </View>
        <Pressable onPress={dismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss" style={styles.close}>
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg, marginTop: spacing.lg, padding: spacing.md,
    backgroundColor: '#FFF8E6', borderRadius: radius.lg,
    borderWidth: 1, borderColor: 'rgba(212,175,55,0.45)',
  },
  top: { flexDirection: 'row', alignItems: 'flex-start' },
  icon: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center', marginRight: spacing.md,
  },
  title: { color: colors.text, fontWeight: '700', fontSize: 14 },
  body: { color: colors.textMuted, fontSize: 12.5, lineHeight: 18, marginTop: 3 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 13, marginTop: 8 },
  close: { paddingLeft: spacing.sm },
});
