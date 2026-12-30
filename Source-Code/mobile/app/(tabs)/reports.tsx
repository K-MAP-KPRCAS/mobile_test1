import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';

import { supabase } from '@/api/supabase';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { canViewReports } from '@/utils/rbac';

interface MachineRow {
  id: string;
  name: string;
  status: string;
  operating_hours: number;
  workshop_id: string | null;
}

interface ServiceRow {
  id: string;
  machine_id: string;
  service_date: string;
  cost: number;
  summary: string;
  status_after: string;
  machines?: { name: string } | null;
}

interface BreakdownRow {
  id: string;
  machine_id: string;
  severity: string;
  status: string;
  created_at: string;
  machines?: { name: string } | null;
}

interface ScheduleRow {
  id: string;
  machine_id: string;
  title: string;
  next_due_date: string;
  status: string;
  is_active: boolean;
  machines?: { name: string } | null;
}

interface ReportData {
  machines: MachineRow[];
  services: ServiceRow[];
  breakdowns: BreakdownRow[];
  schedules: ScheduleRow[];
}

const emptyReport: ReportData = {
  machines: [],
  services: [],
  breakdowns: [],
  schedules: [],
};

export default function ReportsScreen() {
  const role = useAuthStore((state) => state.role);
  const profile = useAuthStore((state) => state.profile);
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const [data, setData] = useState<ReportData>(emptyReport);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [range, setRange] = useState<'30' | '90'>('30');

  const loadReports = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const today = new Date();
    const from = new Date(today);
    from.setDate(from.getDate() - Number(range));
    const fromIso = from.toISOString().slice(0, 10);

    try {
      let machineQuery = supabase
        .from('machines')
        .select('id,name,status,operating_hours,workshop_id')
        .order('name');
      let serviceQuery = supabase
        .from('service_records')
        .select('id,machine_id,service_date,cost,summary,status_after,machines(name)')
        .gte('service_date', fromIso)
        .order('service_date', { ascending: false });
      let breakdownQuery = supabase
        .from('breakdowns')
        .select('id,machine_id,severity,status,created_at,machines(name)')
        .gte('created_at', from.toISOString())
        .order('created_at', { ascending: false });
      let scheduleQuery = supabase
        .from('maintenance_schedules')
        .select('id,machine_id,title,next_due_date,status,is_active,machines(name)')
        .order('next_due_date', { ascending: true });

      if (profile?.workshopId) {
        machineQuery = machineQuery.eq('workshop_id', profile.workshopId);
        serviceQuery = serviceQuery.eq('workshop_id', profile.workshopId);
        breakdownQuery = breakdownQuery.eq('workshop_id', profile.workshopId);
        scheduleQuery = scheduleQuery.eq('workshop_id', profile.workshopId);
      }

      const [machineResult, serviceResult, breakdownResult, scheduleResult] = await Promise.all([
        machineQuery,
        serviceQuery,
        breakdownQuery,
        scheduleQuery,
      ]);

      const failed = machineResult.error ?? serviceResult.error ?? breakdownResult.error ?? scheduleResult.error;
      if (failed) throw new Error(failed.message);

      setData({
        machines: normalizeMachines(machineResult.data ?? []),
        services: normalizeServices(serviceResult.data ?? []),
        breakdowns: normalizeBreakdowns(breakdownResult.data ?? []),
        schedules: normalizeSchedules(scheduleResult.data ?? []),
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile?.workshopId, range]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  if (!canViewReports(role)) return <Redirect href="/(tabs)/dashboard" />;

  const operationalCount = data.machines.filter((machine) =>
    machine.status === 'operational',
  ).length;
  const maintenanceCount = data.machines.filter((machine) =>
    machine.status === 'maintenance_due' || machine.status === 'under_maintenance',
  ).length;
  const totalCost = data.services.reduce((sum, service) => sum + (Number(service.cost) || 0), 0);
  const uptime = data.machines.length
    ? Math.round((operationalCount / data.machines.length) * 100)
    : 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = data.schedules.filter((schedule) =>
    schedule.is_active &&
    schedule.status !== 'completed' &&
    new Date(`${schedule.next_due_date}T00:00:00`).getTime() >= today.getTime(),
  );
  const overdue = data.schedules.filter((schedule) =>
    schedule.is_active &&
    schedule.status !== 'completed' &&
    new Date(`${schedule.next_due_date}T00:00:00`).getTime() < today.getTime(),
  );

  const machinePerformance = buildMachinePerformance(data.machines, data.services, data.breakdowns);
  const breakdownFrequency = buildBreakdownFrequency(data.breakdowns);
  const expenseByMachine = buildExpenseByMachine(data.services);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadReports(true)} tintColor={colors.primary} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>WORKSHOP ANALYTICS</Text>
            <Text style={styles.title}>Reports</Text>
          </View>
          <View style={styles.rangePicker}>
            <Pressable
              style={[styles.rangeButton, range === '30' && styles.rangeButtonActive]}
              onPress={() => setRange('30')}
            >
              <Text style={[styles.rangeText, range === '30' && styles.rangeTextActive]}>30d</Text>
            </Pressable>
            <Pressable
              style={[styles.rangeButton, range === '90' && styles.rangeButtonActive]}
              onPress={() => setRange('90')}
            >
              <Text style={[styles.rangeText, range === '90' && styles.rangeTextActive]}>90d</Text>
            </Pressable>
          </View>
        </View>

        {loading ? (
          <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>Loading reports...</Text></View>
        ) : null}
        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void loadReports(true)}><Text style={styles.retryText}>Try again</Text></Pressable>
          </View>
        ) : null}

        <View style={styles.summaryGrid}>
          <SummaryCard label="Machines" value={String(data.machines.length)} tone="primary" compact={compact} />
          <SummaryCard label="Operational" value={`${uptime}%`} tone="success" compact={compact} />
          <SummaryCard label="In maintenance" value={String(maintenanceCount)} tone="warning" compact={compact} />
          <SummaryCard label="Service expense" value={formatCurrency(totalCost)} tone="info" compact={compact} />
        </View>

        <Card title="Machine performance" subtitle={`${operationalCount} operational · ${maintenanceCount} in maintenance`}>
          {machinePerformance.length === 0 ? (
            <Text style={styles.emptyText}>No machine data available.</Text>
          ) : machinePerformance.map((item) => (
            <ProgressRow
              key={item.id}
              label={item.name}
              value={item.score}
              detail={`${item.services} services · ${item.breakdowns} breakdowns`}
            />
          ))}
        </Card>

        <Card title="Breakdown frequency" subtitle={`Last ${range} days`}>
          {breakdownFrequency.length === 0 ? (
            <Text style={styles.emptyText}>No breakdown reports in this period.</Text>
          ) : breakdownFrequency.map((item) => (
            <ProgressRow
              key={item.name}
              label={item.name}
              value={item.percent}
              detail={`${item.count} report${item.count === 1 ? '' : 's'}`}
              tone="danger"
            />
          ))}
        </Card>

        <Card title="Service expenses" subtitle={`Last ${range} days`}>
          {expenseByMachine.length === 0 ? (
            <Text style={styles.emptyText}>No service expense records.</Text>
          ) : expenseByMachine.map((item) => (
            <View key={item.name} style={styles.expenseRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.expenseName}>{item.name}</Text>
                <Text style={styles.expenseMeta}>{item.count} service{item.count === 1 ? '' : 's'}</Text>
              </View>
              <Text style={styles.expenseValue}>{formatCurrency(item.total)}</Text>
            </View>
          ))}
        </Card>

        <Card title="Upcoming maintenance" subtitle={`${upcoming.length} upcoming · ${overdue.length} overdue`}>
          {upcoming.length === 0 && overdue.length === 0 ? (
            <Text style={styles.emptyText}>No maintenance scheduled.</Text>
          ) : (
            <>
              {overdue.slice(0, 5).map((schedule) => (
                <ScheduleReportRow key={schedule.id} schedule={schedule} overdue />
              ))}
              {upcoming.slice(0, 5).map((schedule) => (
                <ScheduleReportRow key={schedule.id} schedule={schedule} />
              ))}
            </>
          )}
          <Pressable style={styles.viewAllButton} onPress={() => router.push('/(tabs)/maintenance')}>
            <Text style={styles.viewAllText}>View maintenance</Text>
          </Pressable>
        </Card>

        <Card title="Maintenance history">
          {data.services.length === 0 ? (
            <Text style={styles.emptyText}>No completed services in this period.</Text>
          ) : data.services.slice(0, 8).map((service) => (
            <View key={service.id} style={styles.historyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.historyName}>{service.machines?.name ?? 'Machine'}</Text>
                <Text style={styles.historyMeta}>{service.summary}</Text>
                <Text style={styles.historyDate}>{formatDate(service.service_date)}</Text>
              </View>
              <Text style={styles.historyCost}>{formatCurrency(Number(service.cost) || 0)}</Text>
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
}: {
  label: string;
  value: string;
  tone: 'primary' | 'success' | 'warning' | 'info';
  compact: boolean;
}) {
  const cardStyle =
    tone === 'primary' ? styles.primaryCard :
    tone === 'success' ? styles.successCard :
    tone === 'warning' ? styles.warningCard : styles.infoCard;
  const textStyle =
    tone === 'primary' ? styles.primaryText :
    tone === 'success' ? styles.successText :
    tone === 'warning' ? styles.warningText : styles.infoText;

  return (
    <View style={[styles.summaryCard, cardStyle, compact && styles.summaryCardCompact]}>
      <Text style={[styles.summaryValue, textStyle]}>{value}</Text>
      <Text style={[styles.summaryLabel, textStyle]}>{label}</Text>
    </View>
  );
}

function ProgressRow({
  label,
  value,
  detail,
  tone = 'primary',
}: {
  label: string;
  value: number;
  detail: string;
  tone?: 'primary' | 'danger';
}) {
  const safeValue = Math.max(0, Math.min(100, value));
  return (
    <View style={styles.progressRow}>
      <View style={styles.progressHeading}>
        <Text style={styles.progressName}>{label}</Text>
        <Text style={styles.progressValue}>{detail}</Text>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${safeValue}%`, backgroundColor: tone === 'danger' ? colors.danger : colors.primary },
          ]}
        />
      </View>
    </View>
  );
}

function ScheduleReportRow({ schedule, overdue = false }: { schedule: ScheduleRow; overdue?: boolean }) {
  return (
    <View style={styles.scheduleRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.scheduleName}>{schedule.machines?.name ?? 'Machine'}</Text>
        <Text style={styles.scheduleTitle}>{schedule.title}</Text>
      </View>
      <Pill
        label={formatDate(schedule.next_due_date)}
        tone={overdue ? 'danger' : 'info'}
      />
    </View>
  );
}

function normalizeMachines(rows: unknown[]): MachineRow[] {
  return rows.map((row) => {
    const item = row as Record<string, unknown>;
    return {
      id: String(item.id),
      name: String(item.name),
      status: String(item.status),
      operating_hours: Number(item.operating_hours ?? 0),
      workshop_id: typeof item.workshop_id === 'string' ? item.workshop_id : null,
    };
  });
}

function normalizeServices(rows: unknown[]): ServiceRow[] {
  return rows.map((row) => {
    const item = row as Record<string, unknown>;
    const machines = Array.isArray(item.machines) ? item.machines[0] : item.machines;
    return {
      id: String(item.id),
      machine_id: String(item.machine_id),
      service_date: String(item.service_date),
      cost: Number(item.cost ?? 0),
      summary: String(item.summary),
      status_after: String(item.status_after),
      machines: machines as ServiceRow['machines'],
    };
  });
}

function normalizeBreakdowns(rows: unknown[]): BreakdownRow[] {
  return rows.map((row) => {
    const item = row as Record<string, unknown>;
    const machines = Array.isArray(item.machines) ? item.machines[0] : item.machines;
    return {
      id: String(item.id),
      machine_id: String(item.machine_id),
      severity: String(item.severity),
      status: String(item.status),
      created_at: String(item.created_at),
      machines: machines as BreakdownRow['machines'],
    };
  });
}

function normalizeSchedules(rows: unknown[]): ScheduleRow[] {
  return rows.map((row) => {
    const item = row as Record<string, unknown>;
    const machines = Array.isArray(item.machines) ? item.machines[0] : item.machines;
    return {
      id: String(item.id),
      machine_id: String(item.machine_id),
      title: String(item.title),
      next_due_date: String(item.next_due_date),
      status: String(item.status),
      is_active: Boolean(item.is_active),
      machines: machines as ScheduleRow['machines'],
    };
  });
}

function buildMachinePerformance(
  machines: MachineRow[],
  services: ServiceRow[],
  breakdowns: BreakdownRow[],
) {
  return machines.map((machine) => {
    const serviceCount = services.filter((service) => service.machine_id === machine.id).length;
    const breakdownCount = breakdowns.filter((breakdown) => breakdown.machine_id === machine.id).length;
    const statusPenalty =
      machine.status === 'operational' ? 100 :
      machine.status === 'maintenance_due' ? 75 :
      machine.status === 'under_maintenance' ? 60 :
      machine.status === 'out_of_service' ? 35 : 20;
    const score = Math.max(0, Math.min(100, statusPenalty - breakdownCount * 5));
    return {
      id: machine.id,
      name: machine.name,
      score,
      services: serviceCount,
      breakdowns: breakdownCount,
    };
  }).sort((a, b) => b.score - a.score);
}

function buildBreakdownFrequency(breakdowns: BreakdownRow[]) {
  const counts = new Map<string, number>();
  breakdowns.forEach((breakdown) => {
    const name = breakdown.machines?.name ?? 'Unknown machine';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  const maximum = Math.max(1, ...counts.values());
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count, percent: Math.round((count / maximum) * 100) }))
    .sort((a, b) => b.count - a.count);
}

function buildExpenseByMachine(services: ServiceRow[]) {
  const totals = new Map<string, { total: number; count: number }>();
  services.forEach((service) => {
    const name = service.machines?.name ?? 'Unknown machine';
    const existing = totals.get(name) ?? { total: 0, count: 0 };
    totals.set(name, {
      total: existing.total + (Number(service.cost) || 0),
      count: existing.count + 1,
    });
  });
  return Array.from(totals.entries())
    .map(([name, value]) => ({ name, ...value }))
    .sort((a, b) => b.total - a.total);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 3 },
  rangePicker: { flexDirection: 'row', gap: 4, borderRadius: radius.full, backgroundColor: '#EAF0F6', padding: 3 },
  rangeButton: { height: 32, minWidth: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  rangeButtonActive: { backgroundColor: colors.surface },
  rangeText: { color: colors.textSecondary, fontSize: 11, fontWeight: '800' },
  rangeTextActive: { color: colors.primary },
  loading: { height: 72, alignItems: 'center', justifyContent: 'center', gap: 6 },
  loadingText: { color: colors.textSecondary, fontSize: 12 },
  errorCard: { borderRadius: radius.md, backgroundColor: colors.dangerLight, padding: spacing.md, gap: 6 },
  errorText: { color: colors.danger, fontSize: 12 },
  retryText: { color: colors.danger, fontSize: 12, fontWeight: '800' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  summaryCard: { width: '48%', minHeight: 112, borderRadius: radius.lg, padding: spacing.md, justifyContent: 'flex-end' },
  summaryCardCompact: { width: '100%', minHeight: 96 },
  primaryCard: { backgroundColor: colors.primary },
  successCard: { backgroundColor: colors.successLight, borderWidth: 1, borderColor: '#BBE8C8' },
  warningCard: { backgroundColor: colors.warningLight, borderWidth: 1, borderColor: '#F4D889' },
  infoCard: { backgroundColor: colors.primaryLight, borderWidth: 1, borderColor: '#BED4FF' },
  primaryText: { color: colors.surface },
  successText: { color: colors.success },
  warningText: { color: colors.warning },
  infoText: { color: colors.primary },
  summaryValue: { fontSize: 26, lineHeight: 30, fontWeight: '800' },
  summaryLabel: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  emptyText: { color: colors.textSecondary, fontSize: 13, paddingVertical: 6 },
  progressRow: { gap: 6, paddingVertical: 5 },
  progressHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  progressName: { flex: 1, color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  progressValue: { color: colors.textSecondary, fontSize: 11 },
  progressTrack: { height: 8, borderRadius: radius.full, backgroundColor: '#E8EEF5', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radius.full },
  expenseRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderTopWidth: 1, borderTopColor: colors.border },
  expenseName: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  expenseMeta: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
  expenseValue: { color: colors.primary, fontSize: 14, fontWeight: '800' },
  scheduleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderTopWidth: 1, borderTopColor: colors.border },
  scheduleName: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  scheduleTitle: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  viewAllButton: { height: 40, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  viewAllText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  historyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 7, borderTopWidth: 1, borderTopColor: colors.border },
  historyName: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  historyMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  historyDate: { color: colors.textMuted, fontSize: 10, marginTop: 3 },
  historyCost: { color: colors.primary, fontSize: 13, fontWeight: '800' },
});
