export type EmploymentType =
  | "full_time"
  | "part_time"
  | "intern"
  | "freelancer"
  | "contract";

export type EmploymentStatus =
  | "active"
  | "pending_approval"
  | "on_leave"
  | "inactive"
  | "terminated";

export type InvitationStatus =
  | "pending"
  | "accepted"
  | "revoked"
  | "expired";

export type RoleSlug =
  | "super_admin"
  | "associate"
  | (string & {});

export type PermissionCode =
  | "dashboard.admin"
  | "employees.read"
  | "employees.create"
  | "employees.update"
  | "employees.deactivate"
  | "employees.invite"
  | "departments.manage"
  | "roles.manage"
  | "settings.manage"
  | "announcements.manage"
  | "audit_logs.read";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  email: string | null;
  website_url: string | null;
  office_address: string | null;
  office_city: string | null;
  office_country: string | null;
  status: "active" | "suspended" | "archived";
  created_at: string;
  updated_at: string;
}

export interface OrganizationSettings {
  id: string;
  organization_id: string;
  timezone: string;
  date_format: string;
  time_format: "12h" | "24h";
  default_theme: "light" | "dark" | "system";
  notify_on_employee_join: boolean;
  notify_on_invitation_accepted: boolean;
  notify_on_announcement: boolean;
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: string;
  organization_id: string;
  name: string;
  code: string;
  description: string | null;
  lead_membership_id: string | null;
  status: "active" | "archived";
  created_at: string;
  updated_at: string;
}

export interface Permission {
  code: PermissionCode;
  module: string;
  name: string;
  description: string;
}

export interface Role {
  id: string;
  organization_id: string;
  slug: RoleSlug;
  name: string;
  description: string | null;
  is_system: boolean;
  priority: number;
  permissions: PermissionCode[];
  created_at: string;
  updated_at: string;
}

export interface Employee {
  id: string;
  organization_id: string;
  membership_id: string | null;
  employee_code: string;
  full_name: string;
  work_email: string;
  phone: string | null;
  avatar_url: string | null;
  designation: string;
  department_id: string | null;
  reporting_manager_id: string | null;
  joining_date: string;
  employment_type: EmploymentType;
  employment_status: EmploymentStatus;
  role_id: string;
  skills: string[];
  bio: string | null;
  created_at: string;
  updated_at: string;
}

export interface EmployeeInvitation {
  id: string;
  organization_id: string;
  email: string;
  full_name: string;
  role_id: string;
  department_id: string | null;
  designation: string;
  employment_type: EmploymentType;
  token: string; // Only in-memory/demo; hashed in DB
  status: InvitationStatus;
  invited_by: string | null;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  organization_id: string;
  title: string;
  content: string;
  category: "general" | "policy" | "event" | "urgent";
  is_pinned: boolean;
  created_by: string | null;
  created_by_name?: string;
  published_at: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  organization_id: string;
  recipient_membership_id: string;
  title: string;
  body: string;
  category: "system" | "employee" | "announcement" | "security";
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  organization_id: string;
  actor_membership_id: string | null;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata: Record<string, string | number | boolean | null>;
  created_at: string;
}

export interface SessionContext {
  user_id: string;
  membership_id: string;
  organization_id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  employee_id: string | null;
  role: Role;
  permissions: PermissionCode[];
  is_demo: boolean;
}

export type AttendanceStatus =
  | "present"
  | "half_day"
  | "absent"
  | "holiday"
  | "checked_in";

export interface AttendanceRecord {
  id: string;
  organization_id: string;
  employee_id: string;
  attendance_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  total_hours: number;
  status: AttendanceStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  industry: string | null;
  status: "active" | "archived";
  created_at: string;
  updated_at: string;
}

export type ContentType =
  | "Static post"
  | "Carousel"
  | "Reel"
  | "Animation"
  | "Story";

export type ContentStatus =
  | "Pending"
  | "In Progress"
  | "Approved"
  | "Posted";

export interface ContentCalendarItem {
  id: string;
  organization_id: string;
  client_id: string;
  post_date: string;
  topic: string;
  content_type: ContentType;
  por_name: string;
  por_employee_id: string | null;
  description: string;
  publish_date: string | null;
  status: ContentStatus;
  approved_by: string | null;
  reference_url: string | null;
  posted_by: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface DirectMessage {
  id: string;
  organization_id: string;
  sender_employee_id: string;
  recipient_employee_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export type LeaveType =
  | "Annual Leave"
  | "Casual Leave"
  | "Sick Leave"
  | "Maternity Leave"
  | "Unpaid Leave";

export type LeaveStatus = "Pending" | "Approved" | "Rejected" | "Cancelled";

export interface LeaveRequest {
  id: string;
  organization_id: string;
  employee_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: LeaveStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  updated_at: string;
}
