import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { queueOfflineMutation } from '@/offline/offlineDatabase';
import { useSyncStore } from '@/store/syncStore';

import { supabase } from '@/api/supabase';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';

type BreakdownSeverity = 'low' | 'medium' | 'high' | 'critical';
type BreakdownStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

interface BreakdownRow {
  id: string;
  machine_id: string;
  title: string;
  description: string;
  severity: BreakdownSeverity;
  status: BreakdownStatus;
  photo_url: string | null;
  assigned_to: string | null;
  resolution_notes: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string | null;
  machines?: { name: string; asset_code: string } | null;
  profiles?: { full_name: string } | null;
  assigned_profile?: { full_name: string } | null;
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

const emptyReport = {
  machine_id: '',
  title: '',
  description: '',
  severity: 'medium' as BreakdownSeverity,
  photo_url: '',
};

export default function BreakdownsScreen() {
  const profile = useAuthStore((state) => state.profile);
  const role = useAuthStore((state) => state.role);
  const isOnline = useSyncStore((state) => state.isOnline);
  const pendingCount = useSyncStore((state) => state.pendingCount);
  const isSyncing = useSyncStore((state) => state.isSyncing);
  const conflictCount = useSyncStore((state) => state.conflictCount);
  const canManage = role === 'admin';
  const canResolve = role === 'admin' || role === 'technician';
  const [breakdowns, setBreakdowns] = useState<BreakdownRow[]>([]);
  const [machines, setMachines] = useState<MachineOption[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reportVisible, setReportVisible] = useState(false);
  const [manageVisible, setManageVisible] = useState(false);
  const [selected, setSelected] = useState<BreakdownRow | null>(null);
  const [report, setReport] = useState(emptyReport);
  const [assignedTo, setAssignedTo] = useState('');
  const [status, setStatus] = useState<BreakdownStatus>('open');
  const [resolutionNotes, setResolutionNotes] = useState('');

  const loadBreakdowns = useCallback(async (isRefresh = false) => {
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
      let breakdownQuery = supabase
        .from('breakdowns')
        .select('id,machine_id,title,description,severity,status,photo_url,assigned_to,resolution_notes,resolved_at,created_at,updated_at,machines(name,asset_code)')
        .order('created_at', { ascending: false });
      let machineQuery = supabase.from('machines').select('id,name,asset_code').order('name');
      let technicianQuery = supabase
        .from('profiles')
        .select('id,full_name,role')
        .in('role', ['admin', 'technician'])
        .order('full_name');

      if (profile?.workshopId) {
        breakdownQuery = breakdownQuery.eq('workshop_id', profile.workshopId);
        machineQuery = machineQuery.eq('workshop_id', profile.workshopId);
        technicianQuery = technicianQuery.eq('workshop_id', profile.workshopId);
      }

      const [breakdownResult, machineResult, technicianResult] = await Promise.all([
        breakdownQuery,
        machineQuery,
        technicianQuery,
      ]);
      const failed = breakdownResult.error ?? machineResult.error ?? technicianResult.error;
      if (failed) throw new Error(failed.message);

      setBreakdowns(normalizeBreakdowns(breakdownResult.data ?? []));
      setMachines((machineResult.data ?? []) as MachineOption[]);
      setTechnicians((technicianResult.data ?? []) as TechnicianOption[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load breakdown reports.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile?.workshopId]);

  useEffect(() => {
    void loadBreakdowns();
  }, [loadBreakdowns]);

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission required', 'Allow photo access to attach an image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.75,
    });
    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }

    const response = await fetch(asset.uri);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const extension = asset.mimeType?.includes('png') ? 'png' : asset.mimeType?.includes('webp') ? 'webp' : 'jpg';
    const path = `${profile?.workshopId ?? 'default'}/${profile?.id ?? 'staff'}/${Date.now()}.${extension}`;
    const { data, error: uploadError } = await supabase.storage
      .from('breakdown-images')
      .upload(path, bytes, {
        contentType: asset.mimeType ?? `image/${extension}`,
        upsert: false,
      });

