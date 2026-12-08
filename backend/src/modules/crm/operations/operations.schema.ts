import { z } from 'zod';

// =========================================================================
// TASKS SCHEMAS
// =========================================================================

export const TaskPriorityEnum = z.enum(['HIGH', 'MEDIUM', 'LOW', 'High', 'Medium', 'Low']);
export const TaskStatusEnum = z.enum([
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED',
  'OVERDUE',
  'Not Started',
  'In Progress',
  'Completed',
  'Overdue',
]);

export const CreateTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(255),
  description: z.string().optional(),
  priority: TaskPriorityEnum.default('MEDIUM'),
  status: TaskStatusEnum.default('NOT_STARTED'),
  dueDate: z.coerce.date(),
  assignedUserId: z.string().optional(),
  assignedTo: z.string().optional(),
  linkedRecordType: z.enum(['lead', 'contact', 'organization', 'deal']).optional(),
  linkedRecordId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  organizationId: z.string().optional(),
  dealId: z.string().optional(),
});

export const UpdateTaskSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  priority: TaskPriorityEnum.optional(),
  status: TaskStatusEnum.optional(),
  dueDate: z.coerce.date().optional(),
  assignedUserId: z.string().nullable().optional(),
  completedReason: z.string().optional(),
});

export const CompleteTaskSchema = z.object({
  completedReason: z.string().optional(),
});

