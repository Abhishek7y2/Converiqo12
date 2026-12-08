import { z } from 'zod';

export const organizationStatusEnum = z.enum([
  'Active',
  'Renewal Completed',
  'In Discussion',
  'Legal Review',
  'Converted',
  'Archived',
]);

export const queryOrganizationsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().optional(),
  searchField: z.enum(['Name', 'Industry', 'Owner', 'Location', 'All']).default('All'),
  industry: z.string().optional(),
  status: z.string().optional(),
  subStatus: z.string().optional(),
  accountOwner: z.string().optional(),
  category: z.string().optional(),
  location: z.string().optional(),
  sortBy: z.enum(['newest', 'oldest', 'name', 'revenue']).default('newest'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createOrganizationSchema = z.object({
  name: z.string().min(1, 'Organization name is required').max(255),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  phone: z.string().max(50).optional().or(z.literal('')),
  industry: z.string().max(100).optional(),
  category: z.string().max(100).optional(),
  status: organizationStatusEnum.default('Active'),
  subStatus: z.string().max(100).optional(),
  accountOwner: z.string().max(150).optional(),
  employeeCount: z.string().max(50).optional(),
  hqAddress: z.string().optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  country: z.string().max(100).default('India'),
  taxNumber: z.string().max(100).optional(),
  gstin: z.string().max(50).optional(),
  website: z.string().url('Invalid website URL').optional().or(z.literal('')),
  linkedin: z.string().optional().or(z.literal('')),
  instagram: z.string().optional().or(z.literal('')),
  facebook: z.string().optional().or(z.literal('')),
  fax: z.string().max(50).optional().or(z.literal('')),
  totalRevenue: z.coerce.number().min(0).default(0),
  metadata: z.record(z.any()).optional(),
});

export const updateOrganizationSchema = createOrganizationSchema.partial();

export type QueryOrganizationsInput = z.infer<typeof queryOrganizationsSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
