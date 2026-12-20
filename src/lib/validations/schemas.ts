import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid work email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Enter a valid work email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password is too long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const acceptInviteSchema = z
  .object({
    full_name: z.string().trim().min(2, "Full name is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const employeeCreateSchema = z.object({
  employee_code: z
    .string()
    .trim()
    .min(2, "Employee ID is required")
    .max(20, "Employee ID is too long"),
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  work_email: z.string().trim().email("Enter a valid work email"),
  phone: z.string().trim().max(24).optional().or(z.literal("")),
  designation: z.string().trim().min(2, "Designation is required").max(100),
  department_id: z.string().min(1, "Department is required"),
  reporting_manager_id: z.string().optional().or(z.literal("")),
  joining_date: z.string().min(1, "Joining date is required"),
  employment_type: z.enum([
    "full_time",
    "part_time",
    "intern",
    "freelancer",
    "contract",
  ]),
  employment_status: z.enum([
    "active",
    "pending_approval",
    "on_leave",
    "inactive",
    "terminated",
  ]),
  role_id: z.string().min(1, "Application role is required"),
  skills: z.string().optional(),
  bio: z.string().max(600, "Bio cannot exceed 600 characters").optional(),
});

export const employeeSelfUpdateSchema = z.object({
  phone: z.string().trim().max(24).optional().or(z.literal("")),
  skills: z.string().optional(),
  bio: z.string().max(600, "Bio cannot exceed 600 characters").optional(),
});

export const inviteEmployeeSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Enter a valid work email"),
  designation: z.string().trim().min(2, "Designation is required").max(100),
  department_id: z.string().min(1, "Department is required"),
  role_id: z.string().min(1, "Application role is required"),
  employment_type: z.enum([
    "full_time",
    "part_time",
    "intern",
    "freelancer",
    "contract",
  ]),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(2, "Department name is required").max(80),
  code: z
    .string()
    .trim()
    .min(2, "Code must be 2-8 characters")
    .max(8)
    .toUpperCase(),
  description: z.string().trim().max(280).optional().or(z.literal("")),
  lead_membership_id: z.string().optional().or(z.literal("")),
});

export const companySettingsSchema = z.object({
  name: z.string().trim().min(2, "Company name is required").max(120),
  email: z.string().trim().email("Enter a valid company email").or(z.literal("")),
  website_url: z.string().trim().url("Enter a valid URL").or(z.literal("")),
  office_address: z.string().trim().max(240).optional().or(z.literal("")),
  office_city: z.string().trim().max(80).optional().or(z.literal("")),
  office_country: z.string().trim().max(80).optional().or(z.literal("")),
  timezone: z.string().min(1, "Timezone is required"),
  date_format: z.string().min(1),
  time_format: z.enum(["12h", "24h"]),
  default_theme: z.enum(["light", "dark", "system"]),
  notify_on_employee_join: z.boolean(),
  notify_on_invitation_accepted: z.boolean(),
  notify_on_announcement: z.boolean(),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(140),
  content: z.string().trim().min(10, "Content must be at least 10 characters").max(1500),
  category: z.enum(["general", "policy", "event", "urgent"]),
  is_pinned: z.boolean(),
});

export const attendancePunchSchema = z.object({
  action: z.enum(["check_in", "check_out"]),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const createClientSchema = z.object({
  name: z.string().trim().min(2, "Client name is required").max(80),
  industry: z.string().trim().max(80).optional().or(z.literal("")),
});

export const contentCalendarItemSchema = z.object({
  client_id: z.string().min(1, "Client is required"),
  post_date: z.string().min(1, "Post date is required"),
  topic: z.string().trim().min(2, "Topic is required").max(180),
  content_type: z.enum(["Static post", "Carousel", "Reel", "Animation", "Story"]),
  por_name: z.string().trim().min(1, "POR is required").max(80),
  por_employee_id: z.string().optional().or(z.literal("")),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  publish_date: z.string().optional().or(z.literal("")),
  status: z.enum(["Pending", "In Progress", "Approved", "Posted"]),
  approved_by: z.string().trim().max(80).optional().or(z.literal("")),
  reference_url: z.string().trim().max(500).optional().or(z.literal("")),
  posted_by: z.string().trim().max(80).optional().or(z.literal("")),
});

export const updateContentCalendarItemSchema = contentCalendarItemSchema.partial();

export const sendMessageSchema = z.object({
  recipient_employee_id: z.string().min(1, "Recipient is required"),
  body: z.string().trim().min(1, "Message cannot be empty").max(2000),
});

export const signupSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(100),
  email: z.string().trim().email("Enter a valid personal or work email"),
  designation: z.string().trim().min(2, "Role / designation is required").max(100),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72),
});

export const approvalSchema = z.object({
  employee_id: z.string().min(1, "Employee ID is required"),
  action: z.enum(["approve", "reject"]),
});

export const createLeaveSchema = z
  .object({
    leave_type: z.enum([
      "Annual Leave",
      "Casual Leave",
      "Sick Leave",
      "Maternity Leave",
      "Unpaid Leave",
    ]),
    start_date: z.string().min(1, "Start date is required"),
    end_date: z.string().min(1, "End date is required"),
    reason: z
      .string()
      .trim()
      .min(3, "Please describe why you need the leave")
      .max(1000),
  })
  .refine((d) => d.end_date >= d.start_date, {
    message: "End date must be on or after start date",
    path: ["end_date"],
  });

export const reviewLeaveSchema = z.object({
  action: z.enum(["approve", "reject", "cancel"]),
  review_note: z.string().trim().max(500).optional().or(z.literal("")),
});
