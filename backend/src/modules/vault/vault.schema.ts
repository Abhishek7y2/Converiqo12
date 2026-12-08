import { z } from 'zod';

export const VaultProviderEnum = z.enum([
  'WHATSAPP_META',
  'SARVAM',
  'TWILIO',
  'CARTESIA',
  'DEEPGRAM',
  'LIVEKIT',
  'RAZORPAY',
  'COHERE',
  'CUSTOM_TOOL',
]);

export const CreateCredentialSchema = z.object({
  provider: VaultProviderEnum,
  label: z.string().min(1, 'Credential label is required').max(150),
  secret: z.record(z.string().min(1)).refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one secret field is required',
  }),
});

export const UpdateCredentialSchema = z.object({
  label: z.string().min(1).max(150).optional(),
  secret: z.record(z.string().min(1)).optional(),
  isActive: z.boolean().optional(),
});

export const RotateCredentialSchema = z.object({
  secret: z.record(z.string().min(1)).refine((obj) => Object.keys(obj).length > 0, {
    message: 'New secret payload is required for rotation',
  }),
});

export type CreateCredentialInput = z.infer<typeof CreateCredentialSchema>;
export type UpdateCredentialInput = z.infer<typeof UpdateCredentialSchema>;
export type RotateCredentialInput = z.infer<typeof RotateCredentialSchema>;
