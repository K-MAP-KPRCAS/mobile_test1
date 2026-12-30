import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { canManageMachines } from '@/utils/rbac';

const machines = [
  { code: 'CM', name: 'CNC Mill 02', location: 'Workshop A', status: 'Operational', tone: 'success' as const },
  { code: 'LP', name: 'Laser Printer', location: 'Workshop B', status: 'Maintenance due', tone: 'warning' as const },
  { code: 'DR', name: 'Drill Press', location: 'Workshop A', status: 'Operational', tone: 'success' as const },
  { code: 'WB', name: 'Welding Bench', location: 'Fabrication', status: 'Out of service', tone: 'danger' as const },
];

export default function MachinesScreen() {
  const role = useAuthStore((state) => state.role);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View><Text style={styles.eyebrow}>ASSET INVENTORY</Text><Text style={styles.title}>Machines</Text></View>
          {canManageMachines(role) ? <Pressable style={styles.addButton}><Text style={styles.addText}>＋ Add</Text></Pressable> : null}
        </View>
        <View style={styles.search}><Text style={styles.searchIcon}>⌕</Text><TextInput style={styles.searchInput} placeholder="Search machines" placeholderTextColor={colors.textMuted} /></View>
        <Text style={styles.count}>24 machines</Text>
        {machines.map((machine) => (
          <Card key={machine.name} style={styles.machineCard}>
            <View style={styles.machineRow}>
              <View style={styles.machineIcon}><Text style={styles.machineCode}>{machine.code}</Text></View>
              <View style={styles.copy}><Text style={styles.machineName}>{machine.name}</Text><Text style={styles.location}>{machine.location}</Text></View>
              <Pill label={machine.status} tone={machine.tone} />
            </View>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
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
});
