import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';

export default function ProfileScreen() {
  const profile = useAuthStore((state) => state.profile);
  const signOut = useAuthStore((state) => state.signOut);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  const handleSignOut = async () => {
    setSigningOut(true);
    setError('');
    try {
      await signOut();
      router.replace('/(auth)/login');
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : 'Unable to sign out.');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Profile</Text>
        <View style={styles.identity}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{profile?.fullName.split(' ').map((word) => word[0]).join('').slice(0, 2) ?? 'AK'}</Text></View>
          <Text style={styles.name}>{profile?.fullName ?? 'Alex Morgan'}</Text>
          <Text style={styles.email}>{profile?.email ?? 'alex@transitpulse.com'}</Text>
          <View style={styles.rolePill}><Text style={styles.roleText}>{profile?.role ?? 'staff'}</Text></View>
        </View>
        <Card title="Account">
          {['Personal information', 'Security'].map((item) => (
            <Pressable key={item} style={styles.option}><Text style={styles.optionText}>{item}</Text><Text style={styles.chevron}>›</Text></Pressable>
          ))}
          <Pressable style={styles.option} onPress={() => router.push('/(tabs)/notifications')}>
            <Text style={styles.optionText}>Notification settings</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        </Card>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          onPress={handleSignOut}
          disabled={signingOut}
          style={[styles.signOut, signingOut && styles.signOutDisabled]}
        >
          <Text style={styles.signOutText}>{signingOut ? 'Signing out...' : 'Sign out'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32, gap: 14 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  identity: { alignItems: 'center', paddingVertical: 10 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#DCE7F6', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#315174', fontSize: 20, fontWeight: '800' },
  name: { color: colors.textPrimary, fontSize: 18, fontWeight: '800', marginTop: 10 },
  email: { color: colors.textSecondary, fontSize: 13, marginTop: 3 },
  rolePill: { marginTop: 8, borderRadius: radius.full, backgroundColor: colors.primaryLight, paddingHorizontal: 10, paddingVertical: 5 },
  roleText: { color: colors.primary, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  option: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.border },
  optionText: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  chevron: { color: colors.textMuted, fontSize: 24 },
  signOut: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dangerLight, backgroundColor: colors.dangerLight, alignItems: 'center', justifyContent: 'center' },
  signOutDisabled: { opacity: 0.65 },
  error: { color: colors.danger, fontSize: 12, textAlign: 'center' },
  signOutText: { color: colors.danger, fontSize: 14, fontWeight: '800' },
});
