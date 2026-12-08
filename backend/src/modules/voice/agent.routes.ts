import { FastifyInstance } from 'fastify';
import { voiceAgentController } from './agent.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function voiceAgentRoutes(app: FastifyInstance): Promise<void> {
  // Common security hooks: authentication & tenant context isolation
  const readGuard = [authenticate, tenantGuard, requirePermission('voice:read')];
  const writeGuard = [authenticate, tenantGuard, requirePermission('voice:write')];

  // -------------------------------------------------------------------------
  // 1. Voice Agent Studio Endpoints (TSK-AI-02, TSK-AI-04)
  // -------------------------------------------------------------------------
  app.get('/agents', { preHandler: readGuard }, voiceAgentController.listAgents.bind(voiceAgentController));
  app.post('/agents', { preHandler: writeGuard }, voiceAgentController.createAgent.bind(voiceAgentController));
  app.post('/agents/avatar', { preHandler: writeGuard }, voiceAgentController.uploadAgentAvatar.bind(voiceAgentController));
  app.get('/agents/:id', { preHandler: readGuard }, voiceAgentController.getAgent.bind(voiceAgentController));
  app.patch('/agents/:id', { preHandler: writeGuard }, voiceAgentController.updateAgent.bind(voiceAgentController));
  app.delete('/agents/:id', { preHandler: writeGuard }, voiceAgentController.deleteAgent.bind(voiceAgentController));
  app.post('/agents/:id/context', { preHandler: readGuard }, voiceAgentController.assembleContext.bind(voiceAgentController));

  // -------------------------------------------------------------------------
  // 2. Custom Tool Registry Endpoints (TSK-AI-10)
  // -------------------------------------------------------------------------
  app.get('/tools', { preHandler: readGuard }, voiceAgentController.listTools.bind(voiceAgentController));
  app.post('/tools', { preHandler: writeGuard }, voiceAgentController.createTool.bind(voiceAgentController));
  app.get('/tools/:id', { preHandler: readGuard }, voiceAgentController.getTool.bind(voiceAgentController));
  app.patch('/tools/:id', { preHandler: writeGuard }, voiceAgentController.updateTool.bind(voiceAgentController));
  app.delete('/tools/:id', { preHandler: writeGuard }, voiceAgentController.deleteTool.bind(voiceAgentController));

  // Execution boundary (fails closed pending sandbox decision)
  app.post('/tools/:id/execute', { preHandler: writeGuard }, voiceAgentController.executeTool.bind(voiceAgentController));

  // -------------------------------------------------------------------------
  // 3. Credential Vault Gateway (TSK-AI-11)
  // -------------------------------------------------------------------------
  app.get('/vault/credentials', { preHandler: readGuard }, voiceAgentController.getVaultStatus.bind(voiceAgentController));
  app.post('/vault/credentials', { preHandler: writeGuard }, voiceAgentController.getVaultStatus.bind(voiceAgentController));

  // -------------------------------------------------------------------------
  // 4. LiveKit WebRTC Voice Media Plane & Playground Pipeline (TSK-AI-PLAYGROUND)
  // -------------------------------------------------------------------------
  app.get('/livekit/config', { preHandler: readGuard }, voiceAgentController.getLiveKitConfig.bind(voiceAgentController));
  app.post('/livekit/token', { preHandler: writeGuard }, voiceAgentController.createLiveKitToken.bind(voiceAgentController));
  app.post('/playground/token', { preHandler: writeGuard }, voiceAgentController.createLiveKitToken.bind(voiceAgentController));
  app.get('/playground/status', { preHandler: readGuard }, voiceAgentController.playgroundStatus.bind(voiceAgentController));
  app.get('/health', { preHandler: readGuard }, voiceAgentController.getVoiceStackHealth.bind(voiceAgentController));
  app.post(
    '/playground/chat',
    { preHandler: writeGuard, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    voiceAgentController.playgroundChat.bind(voiceAgentController)
  );
  app.post(
    '/playground/chat-stream',
    { preHandler: writeGuard, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    voiceAgentController.playgroundChatStream.bind(voiceAgentController)
  );
  app.post(
    '/playground/stt',
    { preHandler: writeGuard, config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    voiceAgentController.playgroundStt.bind(voiceAgentController)
  );
  app.post('/playground/lead', { preHandler: [authenticate, tenantGuard] }, voiceAgentController.createPlaygroundLead.bind(voiceAgentController));
  app.get('/playground/leads', { preHandler: readGuard }, voiceAgentController.getPlaygroundLeads.bind(voiceAgentController));
  app.post('/playground/recording', { preHandler: [authenticate, tenantGuard] }, voiceAgentController.uploadPlaygroundRecording.bind(voiceAgentController));
  app.get(
    '/recordings/stream',
    {
      preHandler: [authenticate, tenantGuard],
      config: {
        rateLimit: {
          max: 60,
          timeWindow: '1 minute',
          keyGenerator: (req: any) => `rec:${req.tenant?.id || 'anon'}:${req.ip}`,
        },
      },
    },
    voiceAgentController.streamRecording.bind(voiceAgentController)
  );

  // -------------------------------------------------------------------------
  // 5. Voice AI Telephony Operations Dashboard & Telemetry (TSK-AI-DASHBOARD)
  // -------------------------------------------------------------------------
  app.get('/dashboard/metrics', { preHandler: readGuard }, voiceAgentController.getDashboardMetrics.bind(voiceAgentController));
  app.get('/dashboard/export', { preHandler: readGuard }, voiceAgentController.exportDashboardCSV.bind(voiceAgentController));
  app.post('/agents/sample', { preHandler: readGuard }, voiceAgentController.playAgentSample.bind(voiceAgentController));
  app.post('/webhooks/test', { preHandler: writeGuard }, voiceAgentController.testWebhook.bind(voiceAgentController));

  // -------------------------------------------------------------------------
  // 6. Outbound Voice AI Campaigns (CRM Campaigns)
  // -------------------------------------------------------------------------
  app.get('/campaigns', { preHandler: readGuard }, voiceAgentController.listCampaigns.bind(voiceAgentController));
  app.post('/campaigns', { preHandler: writeGuard }, voiceAgentController.createCampaign.bind(voiceAgentController));
  app.get('/campaigns/:id', { preHandler: readGuard }, voiceAgentController.getCampaign.bind(voiceAgentController));
  app.patch('/campaigns/:id', { preHandler: writeGuard }, voiceAgentController.updateCampaign.bind(voiceAgentController));
  app.delete('/campaigns/:id', { preHandler: writeGuard }, voiceAgentController.deleteCampaign.bind(voiceAgentController));

  // -------------------------------------------------------------------------
  // 7. Voice Session Analysis & Telemetry Details
  // -------------------------------------------------------------------------
  app.get('/sessions', { preHandler: readGuard }, voiceAgentController.listSessions.bind(voiceAgentController));
  app.get('/sessions/:id', { preHandler: readGuard }, voiceAgentController.getSessionDetails.bind(voiceAgentController));
  app.post('/chats/message', { preHandler: readGuard }, voiceAgentController.voiceChatMessage.bind(voiceAgentController));

  // -------------------------------------------------------------------------
  // 8. Twilio Telephony Outbound PSTN Dialing & Conversational Webhooks
  // -------------------------------------------------------------------------
  app.get('/telephony/twilio/status', { preHandler: readGuard }, voiceAgentController.getTwilioStatus.bind(voiceAgentController));
  app.post(
    '/telephony/twilio/call',
    {
      preHandler: writeGuard,
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '1 minute',
          keyGenerator: (req: any) => `call:${req.tenant?.id || 'anon'}:${req.ip}`,
        },
      },
    },
    voiceAgentController.makeTwilioCall.bind(voiceAgentController)
  );
  app.get('/telephony/twilio/call/:callSid/status', { preHandler: readGuard }, voiceAgentController.getTwilioCallStatus.bind(voiceAgentController));
  app.post('/telephony/twilio/call/:callSid/hangup', { preHandler: writeGuard }, voiceAgentController.hangupTwilioCall.bind(voiceAgentController));
  const twilioWebhookConfig = { config: { rateLimit: { max: 300, timeWindow: '1 minute' } } };
  app.post('/telephony/twilio/status-callback', twilioWebhookConfig, voiceAgentController.handleTwilioStatusCallback.bind(voiceAgentController));
  app.get('/telephony/twilio/status-callback', twilioWebhookConfig, voiceAgentController.handleTwilioStatusCallback.bind(voiceAgentController));
  app.post('/telephony/twilio/webhook', twilioWebhookConfig, voiceAgentController.handleTwilioVoiceWebhook.bind(voiceAgentController));
  app.get('/telephony/twilio/webhook', twilioWebhookConfig, voiceAgentController.handleTwilioVoiceWebhook.bind(voiceAgentController));
  app.post('/telephony/twilio/voice', twilioWebhookConfig, voiceAgentController.handleTwilioVoiceWebhook.bind(voiceAgentController));
  app.get('/telephony/twilio/voice', twilioWebhookConfig, voiceAgentController.handleTwilioVoiceWebhook.bind(voiceAgentController));
  app.post('/telephony/twilio/stream-twiml', twilioWebhookConfig, voiceAgentController.handleTwilioStreamTwiml.bind(voiceAgentController));
  app.get('/telephony/twilio/stream-twiml', twilioWebhookConfig, voiceAgentController.handleTwilioStreamTwiml.bind(voiceAgentController));
  app.post('/telephony/twilio/recording-callback', twilioWebhookConfig, voiceAgentController.handleTwilioRecordingCallback.bind(voiceAgentController));
  app.get('/telephony/twilio/recording-callback', twilioWebhookConfig, voiceAgentController.handleTwilioRecordingCallback.bind(voiceAgentController));
}

export async function vaultRoutes(app: FastifyInstance): Promise<void> {
  const readGuard = [authenticate, tenantGuard, requirePermission('voice:read')];
  const writeGuard = [authenticate, tenantGuard, requirePermission('voice:write')];

  app.get('/credentials', { preHandler: readGuard }, voiceAgentController.getVaultStatus.bind(voiceAgentController));
  app.post('/credentials', { preHandler: writeGuard }, voiceAgentController.getVaultStatus.bind(voiceAgentController));
}
