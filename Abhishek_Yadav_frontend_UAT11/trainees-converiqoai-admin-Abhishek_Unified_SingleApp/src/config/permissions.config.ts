/**
 * Role-Based Access Control (RBAC) Permissions Configuration
 */
export const PERMISSIONS = {
  CRM_VIEW: 'crm:view',
  CRM_EDIT: 'crm:edit',
  CRM_ADMIN: 'crm:admin',
  WHATSAPP_VIEW: 'whatsapp:view',
  WHATSAPP_SEND: 'whatsapp:send',
  WHATSAPP_ADMIN: 'whatsapp:admin',
  VOICE_LISTEN: 'voice:listen',
  VOICE_CALL: 'voice:call',
  VOICE_ADMIN: 'voice:admin',
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;
