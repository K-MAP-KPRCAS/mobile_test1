import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { supabase } from '@/api/supabase';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useNotifications } from '@/hooks/useNotifications';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';

interface NotificationRow {
  id: string;
  type: 'maintenance_due' | 'breakdown_reported' | 'breakdown_resolved' | 'service_completed' | 'system';
  status: 'unread' | 'read' | 'archived';
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  created_at: string;
}

export default function NotificationsScreen() {
  const profile = useAuthStore((state) => state.profile);
  const { requestPermission, permissionGranted, syncReminders } = useNotifications();
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async (refresh = false) => {
    if (!supabase || !profile?.id) return;
    setLoading(true);
    setError('');

    await syncReminders();
    const { data, error: loadError } = await supabase
      .from('notifications')
      .select('id,type,status,title,message,entity_type,entity_id,created_at')
      .eq('recipient_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (loadError) setError(loadError.message);
    else setNotifications((data ?? []) as NotificationRow[]);
    setLoading(false);
  }, [profile?.id, syncReminders]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markRead = async (notification: NotificationRow) => {
    if (!supabase || notification.status !== 'unread') return;
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ status: 'read', read_at: new Date().toISOString() })
      .eq('id', notification.id);
    if (!updateError) {
      setNotifications((current) =>
        current.map((item) => item.id === notification.id ? { ...item, status: 'read' } : item),
      );
    }
  };

  const openNotification = (notification: NotificationRow) => {
    void markRead(notification);
    if (notification.entity_type === 'maintenance_schedule') {
      router.push('/(tabs)/maintenance');
    } else if (notification.entity_type === 'breakdown') {
      router.push('/(tabs)/dashboard');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void loadNotifications(true)} tintColor={colors.primary} />}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()}><Text style={styles.backText}>‹ Back</Text></Pressable>
          <Text style={styles.title}>Notifications</Text>
        </View>

        <Card title="Reminder permissions">
          <View style={styles.permissionRow}>
            <View style={styles.permissionCopy}>
              <Text style={styles.permissionTitle}>{permissionGranted ? 'Notifications enabled' : 'Notifications disabled'}</Text>
              <Text style={styles.permissionMeta}>Receive upcoming and overdue maintenance alerts.</Text>
            </View>
            <Pressable style={styles.permissionButton} onPress={() => void requestPermission()}>
              <Text style={styles.permissionButtonText}>{permissionGranted ? 'Enabled' : 'Enable'}</Text>
            </Pressable>
          </View>
        </Card>

        {error ? <View style={styles.errorCard}><Text style={styles.errorText}>{error}</Text></View> : null}

        <Card title="Recent alerts" subtitle={`${notifications.filter((item) => item.status === 'unread').length} unread`}>
          {notifications.length === 0 ? (
            <Text style={styles.emptyText}>No notifications.</Text>
          ) : notifications.map((notification) => (
            <Pressable key={notification.id} style={[styles.notificationRow, notification.status === 'unread' && styles.notificationUnread]} onPress={() => openNotification(notification)}>
              <View style={styles.notificationCopy}>
                <Text style={styles.notificationTitle}>{notification.title}</Text>
                <Text style={styles.notificationMessage}>{notification.message}</Text>
                <Text style={styles.notificationDate}>{formatDate(notification.created_at)}</Text>
              </View>
              <Pill
                label={notification.status}
                tone={notification.status === 'unread' ? 'warning' : 'success'}
              />
            </Pressable>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32, gap: 14 },
  header: { gap: 6 },
  backText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  permissionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  permissionCopy: { flex: 1 },
  permissionTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  permissionMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  permissionButton: { height: 34, borderRadius: radius.full, backgroundColor: colors.primaryLight, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  permissionButtonText: { color: colors.primary, fontSize: 11, fontWeight: '800' },
  errorCard: { borderRadius: radius.md, backgroundColor: colors.dangerLight, padding: 10 },
  errorText: { color: colors.danger, fontSize: 12 },
  emptyText: { color: colors.textSecondary, fontSize: 13, paddingVertical: 6 },
  notificationRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  notificationUnread: { borderLeftWidth: 3, borderLeftColor: colors.primary, paddingLeft: 8 },
  notificationCopy: { flex: 1 },
  notificationTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  notificationMessage: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  notificationDate: { color: colors.textMuted, fontSize: 10, marginTop: 5 },
});
