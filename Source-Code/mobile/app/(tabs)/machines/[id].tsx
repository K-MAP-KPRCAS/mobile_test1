import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { supabase } from '@/api/supabase';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { colors, radius, spacing } from '@/theme/tokens';
import type { MachineStatus } from '@/types/models';

interface MachineDetail {
  id: string;
  asset_code: string;
  name: string;
  category: string;
  location: string;
  manufacturer: string | null;
  model_number: string | null;
  status: MachineStatus;
  install_date: string | null;
  operating_hours: number;
  notes: string | null;
  photo_url: string | null;
  updated_at: string;
}

interface ScheduleRow {
  id: string;
  title: string;
  description: string | null;
  last_serviced_date: string | null;
  next_due_date: string;
  is_active: boolean;
}

interface ServiceRow {
  id: string;
  service_date: string;
  summary: string;
  parts_replaced: string | null;
  cost: number;
  duration_minutes: number;
  status_after: MachineStatus;
}

interface BreakdownRow {
  id: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  created_at: string;
  resolution_notes: string | null;
}

export default function MachineDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [machine, setMachine] = useState<MachineDetail | null>(null);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [breakdowns, setBreakdowns] = useState<BreakdownRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async (isRefresh = false) => {
    if (!id) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const [machineResult, scheduleResult, serviceResult, breakdownResult] = await Promise.all([
        supabase
          .from('machines')
          .select('id,asset_code,name,category,location,manufacturer,model_number,status,install_date,operating_hours,notes,photo_url,updated_at')
          .eq('id', id)
          .single(),
        supabase
          .from('maintenance_schedules')
          .select('id,title,description,last_serviced_date,next_due_date,is_active')
          .eq('machine_id', id)
          .order('next_due_date', { ascending: true }),
        supabase
          .from('service_records')
          .select('id,service_date,summary,parts_replaced,cost,duration_minutes,status_after')
          .eq('machine_id', id)
          .order('service_date', { ascending: false })
          .limit(10),
        supabase
          .from('breakdowns')
          .select('id,title,description,severity,status,created_at,resolution_notes')
          .eq('machine_id', id)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

      const failed = machineResult.error ?? scheduleResult.error ?? serviceResult.error ?? breakdownResult.error;
      if (failed) throw new Error(failed.message);
      if (!machineResult.data) throw new Error('Machine not found.');

      setMachine(machineResult.data as MachineDetail);
      setSchedules((scheduleResult.data ?? []) as ScheduleRow[]);
      setServices((serviceResult.data ?? []) as ServiceRow[]);
      setBreakdowns((breakdownResult.data ?? []) as BreakdownRow[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load machine details.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const nextSchedule = schedules
    .filter((schedule) => schedule.is_active)
    .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date))[0];
  const lastService = services[0] ?? null;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadDetails(true)} tintColor={colors.primary} />}
      >
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>‹ Machines</Text>
        </Pressable>

        {loading ? (
          <View style={styles.loading}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>Loading machine details...</Text></View>
        ) : null}

        {error ? <View style={styles.errorCard}><Text style={styles.errorText}>{error}</Text></View> : null}

        {machine ? (
          <>
            <View style={styles.hero}>
              <View style={styles.machineIcon}><Text style={styles.machineIconText}>{machine.asset_code.slice(0, 3).toUpperCase()}</Text></View>
              <View style={styles.heroCopy}>
                <Text style={styles.title}>{machine.name}</Text>
                <Text style={styles.machineId}>{machine.asset_code}</Text>
              </View>
              <Pill label={statusLabel(machine.status)} tone={statusTone(machine.status)} />
            </View>

            <Card title="Specifications">
              <SpecRow label="Category" value={machine.category} />
              <SpecRow label="Location" value={machine.location || 'Not specified'} />
              <SpecRow label="Manufacturer" value={machine.manufacturer || 'Not specified'} />
              <SpecRow label="Model number" value={machine.model_number || 'Not specified'} />
              <SpecRow label="Installation date" value={machine.install_date || 'Not specified'} />
              <SpecRow label="Operating hours" value={machine.operating_hours ? `${machine.operating_hours} hrs` : '0 hrs'} />
            </Card>

            <Card title="Service status">
              <SpecRow label="Last service" value={lastService ? formatDate(lastService.service_date) : 'No service recorded'} />
              <SpecRow label="Next service" value={nextSchedule ? formatDate(nextSchedule.next_due_date) : 'Not scheduled'} />
              {nextSchedule?.description ? <SpecRow label="Scheduled task" value={nextSchedule.title} /> : null}
              {machine.notes ? <SpecRow label="Notes" value={machine.notes} /> : null}
            </Card>

            <Card title="Service history" subtitle={`${services.length} recent record${services.length === 1 ? '' : 's'}`}>
              {services.length === 0 ? (
                <Text style={styles.emptyText}>No service history recorded.</Text>
              ) : services.map((service) => (
                <View key={service.id} style={styles.historyRow}>
                  <View style={styles.historyCopy}>
                    <Text style={styles.historyTitle}>{service.summary}</Text>
                    <Text style={styles.historyMeta}>{formatDate(service.service_date)} · {service.duration_minutes} min · ${service.cost}</Text>
                    {service.parts_replaced ? <Text style={styles.historyDetail}>Parts: {service.parts_replaced}</Text> : null}
                  </View>
                  <Pill label={statusLabel(service.status_after)} tone={statusTone(service.status_after)} />
                </View>
              ))}
            </Card>

            <Card title="Breakdown information" subtitle={`${breakdowns.length} report${breakdowns.length === 1 ? '' : 's'}`}>
              {breakdowns.length === 0 ? (
                <Text style={styles.emptyText}>No breakdown reports for this machine.</Text>
              ) : breakdowns.map((breakdown) => (
                <View key={breakdown.id} style={styles.historyRow}>
                  <View style={styles.historyCopy}>
                    <Text style={styles.historyTitle}>{breakdown.title}</Text>
                    <Text style={styles.historyMeta}>{formatDate(breakdown.created_at)} · {breakdown.status.replaceAll('_', ' ')}</Text>
                    <Text style={styles.historyDetail}>{breakdown.description}</Text>
                    {breakdown.resolution_notes ? <Text style={styles.historyDetail}>Resolution: {breakdown.resolution_notes}</Text> : null}
                  </View>
                  <Pill label={breakdown.severity} tone={breakdown.severity === 'critical' || breakdown.severity === 'high' ? 'danger' : breakdown.severity === 'medium' ? 'warning' : 'info'} />
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.specRow}>
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue}>{value}</Text>
    </View>
  );
}

function statusLabel(status: MachineStatus) {
  return status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusTone(status: MachineStatus): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'operational') return 'success';
  if (status === 'maintenance_due' || status === 'under_maintenance') return 'warning';
  if (status === 'out_of_service' || status === 'retired') return 'danger';
  return 'info';
}

function formatDate(value: string) {
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 36, gap: 14 },
  backButton: { alignSelf: 'flex-start', marginBottom: -4 },
  backText: { color: colors.primary, fontSize: 14, fontWeight: '800' },
  loading: { height: 70, alignItems: 'center', justifyContent: 'center', gap: 6 },
  loadingText: { color: colors.textSecondary, fontSize: 12 },
  errorCard: { borderRadius: radius.md, backgroundColor: colors.dangerLight, padding: 12 },
  errorText: { color: colors.danger, fontSize: 12 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  machineIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: '#EEF2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  machineIconText: { color: '#64748B', fontSize: 14, fontWeight: '800' },
  heroCopy: { flex: 1 },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: '800' },
  machineId: { color: colors.textSecondary, fontSize: 13, marginTop: 3 },
  specRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  specLabel: { color: colors.textSecondary, fontSize: 13 },
  specValue: { flex: 1, color: colors.textPrimary, fontSize: 13, fontWeight: '700', textAlign: 'right' },
  emptyText: { color: colors.textSecondary, fontSize: 13, paddingVertical: 6 },
  historyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 4 },
  historyCopy: { flex: 1 },
  historyTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  historyMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  historyDetail: { color: colors.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 4 },
});
