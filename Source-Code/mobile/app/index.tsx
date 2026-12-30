import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { colors, radius, spacing } from '@/theme/tokens';
import { env, isSupabaseConfigured } from '@/utils/env';

export default function HomeScreen() {
  const isOnline = useNetworkStatus();
  const { width } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState('Home');
  const compact = width < 390;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>MONDAY, 15 JUL</Text>
            <Text style={styles.title}>Good morning, Alex</Text>
          </View>
          <Pressable style={styles.avatar} accessibilityLabel="Open profile">
            <Text style={styles.avatarText}>AK</Text>
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Search machines"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <Pressable style={styles.filterButton} accessibilityLabel="Filter machines">
            <Text style={styles.filterIcon}>≡</Text>
          </Pressable>
        </View>

        <View style={[styles.summaryRow, compact && styles.summaryColumn]}>
          <View style={[styles.summaryCard, styles.summaryPrimary]}>
            <View style={styles.summaryIcon}>
              <Text style={styles.summaryIconText}>⚙</Text>
            </View>
            <Text style={styles.summaryValue}>24</Text>
            <Text style={styles.summaryLabel}>Total machines</Text>
            <Text style={styles.summaryMeta}>+2 this month</Text>
          </View>
          <View style={[styles.summaryCard, styles.summaryWarning]}>
            <View style={[styles.summaryIcon, styles.summaryIconWarning]}>
              <Text style={[styles.summaryIconText, { color: colors.warning }]}>◷</Text>
            </View>
            <Text style={[styles.summaryValue, { color: colors.textPrimary }]}>5</Text>
            <Text style={[styles.summaryLabel, { color: colors.textPrimary }]}>Due this week</Text>
            <Text style={[styles.summaryMeta, { color: colors.warning }]}>Review schedule</Text>
          </View>
        </View>

        <Card title="Quick actions" style={styles.quickCard}>
          <View style={styles.actionsRow}>
            <Pressable style={styles.actionButton}>
              <View style={[styles.actionIcon, { backgroundColor: colors.primaryLight }]}>
                <Text style={styles.actionIconText}>＋</Text>
              </View>
              <Text style={styles.actionLabel}>Add machine</Text>
            </Pressable>
            <Pressable style={styles.actionButton}>
              <View style={[styles.actionIcon, { backgroundColor: colors.successLight }]}>
                <Text style={[styles.actionIconText, { color: colors.success }]}>✓</Text>
              </View>
              <Text style={styles.actionLabel}>Log service</Text>
            </Pressable>
            <Pressable style={styles.actionButton}>
              <View style={[styles.actionIcon, { backgroundColor: colors.dangerLight }]}>
                <Text style={[styles.actionIconText, { color: colors.danger }]}>!</Text>
              </View>
              <Text style={styles.actionLabel}>Report issue</Text>
            </Pressable>
          </View>
        </Card>

        <Card title="Maintenance" subtitle="Upcoming jobs" style={styles.maintenanceCard}>
          <MaintenanceRow
            initials="CM"
            name="CNC Mill 02"
            detail="Lubrication & inspection"
            date="Today"
            tone="warning"
          />
          <MaintenanceRow
            initials="LP"
            name="Laser Printer"
            detail="Filter replacement"
            date="Tomorrow"
            tone="info"
          />
          <MaintenanceRow
            initials="DR"
            name="Drill Press"
            detail="Annual calibration"
            date="18 Jul"
            tone="success"
          />
          <Button label="View full schedule" variant="secondary" compact />
        </Card>

        <Card title="System status" style={styles.statusCard}>
          <StatusRow label="Network" value={isOnline ? 'Online' : 'Offline'} ok={isOnline} />
          <StatusRow
            label="Supabase"
            value={isSupabaseConfigured ? 'Connected' : 'Placeholder'}
            ok={isSupabaseConfigured}
          />
          <StatusRow label="API" value={env.apiUrl} ok />
        </Card>
      </ScrollView>

      <View style={styles.bottomNav}>
        {[
          ['⌂', 'Home'],
          ['▦', 'Machines'],
          ['◷', 'Schedule'],
          ['◉', 'Reports'],
        ].map(([icon, label]) => (
          <Pressable
            key={label}
            style={styles.navItem}
            onPress={() => setActiveTab(label)}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === label }}
          >
            <Text style={[styles.navIcon, activeTab === label && styles.navIconActive]}>{icon}</Text>
            <Text style={[styles.navLabel, activeTab === label && styles.navLabelActive]}>{label}</Text>
          </Pressable>
        ))}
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

function MaintenanceRow({
  initials,
  name,
  detail,
  date,
  tone,
}: {
  initials: string;
  name: string;
  detail: string;
  date: string;
  tone: 'warning' | 'info' | 'success';
}) {
  return (
    <View style={styles.maintenanceRow}>
      <View style={styles.machineIcon}>
        <Text style={styles.machineIconText}>{initials}</Text>
      </View>
      <View style={styles.maintenanceCopy}>
        <Text style={styles.machineName}>{name}</Text>
        <Text style={styles.machineDetail}>{detail}</Text>
      </View>
      <Pill label={date} tone={tone} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 24,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#DCE7F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#315174',
    fontSize: 14,
    fontWeight: '800',
  },
  searchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  searchBox: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  searchIcon: {
    color: colors.textMuted,
    fontSize: 22,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterIcon: {
    color: colors.surface,
    fontSize: 22,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryColumn: {
    flexDirection: 'column',
  },
  summaryCard: {
    flex: 1,
    minHeight: 154,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  summaryPrimary: {
    backgroundColor: colors.primary,
  },
  summaryWarning: {
    backgroundColor: '#FFF9E9',
    borderWidth: 1,
    borderColor: '#F4E6B4',
  },
  summaryIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryIconWarning: {
    backgroundColor: colors.warningLight,
  },
  summaryIconText: {
    color: colors.surface,
    fontSize: 17,
  },
  summaryValue: {
    color: colors.surface,
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '800',
    marginTop: 8,
  },
  summaryLabel: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  summaryMeta: {
    color: '#C7D7FF',
    fontSize: 11,
    marginTop: 4,
  },
  quickCard: {
    gap: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    width: '30%',
    alignItems: 'center',
    gap: 8,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconText: {
    color: colors.primary,
    fontSize: 20,
    fontWeight: '800',
  },
  actionLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  maintenanceCard: {
    gap: 12,
  },
  maintenanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  machineIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: '#EEF2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  machineIconText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '800',
  },
  maintenanceCopy: {
    flex: 1,
  },
  machineName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  machineDetail: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  statusCard: {
    gap: 10,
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
  bottomNav: {
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.sm,
  },
  navItem: {
    flex: 1,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  navIcon: {
    color: colors.textMuted,
    fontSize: 20,
  },
  navIconActive: {
    color: colors.primary,
  },
  navLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  navLabelActive: {
    color: colors.primary,
  },
  item: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
});