export const QueryTasksSchema = z.object({
  status: z.string().optional(),
  priority: z.string().optional(),
  assignedUserId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  organizationId: z.string().optional(),
  dealId: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;
export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;
export type CompleteTaskInput = z.infer<typeof CompleteTaskSchema>;
export type QueryTasksInput = z.infer<typeof QueryTasksSchema>;

// =========================================================================
// FOLLOW-UPS SCHEMAS
// =========================================================================

export const FollowUpTypeEnum = z.enum(['CALL', 'EMAIL', 'MEETING', 'WALKIN', 'Call', 'Email', 'Meeting', 'Walkin']);
export const FollowUpStatusEnum = z.enum([
  'PLANNED',
  'RESCHEDULED',
  'PENDING',
  'MISSED',
  'DONE',
  'CANCELLED',
  'Planned',
  'Rescheduled',
  'Pending',
  'Missed',
  'Done',
  'Cancelled',
]);

export const CreateFollowUpSchema = z.object({
  title: z.string().max(255).optional(),
  type: FollowUpTypeEnum.default('CALL'),
  status: FollowUpStatusEnum.default('PLANNED'),
  scheduledAt: z.coerce.date(),
  notes: z.string().optional(),
  reason: z.string().optional(),
  assignedUserId: z.string().optional(),
  agent: z.string().optional(),
  contactName: z.string().optional(),
  contactPhone: z.string().optional(),
  contactEmail: z.string().optional(),
  linkedRecordType: z.enum(['lead', 'contact', 'organization', 'deal']).optional(),
  linkedRecordId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  organizationId: z.string().optional(),
  dealId: z.string().optional(),
});

export const RescheduleFollowUpSchema = z.object({
  newScheduledAt: z.coerce.date(),
  rescheduledReason: z.string().min(3, 'Rescheduled reason must be at least 3 characters'),
});

export const CompleteFollowUpSchema = z.object({
  doneReason: z.string().optional(),
});

export const CancelFollowUpSchema = z.object({
  cancelledReason: z.string().min(3, 'Cancellation reason must be at least 3 characters'),
});

export const UpdateFollowUpSchema = z.object({
  title: z.string().max(255).optional(),
  type: FollowUpTypeEnum.optional(),
  status: FollowUpStatusEnum.optional(),
  scheduledAt: z.coerce.date().optional(),
  notes: z.string().optional(),
  assignedUserId: z.string().nullable().optional(),
});

export const QueryFollowUpsSchema = z.object({
  status: z.string().optional(),
  type: z.string().optional(),
  assignedUserId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreateFollowUpInput = z.infer<typeof CreateFollowUpSchema>;
export type RescheduleFollowUpInput = z.infer<typeof RescheduleFollowUpSchema>;
export type CompleteFollowUpInput = z.infer<typeof CompleteFollowUpSchema>;
export type CancelFollowUpInput = z.infer<typeof CancelFollowUpSchema>;
export type UpdateFollowUpInput = z.infer<typeof UpdateFollowUpSchema>;
export type QueryFollowUpsInput = z.infer<typeof QueryFollowUpsSchema>;

// =========================================================================
// APPOINTMENTS SCHEMAS
// =========================================================================

export const AppointmentStatusEnum = z.enum([
  'SCHEDULED',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'scheduled',
  'confirmed',
  'completed',
  'cancelled',
]);

export const CreateAppointmentSchema = z.object({
  serviceId: z.string().optional(),
  service_id: z.string().optional(),
  assignedUserId: z.string().optional(),
  user_id: z.string().optional(),
  contactName: z.string().min(1, 'Contact name is required'),
  contactPhone: z.string().optional(),
  contactEmail: z.string().email().optional().or(z.literal('')),
  scheduledDate: z.coerce.date().optional(),
  date: z.coerce.date().optional(),
  startTime: z.string().min(1, 'Start time is required').optional(),
  time: z.string().min(1, 'Time is required').optional(),
  endTime: z.string().optional(),
  durationMinutes: z.coerce.number().default(30),
  location: z.string().optional(),
  status: AppointmentStatusEnum.default('SCHEDULED'),
  notes: z.string().optional(),
  linkedRecordType: z.enum(['lead', 'contact', 'organization', 'deal']).optional(),
  linkedRecordId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  organizationId: z.string().optional(),
  dealId: z.string().optional(),
});

export const UpdateAppointmentSchema = z.object({
  serviceId: z.string().optional(),
  assignedUserId: z.string().nullable().optional(),
  contactName: z.string().min(1).optional(),
  contactPhone: z.string().optional(),
  contactEmail: z.string().email().optional().or(z.literal('')),
  scheduledDate: z.coerce.date().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  durationMinutes: z.coerce.number().optional(),
  location: z.string().optional(),
  status: AppointmentStatusEnum.optional(),
  notes: z.string().optional(),
});

export const QueryAppointmentsSchema = z.object({
  status: z.string().optional(),
  assignedUserId: z.string().optional(),
  scheduledDate: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreateAppointmentInput = z.infer<typeof CreateAppointmentSchema>;
export type UpdateAppointmentInput = z.infer<typeof UpdateAppointmentSchema>;
export type QueryAppointmentsInput = z.infer<typeof QueryAppointmentsSchema>;

// =========================================================================
// FIELD VISITS SCHEMAS
// =========================================================================

export const CheckInFieldVisitSchema = z.object({
  siteName: z.string().min(1, 'Site name is required').max(255),
  address: z.string().optional(),
  targetLat: z.coerce.number(),
  targetLng: z.coerce.number(),
  checkInLat: z.coerce.number(),
  checkInLng: z.coerce.number(),
  strictGeofence: z.boolean().default(false), // if true, reject check-in if distance > 200m
  notes: z.string().optional(),
  linkedRecordType: z.enum(['lead', 'contact', 'organization', 'deal']).optional(),
  linkedRecordId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  organizationId: z.string().optional(),
  dealId: z.string().optional(),
});

export const CheckOutFieldVisitSchema = z.object({
  notes: z.string().optional(),
});

export const QueryFieldVisitsSchema = z.object({
  agentUserId: z.string().optional(),
  isVerified: z.coerce.boolean().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CheckInFieldVisitInput = z.infer<typeof CheckInFieldVisitSchema>;
export type CheckOutFieldVisitInput = z.infer<typeof CheckOutFieldVisitSchema>;
export type QueryFieldVisitsInput = z.infer<typeof QueryFieldVisitsSchema>;
