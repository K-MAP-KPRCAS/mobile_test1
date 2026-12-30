import { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/api/supabase';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { canLogService, canManageSchedules } from '@/utils/rbac';
import { queueOfflineMutation } from '@/offline/offlineDatabase';
import { useSyncStore } from '@/store/syncStore';

type ScheduleStatus = 'scheduled' | 'in_progress' | 'completed' | 'overdue' | 'cancelled';

interface ScheduleRow {
  id: string;
  machine_id: string;
  title: string;
  description: string | null;
  interval_days: number;
  next_due_date: string;
  last_serviced_date: string | null;
  reminder_days_before: number;
  assigned_technician_id: string | null;
  status: ScheduleStatus;
  is_active: boolean;
  updated_at: string | null;
  machines?: { name: string; asset_code: string } | null;
  profiles?: { full_name: string } | null;
}

interface MachineOption {
  id: string;
  name: string;
  asset_code: string;
}

interface TechnicianOption {
  id: string;
  full_name: string;
  role: string;
}

interface ServiceRow {
  id: string;
  machine_id: string;
  schedule_id: string | null;
  service_date: string;
  summary: string;
  parts_replaced: string | null;
  remarks: string | null;
  cost: number;
  duration_minutes: number;
  status_after: 'operational' | 'maintenance_due' | 'under_maintenance' | 'out_of_service' | 'retired';
  machines?: { name: string; asset_code: string } | null;
  profiles?: { full_name: string } | null;
}

const emptyForm = {
  machine_id: '',
  title: '',
  description: '',
  interval_days: '30',
  next_due_date: '',
  reminder_days_before: '3',
  assigned_technician_id: '',
};

const emptyServiceForm = {
  service_date: new Date().toISOString().slice(0, 10),
  summary: '',
  parts_replaced: '',
  remarks: '',
  cost: '',
  duration_minutes: '',
  status_after: 'operational' as ServiceRow['status_after'],
};

export default function MaintenanceScreen() {
  const role = useAuthStore((state) => state.role);
  const profile = useAuthStore((state) => state.profile);
  const isOnline = useSyncStore((state) => state.isOnline);
  const pendingCount = useSyncStore((state) => state.pendingCount);
  const isSyncing = useSyncStore((state) => state.isSyncing);
  const conflictCount = useSyncStore((state) => state.conflictCount);
  const canSchedule = canManageSchedules(role);
  const canLog = canLogService(role);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [machines, setMachines] = useState<MachineOption[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianOption[]>([]);
  const [serviceRecords, setServiceRecords] = useState<ServiceRow[]>([]);
  const [historyMachineId, setHistoryMachineId] = useState('all');
  const [serviceModalVisible, setServiceModalVisible] = useState(false);
  const [completingSchedule, setCompletingSchedule] = useState<ScheduleRow | null>(null);
  const [serviceForm, setServiceForm] = useState(emptyServiceForm);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<ScheduleRow | null>(null);
  const [form, setForm] = useState(emptyForm);

  const loadMaintenance = useCallback(async (isRefresh = false) => {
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
      let scheduleQuery = supabase
        .from('maintenance_schedules')
        .select('id,machine_id,title,description,interval_days,next_due_date,last_serviced_date,reminder_days_before,assigned_technician_id,status,is_active,updated_at,machines(name,asset_code),profiles(full_name)')
        .order('next_due_date', { ascending: true });
      let machineQuery = supabase.from('machines').select('id,name,asset_code').order('name');
      let profileQuery = supabase.from('profiles').select('id,full_name,role').in('role', ['admin', 'technician']).order('full_name');
      let serviceQuery = supabase
        .from('service_records')
        .select('id,machine_id,schedule_id,service_date,summary,parts_replaced,remarks,cost,duration_minutes,status_after,machines(name,asset_code),profiles(full_name)')
        .order('service_date', { ascending: false })
        .limit(50);

      if (profile?.workshopId) {
        scheduleQuery = scheduleQuery.eq('workshop_id', profile.workshopId);
        machineQuery = machineQuery.eq('workshop_id', profile.workshopId);
        profileQuery = profileQuery.eq('workshop_id', profile.workshopId);
        serviceQuery = serviceQuery.eq('workshop_id', profile.workshopId);
      }

      const [scheduleResult, machineResult, profileResult, serviceResult] = await Promise.all([
        scheduleQuery,
        machineQuery,
        profileQuery,
        serviceQuery,
      ]);
      const failed = scheduleResult.error ?? machineResult.error ?? profileResult.error ?? serviceResult.error;
      if (failed) throw new Error(failed.message);

      setSchedules(normalizeSchedules(scheduleResult.data ?? []));
      setMachines((machineResult.data ?? []) as MachineOption[]);
      setTechnicians((profileResult.data ?? []) as TechnicianOption[]);
      setServiceRecords(normalizeServiceRecords(serviceResult.data ?? []));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load maintenance data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile?.workshopId]);

  useEffect(() => {
    void loadMaintenance();
  }, [loadMaintenance]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalVisible(true);
  };

  const openEdit = (schedule: ScheduleRow) => {
    setEditing(schedule);
    setForm({
      machine_id: schedule.machine_id,
      title: schedule.title,
      description: schedule.description ?? '',
      interval_days: String(schedule.interval_days),
      next_due_date: schedule.next_due_date,
      reminder_days_before: String(schedule.reminder_days_before),
      assigned_technician_id: schedule.assigned_technician_id ?? '',
    });
    setModalVisible(true);
  };

  const saveSchedule = async () => {
    if (!supabase) return;
    if (!form.machine_id || !form.title.trim() || !form.next_due_date) {
      setError('Machine, title, and service date are required.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.next_due_date)) {
      setError('Service date must use YYYY-MM-DD.');
      return;
    }
    const intervalDays = Number(form.interval_days);
    const reminderDays = Number(form.reminder_days_before);
    if (!Number.isInteger(intervalDays) || intervalDays <= 0 || !Number.isInteger(reminderDays) || reminderDays < 0) {
      setError('Intervals and reminder days must be valid numbers.');
      return;
    }

    const payload = {
      machine_id: form.machine_id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      interval_days: intervalDays,
      next_due_date: form.next_due_date,
      reminder_days_before: reminderDays,
      assigned_technician_id: form.assigned_technician_id || null,
      workshop_id: profile?.workshopId ?? null,
      status: editing?.status ?? 'scheduled',
      is_active: editing?.is_active ?? true,
    };

    setLoading(true);
    setError('');
    if (!isOnline) {
      await queueOfflineMutation({
        operation: editing ? 'update_schedule' : 'create_schedule',
        entityId: editing?.id ?? null,
        payload,
        baseUpdatedAt: editing?.updated_at ?? null,
      });
    } else {
      const { error: saveError } = editing
        ? await supabase.from('maintenance_schedules').update(payload).eq('id', editing.id)
        : await supabase.from('maintenance_schedules').insert(payload);
      if (saveError) {
        setLoading(false);
        setError(saveError.message);
        return;
      }
    }
    setLoading(false);
    setModalVisible(false);
    await loadMaintenance(true);
  };

  const updateStatus = async (schedule: ScheduleRow, status: ScheduleStatus) => {
    if (status === 'completed') {
      setCompletingSchedule(schedule);
      setServiceForm({
        ...emptyServiceForm,
        summary: schedule.title,
      });
      setServiceModalVisible(true);
      return;
    }
    if (!supabase) return;
    setError('');
    const payload = { status, is_active: status !== 'cancelled' };
    if (!isOnline) {
      await queueOfflineMutation({
        operation: 'update_schedule',
        entityId: schedule.id,
        payload,
        baseUpdatedAt: schedule.updated_at,
      });
    } else {
      const { error: statusError } = await supabase
        .from('maintenance_schedules')
        .update(payload)
        .eq('id', schedule.id);
      if (statusError) setError(statusError.message);
      else await loadMaintenance(true);
    }
  };

  const saveServiceRecord = async () => {
    if (!supabase || !completingSchedule) return;
    if (!serviceForm.summary.trim()) {
      setError('Service description is required.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceForm.service_date)) {
      setError('Service date must use YYYY-MM-DD.');
      return;
    }
    const cost = Number(serviceForm.cost || 0);
    const duration = Number(serviceForm.duration_minutes || 0);
    if (!Number.isFinite(cost) || cost < 0 || !Number.isInteger(duration) || duration < 0) {
      setError('Expense and duration must be valid numbers.');
      return;
    }

    setLoading(true);
    setError('');
    const recordPayload = {
      workshop_id: profile?.workshopId ?? null,
      machine_id: completingSchedule.machine_id,
      schedule_id: completingSchedule.id,
      technician_id: profile?.id ?? null,
      service_date: serviceForm.service_date,
      summary: serviceForm.summary.trim(),
      parts_replaced: serviceForm.parts_replaced.trim() || null,
      remarks: serviceForm.remarks.trim() || null,
      cost,
      duration_minutes: duration,
      status_after: serviceForm.status_after,
    };
    if (!isOnline) {
      await queueOfflineMutation({ operation: 'create_service', payload: recordPayload });
    } else {
      const { error: recordError } = await supabase.from('service_records').insert(recordPayload);
      if (recordError) {
        setLoading(false);
        setError(recordError.message);
        return;
      }
    }

    const completionPayload = {
      status: 'completed',
      is_active: false,
      last_serviced_date: serviceForm.service_date,
    };
    if (!isOnline) {
      await queueOfflineMutation({
        operation: 'update_schedule',
        entityId: completingSchedule.id,
        payload: completionPayload,
        baseUpdatedAt: completingSchedule.updated_at,
      });
    } else {
      const { error: statusError } = await supabase
        .from('maintenance_schedules')
        .update(completionPayload)
        .eq('id', completingSchedule.id);
      if (statusError) {
        setLoading(false);
        setError(statusError.message);
        return;
      }
    }

    setLoading(false);
    setServiceModalVisible(false);
    setCompletingSchedule(null);
    await loadMaintenance(true);
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const overdue = schedules.filter((schedule) =>
    schedule.is_active &&
    schedule.status !== 'completed' &&
    new Date(`${schedule.next_due_date}T00:00:00`).getTime() < today.getTime(),
  );
  const upcoming = schedules.filter((schedule) =>
    schedule.is_active &&
    schedule.status !== 'completed' &&
    new Date(`${schedule.next_due_date}T00:00:00`).getTime() >= today.getTime(),
  );
  const inProgress = schedules.filter((schedule) => schedule.status === 'in_progress').length;
  const completed = schedules.filter((schedule) => schedule.status === 'completed').length;
  const filteredHistory = historyMachineId === 'all'
    ? serviceRecords
    : serviceRecords.filter((record) => record.machine_id === historyMachineId);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadMaintenance(true)} tintColor={colors.primary} />}
      >
        <View style={styles.header}>
          <View><Text style={styles.eyebrow}>SERVICE CALENDAR</Text><Text style={styles.title}>Maintenance</Text></View>
          {canSchedule ? (
            <Pressable style={styles.addButton} onPress={openCreate}><Text style={styles.addText}>＋ Schedule</Text></Pressable>
          ) : null}
        </View>

        {error ? <View style={styles.errorCard}><Text style={styles.errorText}>{error}</Text></View> : null}
        {!isOnline ? (
          <View style={styles.offlineCard}>
            <Text style={styles.offlineText}>Offline · {pendingCount} change{pendingCount === 1 ? '' : 's'} pending</Text>
          </View>
        ) : pendingCount > 0 ? (
          <View style={styles.offlineCard}>
            <Text style={styles.offlineText}>{isSyncing ? 'Syncing pending changes...' : `${pendingCount} change${pendingCount === 1 ? '' : 's'} pending sync`}</Text>
          </View>
        ) : null}
        {conflictCount > 0 ? (
          <View style={styles.conflictCard}>
            <Text style={styles.conflictText}>{conflictCount} sync conflict{conflictCount === 1 ? '' : 's'} held for review. Refresh and reapply if needed.</Text>
          </View>
        ) : null}

        <View style={styles.stats}>
          <View style={styles.stat}><Text style={styles.statValue}>{overdue.length}</Text><Text style={styles.statLabel}>Overdue</Text></View>
          <View style={styles.stat}><Text style={styles.statValue}>{inProgress}</Text><Text style={styles.statLabel}>In progress</Text></View>
          <View style={styles.stat}><Text style={styles.statValue}>{completed}</Text><Text style={styles.statLabel}>Complete</Text></View>
        </View>

        <ScheduleCard
          title="Overdue services"
          subtitle={`${overdue.length} require attention`}
          schedules={overdue}
          canManage={canSchedule}
          canLog={canLog}
          onEdit={openEdit}
          onStatus={updateStatus}
        />

        <ScheduleCard
          title="Upcoming services"
          subtitle="Scheduled maintenance"
          schedules={upcoming}
          canManage={canSchedule}
          canLog={canLog}
          onEdit={openEdit}
          onStatus={updateStatus}
        />

        <Card title="Service history" subtitle="Individual machine records">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.historyFilterRow}>
            <Pressable
              style={[styles.option, historyMachineId === 'all' && styles.optionActive]}
              onPress={() => setHistoryMachineId('all')}
            >
              <Text style={[styles.optionText, historyMachineId === 'all' && styles.optionTextActive]}>All machines</Text>
            </Pressable>
            {machines.map((machine) => (
              <Pressable
                key={machine.id}
                style={[styles.option, historyMachineId === machine.id && styles.optionActive]}
                onPress={() => setHistoryMachineId(machine.id)}
              >
                <Text style={[styles.optionText, historyMachineId === machine.id && styles.optionTextActive]}>
                  {machine.asset_code}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {filteredHistory.length === 0 ? (
            <Text style={styles.emptyText}>No service records found.</Text>
          ) : filteredHistory.map((record) => (
            <View key={record.id} style={styles.historyRow}>
              <View style={styles.historyCopy}>
                <Text style={styles.jobName}>{record.machines?.name ?? 'Machine'}</Text>
                <Text style={styles.task}>{record.summary}</Text>
                <Text style={styles.meta}>
                  {formatDate(record.service_date)} · {record.duration_minutes} min · ${record.cost.toFixed(2)}
                </Text>
                {record.parts_replaced ? <Text style={styles.historyDetail}>Parts: {record.parts_replaced}</Text> : null}
                {record.remarks ? <Text style={styles.historyDetail}>Remarks: {record.remarks}</Text> : null}
                <Text style={styles.historyDetail}>Technician: {record.profiles?.full_name ?? 'Unknown'}</Text>
              </View>
              <Pill label={statusLabel(record.status_after)} tone={statusTone(record.status_after)} />
            </View>
          ))}
        </Card>
      </ScrollView>

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editing ? 'Edit schedule' : 'Create schedule'}</Text>
              <Pressable onPress={() => setModalVisible(false)}><Text style={styles.closeText}>Close</Text></Pressable>
            </View>

            <Text style={styles.label}>Machine</Text>
            <View style={styles.optionGrid}>
              {machines.map((machine) => (
                <Pressable
                  key={machine.id}
                  style={[styles.option, form.machine_id === machine.id && styles.optionActive]}
                  onPress={() => setForm((current) => ({ ...current, machine_id: machine.id }))}
                >
                  <Text style={[styles.optionText, form.machine_id === machine.id && styles.optionTextActive]}>
                    {machine.asset_code} · {machine.name}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput value={form.title} onChangeText={(value) => setForm((current) => ({ ...current, title: value }))} style={styles.input} placeholder="Service title" placeholderTextColor={colors.textMuted} />
            <TextInput value={form.description} onChangeText={(value) => setForm((current) => ({ ...current, description: value }))} style={[styles.input, styles.textArea]} placeholder="Description" placeholderTextColor={colors.textMuted} multiline />
            <TextInput value={form.next_due_date} onChangeText={(value) => setForm((current) => ({ ...current, next_due_date: value }))} style={styles.input} placeholder="Service date (YYYY-MM-DD)" placeholderTextColor={colors.textMuted} />
            <View style={styles.inlineFields}>
              <TextInput value={form.interval_days} onChangeText={(value) => setForm((current) => ({ ...current, interval_days: value }))} style={[styles.input, styles.inlineInput]} placeholder="Interval days" placeholderTextColor={colors.textMuted} keyboardType="number-pad" />
              <TextInput value={form.reminder_days_before} onChangeText={(value) => setForm((current) => ({ ...current, reminder_days_before: value }))} style={[styles.input, styles.inlineInput]} placeholder="Remind before" placeholderTextColor={colors.textMuted} keyboardType="number-pad" />
            </View>

            <Text style={styles.label}>Assigned technician</Text>
            <View style={styles.optionGrid}>
              <Pressable
                style={[styles.option, !form.assigned_technician_id && styles.optionActive]}
                onPress={() => setForm((current) => ({ ...current, assigned_technician_id: '' }))}
              >
                <Text style={[styles.optionText, !form.assigned_technician_id && styles.optionTextActive]}>Unassigned</Text>
              </Pressable>
              {technicians.map((technician) => (
                <Pressable
                  key={technician.id}
                  style={[styles.option, form.assigned_technician_id === technician.id && styles.optionActive]}
                  onPress={() => setForm((current) => ({ ...current, assigned_technician_id: technician.id }))}
                >
                  <Text style={[styles.optionText, form.assigned_technician_id === technician.id && styles.optionTextActive]}>
                    {technician.full_name || technician.role}
                  </Text>
                </Pressable>
              ))}
            </View>

            {error ? <Text style={styles.modalError}>{error}</Text> : null}
            <Pressable style={styles.saveButton} onPress={() => void saveSchedule()} disabled={loading}>
              <Text style={styles.saveText}>{loading ? 'Saving...' : editing ? 'Save changes' : 'Create schedule'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={serviceModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setServiceModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record completed service</Text>
              <Pressable onPress={() => setServiceModalVisible(false)}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>{completingSchedule?.machines?.name ?? 'Machine'} · {completingSchedule?.title ?? 'Service'}</Text>
            <TextInput
              value={serviceForm.service_date}
              onChangeText={(value) => setServiceForm((current) => ({ ...current, service_date: value }))}
              style={styles.input}
              placeholder="Service date (YYYY-MM-DD)"
              placeholderTextColor={colors.textMuted}
            />
            <TextInput
              value={serviceForm.summary}
              onChangeText={(value) => setServiceForm((current) => ({ ...current, summary: value }))}
              style={[styles.input, styles.textArea]}
              placeholder="Service description"
              placeholderTextColor={colors.textMuted}
              multiline
            />
            <TextInput
              value={serviceForm.parts_replaced}
              onChangeText={(value) => setServiceForm((current) => ({ ...current, parts_replaced: value }))}
              style={[styles.input, styles.textArea]}
              placeholder="Replaced parts"
              placeholderTextColor={colors.textMuted}
              multiline
            />
            <View style={styles.inlineFields}>
              <TextInput
                value={serviceForm.cost}
                onChangeText={(value) => setServiceForm((current) => ({ ...current, cost: value }))}
                style={[styles.input, styles.inlineInput]}
                placeholder="Expense"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
              />
              <TextInput
                value={serviceForm.duration_minutes}
                onChangeText={(value) => setServiceForm((current) => ({ ...current, duration_minutes: value }))}
                style={[styles.input, styles.inlineInput]}
                placeholder="Minutes"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
              />
            </View>
            <TextInput
              value={serviceForm.remarks}
              onChangeText={(value) => setServiceForm((current) => ({ ...current, remarks: value }))}
              style={[styles.input, styles.textArea]}
              placeholder="Technician remarks"
              placeholderTextColor={colors.textMuted}
              multiline
            />
            <Text style={styles.label}>Status after service</Text>
            <View style={styles.optionGrid}>
              {(['operational', 'maintenance_due', 'under_maintenance', 'out_of_service'] as ServiceRow['status_after'][]).map((status) => (
                <Pressable
                  key={status}
                  style={[styles.option, serviceForm.status_after === status && styles.optionActive]}
                  onPress={() => setServiceForm((current) => ({ ...current, status_after: status }))}
                >
                  <Text style={[styles.optionText, serviceForm.status_after === status && styles.optionTextActive]}>
                    {statusLabel(status)}
                  </Text>
                </Pressable>
              ))}
            </View>
            {error ? <Text style={styles.modalError}>{error}</Text> : null}
            <Pressable style={styles.saveButton} onPress={() => void saveServiceRecord()} disabled={loading}>
              <Text style={styles.saveText}>{loading ? 'Saving...' : 'Save service history'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ScheduleCard({
  title,
  subtitle,
  schedules,
  canManage,
  canLog,
  onEdit,
  onStatus,
}: {
  title: string;
  subtitle: string;
  schedules: ScheduleRow[];
  canManage: boolean;
  canLog: boolean;
  onEdit: (schedule: ScheduleRow) => void;
  onStatus: (schedule: ScheduleRow, status: ScheduleStatus) => Promise<void>;
}) {
  return (
    <Card title={title} subtitle={subtitle}>
      {schedules.length === 0 ? (
        <Text style={styles.emptyText}>No services in this list.</Text>
      ) : schedules.map((schedule) => (
        <View key={schedule.id} style={styles.job}>
          <View style={styles.jobIcon}><Text style={styles.jobIconText}>M</Text></View>
          <View style={styles.copy}>
            <Text style={styles.jobName}>{schedule.machines?.name ?? 'Machine'}</Text>
            <Text style={styles.task}>{schedule.title}</Text>
            <Text style={styles.meta}>{formatDate(schedule.next_due_date)} · {schedule.profiles?.full_name ?? 'Unassigned'}</Text>
          </View>
          <Pill label={schedule.status.replaceAll('_', ' ')} tone={scheduleStatusTone(schedule.status, schedule.next_due_date)} />
          {(canManage || canLog) ? (
            <View style={styles.jobActions}>
              {canManage ? (
                <Pressable onPress={() => onEdit(schedule)} style={styles.iconButton}>
                  <Text style={styles.iconButtonText}>Edit</Text>
                </Pressable>
              ) : null}
              {canLog && schedule.status !== 'completed' ? (
                <Pressable
                  onPress={() => void onStatus(
                    schedule,
                    schedule.status === 'in_progress' ? 'completed' : 'in_progress',
                  )}
                  style={[styles.iconButton, styles.statusButton]}
                >
                  <Text style={[styles.iconButtonText, styles.statusButtonText]}>
                    {schedule.status === 'in_progress' ? 'Complete' : 'Start'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

function normalizeSchedules(rows: unknown[]): ScheduleRow[] {
  return rows.map((row) => {
    const item = row as Record<string, unknown>;
    const machines = Array.isArray(item.machines) ? item.machines[0] : item.machines;
    const profiles = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
    return {
      id: String(item.id),
      machine_id: String(item.machine_id),
      title: String(item.title),
      description: typeof item.description === 'string' ? item.description : null,
      interval_days: Number(item.interval_days ?? 30),
      next_due_date: String(item.next_due_date),
      last_serviced_date: typeof item.last_serviced_date === 'string' ? item.last_serviced_date : null,
      reminder_days_before: Number(item.reminder_days_before ?? 3),
      assigned_technician_id: typeof item.assigned_technician_id === 'string' ? item.assigned_technician_id : null,
      status: (item.status as ScheduleStatus) ?? 'scheduled',
      is_active: Boolean(item.is_active),
      updated_at: typeof item.updated_at === 'string' ? item.updated_at : null,
      machines: machines as ScheduleRow['machines'],
      profiles: profiles as ScheduleRow['profiles'],
    };
  });
}

function normalizeServiceRecords(rows: unknown[]): ServiceRow[] {
  return rows.map((row) => {
    const item = row as Record<string, unknown>;
    const machines = Array.isArray(item.machines) ? item.machines[0] : item.machines;
    const profiles = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
    return {
      id: String(item.id),
      machine_id: String(item.machine_id),
      schedule_id: typeof item.schedule_id === 'string' ? item.schedule_id : null,
      service_date: String(item.service_date),
      summary: String(item.summary),
      parts_replaced: typeof item.parts_replaced === 'string' ? item.parts_replaced : null,
      remarks: typeof item.remarks === 'string' ? item.remarks : null,
      cost: Number(item.cost ?? 0),
      duration_minutes: Number(item.duration_minutes ?? 0),
      status_after: (item.status_after as ServiceRow['status_after']) ?? 'operational',
      machines: machines as ServiceRow['machines'],
      profiles: profiles as ServiceRow['profiles'],
    };
  });
}

function statusLabel(status: ServiceRow['status_after']) {
  return status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusTone(status: ServiceRow['status_after']): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'operational') return 'success';
  if (status === 'maintenance_due' || status === 'under_maintenance') return 'warning';
  if (status === 'out_of_service' || status === 'retired') return 'danger';
  return 'info';
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function scheduleStatusTone(status: ScheduleStatus, date: string): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'completed') return 'success';
  if (status === 'cancelled') return 'info';
  if (status === 'in_progress') return 'warning';
  if (new Date(`${date}T00:00:00`).getTime() < new Date().setHours(0, 0, 0, 0)) return 'danger';
  return 'info';
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 3 },
  addButton: { height: 40, borderRadius: radius.md, backgroundColor: colors.primary, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  addText: { color: colors.surface, fontSize: 13, fontWeight: '800' },
  errorCard: { borderRadius: radius.md, backgroundColor: colors.dangerLight, padding: 10 },
  errorText: { color: colors.danger, fontSize: 12 },
  offlineCard: { borderRadius: radius.md, backgroundColor: colors.warningLight, padding: 10 },
  offlineText: { color: colors.warning, fontSize: 12, fontWeight: '700' },
  conflictCard: { borderRadius: radius.md, backgroundColor: colors.dangerLight, padding: 10 },
  conflictText: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, height: 82, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  statValue: { color: colors.textPrimary, fontSize: 22, fontWeight: '800' },
  statLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '700', marginTop: 3 },
  emptyText: { color: colors.textSecondary, fontSize: 13, paddingVertical: 8 },
  job: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 4 },
  jobIcon: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: '#EEF2F7', alignItems: 'center', justifyContent: 'center' },
  jobIconText: { color: '#64748B', fontWeight: '800' },
  copy: { flex: 1 },
  jobName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  task: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  meta: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
  jobActions: { alignItems: 'flex-end', gap: 5 },
  iconButton: { height: 28, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  iconButtonText: { color: colors.primary, fontSize: 10, fontWeight: '800' },
  statusButton: { backgroundColor: colors.primary, borderColor: colors.primary },
  statusButtonText: { color: colors.surface },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.45)' },
  modalCard: { maxHeight: '92%', backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, gap: 10 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  modalTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  closeText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  label: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 7 },
  optionActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  optionText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  optionTextActive: { color: colors.primary },
  input: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.textPrimary },
  textArea: { height: 72, textAlignVertical: 'top', paddingTop: 12 },
  inlineFields: { flexDirection: 'row', gap: 8 },
  inlineInput: { flex: 1 },
  modalError: { color: colors.danger, fontSize: 12 },
  saveButton: { height: 48, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  saveText: { color: colors.surface, fontSize: 14, fontWeight: '800' },
  historyFilterRow: { gap: 6, paddingBottom: 4 },
  historyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  historyCopy: { flex: 1 },
  historyDetail: { color: colors.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 3 },
});
