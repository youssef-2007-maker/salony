// Live "how busy is it" badge: Free now / ~20 min wait / Very busy / Closed.
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform } from 'react-native';

export const LIVE_COLORS = {
  free: { bg: '#E3F5EA', fg: '#167A43', dot: '#1FA45A' },
  short: { bg: '#FFF4D6', fg: '#8A5A00', dot: '#E0A100' },
  busy: { bg: '#FFE7D6', fg: '#A3460B', dot: '#EB6E1F' },
  very_busy: { bg: '#FDE2E2', fg: '#A11B1B', dot: '#D93030' },
  closed: { bg: '#EEEBE8', fg: '#6B6560', dot: '#9A948E' },
};

// A soft pulsing dot, like a "live" indicator.
function PulseDot({ color, animate }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!animate) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 900, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(v, { toValue: 0, duration: 900, useNativeDriver: Platform.OS !== 'web' }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [animate, v]);
  return (
    <View style={styles.dotWrap}>
      {animate ? (
        <Animated.View
          style={[
            styles.dotHalo,
            {
              backgroundColor: color,
              opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
              transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] }) }],
            },
          ]}
        />
      ) : null}
      <View style={[styles.dot, { backgroundColor: color }]} />
    </View>
  );
}

export default function LiveBadge({ live, size = 'sm', style }) {
  if (!live || !live.level) return null;
  const c = LIVE_COLORS[live.level] || LIVE_COLORS.closed;
  const big = size === 'lg';
  return (
    <View style={[styles.badge, big && styles.badgeLg, { backgroundColor: c.bg }, style]}>
      <PulseDot color={c.dot} animate={live.level !== 'closed'} />
      <Text numberOfLines={1} style={[styles.text, big && styles.textLg, { color: c.fg }]}>
        {live.label}
      </Text>
    </View>
  );
}

// "2 waiting · 1 booking soon · 2 chairs"
export function liveDetailsText(live) {
  if (!live || !live.details) return '';
  const d = live.details;
  const parts = [];
  if (d.queue > 0) parts.push(`${d.queue} waiting`);
  if (d.upcomingBookings > 0) parts.push(`${d.upcomingBookings} booking${d.upcomingBookings > 1 ? 's' : ''} in the next 2h`);
  parts.push(`${d.chairs} chair${d.chairs > 1 ? 's' : ''}`);
  return parts.join(' · ');
}

// "Updated 5 min ago"
export function updatedAgo(iso) {
  if (!iso) return null;
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(min) || min < 0) return null;
  if (min < 1) return 'Updated just now';
  if (min < 60) return `Updated ${min} min ago`;
  const h = Math.round(min / 60);
  return `Updated ${h}h ago`;
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeLg: { paddingHorizontal: 12, paddingVertical: 6 },
  text: { fontSize: 11, fontWeight: '700', marginLeft: 6 },
  textLg: { fontSize: 15, fontWeight: '800', marginLeft: 8 },
  dotWrap: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotHalo: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
});
