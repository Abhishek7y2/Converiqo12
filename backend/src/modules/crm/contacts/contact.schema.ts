import { z } from 'zod';

export const contactStatusEnum = z.enum([
  'New',
  'Untouched',
  'Interested',
  'Follow Up Needed',
  'Date fixed',
  'Application Status',
  'Closed Converted',
  'Closed',
  'Archived',
]);

export const queryContactsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().optional(),
  searchField: z.enum(['Name', 'Account', 'Department', 'Role', 'Phone', 'Email', 'All']).default('All'),
  accountName: z.string().optional(),
  organizationId: z.string().optional(),
  department: z.string().optional(),
  assignee: z.string().optional(),
  role: z.string().optional(),
  status: z.string().optional(),
  sortBy: z.enum(['newest', 'oldest', 'name']).default('newest'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createContactSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().max(100).optional().or(z.literal('')),
  name: z.string().max(200).optional(),
  phone: z.string().min(1, 'Phone number is required').max(50),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  businessEmail: z.string().email('Invalid business email').optional().or(z.literal('')),
  accountName: z.string().max(255).optional(),
  organizationId: z.string().max(36, 'Invalid organization ID').optional().or(z.literal('')),
  role: z.string().max(100).default('Member'),
  department: z.string().max(100).default('General'),
  assignee: z.string().max(150).optional(),
  assignedUserId: z.string().uuid().optional(),
  status: contactStatusEnum.default('New'),
  subStatus: z.string().max(100).optional(),
  address: z.string().optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  country: z.string().max(100).default('India'),
  notes: z.string().optional(),
  significantDate: z.string().datetime().optional().or(z.literal('')),
  website: z.string().url('Invalid website URL').optional().or(z.literal('')),
  relatedPerson: z.string().max(150).optional(),
  type: z.string().max(50).optional(),
  emails: z.array(z.string().email()).optional(),
  phones: z.array(z.string()).optional(),
  policy: z.enum(['reject', 're_enquire']).default('re_enquire'),
  metadata: z.record(z.any()).optional(),
});

export const updateContactSchema = createContactSchema.partial();

export const shareContactsSchema = z.object({
  ids: z.array(z.string()).min(1, 'At least one contact ID must be provided'),
});

export type QueryContactsInput = z.infer<typeof queryContactsSchema>;
export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
export type ShareContactsInput = z.infer<typeof shareContactsSchema>;
