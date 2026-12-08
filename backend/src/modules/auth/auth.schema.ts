import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z.string().min(1, 'Identifier (email or username) is required').optional(),
  email: z.string().email('Invalid email address').optional(),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
  device_type: z.string().optional().default('Web'),
  deviceName: z.string().optional(),
}).refine((data) => data.identifier || data.email, {
  message: 'Either identifier or email must be provided',
  path: ['email'],
});

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token is required'),
});

export type RefreshInput = z.infer<typeof refreshSchema>;

export const logoutSchema = z.object({
  refreshToken: z.string().optional(),
  allDevices: z.boolean().optional().default(false),
});

export type LogoutInput = z.infer<typeof logoutSchema>;
