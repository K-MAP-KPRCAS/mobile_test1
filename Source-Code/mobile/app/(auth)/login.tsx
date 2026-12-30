import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';

import { Button } from '@/components/Button';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { supabase } from '@/api/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const signIn = useAuthStore((state) => state.signIn);
  const profile = useAuthStore((state) => state.profile);

  if (profile) return <Redirect href="/(tabs)/dashboard" />;

  const handleSignIn = async () => {
    setError('');
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    if (!supabase) {
      setError('Supabase is not configured. Add the mobile environment variables.');
      return;
    }

    setLoading(true);
    try {
      await signIn(normalizedEmail, password);
      router.replace('/(tabs)/dashboard');
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.brand}>
        <View style={styles.logo}><Text style={styles.logoText}>TP</Text></View>
        <Text style={styles.brandName}>TransitPulse</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to manage your workshop</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Email address</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="name@company.com"
            placeholderTextColor={colors.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={styles.input}
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label={loading ? 'Signing in...' : 'Sign in'} onPress={handleSignIn} disabled={loading} />
        <Pressable onPress={() => router.push('/(auth)/register')} style={styles.linkButton}>
          <Text style={styles.link}>New to TransitPulse? <Text style={styles.linkStrong}>Create account</Text></Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: spacing.lg },
  logo: { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: colors.surface, fontSize: 18, fontWeight: '900' },
  brandName: { color: colors.textPrimary, fontSize: 20, fontWeight: '800', marginTop: spacing.sm },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: 16 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, fontSize: 14, marginTop: -10 },
  field: { gap: 7 },
  label: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  input: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.textPrimary },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17 },
  linkButton: { alignItems: 'center', marginTop: 4 },
  link: { color: colors.textSecondary, fontSize: 13 },
  linkStrong: { color: colors.primary, fontWeight: '800' },
});
