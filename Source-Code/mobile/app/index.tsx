import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { colors, radius, spacing } from '@/theme/tokens';
import { env, isSupabaseConfigured } from '@/utils/env';

export default function HomeScreen() {
  const isOnline = useNetworkStatus();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.badge}>PROMPT 03 • APP SETUP</Text>
        <Text style={styles.title}>TransitPulse</Text>
        <Text style={styles.subtitle}>Workshop Machine Maintenance Tracker</Text>

        <Card title="Environment Status">
          <StatusRow label="Network" value={isOnline ? 'Online' : 'Offline'} ok={isOnline} />
          <StatusRow
            label="Supabase Auth"
            value={isSupabaseConfigured ? 'Configured' : 'Using .env placeholder'}
            ok={isSupabaseConfigured}
          />
          <StatusRow label="API Base URL" value={env.apiUrl} ok />
        </Card>

        <Card title="Configured Modules">
          <Text style={styles.item}>• Expo Router + TypeScript strict mode</Text>
          <Text style={styles.item}>• TanStack Query & Zustand stores</Text>
          <Text style={styles.item}>• Supabase SecureStore auth client</Text>
          <Text style={styles.item}>• Typed FastAPI REST client</Text>
          <Text style={styles.item}>• Offline SQLite & Notifications ready</Text>
        </Card>
      </View>
    </SafeAreaView>
  );
}

function StatusRow({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, { color: ok ? colors.success : colors.warning }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryLight,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  rowValue: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  item: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
});
