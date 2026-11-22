// Native-style alert dialog for the web/PWA (see src/lib/webAlert.js).
// Two buttons sit side by side, three or more stack, like iOS. Cancel buttons
// are bold, destructive ones red. Escape or tapping outside cancels when a
// cancel option exists.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { subscribeAlerts, dismissAlert } from '../lib/webAlert';

export default function AlertHost() {
  const [alert, setAlert] = useState(null);
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => subscribeAlerts(setAlert), []);

  useEffect(() => {
    if (!alert) return undefined;
    scale.setValue(1.06);
    Animated.timing(scale, { toValue: 1, duration: 160, useNativeDriver: Platform.OS !== 'web' }).start();
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const cancel = alert.buttons.find((b) => b.style === 'cancel');
    const onKey = (e) => {
      if (e.key === 'Escape' && alert.cancelable) dismissAlert(cancel);
      if (e.key === 'Enter') dismissAlert(alert.buttons.find((b) => b.style !== 'cancel') || alert.buttons[0]);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [alert, scale]);

  if (!alert) return null;
  const stacked = alert.buttons.length > 2;
  const cancel = alert.buttons.find((b) => b.style === 'cancel');
  // iOS puts Cancel on the left when side by side, at the bottom when stacked.
  const ordered = stacked
    ? [...alert.buttons.filter((b) => b !== cancel), ...(cancel ? [cancel] : [])]
    : [...(cancel ? [cancel] : []), ...alert.buttons.filter((b) => b !== cancel)];

  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => alert.cancelable && dismissAlert(cancel)}
        accessibilityLabel="Dismiss"
        tabIndex={-1}
      />
      <Animated.View style={[styles.card, { transform: [{ scale }] }]} accessibilityRole="alert">
        <View style={styles.body}>
          {alert.title ? <Text style={styles.title}>{alert.title}</Text> : null}
          {alert.message ? <Text style={styles.message}>{alert.message}</Text> : null}
        </View>
        <View style={[styles.actions, stacked && styles.actionsStacked]}>
          {ordered.map((b, i) => (
            <Pressable
              key={`${b.text}-${i}`}
              onPress={() => dismissAlert(b)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.btn,
                stacked ? styles.btnStacked : i > 0 && styles.btnSide,
                pressed && styles.btnPressed,
              ]}
            >
              <Text
                style={[
                  styles.btnText,
                  b.style === 'cancel' && styles.btnCancel,
                  b.style === 'destructive' && styles.btnDestructive,
                ]}
              >
                {b.text}
              </Text>
            </Pressable>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2000,
    backgroundColor: 'rgba(20, 10, 14, 0.38)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  card: { width: 290, maxWidth: '100%', backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden' },
  body: { paddingHorizontal: 18, paddingTop: 20, paddingBottom: 18, alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
  message: { fontSize: 14, lineHeight: 19, color: colors.textMuted, textAlign: 'center', marginTop: 6 },
  actions: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  actionsStacked: { flexDirection: 'column' },
  btn: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  btnSide: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
  btnStacked: { flex: 0, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  btnPressed: { backgroundColor: colors.surfaceMuted },
  btnText: { fontSize: 16, color: colors.primary, fontWeight: '500' },
  btnCancel: { fontWeight: '700' },
  btnDestructive: { color: colors.danger },
});