    if (uploadError) {
      setError(uploadError.message);
      return;
    }
    const { data: publicUrl } = supabase.storage
      .from('breakdown-images')
      .getPublicUrl(data.path);
    setReport((current) => ({ ...current, photo_url: publicUrl.publicUrl }));
  };

  const submitReport = async () => {
    if (!supabase) return;
    if (!report.machine_id || !report.title.trim() || !report.description.trim()) {
      setError('Machine, title, and description are required.');
      return;
    }

    setLoading(true);
    setError('');
    const payload = {
      workshop_id: profile?.workshopId ?? null,
      machine_id: report.machine_id,
      reported_by: profile?.id ?? null,
      title: report.title.trim(),
      description: report.description.trim(),
      severity: report.severity,
      status: 'open',
      photo_url: report.photo_url || null,
    };
    if (!isOnline) {
      await queueOfflineMutation({ operation: 'create_breakdown', payload });
    } else {
      const { error: reportError } = await supabase.from('breakdowns').insert(payload);
      if (reportError) {
        setLoading(false);
        setError(reportError.message);
        return;
      }
    }
    setLoading(false);
    setReport(emptyReport);
    setReportVisible(false);
    await loadBreakdowns(true);
  };

  const openManage = (breakdown: BreakdownRow) => {
    setSelected(breakdown);
    setAssignedTo(breakdown.assigned_to ?? '');
    setStatus(breakdown.status);
    setResolutionNotes(breakdown.resolution_notes ?? '');
    setManageVisible(true);
  };

  const saveManagement = async () => {
    if (!supabase || !selected) return;
    setLoading(true);
    setError('');

    const resolved = status === 'resolved' || status === 'closed';
    const payload = {
      assigned_to: assignedTo || null,
      status,
      resolution_notes: resolutionNotes.trim() || null,
      resolved_at: resolved ? new Date().toISOString() : null,
    };
    if (!isOnline) {
      await queueOfflineMutation({
        operation: 'update_breakdown',
        entityId: selected.id,
        payload,
        baseUpdatedAt: selected.updated_at,
      });
    } else {
      const { error: updateError } = await supabase
        .from('breakdowns')
        .update(payload)
        .eq('id', selected.id);
      if (updateError) {
        setLoading(false);
        setError(updateError.message);
        return;
      }
    }
    setLoading(false);
    setManageVisible(false);
    setSelected(null);
    await loadBreakdowns(true);
  };

  const openBreakdowns = breakdowns.filter((item) => item.status !== 'closed' && item.status !== 'resolved');
  const resolvedBreakdowns = breakdowns.filter((item) => item.status === 'resolved' || item.status === 'closed');

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadBreakdowns(true)} tintColor={colors.primary} />}
      >
        <View style={styles.header}>
          <View><Text style={styles.eyebrow}>MACHINE INCIDENTS</Text><Text style={styles.title}>Breakdowns</Text></View>
          <Pressable style={styles.reportButton} onPress={() => { setReport(emptyReport); setReportVisible(true); }}>
            <Text style={styles.reportButtonText}>＋ Report</Text>
          </Pressable>
        </View>

        {error ? <View style={styles.errorCard}><Text style={styles.errorText}>{error}</Text></View> : null}
        {!isOnline ? (
          <View style={styles.offlineCard}><Text style={styles.offlineText}>Offline · {pendingCount} change{pendingCount === 1 ? '' : 's'} pending</Text></View>
        ) : pendingCount > 0 ? (
          <View style={styles.offlineCard}><Text style={styles.offlineText}>{isSyncing ? 'Syncing pending changes...' : `${pendingCount} change${pendingCount === 1 ? '' : 's'} pending sync`}</Text></View>
        ) : null}
        {conflictCount > 0 ? (
          <View style={styles.conflictCard}><Text style={styles.conflictText}>{conflictCount} sync conflict{conflictCount === 1 ? '' : 's'} held for review.</Text></View>
        ) : null}

        <Card title="Active reports" subtitle={`${openBreakdowns.length} open`}>
          {openBreakdowns.length === 0 ? (
            <Text style={styles.emptyText}>No active breakdown reports.</Text>
          ) : openBreakdowns.map((breakdown) => (
            <BreakdownCard
              key={breakdown.id}
              breakdown={breakdown}
              canManage={canManage || canResolve}
              onManage={() => openManage(breakdown)}
            />
          ))}
        </Card>

        <Card title="Resolved reports" subtitle={`${resolvedBreakdowns.length} resolved or closed`}>
          {resolvedBreakdowns.length === 0 ? (
            <Text style={styles.emptyText}>No resolved reports.</Text>
          ) : resolvedBreakdowns.map((breakdown) => (
            <BreakdownCard
              key={breakdown.id}
              breakdown={breakdown}
              canManage={canManage || canResolve}
              onManage={() => openManage(breakdown)}
            />
          ))}
        </Card>
      </ScrollView>

      <Modal
        visible={reportVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setReportVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Report a breakdown</Text>
              <Pressable onPress={() => setReportVisible(false)}><Text style={styles.closeText}>Close</Text></Pressable>
            </View>

            <Text style={styles.label}>Machine</Text>
            <View style={styles.optionGrid}>
              {machines.map((machine) => (
                <Pressable
                  key={machine.id}
                  style={[styles.option, report.machine_id === machine.id && styles.optionActive]}
                  onPress={() => setReport((current) => ({ ...current, machine_id: machine.id }))}
                >
                  <Text style={[styles.optionText, report.machine_id === machine.id && styles.optionTextActive]}>
                    {machine.asset_code} · {machine.name}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              value={report.title}
              onChangeText={(value) => setReport((current) => ({ ...current, title: value }))}
              style={styles.input}
              placeholder="Problem title"
              placeholderTextColor={colors.textMuted}
            />
            <TextInput
              value={report.description}
              onChangeText={(value) => setReport((current) => ({ ...current, description: value }))}
              style={[styles.input, styles.textArea]}
              placeholder="Describe the problem"
              placeholderTextColor={colors.textMuted}
              multiline
            />

            <Text style={styles.label}>Priority</Text>
            <View style={styles.optionGrid}>
              {(['low', 'medium', 'high', 'critical'] as BreakdownSeverity[]).map((severity) => (
                <Pressable
                  key={severity}
                  style={[styles.option, report.severity === severity && styles.optionActive]}
                  onPress={() => setReport((current) => ({ ...current, severity }))}
                >
                  <Text style={[styles.optionText, report.severity === severity && styles.optionTextActive]}>
                    {severity[0].toUpperCase() + severity.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>

            {report.photo_url ? (
              <Image source={{ uri: report.photo_url }} style={styles.previewImage} resizeMode="cover" />
            ) : null}
            <Pressable style={styles.imageButton} onPress={() => void pickImage()}>
              <Text style={styles.imageButtonText}>{report.photo_url ? 'Replace image' : 'Attach image'}</Text>
            </Pressable>

            {error ? <Text style={styles.modalError}>{error}</Text> : null}
            <Pressable style={styles.saveButton} onPress={() => void submitReport()} disabled={loading}>
              <Text style={styles.saveText}>{loading ? 'Submitting...' : 'Submit report'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={manageVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setManageVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Manage breakdown</Text>
              <Pressable onPress={() => setManageVisible(false)}><Text style={styles.closeText}>Close</Text></Pressable>
            </View>

            {selected ? (
              <>
                <Text style={styles.manageTitle}>{selected.title}</Text>
                <Text style={styles.manageMachine}>{selected.machines?.name ?? 'Machine'}</Text>
                {selected.photo_url ? (
                  <Image source={{ uri: selected.photo_url }} style={styles.previewImage} resizeMode="cover" />
                ) : null}
              </>
            ) : null}

            {canManage ? (
              <>
                <Text style={styles.label}>Assigned technician</Text>
                <View style={styles.optionGrid}>
                  <Pressable
                    style={[styles.option, !assignedTo && styles.optionActive]}
                    onPress={() => setAssignedTo('')}
                  >
                    <Text style={[styles.optionText, !assignedTo && styles.optionTextActive]}>Unassigned</Text>
                  </Pressable>
                  {technicians.map((technician) => (
                    <Pressable
                      key={technician.id}
                      style={[styles.option, assignedTo === technician.id && styles.optionActive]}
                      onPress={() => setAssignedTo(technician.id)}
                    >
                      <Text style={[styles.optionText, assignedTo === technician.id && styles.optionTextActive]}>
                        {technician.full_name || technician.role}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}

            {canResolve ? (
              <>
                <Text style={styles.label}>Breakdown status</Text>
                <View style={styles.optionGrid}>
                  {(['open', 'in_progress', 'resolved', 'closed'] as BreakdownStatus[]).map((item) => (
                    <Pressable
                      key={item}
                      style={[styles.option, status === item && styles.optionActive]}
                      onPress={() => setStatus(item)}
                    >
                      <Text style={[styles.optionText, status === item && styles.optionTextActive]}>
                        {statusLabel(item)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  value={resolutionNotes}
                  onChangeText={setResolutionNotes}
                  style={[styles.input, styles.textArea]}
                  placeholder="Resolution notes"
                  placeholderTextColor={colors.textMuted}
                  multiline
                />
              </>
            ) : null}

            {error ? <Text style={styles.modalError}>{error}</Text> : null}
            {(canManage || canResolve) ? (
              <Pressable style={styles.saveButton} onPress={() => void saveManagement()} disabled={loading}>
                <Text style={styles.saveText}>{loading ? 'Saving...' : 'Save updates'}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function BreakdownCard({
  breakdown,
  canManage,
  onManage,
}: {
  breakdown: BreakdownRow;
  canManage: boolean;
  onManage: () => void;
}) {
  return (
    <View style={styles.breakdownCard}>
      {breakdown.photo_url ? (
        <Image source={{ uri: breakdown.photo_url }} style={styles.breakdownImage} resizeMode="cover" />
      ) : null}
      <View style={styles.breakdownHeader}>
        <View style={styles.breakdownCopy}>
          <Text style={styles.breakdownTitle}>{breakdown.title}</Text>
          <Text style={styles.breakdownMachine}>{breakdown.machines?.name ?? 'Unknown machine'} · {formatDate(breakdown.created_at)}</Text>
        </View>
        <Pill label={breakdown.severity} tone={severityTone(breakdown.severity)} />
      </View>
      <Text style={styles.description}>{breakdown.description}</Text>
      <View style={styles.breakdownFooter}>
        <Pill label={statusLabel(breakdown.status)} tone={statusTone(breakdown.status)} />
        {canManage ? (
          <Pressable style={styles.manageButton} onPress={onManage}>
            <Text style={styles.manageButtonText}>Manage</Text>
          </Pressable>
        ) : null}
      </View>
      {breakdown.resolution_notes ? (
        <Text style={styles.resolution}>Resolution: {breakdown.resolution_notes}</Text>
      ) : null}
    </View>
  );
}

function normalizeBreakdowns(rows: unknown[]): BreakdownRow[] {
  return rows.map((row) => {
    const item = row as Record<string, unknown>;
    const machines = Array.isArray(item.machines) ? item.machines[0] : item.machines;
    return {
      id: String(item.id),
      machine_id: String(item.machine_id),
      title: String(item.title),
      description: String(item.description),
      severity: (item.severity as BreakdownSeverity) ?? 'medium',
      status: (item.status as BreakdownStatus) ?? 'open',
      photo_url: typeof item.photo_url === 'string' ? item.photo_url : null,
      assigned_to: typeof item.assigned_to === 'string' ? item.assigned_to : null,
      resolution_notes: typeof item.resolution_notes === 'string' ? item.resolution_notes : null,
      resolved_at: typeof item.resolved_at === 'string' ? item.resolved_at : null,
      created_at: String(item.created_at),
      updated_at: typeof item.updated_at === 'string' ? item.updated_at : null,
      machines: machines as BreakdownRow['machines'],
    };
  });
}

function statusLabel(status: BreakdownStatus) {
  return status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function severityTone(severity: BreakdownSeverity): 'danger' | 'warning' | 'info' {
  if (severity === 'critical' || severity === 'high') return 'danger';
  if (severity === 'medium') return 'warning';
  return 'info';
}

function statusTone(status: BreakdownStatus): 'danger' | 'warning' | 'success' | 'info' {
  if (status === 'open') return 'danger';
  if (status === 'in_progress') return 'warning';
  if (status === 'resolved' || status === 'closed') return 'success';
  return 'info';
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 3 },
  reportButton: { height: 40, borderRadius: radius.md, backgroundColor: colors.primary, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  reportButtonText: { color: colors.surface, fontSize: 13, fontWeight: '800' },
  errorCard: { borderRadius: radius.md, backgroundColor: colors.dangerLight, padding: 10 },
  errorText: { color: colors.danger, fontSize: 12 },
  offlineCard: { borderRadius: radius.md, backgroundColor: colors.warningLight, padding: 10 },
  offlineText: { color: colors.warning, fontSize: 12, fontWeight: '700' },
  conflictCard: { borderRadius: radius.md, backgroundColor: colors.dangerLight, padding: 10 },
  conflictText: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  emptyText: { color: colors.textSecondary, fontSize: 13, paddingVertical: 6 },
  breakdownCard: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border, gap: 8 },
  breakdownImage: { width: '100%', height: 150, borderRadius: radius.md, backgroundColor: '#EEF2F7' },
  breakdownHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  breakdownCopy: { flex: 1 },
  breakdownTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  breakdownMachine: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  description: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  breakdownFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  manageButton: { height: 32, borderRadius: radius.full, borderWidth: 1, borderColor: colors.primary, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  manageButtonText: { color: colors.primary, fontSize: 11, fontWeight: '800' },
  resolution: { color: colors.success, fontSize: 12, lineHeight: 17 },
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
  previewImage: { width: '100%', height: 180, borderRadius: radius.md, backgroundColor: '#EEF2F7' },
  imageButton: { height: 42, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  imageButtonText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  modalError: { color: colors.danger, fontSize: 12 },
  saveButton: { height: 48, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  saveText: { color: colors.surface, fontSize: 14, fontWeight: '800' },
  manageTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  manageMachine: { color: colors.textSecondary, fontSize: 13 },
});
