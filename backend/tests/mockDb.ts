import { hashPassword } from '../src/utils/password';
import { hashToken } from '../src/utils/tokens';

export interface MockDataStore {
  tenants: any[];
  users: any[];
  tenantMemberships: any[];
  roles: any[];
  permissions: any[];
  rolePermissions: any[];
  membershipRoles: any[];
  refreshTokenSessions: any[];
  leads: any[];
  leadSources: any[];
  leadActivities: any[];
  organizations: any[];
  contacts: any[];
  organizationActivities: any[];
  contactActivities: any[];
  pipelines: any[];
  pipelineStages: any[];
  deals: any[];
  dealStageHistory: any[];
  entityJourneyEvents: any[];
  tasks: any[];
  followUps: any[];
  appointments: any[];
  fieldVisits: any[];
  reminderJobs: any[];
  products: any[];
  warehouses: any[];
  warehouseStocks: any[];
  stockMovements: any[];
  quotations: any[];
  quotationLineItems: any[];
  invoices: any[];
  invoiceLineItems: any[];
  invoiceSequences: any[];
  orders: any[];
  payments: any[];
  tenantWallets: any[];
  walletTransactions: any[];
  knowledgeDocuments: any[];
  knowledgeChunks: any[];
  knowledgeWebSources: any[];
  knowledgeCrawlJobs: any[];
  knowledgeCrawledPages: any[];
  whatsAppAccounts: any[];
  whatsAppPhoneNumbers: any[];
  whatsAppConversations: any[];
  whatsAppMessages: any[];
  whatsAppWebhookEvents: any[];
  whatsAppTemplates: any[];
  whatsAppCampaigns: any[];
  whatsAppCampaignRecipients: any[];
  whatsAppSuppressions: any[];
  whatsAppFlows: any[];
  voiceAgents: any[];
  customTools: any[];
  automationWorkflows: any[];
  workflowNodes: any[];
  workflowConnections: any[];
  workflowExecutions: any[];
  workflowNodeExecutions: any[];
  workflowOutbox: any[];
  inboxConversations: any[];
  inboxActivities: any[];
}

