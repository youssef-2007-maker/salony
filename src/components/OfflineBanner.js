// Branded "you're offline" notice. Slides down from the top while the device
// has no connection and slides away when it's back. Online-only features keep
// showing their own errors; this just tells people why.
//
// Web/PWA uses the browser's online/offline events. (A future native build
// can feed this from @react-native-community/netinfo.)
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

function useOnline() {
  const [online, setOnline] = useState(
    Platform.OS !== 'web' || typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

export default function OfflineBanner() {
  const online = useOnline();
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(online ? -1 : 0)).current;
  const [visible, setVisible] = useState(!online);

  useEffect(() => {
    if (!online) setVisible(true);
    Animated.timing(y, {
      toValue: online ? -1 : 0,
      duration: 240,
      useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => { if (finished && online) setVisible(false); });
  }, [online, y]);

  if (!visible) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.wrap,
        { paddingTop: insets.top + 8 },
        { transform: [{ translateY: y.interpolate({ inputRange: [-1, 0], outputRange: [-(insets.top + 60), 0] }) }] },
      ]}
    >
      <View style={styles.row}>
        <Ionicons name="cloud-offline-outline" size={16} color="#fff" />
        <Text style={styles.text}>You're offline. Reconnect to see live availability and book.</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1000,
    backgroundColor: colors.primaryDark, paddingBottom: 10, paddingHorizontal: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  text: { color: '#fff', fontSize: 13, fontWeight: '600', marginLeft: 8, flexShrink: 1 },
});
