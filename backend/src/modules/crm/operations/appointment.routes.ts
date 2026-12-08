import { FastifyInstance } from 'fastify';
import { prisma } from '../../../config/database';
import { appointmentController } from './appointment.controller';
import { operationsService } from './operations.service';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

let apptConfigReady = false;
async function ensureApptConfigTable() {
  if (apptConfigReady) return;
  if (typeof (prisma as any)?.$executeRawUnsafe !== 'function') {
    apptConfigReady = true;
    return;
  }
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS admin_configs (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      namespace TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '[]',
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, namespace)
    )
  `);
  apptConfigReady = true;
}

async function readTenantApptConfig<T>(tenantId: string, namespace: string, fallback: T): Promise<T> {
  try {
    await ensureApptConfigTable();
    const rows = await prisma.$queryRawUnsafe<Array<{ payload_json: string }>>(
      `SELECT payload_json FROM admin_configs WHERE tenant_id = $1 AND namespace = $2 LIMIT 1`,
      tenantId,
      namespace
    );
    if (rows?.[0]?.payload_json) {
      return JSON.parse(rows[0].payload_json) as T;
    }
  } catch {}
  return fallback;
}

async function writeTenantApptConfig(tenantId: string, namespace: string, data: unknown): Promise<void> {
  await ensureApptConfigTable();
  const id = `cfg-${tenantId}-${namespace}`;
  await prisma.$executeRawUnsafe(
    `INSERT INTO admin_configs (id, tenant_id, namespace, payload_json, updated_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (tenant_id, namespace)
     DO UPDATE SET payload_json = EXCLUDED.payload_json, updated_at = NOW()`,
    id,
    tenantId,
    namespace,
    JSON.stringify(data)
  );
}

export async function appointmentRoutes(app: FastifyInstance) {
  const readGuard = [authenticate, tenantGuard, requirePermission('appointments:read')];
  const writeGuard = [authenticate, tenantGuard, requirePermission('appointments:write')];

  // Protected admin overview & availability endpoints (tenant-scoped, DB-persisted)
  app.get('/admin/services', { preHandler: readGuard }, async (req, reply) => {
    const services = await readTenantApptConfig<any[]>(req.tenant!.id, 'appointment_services', []);
    return reply.status(200).send(services);
  });

  app.post('/admin/services', { preHandler: writeGuard }, async (req, reply) => {
    const body = (req.body || {}) as Record<string, any>;
    const services = await readTenantApptConfig<any[]>(req.tenant!.id, 'appointment_services', []);
    const created = {
      id: `svc-${Date.now()}`,
      name: String(body.name || 'Consultation').trim(),
      description: String(body.description || ''),
      duration: Number(body.duration || 30),
      active: body.active !== false,
    };
    const next = [...services, created];
    await writeTenantApptConfig(req.tenant!.id, 'appointment_services', next);
    return reply.status(201).send(created);
  });

  app.put('/admin/services/:id', { preHandler: writeGuard }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = (req.body || {}) as Record<string, any>;
    const services = await readTenantApptConfig<any[]>(req.tenant!.id, 'appointment_services', []);
    const next = services.map((s) => (s.id === id ? { ...s, ...body, id } : s));
    await writeTenantApptConfig(req.tenant!.id, 'appointment_services', next);
    return reply.status(200).send(next.find((s) => s.id === id) || { id, ...body });
  });

  app.delete('/admin/services/:id', { preHandler: writeGuard }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const services = await readTenantApptConfig<any[]>(req.tenant!.id, 'appointment_services', []);
    const next = services.filter((s) => s.id !== id);
    await writeTenantApptConfig(req.tenant!.id, 'appointment_services', next);
    return reply.status(200).send({ success: true });
  });

  app.get('/admin/appointments', { preHandler: readGuard }, async (req, reply) => {
    const result = await operationsService.getAppointments(req.tenant!.id, {
      page: 1,
      limit: 50,
    } as any);
    return reply.status(200).send(result.data ?? []);
  });

  app.get('/availability/slots', { preHandler: readGuard }, async (req, reply) => {
    const slots = await readTenantApptConfig<any[]>(req.tenant!.id, 'appointment_slots', []);
    return reply.status(200).send(slots);
  });

  app.post('/availability/slots', { preHandler: writeGuard }, async (req, reply) => {
    const body = (req.body || {}) as Record<string, any>;
    const slots = await readTenantApptConfig<any[]>(req.tenant!.id, 'appointment_slots', []);
    const created = {
      slot_id: `slot-${Date.now()}`,
      date: body.date || new Date().toISOString().split('T')[0],
      time: body.time || '10:00 AM',
      available: body.available !== false,
    };
    const next = [...slots, created];
    await writeTenantApptConfig(req.tenant!.id, 'appointment_slots', next);
    return reply.status(201).send(created);
  });

  app.patch('/availability/slots/:slotId', { preHandler: writeGuard }, async (req, reply) => {
    const { slotId } = req.params as { slotId: string };
    const body = (req.body || {}) as Record<string, any>;
    const slots = await readTenantApptConfig<any[]>(req.tenant!.id, 'appointment_slots', []);
    const next = slots.map((s) => (s.slot_id === slotId ? { ...s, ...body, slot_id: slotId } : s));
    await writeTenantApptConfig(req.tenant!.id, 'appointment_slots', next);
    return reply.status(200).send(next.find((s) => s.slot_id === slotId) || { slot_id: slotId, ...body });
  });

  app.delete('/availability/slots/:slotId', { preHandler: writeGuard }, async (req, reply) => {
    const { slotId } = req.params as { slotId: string };
    const slots = await readTenantApptConfig<any[]>(req.tenant!.id, 'appointment_slots', []);
    const next = slots.filter((s) => s.slot_id !== slotId);
    await writeTenantApptConfig(req.tenant!.id, 'appointment_slots', next);
    return reply.status(200).send({ success: true });
  });

  // Protected appointment management endpoints
  const protectedHooks = { preHandler: [authenticate, tenantGuard] };

  // 1. List Appointments
  app.get(
    '/',
    { preHandler: [authenticate, tenantGuard, requirePermission('appointments:read')] },
    appointmentController.listAppointments.bind(appointmentController)
  );

  // 2. Create Appointment
  app.post(
    '/',
    { preHandler: [authenticate, tenantGuard, requirePermission('appointments:write')] },
    appointmentController.createAppointment.bind(appointmentController)
  );

  // 3. Get Appointment Detail
  app.get(
    '/:appointmentId',
    { preHandler: [authenticate, tenantGuard, requirePermission('appointments:read')] },
    appointmentController.getAppointmentById.bind(appointmentController)
  );

  // 4. Update Appointment
  app.patch(
    '/:appointmentId',
    { preHandler: [authenticate, tenantGuard, requirePermission('appointments:write')] },
    appointmentController.updateAppointment.bind(appointmentController)
  );

  // 5. Delete Appointment
  app.delete(
    '/:appointmentId',
    { preHandler: [authenticate, tenantGuard, requirePermission('appointments:write')] },
    appointmentController.deleteAppointment.bind(appointmentController)
  );
}
