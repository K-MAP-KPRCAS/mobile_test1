import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';

export default function DashboardScreen() {
  const profile = useAuthStore((state) => state.profile);
  const { width } = useWindowDimensions();
  const compact = width < 390;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>WORKSHOP OVERVIEW</Text>
            <Text style={styles.title}>Good morning, {profile?.fullName.split(' ')[0] ?? 'Alex'}</Text>
          </View>
          <Pressable style={styles.avatar} onPress={() => router.push('/(tabs)/profile')}>
            <Text style={styles.avatarText}>{profile?.fullName.split(' ').map((word) => word[0]).join('').slice(0, 2) ?? 'AK'}</Text>
          </Pressable>
        </View>

        <View style={styles.search}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput style={styles.searchInput} placeholder="Search machines" placeholderTextColor={colors.textMuted} />
        </View>

        <View style={[styles.summaryRow, compact && styles.summaryColumn]}>
          <View style={[styles.summaryCard, styles.primaryCard]}>
            <Text style={styles.summaryValue}>24</Text>
            <Text style={styles.summaryLabel}>Total machines</Text>
            <Text style={styles.summaryMeta}>2 added this month</Text>
          </View>
          <View style={[styles.summaryCard, styles.warningCard]}>
            <Text style={[styles.summaryValue, { color: colors.textPrimary }]}>5</Text>
            <Text style={[styles.summaryLabel, { color: colors.textPrimary }]}>Due this week</Text>
            <Pressable onPress={() => router.push('/(tabs)/maintenance')}><Text style={[styles.summaryMeta, { color: colors.warning }]}>View schedule →</Text></Pressable>
          </View>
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
            <Pressable style={styles.action} onPress={() => router.push('/(tabs)/profile')}>
              <View style={[styles.actionIcon, { backgroundColor: colors.dangerLight }]}><Text style={[styles.actionText, { color: colors.danger }]}>!</Text></View>
              <Text style={styles.actionLabel}>Report issue</Text>
            </Pressable>
          </View>
        </Card>

        <Card title="Upcoming maintenance" subtitle="Next 7 days">
          <MaintenanceRow name="CNC Mill 02" detail="Lubrication & inspection" date="Today" tone="warning" />
          <MaintenanceRow name="Laser Printer" detail="Filter replacement" date="Tomorrow" tone="info" />
          <MaintenanceRow name="Drill Press" detail="Annual calibration" date="18 Jul" tone="success" />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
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
  eyebrow: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 3 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#DCE7F6', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#315174', fontWeight: '800' },
  search: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  searchIcon: { color: colors.textMuted, fontSize: 22, marginRight: 8 },
  searchInput: { flex: 1, color: colors.textPrimary },
  summaryRow: { flexDirection: 'row', gap: 12 },
  summaryColumn: { flexDirection: 'column' },
  summaryCard: { flex: 1, minHeight: 150, borderRadius: radius.lg, padding: spacing.md, justifyContent: 'flex-end' },
  primaryCard: { backgroundColor: colors.primary },
  warningCard: { backgroundColor: '#FFF9E9', borderWidth: 1, borderColor: '#F4E6B4' },
  summaryValue: { color: colors.surface, fontSize: 30, fontWeight: '800' },
  summaryLabel: { color: colors.surface, fontSize: 13, fontWeight: '700' },
  summaryMeta: { color: '#C7D7FF', fontSize: 11, marginTop: 5 },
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
});
