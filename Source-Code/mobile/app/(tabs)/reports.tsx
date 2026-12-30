import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { canViewReports } from '@/utils/rbac';

export default function ReportsScreen() {
  const role = useAuthStore((state) => state.role);
  if (!canViewReports(role)) return <Redirect href="/(tabs)/dashboard" />;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View><Text style={styles.eyebrow}>WORKSHOP ANALYTICS</Text><Text style={styles.title}>Reports</Text></View>
        <Card title="Monthly overview" subtitle="July 2026">
          <View style={styles.metrics}>
            <View style={styles.metric}><Text style={styles.metricValue}>18</Text><Text style={styles.metricLabel}>Services</Text></View>
            <View style={styles.metric}><Text style={styles.metricValue}>96%</Text><Text style={styles.metricLabel}>Uptime</Text></View>
            <View style={styles.metric}><Text style={styles.metricValue}>$4.2k</Text><Text style={styles.metricLabel}>Cost</Text></View>
          </View>
        </Card>
        <Card title="Service activity">
          {['Preventive maintenance', 'Repairs', 'Inspections'].map((item, index) => (
            <View key={item} style={styles.activity}>
              <Text style={styles.activityName}>{item}</Text>
              <View style={styles.track}><View style={[styles.fill, { width: `${[82, 56, 68][index]}%` }]} /></View>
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
  eyebrow: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 3 },
  metrics: { flexDirection: 'row', gap: 8 },
  metric: { flex: 1, minHeight: 76, borderRadius: radius.md, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  metricValue: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  metricLabel: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },
  activity: { gap: 6 },
  activityName: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  track: { height: 8, borderRadius: radius.full, backgroundColor: '#E8EEF5', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
});
