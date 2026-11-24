// Small "Early access" pill. Shown next to the Salony name so people know
// this is a beta and not the finished app. `onDark` for use on the
// burgundy header; default is for light backgrounds.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';

export const BETA_LABEL = 'Early access';

export default function BetaBadge({ onDark = false, style }) {
  return (
    <View
      style={[styles.pill, onDark ? styles.dark : styles.light, style]}
      accessibilityRole="text"
      accessibilityLabel="Early access beta"
    >
      <View style={[styles.dot, { backgroundColor: colors.accent }]} />
      <Text style={[styles.text, { color: onDark ? '#fff' : colors.primary }]}>
        {BETA_LABEL.toUpperCase()} · BETA
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
  },
  light: { backgroundColor: 'rgba(125,26,61,0.08)', borderWidth: 1, borderColor: 'rgba(125,26,61,0.18)' },
  dark: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  dot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  text: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
});
