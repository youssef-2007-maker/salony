// Shared bottom tab bar look for the customer and barber apps.
//
// Native tab bars switch content instantly (no fade, no slide), so we do the
// same. The bar grows by the device's bottom inset so icons never sit on the
// iPhone home indicator or Android gesture bar.
import React from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

export function useTabScreenOptions(icons) {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 14);
  return ({ route }) => ({
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.textMuted,
    tabBarHideOnKeyboard: Platform.OS === 'android',
    tabBarStyle: {
      backgroundColor: colors.surface,
      borderTopWidth: 0.5,
      borderTopColor: colors.border,
      height: 52 + bottom,
      paddingTop: 6,
      paddingBottom: bottom,
      elevation: 0,
      shadowOpacity: 0,
    },
    tabBarItemStyle: { paddingVertical: 2 },
    tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginTop: 1 },
    tabBarIcon: ({ color, focused }) => (
      <Ionicons
        name={focused ? icons[route.name] : `${icons[route.name]}-outline`}
        color={color}
        size={24}
      />
    ),
  });
}
