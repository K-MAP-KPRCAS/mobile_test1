import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/api/supabase';
import { Card } from '@/components/Card';
import { Pill } from '@/components/Pill';
import { useAuthStore } from '@/store/authStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { canManageUsers } from '@/utils/rbac';
import type { UserRole } from '@/types/models';

interface WorkshopUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone: string | null;
  is_active: boolean;
}

export default function ProfileScreen() {
  const profile = useAuthStore((state) => state.profile);
  const role = useAuthStore((state) => state.role);
  const setProfile = useAuthStore((state) => state.setProfile);
  const signOut = useAuthStore((state) => state.signOut);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editVisible, setEditVisible] = useState(false);
  const [usersVisible, setUsersVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState<WorkshopUser[]>([]);
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');

  useEffect(() => {
    setFullName(profile?.fullName ?? '');
    setPhone(profile?.phone ?? '');
  }, [profile]);

  const loadUsers = useCallback(async (isRefresh = false) => {
    if (!canManageUsers(role) || !profile?.workshopId || !supabase) return;
    if (isRefresh) setRefreshing(true);
    setError('');

    const { data, error: loadError } = await supabase
      .from('profiles')
      .select('id,email,full_name,role,phone,is_active')
      .eq('workshop_id', profile.workshopId)
      .order('full_name');

    if (loadError) setError(loadError.message);
    else setUsers((data ?? []) as WorkshopUser[]);
    setRefreshing(false);
  }, [profile?.workshopId, role]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleSignOut = async () => {
    setSigningOut(true);
    setError('');
    try {
      await signOut();
      router.replace('/(auth)/login');
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : 'Unable to sign out.');
    } finally {
      setSigningOut(false);
    }
  };

  const saveProfile = async () => {
    if (!supabase || !profile) return;
    const normalizedName = fullName.trim();
    if (normalizedName.length < 2) {
      setError('Full name must contain at least 2 characters.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        full_name: normalizedName,
        phone: phone.trim() || null,
      })
      .eq('id', profile.id);
    setSaving(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }
    setProfile({
      ...profile,
      fullName: normalizedName,
      phone: phone.trim() || null,
    });
    setSuccess('Profile updated.');
    setEditVisible(false);
  };

  const updateUserRole = async (user: WorkshopUser, nextRole: UserRole) => {
    if (!supabase) return;
    setSaving(true);
    setError('');
    setSuccess('');

    const { error: roleError } = await supabase
      .from('profiles')
      .update({ role: nextRole })
      .eq('id', user.id);
    if (!roleError) {
      await supabase
        .from('workshop_members')
        .update({ role: nextRole })
        .eq('workshop_id', profile?.workshopId ?? '')
        .eq('profile_id', user.id);
    }

    setSaving(false);
    if (roleError) {
      setError(roleError.message);
      return;
    }
    setSuccess(`${user.full_name || user.email} is now ${nextRole}.`);
    await loadUsers(true);
  };

  const updateUserActive = async (user: WorkshopUser) => {
    if (!supabase) return;
    setSaving(true);
    setError('');
    const { error: activeError } = await supabase
      .from('profiles')
      .update({ is_active: !user.is_active })
      .eq('id', user.id);
    setSaving(false);
    if (activeError) {
      setError(activeError.message);
      return;
    }
    setSuccess(`${user.full_name || user.email} ${user.is_active ? 'deactivated' : 'activated'}.`);
    await loadUsers(true);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Profile</Text>
        <View style={styles.identity}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{profile?.fullName.split(' ').map((word) => word[0]).join('').slice(0, 2) ?? 'AK'}</Text></View>
          <Text style={styles.name}>{profile?.fullName ?? 'Alex Morgan'}</Text>
          <Text style={styles.email}>{profile?.email ?? 'alex@transitpulse.com'}</Text>
          <View style={styles.rolePill}><Text style={styles.roleText}>{profile?.role ?? 'staff'}</Text></View>
        </View>
        <Card title="Account">
          <Pressable style={styles.option} onPress={() => setEditVisible(true)}>
            <Text style={styles.optionText}>Personal information</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
          <Pressable style={styles.option}>
            <Text style={styles.optionText}>Security</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
          <Pressable style={styles.option} onPress={() => router.push('/(tabs)/notifications')}>
            <Text style={styles.optionText}>Notification settings</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        </Card>
        {canManageUsers(role) ? (
          <Card title="Workshop users" subtitle={`${users.length} member${users.length === 1 ? '' : 's'}`}>
            <Pressable style={styles.manageUsersButton} onPress={() => setUsersVisible(true)}>
              <Text style={styles.manageUsersText}>Manage users and roles</Text>
            </Pressable>
          </Card>
        ) : null}
        {success ? <Text style={styles.success}>{success}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          onPress={handleSignOut}
          disabled={signingOut}
          style={[styles.signOut, signingOut && styles.signOutDisabled]}
        >
          <Text style={styles.signOutText}>{signingOut ? 'Signing out...' : 'Sign out'}</Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={editVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit profile</Text>
              <Pressable onPress={() => setEditVisible(false)}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </View>
            <Text style={styles.fieldLabel}>Full name</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              style={styles.input}
              placeholder="Full name"
              placeholderTextColor={colors.textMuted}
            />
            <Text style={styles.fieldLabel}>Phone</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              style={styles.input}
              placeholder="Phone number"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
            />
            {error ? <Text style={styles.modalError}>{error}</Text> : null}
            <Pressable
              style={styles.saveButton}
              onPress={() => void saveProfile()}
              disabled={saving}
            >
              <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save profile'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={usersVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setUsersVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, styles.usersModal]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Workshop users</Text>
              <Pressable onPress={() => setUsersVisible(false)}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </View>
            <ScrollView
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => void loadUsers(true)}
                  tintColor={colors.primary}
                />
              }
            >
              {users.length === 0 ? (
                <Text style={styles.emptyText}>No workshop users found.</Text>
              ) : users.map((user) => (
                <View key={user.id} style={styles.userRow}>
                  <View style={styles.userCopy}>
                    <Text style={styles.userName}>{user.full_name || user.email}</Text>
                    <Text style={styles.userEmail}>{user.email}</Text>
                    <Pill
                      label={user.is_active ? user.role : 'inactive'}
                      tone={user.is_active ? 'info' : 'danger'}
                    />
                  </View>
                  {user.id !== profile?.id ? (
                    <View style={styles.userActions}>
                      <View style={styles.roleOptions}>
                        {(['admin', 'technician', 'staff'] as UserRole[]).map((item) => (
                          <Pressable
                            key={item}
                            style={[styles.roleOption, user.role === item && styles.roleOptionActive]}
                            onPress={() => void updateUserRole(user, item)}
                            disabled={saving}
                          >
                            <Text style={[styles.roleOptionText, user.role === item && styles.roleOptionTextActive]}>
                              {item[0].toUpperCase() + item.slice(1)}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <Pressable
                        style={[styles.activeButton, user.is_active ? styles.deactivateButton : styles.activateButton]}
                        onPress={() => void updateUserActive(user)}
                        disabled={saving}
                      >
                        <Text style={[styles.activeButtonText, user.is_active ? styles.deactivateText : styles.activateText]}>
                          {user.is_active ? 'Deactivate' : 'Activate'}
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Pill label="You" tone="success" />
                  )}
                </View>
              ))}
            </ScrollView>
            {error ? <Text style={styles.modalError}>{error}</Text> : null}
            {success ? <Text style={styles.modalSuccess}>{success}</Text> : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32, gap: 14 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  identity: { alignItems: 'center', paddingVertical: 10 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#DCE7F6', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#315174', fontSize: 20, fontWeight: '800' },
  name: { color: colors.textPrimary, fontSize: 18, fontWeight: '800', marginTop: 10 },
  email: { color: colors.textSecondary, fontSize: 13, marginTop: 3 },
  rolePill: { marginTop: 8, borderRadius: radius.full, backgroundColor: colors.primaryLight, paddingHorizontal: 10, paddingVertical: 5 },
  roleText: { color: colors.primary, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  option: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.border },
  optionText: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  chevron: { color: colors.textMuted, fontSize: 24 },
  signOut: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dangerLight, backgroundColor: colors.dangerLight, alignItems: 'center', justifyContent: 'center' },
  signOutDisabled: { opacity: 0.65 },
  error: { color: colors.danger, fontSize: 12, textAlign: 'center' },
  signOutText: { color: colors.danger, fontSize: 14, fontWeight: '800' },
  manageUsersButton: { height: 44, borderRadius: radius.md, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  manageUsersText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  success: { color: colors.success, fontSize: 12, textAlign: 'center' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.45)' },
  modalCard: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, gap: 10 },
  usersModal: { maxHeight: '88%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  modalTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  closeText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  fieldLabel: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  input: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.textPrimary },
  modalError: { color: colors.danger, fontSize: 12 },
  modalSuccess: { color: colors.success, fontSize: 12 },
  saveButton: { height: 48, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  saveText: { color: colors.surface, fontSize: 14, fontWeight: '800' },
  emptyText: { color: colors.textSecondary, fontSize: 13, paddingVertical: 12 },
  userRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  userCopy: { flex: 1, gap: 4 },
  userName: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  userEmail: { color: colors.textSecondary, fontSize: 12 },
  userActions: { width: 150, gap: 6 },
  roleOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  roleOption: { height: 28, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center' },
  roleOptionActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  roleOptionText: { color: colors.textSecondary, fontSize: 9, fontWeight: '800' },
  roleOptionTextActive: { color: colors.primary },
  activeButton: { height: 30, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  deactivateButton: { backgroundColor: colors.dangerLight },
  activateButton: { backgroundColor: colors.successLight },
  activeButtonText: { fontSize: 10, fontWeight: '800' },
  deactivateText: { color: colors.danger },
  activateText: { color: colors.success },
});
