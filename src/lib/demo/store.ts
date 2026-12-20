import {
  DEMO_ANNOUNCEMENTS,
  DEMO_ATTENDANCE,
  DEMO_AUDIT_LOGS,
  DEMO_CLIENTS,
  DEMO_CONTENT_CALENDAR,
  DEMO_DEPARTMENTS,
  DEMO_EMPLOYEES,
  DEMO_INVITATIONS,
  DEMO_LEAVE_REQUESTS,
  DEMO_MESSAGES,
  DEMO_NOTIFICATIONS,
  DEMO_ORGANIZATION,
  DEMO_ROLES,
  DEMO_SETTINGS,
} from "@/lib/demo/seed-data";
import type {
  Announcement,
  AttendanceRecord,
  AuditLog,
  Client,
  ContentCalendarItem,
  Department,
  DirectMessage,
  Employee,
  EmployeeInvitation,
  LeaveRequest,
  NotificationItem,
  Organization,
  OrganizationSettings,
  Role,
} from "@/types/database";

export interface DemoStoreState {
  organization: Organization;
  settings: OrganizationSettings;
  roles: Role[];
  departments: Department[];
  employees: Employee[];
  invitations: EmployeeInvitation[];
  announcements: Announcement[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  attendanceRecords: AttendanceRecord[];
  clients: Client[];
  contentCalendarItems: ContentCalendarItem[];
  directMessages: DirectMessage[];
  leaveRequests: LeaveRequest[];
  credentials: Record<string, string>;
}

function createInitialState(): DemoStoreState {
  const credentials: Record<string, string> = {};
  for (const emp of DEMO_EMPLOYEES) {
    credentials[emp.work_email.toLowerCase()] = "UnderGrads@2026";
  }

  return {
    organization: structuredClone(DEMO_ORGANIZATION),
    settings: structuredClone(DEMO_SETTINGS),
    roles: structuredClone(DEMO_ROLES),
    departments: structuredClone(DEMO_DEPARTMENTS),
    employees: structuredClone(DEMO_EMPLOYEES),
    invitations: structuredClone(DEMO_INVITATIONS),
    announcements: structuredClone(DEMO_ANNOUNCEMENTS),
    notifications: structuredClone(DEMO_NOTIFICATIONS),
    auditLogs: structuredClone(DEMO_AUDIT_LOGS),
    attendanceRecords: structuredClone(DEMO_ATTENDANCE),
    clients: structuredClone(DEMO_CLIENTS),
    contentCalendarItems: structuredClone(DEMO_CONTENT_CALENDAR),
    directMessages: structuredClone(DEMO_MESSAGES),
    leaveRequests: structuredClone(DEMO_LEAVE_REQUESTS),
    credentials,
  };
}

const globalForDemo = globalThis as unknown as {
  __ugDemoStore?: DemoStoreState;
};

export function getDemoStore(): DemoStoreState {
  if (!globalForDemo.__ugDemoStore) {
    globalForDemo.__ugDemoStore = createInitialState();
  }
  if (!globalForDemo.__ugDemoStore.credentials) {
    const credentials: Record<string, string> = {};
    for (const emp of globalForDemo.__ugDemoStore.employees) {
      credentials[emp.work_email.toLowerCase()] = "UnderGrads@2026";
    }
    globalForDemo.__ugDemoStore.credentials = credentials;
  }
  return globalForDemo.__ugDemoStore;
}

export function resetDemoStore(): DemoStoreState {
  globalForDemo.__ugDemoStore = createInitialState();
  return globalForDemo.__ugDemoStore;
}

export function appendDemoAuditLog(entry: {
  actor_membership_id: string | null;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}) {
  const store = getDemoStore();
  const log: AuditLog = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    organization_id: store.organization.id,
    actor_membership_id: entry.actor_membership_id,
    actor_name: entry.actor_name,
    action: entry.action,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id ?? null,
    summary: entry.summary,
    metadata: entry.metadata ?? {},
    created_at: new Date().toISOString(),
  };
  store.auditLogs.unshift(log);
  return log;
}
