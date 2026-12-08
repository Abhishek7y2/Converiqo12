import { FastifyRequest, FastifyReply } from 'fastify';
import { pipelineService } from './pipeline.service';
import {
  CreatePipelineSchema,
  UpdatePipelineSchema,
  ReorderStagesSchema,
  CreateDealSchema,
  UpdateDealSchema,
  UpdateDealStageSchema,
  ConvertLeadToDealSchema,
  ListDealsQuerySchema,
} from './pipeline.schema';

export class PipelineController {
  private getActor(req: FastifyRequest) {
    return {
      id: req.user?.userId,
      name: req.user?.email || 'User',
    };
  }

  // --- Pipelines ---

  async getPipelines(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const pipelines = await pipelineService.listPipelines(tenantId);
    return reply.status(200).send({
      success: true,
      data: pipelines,
    });
  }

  async getPipeline(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { pipelineId } = req.params as { pipelineId: string };
    const pipeline = await pipelineService.getPipelineById(tenantId, pipelineId);
    return reply.status(200).send({
      success: true,
      data: pipeline,
    });
  }

  async getPipelineBoard(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const params = req.params as { pipelineId?: string };
    const query = req.query as { pipelineId?: string };
    const pipelineId = params.pipelineId || query.pipelineId;

    const board = await pipelineService.getPipelineBoard(tenantId, pipelineId);
    return reply.status(200).send({
      success: true,
      data: board,
    });
  }

  async createPipeline(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const body = CreatePipelineSchema.parse(req.body);
    const pipeline = await pipelineService.createPipeline(tenantId, body);
    return reply.status(201).send({
      success: true,
      data: pipeline,
    });
  }

  async reorderStages(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { pipelineId } = req.params as { pipelineId: string };
    const body = ReorderStagesSchema.parse(req.body);
    const stages = await pipelineService.reorderStages(tenantId, pipelineId, body);
    return reply.status(200).send({
      success: true,
      data: stages,
    });
  }

  // --- Deals / Opportunities ---

  async getDeals(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = ListDealsQuerySchema.parse(req.query);
    const result = await pipelineService.listDeals(tenantId, query);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  async getDeal(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { dealId } = req.params as { dealId: string };
    const deal = await pipelineService.getDealById(tenantId, dealId);
    return reply.status(200).send({
      success: true,
      data: deal,
    });
  }

  async createDeal(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const body = CreateDealSchema.parse(req.body);
    const actor = this.getActor(req);
    const deal = await pipelineService.createDeal(tenantId, body, actor);
    return reply.status(201).send({
      success: true,
      data: deal,
    });
  }

  async updateDeal(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { dealId } = req.params as { dealId: string };
    const body = UpdateDealSchema.parse(req.body);
    const actor = this.getActor(req);
    const deal = await pipelineService.updateDeal(tenantId, dealId, body, actor);
    return reply.status(200).send({
      success: true,
      data: deal,
    });
  }

  async updateDealStage(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { dealId } = req.params as { dealId: string };
    const body = UpdateDealStageSchema.parse(req.body);
    const actor = this.getActor(req);
    const deal = await pipelineService.updateDealStage(tenantId, dealId, body, actor);
    return reply.status(200).send({
      success: true,
      data: deal,
    });
  }

  async deleteDeal(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { dealId } = req.params as { dealId: string };
    const actor = this.getActor(req);
    const result = await pipelineService.deleteDeal(tenantId, dealId, actor);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  async convertLeadToDeal(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { leadId } = req.params as { leadId: string };
    const body = ConvertLeadToDealSchema.parse(req.body || {});
    const actor = this.getActor(req);
    const deal = await pipelineService.convertLeadToDeal(tenantId, leadId, body, actor);
    return reply.status(201).send({
      success: true,
      data: deal,
    });
  }

  async updatePipeline(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { pipelineId } = req.params as { pipelineId: string };
    const body = UpdatePipelineSchema.parse(req.body);
    const pipeline = await pipelineService.updatePipeline(tenantId, pipelineId, body);
    return reply.status(200).send({
      success: true,
      data: pipeline,
    });
  }

  async deletePipeline(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { pipelineId } = req.params as { pipelineId: string };
    const result = await pipelineService.deletePipeline(tenantId, pipelineId);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }
}

export const pipelineController = new PipelineController();
