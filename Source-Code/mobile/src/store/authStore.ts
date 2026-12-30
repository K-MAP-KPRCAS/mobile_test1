import { create } from 'zustand';

import type { UserProfile, UserRole } from '@/types/models';

interface AuthState {
  profile: UserProfile | null;
  role: UserRole;
  isLoading: boolean;
  setProfile: (profile: UserProfile | null) => void;
  setLoading: (isLoading: boolean) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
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
}));
