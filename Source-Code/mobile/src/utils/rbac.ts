import type { UserRole } from '@/types/models';

export const hasRole = (userRole: UserRole, allowed: readonly UserRole[]): boolean =>
  allowed.includes(userRole);

export const canManageMachines = (role: UserRole): boolean => role === 'admin';
export const canManageSchedules = (role: UserRole): boolean => role === 'admin';
export const canManageUsers = (role: UserRole): boolean => role === 'admin';
export const canLogService = (role: UserRole): boolean =>
  role === 'admin' || role === 'technician';
export const canResolveBreakdowns = (role: UserRole): boolean =>
  role === 'admin' || role === 'technician';
export const canViewReports = (role: UserRole): boolean =>
  role === 'admin' || role === 'technician';
