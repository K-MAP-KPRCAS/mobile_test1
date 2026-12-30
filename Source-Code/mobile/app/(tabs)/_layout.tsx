import { Redirect, Tabs } from 'expo-router';
import { Text } from 'react-native';

import { useAuthStore } from '@/store/authStore';
import { colors } from '@/theme/tokens';
import { canViewReports } from '@/utils/rbac';
import { useSyncStore } from '@/store/syncStore';

export default function TabsLayout() {
  const role = useAuthStore((state) => state.role);
  const profile = useAuthStore((state) => state.profile);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isOnline = useSyncStore((state) => state.isOnline);
  const pendingCount = useSyncStore((state) => state.pendingCount);
  const isSyncing = useSyncStore((state) => state.isSyncing);

  if (isLoading) return null;
  if (!profile) return <Redirect href="/(auth)/login" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          height: 72,
          paddingTop: 8,
          paddingBottom: 8,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
        animation: 'shift',
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: 'Home', tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>⌂</Text> }} />
      <Tabs.Screen name="machines" options={{ title: 'Machines', tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>▦</Text> }} />
      <Tabs.Screen
        name="maintenance"
        options={{
          title: 'Maintenance',
          tabBarBadge: pendingCount > 0 ? String(pendingCount) : undefined,
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>◷</Text>,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          href: canViewReports(role) ? '/(tabs)/reports' : null,
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>◉</Text>,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>●</Text> }} />
      <Tabs.Screen name="machines/[id]" options={{ href: null, title: 'Machine details' }} />
      <Tabs.Screen name="notifications" options={{ href: null, title: 'Notifications' }} />
      <Tabs.Screen name="breakdowns" options={{ href: null, title: 'Breakdowns' }} />
    </Tabs>
  );
}