export async function createInitialMockData(): Promise<MockDataStore> {
  const passwordHash = await hashPassword('Password123!');

  const tenantA = {
    id: 'tenant-a-uuid-1111',
    name: 'Tenant Alpha Enterprises',
    slug: 'tenant-alpha',
    subdomain: 'alpha',
    status: 'ACTIVE',
    subscriptionTier: 'ENTERPRISE',
    telephonyBalance: 500,
    whatsappBalance: 250,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const tenantB = {
    id: 'tenant-b-uuid-2222',
    name: 'Tenant Beta Solutions',
    slug: 'tenant-beta',
    subdomain: 'beta',
    status: 'ACTIVE',
    subscriptionTier: 'GROWTH',
    telephonyBalance: 100,
    whatsappBalance: 50,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // User 1: Admin in Tenant A
  const user1 = {
    id: 'user-admin-a-111',
    email: 'admin.alpha@converiqo.com',
    passwordHash,
    firstName: 'Alice',
    lastName: 'Administrator',
    phone: '+919876543210',
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // User 2: Member in Tenant B
  const user2 = {
    id: 'user-staff-b-222',
    email: 'staff.beta@converiqo.com',
    passwordHash,
    firstName: 'Bob',
    lastName: 'Beta',
    phone: '+919876543211',
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // User 3: Viewer in Tenant A (no admin permission)
  const user3 = {
    id: 'user-viewer-a-333',
    email: 'viewer.alpha@converiqo.com',
    passwordHash,
    firstName: 'Charlie',
    lastName: 'Viewer',
    phone: '+919876543212',
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // User 4: Inactive member in Tenant A
  const user4 = {
    id: 'user-inactive-a-444',
    email: 'inactive.alpha@converiqo.com',
    passwordHash,
    firstName: 'David',
    lastName: 'Inactive',
    phone: '+919876543213',
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Roles
  const adminRole = {
    id: 'role-admin-id',
    tenantId: tenantA.id,
    name: 'Admin',
    description: 'Tenant Administrator',
    isSystem: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const viewerRole = {
    id: 'role-viewer-id',
    tenantId: tenantA.id,
    name: 'Viewer',
    description: 'Read-only viewer',
    isSystem: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Permissions
  const permAdmin = {
    id: 'perm-admin-id',
    code: 'admin:access',
    resource: 'admin',
    action: 'access',
    description: 'Full administrative access',
    createdAt: new Date(),
  };

  const permRead = {
    id: 'perm-read-id',
    code: 'leads:read',
    resource: 'leads',
    action: 'read',
    description: 'Read leads',
    createdAt: new Date(),
  };

  const permWrite = {
    id: 'perm-write-id',
    code: 'leads:write',
    resource: 'leads',
    action: 'write',
    description: 'Write leads',
    createdAt: new Date(),
  };

  const permOrgRead = {
    id: 'perm-org-read-id',
    code: 'organizations:read',
    resource: 'organizations',
    action: 'read',
    description: 'Read organizations',
    createdAt: new Date(),
  };

  const permOrgWrite = {
    id: 'perm-org-write-id',
    code: 'organizations:write',
    resource: 'organizations',
    action: 'write',
    description: 'Write organizations',
    createdAt: new Date(),
  };

  const permContactRead = {
    id: 'perm-contact-read-id',
    code: 'contacts:read',
    resource: 'contacts',
    action: 'read',
    description: 'Read contacts',
    createdAt: new Date(),
  };

  const permContactWrite = {
    id: 'perm-contact-write-id',
    code: 'contacts:write',
    resource: 'contacts',
    action: 'write',
    description: 'Write contacts',
    createdAt: new Date(),
  };

  const permContactExport = {
    id: 'perm-contact-export-id',
    code: 'contacts:export',
    resource: 'contacts',
    action: 'export',
    description: 'Export contacts as vCard',
    createdAt: new Date(),
  };

  const permPipeRead = {
    id: 'perm-pipe-read-id',
    code: 'pipelines:read',
    resource: 'pipelines',
    action: 'read',
    description: 'Read pipelines',
    createdAt: new Date(),
  };

  const permPipeWrite = {
    id: 'perm-pipe-write-id',
    code: 'pipelines:write',
    resource: 'pipelines',
    action: 'write',
    description: 'Write pipelines',
    createdAt: new Date(),
  };

  const permDealRead = {
    id: 'perm-deal-read-id',
    code: 'deals:read',
    resource: 'deals',
    action: 'read',
    description: 'Read deals',
    createdAt: new Date(),
  };

  const permDealWrite = {
    id: 'perm-deal-write-id',
    code: 'deals:write',
    resource: 'deals',
    action: 'write',
    description: 'Write deals',
    createdAt: new Date(),
  };

  const permJourneyRead = {
    id: 'perm-journey-read-id',
    code: 'journey:read',
    resource: 'journey',
    action: 'read',
    description: 'Read entity journey history',
    createdAt: new Date(),
  };

  const permJourneyWrite = {
    id: 'perm-journey-write-id',
    code: 'journey:write',
    resource: 'journey',
    action: 'write',
    description: 'Write entity journey event',
    createdAt: new Date(),
  };

  const permTaskRead = {
    id: 'perm-task-read-id',
    code: 'tasks:read',
    resource: 'tasks',
    action: 'read',
    description: 'Read tasks',
    createdAt: new Date(),
  };

  const permTaskWrite = {
    id: 'perm-task-write-id',
    code: 'tasks:write',
    resource: 'tasks',
    action: 'write',
    description: 'Write tasks',
    createdAt: new Date(),
  };

  const permFollowUpRead = {
    id: 'perm-flw-read-id',
    code: 'followups:read',
    resource: 'followups',
    action: 'read',
    description: 'Read follow-ups',
    createdAt: new Date(),
  };

  const permFollowUpWrite = {
    id: 'perm-flw-write-id',
    code: 'followups:write',
    resource: 'followups',
    action: 'write',
    description: 'Write follow-ups',
    createdAt: new Date(),
  };

  const permApptRead = {
    id: 'perm-appt-read-id',
    code: 'appointments:read',
    resource: 'appointments',
    action: 'read',
    description: 'Read appointments',
    createdAt: new Date(),
  };

  const permApptWrite = {
    id: 'perm-appt-write-id',
    code: 'appointments:write',
    resource: 'appointments',
    action: 'write',
    description: 'Write appointments',
    createdAt: new Date(),
  };

  const permVisitRead = {
    id: 'perm-visit-read-id',
    code: 'field_visits:read',
    resource: 'field_visits',
    action: 'read',
    description: 'Read field visits',
    createdAt: new Date(),
  };

  const permVisitWrite = {
    id: 'perm-visit-write-id',
    code: 'field_visits:write',
    resource: 'field_visits',
    action: 'write',
    description: 'Write field visits',
    createdAt: new Date(),
  };

  // Sprint 6 Permissions
  const permProductRead = { id: 'perm-prod-read', code: 'products:read', resource: 'products', action: 'read', description: 'Read products', createdAt: new Date() };
  const permProductWrite = { id: 'perm-prod-write', code: 'products:write', resource: 'products', action: 'write', description: 'Write products', createdAt: new Date() };
  const permInventoryRead = { id: 'perm-inv-read', code: 'inventory:read', resource: 'inventory', action: 'read', description: 'Read inventory', createdAt: new Date() };
  const permInventoryWrite = { id: 'perm-inv-write', code: 'inventory:write', resource: 'inventory', action: 'write', description: 'Write inventory', createdAt: new Date() };
  const permQuotationRead = { id: 'perm-quot-read', code: 'quotations:read', resource: 'quotations', action: 'read', description: 'Read quotations', createdAt: new Date() };
  const permQuotationWrite = { id: 'perm-quot-write', code: 'quotations:write', resource: 'quotations', action: 'write', description: 'Write quotations', createdAt: new Date() };
  const permInvoiceRead = { id: 'perm-invc-read', code: 'invoices:read', resource: 'invoices', action: 'read', description: 'Read invoices', createdAt: new Date() };
  const permInvoiceWrite = { id: 'perm-invc-write', code: 'invoices:write', resource: 'invoices', action: 'write', description: 'Write invoices', createdAt: new Date() };
  const permOrderRead = { id: 'perm-ord-read', code: 'orders:read', resource: 'orders', action: 'read', description: 'Read orders', createdAt: new Date() };
  const permOrderWrite = { id: 'perm-ord-write', code: 'orders:write', resource: 'orders', action: 'write', description: 'Write orders', createdAt: new Date() };
  const permPaymentRead = { id: 'perm-pay-read', code: 'payments:read', resource: 'payments', action: 'read', description: 'Read payments', createdAt: new Date() };
  const permPaymentWrite = { id: 'perm-pay-write', code: 'payments:write', resource: 'payments', action: 'write', description: 'Write payments', createdAt: new Date() };
  const permBillingRead = { id: 'perm-bill-read', code: 'billing:read', resource: 'billing', action: 'read', description: 'Read billing', createdAt: new Date() };
  const permBillingWrite = { id: 'perm-bill-write', code: 'billing:write', resource: 'billing', action: 'write', description: 'Write billing', createdAt: new Date() };

  // Sprint 7 Permissions
  const permKnowledgeRead = { id: 'perm-know-read', code: 'knowledge:read', resource: 'knowledge', action: 'read', description: 'Read knowledge documents', createdAt: new Date() };
  const permKnowledgeWrite = { id: 'perm-know-write', code: 'knowledge:write', resource: 'knowledge', action: 'write', description: 'Write/upload knowledge documents', createdAt: new Date() };
  const permKnowledgeDelete = { id: 'perm-know-del', code: 'knowledge:delete', resource: 'knowledge', action: 'delete', description: 'Delete knowledge documents', createdAt: new Date() };

  // Sprint 10 Permissions
  const permWhatsAppRead = { id: 'perm-wa-read', code: 'whatsapp:read', resource: 'whatsapp', action: 'read', description: 'Read WhatsApp conversations and inbox', createdAt: new Date() };
  const permWhatsAppWrite = { id: 'perm-wa-write', code: 'whatsapp:write', resource: 'whatsapp', action: 'write', description: 'Send messages and manage WhatsApp inbox', createdAt: new Date() };

  // Sprint 12 Permissions
  const permVoiceRead = { id: 'perm-voice-read', code: 'voice:read', resource: 'voice', action: 'read', description: 'Read voice agents and tools', createdAt: new Date() };
  const permVoiceWrite = { id: 'perm-voice-write', code: 'voice:write', resource: 'voice', action: 'write', description: 'Create, update, delete voice agents and tools', createdAt: new Date() };

  // Role Permissions
  const rolePermAdmin1 = { id: 'rp-1', roleId: adminRole.id, permissionId: permAdmin.id, permission: permAdmin };
  const rolePermAdmin2 = { id: 'rp-2', roleId: adminRole.id, permissionId: permRead.id, permission: permRead };
  const rolePermAdmin3 = { id: 'rp-4', roleId: adminRole.id, permissionId: permWrite.id, permission: permWrite };
  const rolePermAdmin4 = { id: 'rp-5', roleId: adminRole.id, permissionId: permOrgRead.id, permission: permOrgRead };
  const rolePermAdmin5 = { id: 'rp-6', roleId: adminRole.id, permissionId: permOrgWrite.id, permission: permOrgWrite };
  const rolePermAdmin6 = { id: 'rp-7', roleId: adminRole.id, permissionId: permContactRead.id, permission: permContactRead };
  const rolePermAdmin7 = { id: 'rp-8', roleId: adminRole.id, permissionId: permContactWrite.id, permission: permContactWrite };
  const rolePermAdmin8 = { id: 'rp-9', roleId: adminRole.id, permissionId: permContactExport.id, permission: permContactExport };
  const rolePermAdmin9 = { id: 'rp-12', roleId: adminRole.id, permissionId: permPipeRead.id, permission: permPipeRead };
  const rolePermAdmin10 = { id: 'rp-13', roleId: adminRole.id, permissionId: permPipeWrite.id, permission: permPipeWrite };
  const rolePermAdmin11 = { id: 'rp-14', roleId: adminRole.id, permissionId: permDealRead.id, permission: permDealRead };
  const rolePermAdmin12 = { id: 'rp-15', roleId: adminRole.id, permissionId: permDealWrite.id, permission: permDealWrite };
  const rolePermAdmin13 = { id: 'rp-16', roleId: adminRole.id, permissionId: permJourneyRead.id, permission: permJourneyRead };
  const rolePermAdmin14 = { id: 'rp-17', roleId: adminRole.id, permissionId: permJourneyWrite.id, permission: permJourneyWrite };
  const rolePermAdmin15 = { id: 'rp-21', roleId: adminRole.id, permissionId: permTaskRead.id, permission: permTaskRead };
  const rolePermAdmin16 = { id: 'rp-22', roleId: adminRole.id, permissionId: permTaskWrite.id, permission: permTaskWrite };
  const rolePermAdmin17 = { id: 'rp-23', roleId: adminRole.id, permissionId: permFollowUpRead.id, permission: permFollowUpRead };
  const rolePermAdmin18 = { id: 'rp-24', roleId: adminRole.id, permissionId: permFollowUpWrite.id, permission: permFollowUpWrite };
  const rolePermAdmin19 = { id: 'rp-25', roleId: adminRole.id, permissionId: permApptRead.id, permission: permApptRead };
  const rolePermAdmin20 = { id: 'rp-26', roleId: adminRole.id, permissionId: permApptWrite.id, permission: permApptWrite };
  const rolePermAdmin21 = { id: 'rp-27', roleId: adminRole.id, permissionId: permVisitRead.id, permission: permVisitRead };
  const rolePermAdmin22 = { id: 'rp-28', roleId: adminRole.id, permissionId: permVisitWrite.id, permission: permVisitWrite };
  // Sprint 6 Role Permissions
  const rolePermAdminProdR = { id: 'rp-prod-r', roleId: adminRole.id, permissionId: permProductRead.id, permission: permProductRead };
  const rolePermAdminProdW = { id: 'rp-prod-w', roleId: adminRole.id, permissionId: permProductWrite.id, permission: permProductWrite };
  const rolePermAdminInvR = { id: 'rp-inv-r', roleId: adminRole.id, permissionId: permInventoryRead.id, permission: permInventoryRead };
  const rolePermAdminInvW = { id: 'rp-inv-w', roleId: adminRole.id, permissionId: permInventoryWrite.id, permission: permInventoryWrite };
  const rolePermAdminQuotR = { id: 'rp-quot-r', roleId: adminRole.id, permissionId: permQuotationRead.id, permission: permQuotationRead };
  const rolePermAdminQuotW = { id: 'rp-quot-w', roleId: adminRole.id, permissionId: permQuotationWrite.id, permission: permQuotationWrite };
  const rolePermAdminInvcR = { id: 'rp-invc-r', roleId: adminRole.id, permissionId: permInvoiceRead.id, permission: permInvoiceRead };
  const rolePermAdminInvcW = { id: 'rp-invc-w', roleId: adminRole.id, permissionId: permInvoiceWrite.id, permission: permInvoiceWrite };
  const rolePermAdminOrdR = { id: 'rp-ord-r', roleId: adminRole.id, permissionId: permOrderRead.id, permission: permOrderRead };
  const rolePermAdminOrdW = { id: 'rp-ord-w', roleId: adminRole.id, permissionId: permOrderWrite.id, permission: permOrderWrite };
  const rolePermAdminPayR = { id: 'rp-pay-r', roleId: adminRole.id, permissionId: permPaymentRead.id, permission: permPaymentRead };
  const rolePermAdminPayW = { id: 'rp-pay-w', roleId: adminRole.id, permissionId: permPaymentWrite.id, permission: permPaymentWrite };
  const rolePermAdminBillR = { id: 'rp-bill-r', roleId: adminRole.id, permissionId: permBillingRead.id, permission: permBillingRead };
  const rolePermAdminBillW = { id: 'rp-bill-w', roleId: adminRole.id, permissionId: permBillingWrite.id, permission: permBillingWrite };
  // Sprint 7 Role Permissions
  const rolePermAdminKnowR = { id: 'rp-know-r', roleId: adminRole.id, permissionId: permKnowledgeRead.id, permission: permKnowledgeRead };
  const rolePermAdminKnowW = { id: 'rp-know-w', roleId: adminRole.id, permissionId: permKnowledgeWrite.id, permission: permKnowledgeWrite };
  const rolePermAdminKnowD = { id: 'rp-know-d', roleId: adminRole.id, permissionId: permKnowledgeDelete.id, permission: permKnowledgeDelete };
  // Sprint 10 Role Permissions
  const rolePermAdminWaR = { id: 'rp-wa-r', roleId: adminRole.id, permissionId: permWhatsAppRead.id, permission: permWhatsAppRead };
  const rolePermAdminWaW = { id: 'rp-wa-w', roleId: adminRole.id, permissionId: permWhatsAppWrite.id, permission: permWhatsAppWrite };
  // Sprint 12 Role Permissions
  const rolePermAdminVoiceR = { id: 'rp-voice-r', roleId: adminRole.id, permissionId: permVoiceRead.id, permission: permVoiceRead };
  const rolePermAdminVoiceW = { id: 'rp-voice-w', roleId: adminRole.id, permissionId: permVoiceWrite.id, permission: permVoiceWrite };
  const rolePermViewerVoiceR = { id: 'rp-v-voice-r', roleId: viewerRole.id, permissionId: permVoiceRead.id, permission: permVoiceRead };

  const rolePermViewer1 = { id: 'rp-3', roleId: viewerRole.id, permissionId: permRead.id, permission: permRead };
  const rolePermViewer2 = { id: 'rp-10', roleId: viewerRole.id, permissionId: permOrgRead.id, permission: permOrgRead };
  const rolePermViewer3 = { id: 'rp-11', roleId: viewerRole.id, permissionId: permContactRead.id, permission: permContactRead };
  const rolePermViewer4 = { id: 'rp-18', roleId: viewerRole.id, permissionId: permPipeRead.id, permission: permPipeRead };
  const rolePermViewer5 = { id: 'rp-19', roleId: viewerRole.id, permissionId: permDealRead.id, permission: permDealRead };
  const rolePermViewer6 = { id: 'rp-20', roleId: viewerRole.id, permissionId: permJourneyRead.id, permission: permJourneyRead };
  const rolePermViewer7 = { id: 'rp-29', roleId: viewerRole.id, permissionId: permTaskRead.id, permission: permTaskRead };
  const rolePermViewer8 = { id: 'rp-30', roleId: viewerRole.id, permissionId: permFollowUpRead.id, permission: permFollowUpRead };
  const rolePermViewer9 = { id: 'rp-31', roleId: viewerRole.id, permissionId: permApptRead.id, permission: permApptRead };
  const rolePermViewer10 = { id: 'rp-32', roleId: viewerRole.id, permissionId: permVisitRead.id, permission: permVisitRead };
  const rolePermViewerProdR = { id: 'rp-v-prod-r', roleId: viewerRole.id, permissionId: permProductRead.id, permission: permProductRead };
  const rolePermViewerInvR = { id: 'rp-v-inv-r', roleId: viewerRole.id, permissionId: permInventoryRead.id, permission: permInventoryRead };
  const rolePermViewerQuotR = { id: 'rp-v-quot-r', roleId: viewerRole.id, permissionId: permQuotationRead.id, permission: permQuotationRead };
  const rolePermViewerInvcR = { id: 'rp-v-invc-r', roleId: viewerRole.id, permissionId: permInvoiceRead.id, permission: permInvoiceRead };
  const rolePermViewerOrdR = { id: 'rp-v-ord-r', roleId: viewerRole.id, permissionId: permOrderRead.id, permission: permOrderRead };
  const rolePermViewerPayR = { id: 'rp-v-pay-r', roleId: viewerRole.id, permissionId: permPaymentRead.id, permission: permPaymentRead };
  const rolePermViewerBillR = { id: 'rp-v-bill-r', roleId: viewerRole.id, permissionId: permBillingRead.id, permission: permBillingRead };
  const rolePermViewerKnowR = { id: 'rp-v-know-r', roleId: viewerRole.id, permissionId: permKnowledgeRead.id, permission: permKnowledgeRead };
  const rolePermViewerWaR = { id: 'rp-v-wa-r', roleId: viewerRole.id, permissionId: permWhatsAppRead.id, permission: permWhatsAppRead };

  (adminRole as any).rolePermissions = [
    rolePermAdmin1,
    rolePermAdmin2,
    rolePermAdmin3,
    rolePermAdmin4,
    rolePermAdmin5,
    rolePermAdmin6,
    rolePermAdmin7,
    rolePermAdmin8,
    rolePermAdmin9,
    rolePermAdmin10,
    rolePermAdmin11,
    rolePermAdmin12,
    rolePermAdmin13,
    rolePermAdmin14,
    rolePermAdmin15,
    rolePermAdmin16,
    rolePermAdmin17,
    rolePermAdmin18,
    rolePermAdmin19,
    rolePermAdmin20,
    rolePermAdmin21,
    rolePermAdmin22,
    rolePermAdminProdR,
    rolePermAdminProdW,
    rolePermAdminInvR,
    rolePermAdminInvW,
    rolePermAdminQuotR,
    rolePermAdminQuotW,
    rolePermAdminInvcR,
    rolePermAdminInvcW,
    rolePermAdminOrdR,
    rolePermAdminOrdW,
    rolePermAdminPayR,
    rolePermAdminPayW,
    rolePermAdminBillR,
    rolePermAdminBillW,
    rolePermAdminKnowR,
    rolePermAdminKnowW,
    rolePermAdminKnowD,
    rolePermAdminWaR,
    rolePermAdminWaW,
    rolePermAdminVoiceR,
    rolePermAdminVoiceW,
  ];
  (viewerRole as any).rolePermissions = [
    rolePermViewer1,
    rolePermViewer2,
    rolePermViewer3,
    rolePermViewer4,
    rolePermViewer5,
    rolePermViewer6,
    rolePermViewer7,
    rolePermViewer8,
    rolePermViewer9,
    rolePermViewer10,
    rolePermViewerProdR,
    rolePermViewerInvR,
    rolePermViewerQuotR,
    rolePermViewerInvcR,
    rolePermViewerOrdR,
    rolePermViewerPayR,
    rolePermViewerBillR,
    rolePermViewerKnowR,
    rolePermViewerWaR,
    rolePermViewerVoiceR,
  ];

  // Memberships
  const membership1 = {
    id: 'mem-1',
    tenantId: tenantA.id,
    userId: user1.id,
    status: 'ACTIVE',
    isOwner: true,
    joinedAt: new Date(),
    updatedAt: new Date(),
    tenant: tenantA,
    membershipRoles: [{ id: 'mr-1', membershipId: 'mem-1', roleId: adminRole.id, role: adminRole }],
  };

  const membership2 = {
    id: 'mem-2',
    tenantId: tenantB.id,
    userId: user2.id,
    status: 'ACTIVE',
    isOwner: false,
    joinedAt: new Date(),
    updatedAt: new Date(),
    tenant: tenantB,
    membershipRoles: [{ id: 'mr-2', membershipId: 'mem-2', roleId: viewerRole.id, role: viewerRole }],
  };

  const membership3 = {
    id: 'mem-3',
    tenantId: tenantA.id,
    userId: user3.id,
    status: 'ACTIVE',
    isOwner: false,
    joinedAt: new Date(),
    updatedAt: new Date(),
    tenant: tenantA,
    membershipRoles: [{ id: 'mr-3', membershipId: 'mem-3', roleId: viewerRole.id, role: viewerRole }],
  };

  const membership4 = {
    id: 'mem-4',
    tenantId: tenantA.id,
    userId: user4.id,
    status: 'INACTIVE', // Inactive membership!
    isOwner: false,
    joinedAt: new Date(),
    updatedAt: new Date(),
    tenant: tenantA,
    membershipRoles: [{ id: 'mr-4', membershipId: 'mem-4', roleId: viewerRole.id, role: viewerRole }],
  };

  (user1 as any).memberships = [membership1];
  (user2 as any).memberships = [membership2];
  (user3 as any).memberships = [membership3];
  (user4 as any).memberships = [membership4];

  // Initial Seed Leads
  const lead1 = {
    id: 'lead-alpha-001',
    tenantId: tenantA.id,
    firstName: 'John',
    lastName: 'Doe',
    name: 'John Doe',
    email: 'john.doe@enterprise.com',
    normalizedEmail: 'john.doe@enterprise.com',
    phone: '+919876500001',
    normalizedPhone: '+919876500001',
    companyName: 'Doe Global Logistics',
    source: 'Website Direct',
    sourceType: 'Inbound',
    status: 'FRESH',
    subStatus: null,
    leadScore: 85,
    scoringBreakdown: JSON.stringify({ base: 30, phone_provided: 15, corporate_work_email: 20, company_name_provided: 15, high_intent_source: 20 }),
    assignedAgentId: user1.id,
    reEnquiredCount: 0,
    lastContactedAt: null,
    metadata: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const lead2 = {
    id: 'lead-alpha-002',
    tenantId: tenantA.id,
    firstName: 'Jane',
    lastName: 'Smith',
    name: 'Jane Smith',
    email: 'jane.smith@gmail.com',
    normalizedEmail: 'jane.smith@gmail.com',
    phone: '+919876500002',
    normalizedPhone: '+919876500002',
    companyName: 'Smith Retails',
    source: 'Meta Ads',
    sourceType: 'Paid',
    status: 'QUALIFIED',
    subStatus: null,
    leadScore: 65,
    scoringBreakdown: JSON.stringify({ base: 30, phone_provided: 15, generic_webmail: 5, company_name_provided: 15 }),
    assignedAgentId: user1.id,
    reEnquiredCount: 1,
    lastContactedAt: new Date(),
    metadata: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const lead3 = {
    id: 'lead-beta-001',
    tenantId: tenantB.id,
    firstName: 'Bruce',
    lastName: 'Wayne',
    name: 'Bruce Wayne',
    email: 'bruce@wayneenterprises.com',
    normalizedEmail: 'bruce@wayneenterprises.com',
    phone: '+919876500003',
    normalizedPhone: '+919876500003',
    companyName: 'Wayne Enterprises',
    source: 'Referral',
    sourceType: 'Inbound',
    status: 'CONVERTED',
    subStatus: null,
    leadScore: 95,
    scoringBreakdown: JSON.stringify({ base: 30, phone_provided: 15, corporate_work_email: 20, company_name_provided: 15, high_intent_source: 20 }),
    assignedAgentId: user2.id,
    reEnquiredCount: 0,
    lastContactedAt: new Date(),
    metadata: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Seed Organizations
  const org1 = {
    id: 'org-alpha-001',
    tenantId: tenantA.id,
    name: 'Acme Corp',
    email: 'info@acmecorp.com',
    normalizedEmail: 'info@acmecorp.com',
    phone: '+919000000001',
    normalizedPhone: '+919000000001',
    industry: 'Education',
    category: 'K-12 Schools',
    status: 'Active',
    subStatus: null,
    accountOwner: 'Alice Administrator',
    employeeCount: '50-100',
    hqAddress: '123 Tech Park',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    taxNumber: 'PAN12345',
    gstin: '27AABCU9603R1ZM',
    website: 'https://acmecorp.com',
    linkedin: 'https://linkedin.com/company/acmecorp',
    instagram: null,
    facebook: null,
    fax: null,
    totalRevenue: 150000,
    onboardedOn: new Date(),
    metadata: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const org2 = {
    id: 'org-alpha-002',
    tenantId: tenantA.id,
    name: 'Global Logistics Ltd',
    email: 'contact@globallogistics.com',
    normalizedEmail: 'contact@globallogistics.com',
    phone: '+919000000002',
    normalizedPhone: '+919000000002',
    industry: 'Logistics',
    category: 'Enterprise',
    status: 'Active',
    subStatus: null,
    accountOwner: 'Alice Administrator',
    employeeCount: '500+',
    hqAddress: '77 Port Road',
    city: 'Delhi',
    state: 'Delhi',
    country: 'India',
    taxNumber: 'PAN67890',
    gstin: '07AABCU9603R1ZM',
    website: 'https://globallogistics.com',
    linkedin: null,
    instagram: null,
    facebook: null,
    fax: null,
    totalRevenue: 250000,
    onboardedOn: new Date(),
    metadata: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const org3 = {
    id: 'org-beta-001',
    tenantId: tenantB.id,
    name: 'Wayne Enterprises',
    email: 'info@wayneenterprises.com',
    normalizedEmail: 'info@wayneenterprises.com',
    phone: '+919000000003',
    normalizedPhone: '+919000000003',
    industry: 'Defense',
    category: 'Conglomerate',
    status: 'Active',
    subStatus: null,
    accountOwner: 'Bob Beta',
    employeeCount: '10000+',
    hqAddress: '100 Wayne Tower',
    city: 'Gotham',
    state: 'New Jersey',
    country: 'USA',
    taxNumber: 'US999999',
    gstin: null,
    website: 'https://wayneenterprises.com',
    linkedin: null,
    instagram: null,
    facebook: null,
    fax: null,
    totalRevenue: 999999,
    onboardedOn: new Date(),
    metadata: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Seed Contacts
  const contact1 = {
    id: 'contact-alpha-001',
    tenantId: tenantA.id,
    organizationId: org1.id,
    firstName: 'Alice',
    lastName: 'Green',
    name: 'Alice Green',
    phone: '+919876511111',
    normalizedPhone: '+919876511111',
    email: 'alice.green@acme.com',
    businessEmail: 'alice.green@acme.com',
    normalizedEmail: 'alice.green@acme.com',
    accountName: 'Acme Corp',
    role: 'VP Sales',
    department: 'Sales',
    status: 'New',
    subStatus: null,
    assignee: 'Alice Administrator',
    assignedUserId: user1.id,
    address: 'Flat 402, Sea View',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    notes: 'Key decision maker for enterprise software',
    significantDate: null,
    website: 'https://acmecorp.com',
    relatedPerson: null,
    type: 'Lead',
    emails: null,
    phones: null,
    nextFollowUp: null,
    dealsCount: 1,
    totalDealValue: 50000,
    metadata: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const contact2 = {
    id: 'contact-alpha-002',
    tenantId: tenantA.id,
    organizationId: org1.id,
    firstName: 'Bob',
    lastName: 'White',
    name: 'Bob White',
    phone: '+919876522222',
    normalizedPhone: '+919876522222',
    email: 'bob.white@acme.com',
    businessEmail: 'bob.white@acme.com',
    normalizedEmail: 'bob.white@acme.com',
    accountName: 'Acme Corp',
    role: 'Procurement Lead',
    department: 'Procurement',
    status: 'Interested',
    subStatus: null,
    assignee: 'Alice Administrator',
    assignedUserId: user1.id,
    address: 'B-12, Nariman Point',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    notes: 'Handles vendor approvals',
    significantDate: null,
    website: null,
    relatedPerson: null,
    type: 'Customer',
    emails: null,
    phones: null,
    nextFollowUp: null,
    dealsCount: 0,
    totalDealValue: 0,
    metadata: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const contact3 = {
    id: 'contact-beta-001',
    tenantId: tenantB.id,
    organizationId: org3.id,
    firstName: 'Alfred',
    lastName: 'Pennyworth',
    name: 'Alfred Pennyworth',
    phone: '+919876533333',
    normalizedPhone: '+919876533333',
    email: 'alfred@wayne.com',
    businessEmail: 'alfred@wayne.com',
    normalizedEmail: 'alfred@wayne.com',
    accountName: 'Wayne Enterprises',
    role: 'Chief of Staff',
    department: 'Executive',
    status: 'Closed Converted',
    subStatus: null,
    assignee: 'Bob Beta',
    assignedUserId: user2.id,
    address: 'Wayne Manor',
    city: 'Gotham',
    state: 'New Jersey',
    country: 'USA',
    notes: 'Right hand to the Chairman',
    significantDate: null,
    website: null,
    relatedPerson: null,
    type: 'Partner',
    emails: null,
    phones: null,
    nextFollowUp: null,
    dealsCount: 2,
    totalDealValue: 200000,
    metadata: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Seed Pipelines & Stages for Sprint 4
  const pipelineA = {
    id: 'pipe-alpha-001',
    tenantId: tenantA.id,
    name: 'Sales Pipeline',
    description: 'Default CRM Sales Process',
    isDefault: true,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const stagesA = [
    { id: 'stage-alpha-1', tenantId: tenantA.id, pipelineId: pipelineA.id, name: 'New Leads', code: 'new_leads', order: 1, probability: 10, isWon: false, isLost: false, color: '#3B82F6', createdAt: new Date(), updatedAt: new Date() },
    { id: 'stage-alpha-2', tenantId: tenantA.id, pipelineId: pipelineA.id, name: 'Contacted', code: 'contacted', order: 2, probability: 25, isWon: false, isLost: false, color: '#6366F1', createdAt: new Date(), updatedAt: new Date() },
    { id: 'stage-alpha-3', tenantId: tenantA.id, pipelineId: pipelineA.id, name: 'Meeting Scheduled', code: 'meeting_scheduled', order: 3, probability: 50, isWon: false, isLost: false, color: '#8B5CF6', createdAt: new Date(), updatedAt: new Date() },
    { id: 'stage-alpha-4', tenantId: tenantA.id, pipelineId: pipelineA.id, name: 'Proposal Sent', code: 'proposal_sent', order: 4, probability: 70, isWon: false, isLost: false, color: '#EC4899', createdAt: new Date(), updatedAt: new Date() },
    { id: 'stage-alpha-5', tenantId: tenantA.id, pipelineId: pipelineA.id, name: 'Negotiation', code: 'negotiation', order: 5, probability: 85, isWon: false, isLost: false, color: '#F59E0B', createdAt: new Date(), updatedAt: new Date() },
    { id: 'stage-alpha-6', tenantId: tenantA.id, pipelineId: pipelineA.id, name: 'Closed Won', code: 'closed_won', order: 6, probability: 100, isWon: true, isLost: false, color: '#10B981', createdAt: new Date(), updatedAt: new Date() },
    { id: 'stage-alpha-7', tenantId: tenantA.id, pipelineId: pipelineA.id, name: 'Closed Lost', code: 'closed_lost', order: 7, probability: 0, isWon: false, isLost: true, color: '#EF4444', createdAt: new Date(), updatedAt: new Date() },
  ];
  (pipelineA as any).stages = stagesA;

  const dealA1 = {
    id: 'deal-alpha-001',
    tenantId: tenantA.id,
    pipelineId: pipelineA.id,
    stageId: stagesA[0].id,
    leadId: lead1.id,
    contactId: contact1.id,
    organizationId: org1.id,
    assignedUserId: user1.id,
    title: 'Acme Cloud Migration Deal',
    companyName: 'Acme Corp',
    leadName: 'John Doe',
    amount: 50000,
    currency: '$',
    probability: 10,
    weightedAmount: 5000,
    closeDate: new Date('2026-12-31'),
    priority: 'High',
    ownerName: 'Alice Administrator',
    wonReason: null,
    lostReason: null,
    version: 1,
    notes: 'Initial contact made',
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    stage: stagesA[0],
    pipeline: pipelineA,
    lead: lead1,
    contact: contact1,
    organization: org1,
  };

  const pipelineB = {
    id: 'pipe-beta-001',
    tenantId: tenantB.id,
    name: 'Sales Pipeline',
    description: 'Default Beta Process',
    isDefault: true,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const stagesB = [
    { id: 'stage-beta-1', tenantId: tenantB.id, pipelineId: pipelineB.id, name: 'New Leads', code: 'new_leads', order: 1, probability: 10, isWon: false, isLost: false, color: '#3B82F6', createdAt: new Date(), updatedAt: new Date() },
    { id: 'stage-beta-2', tenantId: tenantB.id, pipelineId: pipelineB.id, name: 'Contacted', code: 'contacted', order: 2, probability: 25, isWon: false, isLost: false, color: '#6366F1', createdAt: new Date(), updatedAt: new Date() },
  ];
  (pipelineB as any).stages = stagesB;

  return {
    tenants: [tenantA, tenantB],
    users: [user1, user2, user3, user4],
    tenantMemberships: [membership1, membership2, membership3, membership4],
    roles: [adminRole, viewerRole],
    permissions: [
      permAdmin,
      permRead,
      permWrite,
      permOrgRead,
      permOrgWrite,
      permContactRead,
      permContactWrite,
      permContactExport,
      permPipeRead,
      permPipeWrite,
      permDealRead,
      permDealWrite,
      permJourneyRead,
      permJourneyWrite,
      permTaskRead,
      permTaskWrite,
      permFollowUpRead,
      permFollowUpWrite,
      permApptRead,
      permApptWrite,
      permVisitRead,
      permVisitWrite,
      permProductRead,
      permProductWrite,
      permInventoryRead,
      permInventoryWrite,
      permQuotationRead,
      permQuotationWrite,
      permInvoiceRead,
      permInvoiceWrite,
      permOrderRead,
      permOrderWrite,
      permPaymentRead,
      permPaymentWrite,
      permBillingRead,
      permBillingWrite,
      permVoiceRead,
      permVoiceWrite,
    ],
    rolePermissions: [
      rolePermAdmin1,
      rolePermAdmin2,
      rolePermAdmin3,
      rolePermAdmin4,
      rolePermAdmin5,
      rolePermAdmin6,
      rolePermAdmin7,
      rolePermAdmin8,
      rolePermAdmin9,
      rolePermAdmin10,
      rolePermAdmin11,
      rolePermAdmin12,
      rolePermAdmin13,
      rolePermAdmin14,
      rolePermAdmin15,
      rolePermAdmin16,
      rolePermAdmin17,
      rolePermAdmin18,
      rolePermAdmin19,
      rolePermAdmin20,
      rolePermAdmin21,
      rolePermAdmin22,
      rolePermAdminProdR,
      rolePermAdminProdW,
      rolePermAdminInvR,
      rolePermAdminInvW,
      rolePermAdminQuotR,
      rolePermAdminQuotW,
      rolePermAdminInvcR,
      rolePermAdminInvcW,
      rolePermAdminOrdR,
      rolePermAdminOrdW,
      rolePermAdminPayR,
      rolePermAdminPayW,
      rolePermAdminBillR,
      rolePermAdminBillW,
      rolePermViewer1,
      rolePermViewer2,
      rolePermViewer3,
      rolePermViewer4,
      rolePermViewer5,
      rolePermViewer6,
      rolePermViewer7,
      rolePermViewer8,
      rolePermViewer9,
      rolePermViewer10,
      rolePermViewerProdR,
      rolePermViewerInvR,
      rolePermViewerQuotR,
      rolePermViewerInvcR,
      rolePermViewerOrdR,
      rolePermViewerPayR,
      rolePermViewerBillR,
    ],
    membershipRoles: [],
    refreshTokenSessions: [],
    leads: [lead1, lead2, lead3],
    leadSources: [],
    leadActivities: [],
    organizations: [org1, org2, org3],
    contacts: [contact1, contact2, contact3],
    organizationActivities: [],
    contactActivities: [],
    pipelines: [pipelineA, pipelineB],
    pipelineStages: [...stagesA, ...stagesB],
    deals: [dealA1],
    dealStageHistory: [],
    entityJourneyEvents: [],
    tasks: [],
    followUps: [],
    appointments: [],
    fieldVisits: [],
    reminderJobs: [],
    products: [],
    warehouses: [],
    warehouseStocks: [],
    stockMovements: [],
    quotations: [],
    quotationLineItems: [],
    invoices: [],
    invoiceLineItems: [],
    invoiceSequences: [],
    orders: [],
    payments: [],
    tenantWallets: [
      {
        id: 'wallet-a-1',
        tenantId: tenantA.id,
        availableBalanceInr: 10000.0,
        currency: 'INR',
        isLocked: false,
        lowBalanceAlert: true,
        alertThresholdInr: 500.0,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    walletTransactions: [],
    knowledgeDocuments: [],
    knowledgeChunks: [],
    knowledgeWebSources: [],
    knowledgeCrawlJobs: [],
    knowledgeCrawledPages: [],
    whatsAppAccounts: [],
    whatsAppPhoneNumbers: [],
    whatsAppConversations: [],
    whatsAppMessages: [],
    whatsAppWebhookEvents: [],
    whatsAppTemplates: [],
    whatsAppCampaigns: [],
    whatsAppCampaignRecipients: [],
    whatsAppSuppressions: [],
    whatsAppFlows: [],
    voiceAgents: [],
    customTools: [],
    automationWorkflows: [],
    workflowNodes: [],
    workflowConnections: [],
    workflowExecutions: [],
    workflowNodeExecutions: [],
    workflowOutbox: [],
    inboxConversations: [],
    inboxActivities: [],
  };
}
