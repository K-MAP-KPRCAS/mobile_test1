import { create } from 'zustand';

import { supabase } from '@/api/supabase';
import type { UserProfile, UserRole } from '@/types/models';

interface AuthState {
  profile: UserProfile | null;
  role: UserRole;
  isLoading: boolean;
  setProfile: (profile: UserProfile | null) => void;
  setLoading: (isLoading: boolean) => void;
  reset: () => void;
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<'signed-in' | 'confirmation-required'>;
  signOut: () => Promise<void>;
}

const loadProfile = async (userId: string, email: string): Promise<UserProfile> => {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add the EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY values.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, phone, is_active, workshop_id')
    .eq('id', userId)
    .single();

  if (error) throw new Error(error.message);
  if (!data) throw new Error('Your profile could not be found.');
  if (!data.is_active) throw new Error('This account is inactive.');

  return {
    id: data.id,
    email: data.email ?? email,
    fullName: data.full_name ?? '',
    role: data.role as UserRole,
    phone: data.phone,
    workshopId: data.workshop_id,
    isActive: data.is_active,
  };
};

export const useAuthStore = create<AuthState>((set, get) => ({
  profile: null,
  role: 'staff',
  isLoading: true,
  setProfile: (profile) =>
    set({
      profile,
      role: profile?.role ?? 'staff',
      isLoading: false,
    }),
  setLoading: (isLoading) => set({ isLoading }),
  reset: () => set({ profile: null, role: 'staff', isLoading: false }),
  initialize: async () => {
    set({ isLoading: true });
    if (!supabase) {
      set({ profile: null, role: 'staff', isLoading: false });
      return;
    }

    const { data, error } = await supabase.auth.getSession();
    if (error) {
      set({ profile: null, role: 'staff', isLoading: false });
      return;
    }

    const session = data.session;
    if (!session?.user) {
      set({ profile: null, role: 'staff', isLoading: false });
      return;
    }

    try {
      const profile = await loadProfile(session.user.id, session.user.email ?? '');
      get().setProfile(profile);
    } catch {
      await supabase.auth.signOut();
      set({ profile: null, role: 'staff', isLoading: false });
    }
  },
  signIn: async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Sign-in did not return a user session.');

    const profile = await loadProfile(data.user.id, data.user.email ?? email);
    get().setProfile(profile);
  },
  signUp: async (fullName: string, email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw new Error(error.message);

    if (!data.session?.user) return 'confirmation-required';

    const profile = await loadProfile(data.session.user.id, data.session.user.email ?? email);
    get().setProfile(profile);
    return 'signed-in';
  },
  signOut: async () => {
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) throw new Error(error.message);
    }
    set({ profile: null, role: 'staff', isLoading: false });
  },
}));
