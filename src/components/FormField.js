// Text field used on the sign-in / sign-up screens.
//
// Looks like a native app control: rounded, icon on the left, and a branded
// focus state (maroon border, white fill; plus a soft ring on the web via the
// [data-field] rule in public/index.html). Works the same in a future native
// build, where the focus state comes from onFocus/onBlur.
import React, { forwardRef, useState } from 'react';
import { View, TextInput, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme/colors';

const FormField = forwardRef(function FormField(
  { icon, secureTextEntry, onFocus, onBlur, style, ...rest },
  ref
) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View dataSet={{ field: '' }} style={[styles.wrap, focused && styles.wrapFocused, style]}>
      {icon ? <Ionicons name={icon} size={18} color={focused ? colors.primary : colors.textMuted} /> : null}
      <TextInput
        ref={ref}
        {...rest}
        secureTextEntry={secureTextEntry && hidden}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); onBlur?.(e); }}
        style={styles.input}
      />
      {secureTextEntry ? (
        <Pressable
          onPress={() => setHidden((h) => !h)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          style={styles.eye}
        >
          <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
});

export default FormField;

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    backgroundColor: colors.surface,
    borderRadius: radius.md + 2,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  wrapFocused: { borderColor: colors.primary },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    marginLeft: 10,
    color: colors.text,
    fontSize: 16,
    paddingVertical: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  eye: { paddingLeft: 10, height: 44, justifyContent: 'center' },
});
