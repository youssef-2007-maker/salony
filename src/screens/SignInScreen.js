import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../theme/colors';
import { useAuth } from '../state/AuthContext';
import FormField from '../components/FormField';

import BetaBadge from '../components/BetaBadge';

const LOGO = require('../../assets/brand/logo-tile.png');

export default function SignInScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const passwordRef = useRef(null);

  const onSubmit = async () => {
    if (busy) return;
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await login({ email: email.trim(), password });
    } catch (e) {
      setError(e.message || 'Could not sign in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brand}>
            <Image
              source={LOGO}
              style={styles.logo}
              accessibilityLabel="Salony"
              resizeMode="cover"
            />
            <Text style={styles.brandName}>Salony</Text>
            <BetaBadge style={{ alignSelf: 'center', marginTop: 8 }} />
            <Text style={styles.brandTag}>Grooming, booked in seconds.</Text>
            <Text style={styles.betaNote}>Early access: you're trying Salony before the full launch.</Text>
          </View>

          <Text style={styles.title} accessibilityRole="header">Welcome back</Text>

          <FormField
            icon="mail-outline"
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            inputMode="email"
            returnKeyType="next"
            enterKeyHint="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            blurOnSubmit={false}
            accessibilityLabel="Email"
          />
          <FormField
            ref={passwordRef}
            icon="lock-closed-outline"
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            enterKeyHint="go"
            onSubmitEditing={onSubmit}
            accessibilityLabel="Password"
          />

          {error ? <Text style={styles.err} accessibilityLiveRegion="polite">{error}</Text> : null}

          <Pressable
            onPress={onSubmit}
            disabled={busy}
            accessibilityRole="button"
            style={[styles.btn, busy && styles.btnBusy]}
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Sign in</Text>}
          </Pressable>

          <View style={{ flex: 1 }} />

          <Pressable
            onPress={() => navigation.navigate('SignUp')}
            style={styles.linkRow}
            hitSlop={12}
            accessibilityRole="link"
          >
            <Text style={styles.linkLabel}>
              New to Salony? <Text style={styles.link}>Create an account</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.xl, paddingBottom: spacing.lg },
  brand: { alignItems: 'center', marginTop: 56, marginBottom: 40 },
  logo: { width: 76, height: 76, borderRadius: 19 },
  brandName: { fontSize: 26, fontWeight: '800', letterSpacing: -0.3, color: colors.text, marginTop: 16 },
  brandTag: { color: colors.textMuted, marginTop: 8, fontSize: 15 },
  betaNote: { color: colors.textMuted, marginTop: 6, fontSize: 12, textAlign: 'center' },

  title: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: spacing.lg },

  err: { color: colors.danger, marginBottom: spacing.sm, marginTop: -2 },

  btn: {
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: radius.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnBusy: { opacity: 0.7 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16, letterSpacing: 0.2 },

  linkRow: { marginTop: spacing.xl, alignItems: 'center', paddingVertical: spacing.sm },
  linkLabel: { color: colors.textMuted, fontSize: 15 },
  link: { color: colors.primary, fontWeight: '700' },
});
