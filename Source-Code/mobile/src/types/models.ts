export type UserRole = 'admin' | 'technician' | 'staff';

export interface Workshop {
  id: string;
  name: string;
  address: string;
  phone?: string | null;
  email?: string | null;
  isActive: boolean;
  updatedAt: string;
}

export interface ServiceType {
  id: string;
  workshopId?: string | null;
  name: string;
  description?: string | null;
  defaultIntervalDays?: number | null;
  isActive: boolean;
}

export type NotificationType =
  | 'maintenance_due'
  | 'breakdown_reported'
  | 'breakdown_resolved'
  | 'service_completed'
  | 'system';

export type NotificationStatus = 'unread' | 'read' | 'archived';

export interface AppNotification {
  id: string;
  workshopId: string;
  recipientId: string;
  type: NotificationType;
  status: NotificationStatus;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export type MachineStatus =
  | 'operational'
  | 'maintenance_due'
  | 'under_maintenance'
  | 'out_of_service'
  | 'retired';

export type BreakdownSeverity = 'low' | 'medium' | 'high' | 'critical';

export type BreakdownStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  workshopId?: string | null;
  phone?: string | null;
  isActive: boolean;
}

export interface Machine {
  id: string;
  assetCode: string;
  name: string;
  category: string;
  location: string;
  manufacturer?: string | null;
  modelNumber?: string | null;
  status: MachineStatus;
  installDate?: string | null;
  operatingHours: number;
  photoUrl?: string | null;
  notes?: string | null;
  updatedAt: string;
}

export interface MaintenanceSchedule {
  id: string;
  machineId: string;
  title: string;
  description?: string | null;
  intervalDays: number;
  lastServicedDate?: string | null;
  nextDueDate: string;
  reminderDaysBefore: number;
  isActive: boolean;
  assignedTechnicianId?: string | null;
  status: 'scheduled' | 'in_progress' | 'completed' | 'overdue' | 'cancelled';
  updatedAt: string;
}

export interface ServiceRecord {
  id: string;
  clientId: string;
  machineId: string;
  scheduleId?: string | null;
  technicianId?: string | null;
  serviceDate: string;
  summary: string;
  partsReplaced?: string | null;
  remarks?: string | null;
  cost: number;
  durationMinutes: number;
  statusAfter: MachineStatus;
  createdAt: string;
}

export interface Breakdown {
  id: string;
  clientId: string;
  machineId: string;
  reportedBy?: string | null;
  assignedTo?: string | null;
  title: string;
  description: string;
  severity: BreakdownSeverity;
  status: BreakdownStatus;
  photoUrl?: string | null;
  resolutionNotes?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
}
