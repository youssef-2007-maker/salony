// Soft fade + slight rise when switching bottom tabs, like native apps.
// (Bottom tabs in this React Navigation version don't animate on their own.)
import React, { useEffect, useRef } from 'react';
import { Animated, Platform } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

export function withTabTransition(Screen) {
  function TabScreen(props) {
    const focused = useIsFocused();
    const progress = useRef(new Animated.Value(focused ? 1 : 0)).current;

    useEffect(() => {
      if (focused) {
        progress.setValue(0);
        Animated.timing(progress, {
          toValue: 1,
          duration: 220,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      }
    }, [focused, progress]);

    return (
      <Animated.View
        style={{
          flex: 1,
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
        }}
      >
        <Screen {...props} />
      </Animated.View>
    );
  }
  TabScreen.displayName = `WithTabTransition(${Screen.displayName || Screen.name || 'Screen'})`;
  return TabScreen;
}
