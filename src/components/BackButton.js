// Standard back control for pushed screens. Installed iPhone web apps have no
// system back button, so every pushed screen needs one (Android's back
// gesture works too, through the URL history).
import React from 'react';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

export default function BackButton({ navigation, color = colors.text, style }) {
  return (
    <Pressable
      onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs'))}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Back"
      style={[{ width: 36, height: 44, justifyContent: 'center', marginLeft: -6 }, style]}
    >
      <Ionicons name="chevron-back" size={26} color={color} />
    </Pressable>
  );
}
