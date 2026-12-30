import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';

import { Button } from '@/components/Button';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { supabase } from '@/api/supabase';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const signUp = useAuthStore((state) => state.signUp);
  const profile = useAuthStore((state) => state.profile);

  if (profile) return <Redirect href="/(tabs)/dashboard" />;

  const register = async () => {
    setError('');
    setNotice('');
    const normalizedName = name.trim();
    const normalizedEmail = email.trim();

    if (normalizedName.length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!supabase) {
      setError('Supabase is not configured. Add the mobile environment variables.');
      return;
    }

    setLoading(true);
    try {
      const result = await signUp(normalizedName, normalizedEmail, password);
      if (result === 'confirmation-required') {
        setNotice('Account created. Check your email to confirm your address, then sign in.');
      } else {
        router.replace('/(tabs)/dashboard');
      }
    } catch (signUpError) {
      setError(signUpError instanceof Error ? signUpError.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹ Back</Text></Pressable>
      <View style={styles.card}>
        <Text style={styles.title}>Create account</Text>
        <Text style={styles.subtitle}>Join your workshop workspace</Text>
        <View style={styles.field}><Text style={styles.label}>Full name</Text><TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Alex Morgan" placeholderTextColor={colors.textMuted} /></View>
        <View style={styles.field}><Text style={styles.label}>Email address</Text><TextInput value={email} onChangeText={setEmail} style={styles.input} placeholder="name@company.com" placeholderTextColor={colors.textMuted} autoCapitalize="none" /></View>
        <View style={styles.field}><Text style={styles.label}>Password</Text><TextInput value={password} onChangeText={setPassword} style={styles.input} placeholder="Create password" placeholderTextColor={colors.textMuted} secureTextEntry /></View>
        <View style={styles.field}><Text style={styles.label}>Confirm password</Text><TextInput value={confirmPassword} onChangeText={setConfirmPassword} style={styles.input} placeholder="Repeat password" placeholderTextColor={colors.textMuted} secureTextEntry /></View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        <Button label={loading ? 'Creating account...' : 'Create account'} onPress={register} disabled={loading} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg, justifyContent: 'center' },
  back: { position: 'absolute', top: 60, left: spacing.lg },
  backText: { color: colors.primary, fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: 16 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, fontSize: 14, marginTop: -10 },
  field: { gap: 7 },
  label: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  input: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.textPrimary },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17 },
  notice: { color: colors.success, fontSize: 12, lineHeight: 17 },
});
