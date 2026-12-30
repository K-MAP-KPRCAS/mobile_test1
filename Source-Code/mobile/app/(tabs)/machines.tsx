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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { supabase } from '@/api/supabase';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { canManageMachines } from '@/utils/rbac';
import { cacheMachines, getCachedMachines } from '@/offline/offlineDatabase';
import { useSyncStore } from '@/store/syncStore';
import type { MachineStatus } from '@/types/models';

interface MachineRow {
  id: string;
  asset_code: string;
  name: string;
  category: string;
  location: string;
  install_date: string | null;
  status: MachineStatus;
  manufacturer: string | null;
  model_number: string | null;
}

const emptyForm = {
  asset_code: '',
  name: '',
  category: 'General',
  location: '',
  install_date: '',
  status: 'operational' as MachineStatus,
};

export default function MachinesScreen() {
  const role = useAuthStore((state) => state.role);
  const profile = useAuthStore((state) => state.profile);
  const canManage = canManageMachines(role);
  const isOnline = useSyncStore((state) => state.isOnline);
  const [machines, setMachines] = useState<MachineRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<MachineRow | null>(null);
  const [form, setForm] = useState(emptyForm);

  const loadMachines = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (!isOnline) {
      const cached = await getCachedMachines();
      setMachines(cached as unknown as MachineRow[]);
      setError(cached.length ? 'Showing cached machines.' : 'Offline and no cached machines.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    let query = supabase
      .from('machines')
      .select('id,asset_code,name,category,location,install_date,status,manufacturer,model_number')
      .order('name');

    if (profile?.workshopId) {
      query = query.eq('workshop_id', profile.workshopId);
    }

    const { data, error: loadError } = await query;
    if (loadError) {
      setError(loadError.message);
      if (!isOnline) {
        const cached = await getCachedMachines();
        setMachines(cached as unknown as MachineRow[]);
        setError('Offline data');
      }
    } else {
      const rows = (data ?? []) as MachineRow[];
      setMachines(rows);
      await cacheMachines(profile?.workshopId ?? null, rows as unknown as Record<string, unknown>[]);
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile?.workshopId, isOnline]);

  useEffect(() => {
    void loadMachines();
  }, [loadMachines]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalVisible(true);
  };

  const openEdit = (machine: MachineRow) => {
    setEditing(machine);
    setForm({
      asset_code: machine.asset_code,
      name: machine.name,
      category: machine.category,
      location: machine.location,
      install_date: machine.install_date ?? '',
      status: machine.status,
    });
    setModalVisible(true);
  };

  const saveMachine = async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    if (!form.asset_code.trim() || !form.name.trim()) {
      setError('Machine ID and name are required.');
      return;
    }
    if (form.install_date && !/^\d{4}-\d{2}-\d{2}$/.test(form.install_date)) {
      setError('Installation date must use YYYY-MM-DD.');
      return;
    }

    const payload = {
      asset_code: form.asset_code.trim(),
      name: form.name.trim(),
      category: form.category.trim() || 'General',
      location: form.location.trim(),
      install_date: form.install_date || null,
      status: form.status,
      workshop_id: profile?.workshopId ?? null,
    };

    setLoading(true);
    setError('');
    const { error: saveError } = editing
      ? await supabase.from('machines').update(payload).eq('id', editing.id)
      : await supabase.from('machines').insert(payload);

    setLoading(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setModalVisible(false);
    await loadMachines(true);
  };

  const deleteMachine = (machine: MachineRow) => {
    Alert.alert(
      'Delete machine',
      `Delete ${machine.name}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (!supabase) return;
            const { error: deleteError } = await supabase
              .from('machines')
              .delete()
              .eq('id', machine.id);
            if (deleteError) setError(deleteError.message);
            else await loadMachines(true);
          },
        },
      ],
    );
  };

  const filteredMachines = machines.filter((machine) =>
    `${machine.asset_code} ${machine.name} ${machine.category} ${machine.location}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadMachines(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.header}>
          <View><Text style={styles.eyebrow}>ASSET INVENTORY</Text><Text style={styles.title}>Machines</Text></View>
          {canManage ? <Pressable style={styles.addButton} onPress={openCreate}><Text style={styles.addText}>＋ Add</Text></Pressable> : null}
        </View>
        <View style={styles.search}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
            placeholder="Search machines"
            placeholderTextColor={colors.textMuted}
          />
        </View>
        {error ? <View style={styles.errorCard}><Text style={styles.errorText}>{error}</Text></View> : null}
        <Text style={styles.count}>{filteredMachines.length} machine{filteredMachines.length === 1 ? '' : 's'}</Text>
        {loading ? <Text style={styles.emptyText}>Loading machines...</Text> : null}
        {!loading && filteredMachines.length === 0 ? (
          <Card><Text style={styles.emptyText}>No machines found.</Text></Card>
        ) : null}
        {filteredMachines.map((machine) => (
          <Card key={machine.id} style={styles.machineCard}>
            <Pressable
              style={styles.machineRow}
              onPress={() => router.push({ pathname: '/(tabs)/machines/[id]', params: { id: machine.id } })}
            >
              <View style={styles.machineIcon}>
                <Text style={styles.machineCode}>{machine.asset_code.slice(0, 3).toUpperCase()}</Text>
              </View>
              <View style={styles.copy}>
                <Text style={styles.machineName}>{machine.name}</Text>
                <Text style={styles.location}>{machine.asset_code} · {machine.category}</Text>
                <Text style={styles.location}>{machine.location || 'No location'}</Text>
                {machine.install_date ? <Text style={styles.location}>Installed {machine.install_date}</Text> : null}
              </View>
              <Pill label={statusLabel(machine.status)} tone={statusTone(machine.status)} />
            </Pressable>
            {canManage ? (
              <View style={styles.actions}>
                <Pressable style={styles.actionButton} onPress={() => openEdit(machine)}>
                  <Text style={styles.actionText}>Edit</Text>
                </Pressable>
                <Pressable style={styles.deleteButton} onPress={() => deleteMachine(machine)}>
                  <Text style={styles.deleteText}>Delete</Text>
                </Pressable>
              </View>
            ) : null}
          </Card>
        ))}
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editing ? 'Edit machine' : 'Add machine'}</Text>
              <Pressable onPress={() => setModalVisible(false)}><Text style={styles.closeText}>Close</Text></Pressable>
            </View>
            <TextInput
              value={form.asset_code}
              onChangeText={(value) => setForm((current) => ({ ...current, asset_code: value }))}
              style={styles.input}
              placeholder="Machine ID"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
            />
            <TextInput
              value={form.name}
              onChangeText={(value) => setForm((current) => ({ ...current, name: value }))}
              style={styles.input}
              placeholder="Machine name"
              placeholderTextColor={colors.textMuted}
            />
            <TextInput
              value={form.category}
              onChangeText={(value) => setForm((current) => ({ ...current, category: value }))}
              style={styles.input}
              placeholder="Category"
              placeholderTextColor={colors.textMuted}
            />
            <TextInput
              value={form.location}
              onChangeText={(value) => setForm((current) => ({ ...current, location: value }))}
              style={styles.input}
              placeholder="Location"
              placeholderTextColor={colors.textMuted}
            />
            <TextInput
              value={form.install_date}
              onChangeText={(value) => setForm((current) => ({ ...current, install_date: value }))}
              style={styles.input}
              placeholder="Installation date (YYYY-MM-DD)"
              placeholderTextColor={colors.textMuted}
            />
            <Text style={styles.label}>Status</Text>
            <View style={styles.statusGrid}>
              {(['operational', 'maintenance_due', 'under_maintenance', 'out_of_service', 'retired'] as MachineStatus[]).map((status) => (
                <Pressable
                  key={status}
                  style={[styles.statusOption, form.status === status && styles.statusOptionActive]}
                  onPress={() => setForm((current) => ({ ...current, status }))}
                >
                  <Text style={[styles.statusOptionText, form.status === status && styles.statusOptionTextActive]}>
                    {statusLabel(status)}
                  </Text>
                </Pressable>
              ))}
            </View>
            {error ? <Text style={styles.modalError}>{error}</Text> : null}
            <Pressable style={styles.saveButton} onPress={() => void saveMachine()} disabled={loading}>
              <Text style={styles.saveText}>{loading ? 'Saving...' : editing ? 'Save changes' : 'Add machine'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32, gap: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 3 },
  addButton: { height: 40, borderRadius: radius.md, backgroundColor: colors.primary, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  addText: { color: colors.surface, fontSize: 13, fontWeight: '800' },
  search: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  searchIcon: { color: colors.textMuted, fontSize: 22, marginRight: 8 },
  searchInput: { flex: 1, color: colors.textPrimary },
  count: { color: colors.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 4 },
  machineCard: { paddingVertical: 12 },
  machineRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  machineIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: '#EEF2F7', alignItems: 'center', justifyContent: 'center' },
  machineCode: { color: '#64748B', fontSize: 12, fontWeight: '800' },
  copy: { flex: 1 },
  machineName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  location: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  actionButton: { height: 34, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  deleteButton: { height: 34, borderRadius: radius.full, backgroundColor: colors.dangerLight, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: colors.danger, fontSize: 12, fontWeight: '800' },
  errorCard: { borderRadius: radius.md, backgroundColor: colors.dangerLight, padding: 10 },
  errorText: { color: colors.danger, fontSize: 12 },
  emptyText: { color: colors.textSecondary, fontSize: 13, paddingVertical: 8 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.45)' },
  modalCard: { maxHeight: '92%', backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, gap: 10 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  modalTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  closeText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  input: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.textPrimary },
  label: { color: colors.textPrimary, fontSize: 13, fontWeight: '700', marginTop: 4 },
  statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statusOption: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 7 },
  statusOptionActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  statusOptionText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  statusOptionTextActive: { color: colors.primary },
  modalError: { color: colors.danger, fontSize: 12 },
  saveButton: { height: 48, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  saveText: { color: colors.surface, fontSize: 14, fontWeight: '800' },
});
