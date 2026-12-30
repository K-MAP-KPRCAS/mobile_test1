import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import { supabase } from '@/api/supabase';
import { useAuthStore } from '@/store/authStore';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export function useNotifications() {
  const profile = useAuthStore((state) => state.profile);
  const [permissionGranted, setPermissionGranted] = useState(false);

  const requestPermission = useCallback(async () => {
    if (Platform.OS === 'web') return false;

    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }

    const granted = status === 'granted';
    setPermissionGranted(granted);

    if (granted && Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('maintenance', {
        name: 'Maintenance reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    return granted;
  }, []);

  const scheduleMaintenanceReminder = useCallback(async (
    title: string,
    body: string,
    dueDate: string,
  ) => {
    if (!permissionGranted) return;
    const triggerDate = new Date(`${dueDate}T09:00:00`);
    if (Number.isNaN(triggerDate.getTime()) || triggerDate <= new Date()) return;

    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerDate },
    });
  }, [permissionGranted]);

  const syncReminders = useCallback(async () => {
    if (!supabase || !profile?.workshopId) return;
    const granted = await requestPermission();
    if (!granted) return;

    await Notifications.cancelAllScheduledNotificationsAsync();

    const today = new Date();
    const soon = new Date(today);
    soon.setDate(soon.getDate() + 7);
    const todayIso = today.toISOString().slice(0, 10);
    const soonIso = soon.toISOString().slice(0, 10);

    const { data: schedules } = await supabase
      .from('maintenance_schedules')
      .select('id,title,next_due_date,machines(name)')
      .eq('workshop_id', profile.workshopId)
      .eq('is_active', true)
      .gte('next_due_date', todayIso)
      .lte('next_due_date', soonIso);

    for (const schedule of schedules ?? []) {
      const machine = Array.isArray(schedule.machines) ? schedule.machines[0] : schedule.machines;
      await scheduleMaintenanceReminder(
        'Upcoming maintenance',
        `${machine?.name ?? 'Machine'}: ${schedule.title}`,
        schedule.next_due_date,
      );
    }

    const { data: overdue } = await supabase
      .from('maintenance_schedules')
      .select('id,title,next_due_date,machines(name)')
      .eq('workshop_id', profile.workshopId)
      .eq('is_active', true)
      .lt('next_due_date', todayIso);

    for (const schedule of overdue ?? []) {
      const machine = Array.isArray(schedule.machines) ? schedule.machines[0] : schedule.machines;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Overdue maintenance',
          body: `${machine?.name ?? 'Machine'}: ${schedule.title}`,
          sound: 'default',
        },
        trigger: null,
      });
    }
  }, [profile?.workshopId, requestPermission, scheduleMaintenanceReminder]);

  useEffect(() => {
    void requestPermission();
  }, [requestPermission]);

  return { permissionGranted, requestPermission, syncReminders };
}
