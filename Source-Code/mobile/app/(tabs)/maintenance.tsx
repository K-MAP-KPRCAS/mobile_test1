import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { canLogService } from '@/utils/rbac';

const jobs = [
  { name: 'CNC Mill 02', task: 'Lubrication & inspection', date: 'Today', tone: 'warning' as const },
  { name: 'Laser Printer', task: 'Filter replacement', date: 'Tomorrow', tone: 'info' as const },
  { name: 'Drill Press', task: 'Annual calibration', date: '18 Jul', tone: 'success' as const },
];

export default function MaintenanceScreen() {
  const role = useAuthStore((state) => state.role);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View><Text style={styles.eyebrow}>SERVICE CALENDAR</Text><Text style={styles.title}>Maintenance</Text></View>
          {canLogService(role) ? <Pressable style={styles.addButton}><Text style={styles.addText}>＋ Log</Text></Pressable> : null}
        </View>
        <View style={styles.stats}>
          <View style={styles.stat}><Text style={styles.statValue}>5</Text><Text style={styles.statLabel}>Due</Text></View>
          <View style={styles.stat}><Text style={styles.statValue}>3</Text><Text style={styles.statLabel}>In progress</Text></View>
          <View style={styles.stat}><Text style={styles.statValue}>12</Text><Text style={styles.statLabel}>Complete</Text></View>
        </View>
        <Card title="Upcoming jobs" subtitle="Next 7 days">
          {jobs.map((job) => (
            <View key={job.name} style={styles.job}>
              <View style={styles.jobIcon}><Text style={styles.jobIconText}>M</Text></View>
              <View style={styles.copy}><Text style={styles.jobName}>{job.name}</Text><Text style={styles.task}>{job.task}</Text></View>
              <Pill label={job.date} tone={job.tone} />
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 3 },
  addButton: { height: 40, borderRadius: radius.md, backgroundColor: colors.primary, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  addText: { color: colors.surface, fontSize: 13, fontWeight: '800' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, height: 82, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  statValue: { color: colors.textPrimary, fontSize: 22, fontWeight: '800' },
  statLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '700', marginTop: 3 },
  job: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  jobIcon: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: '#EEF2F7', alignItems: 'center', justifyContent: 'center' },
  jobIconText: { color: '#64748B', fontWeight: '800' },
  copy: { flex: 1 },
  jobName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  task: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
});
