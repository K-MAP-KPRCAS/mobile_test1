import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/api/supabase';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';

interface ScheduleRow {
  id: string;
  title: string;
  next_due_date: string;
  machines?: { name: string } | null;
}

interface BreakdownRow {
  id: string;
  title: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  created_at: string;
  machines?: { name: string } | null;
}

interface DashboardData {
  totalMachines: number;
  maintenanceMachines: number;
  upcomingServices: number;
  overdueServices: number;
  upcomingRows: ScheduleRow[];
  breakdownRows: BreakdownRow[];
}

const emptyData: DashboardData = {
  totalMachines: 0,
  maintenanceMachines: 0,
  upcomingServices: 0,
  overdueServices: 0,
  upcomingRows: [],
  breakdownRows: [],
};

export default function DashboardScreen() {
  const profile = useAuthStore((state) => state.profile);
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const [data, setData] = useState<DashboardData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    if (!supabase) {
      setError('Database is not configured.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const today = new Date();
    const todayIso = today.toISOString().slice(0, 10);
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekIso = nextWeek.toISOString().slice(0, 10);

    try {
      const workshopFilter = profile?.workshopId;
      const applyWorkshop = <T,>(query: T): T => {
        if (!workshopFilter) return query;
        return (query as T & { eq: (column: string, value: string) => T }).eq('workshop_id', workshopFilter);
      };

      const [
        totalResult,
        maintenanceResult,
        upcomingCountResult,
        overdueCountResult,
        upcomingRowsResult,
        breakdownRowsResult,
      ] = await Promise.all([
        applyWorkshop(supabase.from('machines').select('id', { count: 'exact', head: true })),
        applyWorkshop(supabase.from('machines').select('id', { count: 'exact', head: true }).in('status', ['maintenance_due', 'under_maintenance'])),
        applyWorkshop(supabase.from('maintenance_schedules').select('id', { count: 'exact', head: true }).eq('is_active', true).gte('next_due_date', todayIso).lte('next_due_date', nextWeekIso)),
        applyWorkshop(supabase.from('maintenance_schedules').select('id', { count: 'exact', head: true }).eq('is_active', true).lt('next_due_date', todayIso)),
        applyWorkshop(supabase.from('maintenance_schedules').select('id,title,next_due_date,machines(name)').eq('is_active', true).gte('next_due_date', todayIso).lte('next_due_date', nextWeekIso).order('next_due_date', { ascending: true }).limit(4)),
        applyWorkshop(supabase.from('breakdowns').select('id,title,severity,status,created_at,machines(name)').neq('status', 'closed').order('created_at', { ascending: false }).limit(4)),
      ]);

      const queryError = [
        totalResult.error,
        maintenanceResult.error,
        upcomingCountResult.error,
        overdueCountResult.error,
        upcomingRowsResult.error,
        breakdownRowsResult.error,
      ].find(Boolean);

      if (queryError) throw new Error(queryError.message);

      setData({
        totalMachines: totalResult.count ?? 0,
        maintenanceMachines: maintenanceResult.count ?? 0,
        upcomingServices: upcomingCountResult.count ?? 0,
        overdueServices: overdueCountResult.count ?? 0,
        upcomingRows: (upcomingRowsResult.data ?? []).map((row) => ({
          id: String(row.id),
          title: String(row.title),
          next_due_date: String(row.next_due_date),
          machines: Array.isArray(row.machines) ? row.machines[0] ?? null : row.machines ?? null,
        })),
        breakdownRows: (breakdownRowsResult.data ?? []).map((row) => ({
          id: String(row.id),
          title: String(row.title),
          severity: row.severity as BreakdownRow['severity'],
          status: row.status as BreakdownRow['status'],
          created_at: String(row.created_at),
          machines: Array.isArray(row.machines) ? row.machines[0] ?? null : row.machines ?? null,
        })),
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile?.workshopId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadDashboard(true)} tintColor={colors.primary} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>WORKSHOP OVERVIEW</Text>
            <Text style={styles.title}>Good morning, {profile?.fullName.split(' ')[0] ?? 'Alex'}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable style={styles.notificationButton} onPress={() => router.push('/(tabs)/notifications')}>
              <Text style={styles.notificationIcon}>●</Text>
            </Pressable>
            <Pressable style={styles.avatar} onPress={() => router.push('/(tabs)/profile')}>
              <Text style={styles.avatarText}>{profile?.fullName.split(' ').map((word) => word[0]).join('').slice(0, 2) ?? 'AK'}</Text>
            </Pressable>
          </View>
        </View>

        {loading ? (
          <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>Loading dashboard...</Text></View>
        ) : null}

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void loadDashboard(true)}><Text style={styles.retryText}>Try again</Text></Pressable>
          </View>
        ) : null}

        <View style={styles.summaryGrid}>
          <SummaryCard label="Total machines" value={data.totalMachines} tone="primary" compact={compact} />
          <SummaryCard label="Under maintenance" value={data.maintenanceMachines} tone="warning" compact={compact} />
          <SummaryCard label="Upcoming services" value={data.upcomingServices} tone="info" compact={compact} onPress={() => router.push('/(tabs)/maintenance')} />
          <SummaryCard label="Overdue services" value={data.overdueServices} tone="danger" compact={compact} onPress={() => router.push('/(tabs)/maintenance')} />
        </View>

        <Card title="Quick actions">
          <View style={styles.actions}>
            <Pressable style={styles.action} onPress={() => router.push('/(tabs)/machines')}>
              <View style={[styles.actionIcon, { backgroundColor: colors.primaryLight }]}><Text style={styles.actionText}>＋</Text></View>
              <Text style={styles.actionLabel}>Machines</Text>
            </Pressable>
            <Pressable style={styles.action} onPress={() => router.push('/(tabs)/maintenance')}>
              <View style={[styles.actionIcon, { backgroundColor: colors.successLight }]}><Text style={[styles.actionText, { color: colors.success }]}>✓</Text></View>
              <Text style={styles.actionLabel}>Log service</Text>
            </Pressable>
            <Pressable style={styles.action} onPress={() => router.push('/(tabs)/breakdowns')}>
              <View style={[styles.actionIcon, { backgroundColor: colors.dangerLight }]}><Text style={[styles.actionText, { color: colors.danger }]}>!</Text></View>
              <Text style={styles.actionLabel}>Report issue</Text>
            </Pressable>
          </View>
        </Card>

        <Card title="Upcoming services" subtitle="Next 7 days">
          {data.upcomingRows.length === 0 ? (
            <Text style={styles.emptyText}>No upcoming services.</Text>
          ) : data.upcomingRows.map((row) => (
            <MaintenanceRow
              key={row.id}
              name={row.machines?.name ?? 'Machine'}
              detail={row.title}
              date={formatServiceDate(row.next_due_date)}
              tone="warning"
            />
          ))}
        </Card>

        <Card title="Recent breakdowns" subtitle="Latest open reports">
          {data.breakdownRows.length === 0 ? (
            <Text style={styles.emptyText}>No recent breakdown reports.</Text>
          ) : data.breakdownRows.map((row) => (
            <View key={row.id} style={styles.breakdownRow}>
              <View style={styles.breakdownCopy}>
                <Text style={styles.machineName}>{row.title}</Text>
                <Text style={styles.machineDetail}>{row.machines?.name ?? 'Unknown machine'} · {formatCreatedDate(row.created_at)}</Text>
              </View>
              <View style={styles.breakdownPills}>
                <Pill label={row.status.replace('_', ' ')} tone={statusTone(row.status)} />
                <Pill label={row.severity} tone={severityTone(row.severity)} />
              </View>
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryCard({
  label,
  value,
  tone,
  compact,
  onPress,
}: {
  label: string;
  value: number;
  tone: 'primary' | 'warning' | 'info' | 'danger';
  compact: boolean;
  onPress?: () => void;
}) {
  const toneStyle =
    tone === 'primary'
      ? { card: styles.primaryCard, value: styles.primaryText, label: styles.primaryText, meta: styles.primaryMeta }
      : tone === 'warning'
        ? { card: styles.warningCard, value: styles.darkText, label: styles.darkText, meta: styles.warningMeta }
        : tone === 'info'
          ? { card: styles.infoCard, value: styles.darkText, label: styles.darkText, meta: styles.infoMeta }
          : { card: styles.dangerCard, value: styles.dangerText, label: styles.dangerText, meta: styles.dangerMeta };

  const content = (
    <>
      <Text style={[styles.summaryValue, toneStyle.value]}>{value}</Text>
      <Text style={[styles.summaryLabel, toneStyle.label]}>{label}</Text>
      {onPress ? <Text style={[styles.summaryMeta, toneStyle.meta]}>View details →</Text> : null}
    </>
  );

  return onPress ? (
    <Pressable style={[styles.summaryCard, toneStyle.card, compact && styles.summaryCardCompact]} onPress={onPress}>
      {content}
    </Pressable>
  ) : (
    <View style={[styles.summaryCard, toneStyle.card, compact && styles.summaryCardCompact]}>{content}</View>
  );
}

function formatServiceDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date.getTime() === today.getTime()) return 'Today';
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (date.getTime() === tomorrow.getTime()) return 'Tomorrow';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatCreatedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function severityTone(severity: BreakdownRow['severity']): 'danger' | 'warning' | 'info' {
  if (severity === 'critical' || severity === 'high') return 'danger';
  if (severity === 'medium') return 'warning';
  return 'info';
}

function statusTone(status: BreakdownRow['status']): 'danger' | 'warning' | 'success' | 'info' {
  if (status === 'open') return 'danger';
  if (status === 'in_progress') return 'warning';
  if (status === 'resolved' || status === 'closed') return 'success';
  return 'info';
}

function MaintenanceRow({ name, detail, date, tone }: { name: string; detail: string; date: string; tone: 'warning' | 'info' | 'success' }) {
  return (
    <View style={styles.row}>
      <View style={styles.machineIcon}><Text style={styles.machineIconText}>M</Text></View>
      <View style={{ flex: 1 }}><Text style={styles.machineName}>{name}</Text><Text style={styles.machineDetail}>{detail}</Text></View>
      <Pill label={date} tone={tone} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notificationButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  notificationIcon: { color: colors.primary, fontSize: 16 },
  eyebrow: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 3 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#DCE7F6', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#315174', fontWeight: '800' },
  loading: { height: 72, alignItems: 'center', justifyContent: 'center', gap: 6 },
  loadingText: { color: colors.textSecondary, fontSize: 12 },
  errorCard: { borderRadius: radius.md, backgroundColor: colors.dangerLight, padding: spacing.md, gap: 6 },
  errorText: { color: colors.danger, fontSize: 12 },
  retryText: { color: colors.danger, fontSize: 12, fontWeight: '800' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  summaryCard: { width: '48%', minHeight: 126, borderRadius: radius.lg, padding: spacing.md, justifyContent: 'flex-end' },
  summaryCardCompact: { width: '100%', minHeight: 112 },
  primaryCard: { backgroundColor: colors.primary },
  warningCard: { backgroundColor: '#FFF9E9', borderWidth: 1, borderColor: '#F4E6B4' },
  infoCard: { backgroundColor: colors.primaryLight, borderWidth: 1, borderColor: '#BED4FF' },
  dangerCard: { backgroundColor: colors.dangerLight, borderWidth: 1, borderColor: '#FECACA' },
  summaryValue: { fontSize: 30, lineHeight: 34, fontWeight: '800' },
  summaryLabel: { fontSize: 12, fontWeight: '700' },
  summaryMeta: { fontSize: 10, marginTop: 5, fontWeight: '700' },
  primaryText: { color: colors.surface },
  primaryMeta: { color: '#C7D7FF' },
  darkText: { color: colors.textPrimary },
  warningMeta: { color: colors.warning },
  infoMeta: { color: colors.primary },
  dangerText: { color: colors.danger },
  dangerMeta: { color: colors.danger },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  action: { width: '30%', alignItems: 'center', gap: 8 },
  actionIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: colors.primary, fontSize: 20, fontWeight: '800' },
  actionLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  machineIcon: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: '#EEF2F7', alignItems: 'center', justifyContent: 'center' },
  machineIconText: { color: '#64748B', fontWeight: '800' },
  machineName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  machineDetail: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  emptyText: { color: colors.textSecondary, fontSize: 13, paddingVertical: 6 },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  breakdownCopy: { flex: 1 },
  breakdownPills: { alignItems: 'flex-end', gap: 4 },
});
