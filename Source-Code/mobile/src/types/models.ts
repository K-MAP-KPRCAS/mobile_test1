export type UserRole = 'admin' | 'technician' | 'staff';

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
