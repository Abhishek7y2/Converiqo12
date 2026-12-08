import { FastifyError, FastifyRequest, FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { AppError } from '../utils/errors';

export { AppError };

export function errorHandler(error: FastifyError | Error, req: FastifyRequest, reply: FastifyReply) {
  const requestId = req.id || 'req-unknown';

  // 1. Handle Zod Validation Errors
  if (error instanceof ZodError) {
    const formattedErrors = error.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
      rule: e.code,
    }));

    req.log.warn({ requestId, validationErrors: formattedErrors }, 'Request validation failed');

    return reply.status(400).send({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request payload validation failed',
        details: formattedErrors,
      },
      requestId,
    });
  }

  // 2. Handle Custom Domain AppErrors
  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      req.log.error({ requestId, err: error }, error.message);
    } else {
      req.log.warn({ requestId, code: error.code }, error.message);
    }

    return reply.status(error.statusCode).send({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
      requestId,
    });
  }

  // 2.5 Handle Prisma Known & Validation Errors cleanly instead of raw 500
  if (error instanceof Prisma.PrismaClientValidationError) {
    req.log.warn({ requestId }, 'Prisma client validation error');
    return reply.status(400).send({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid query or payload field format',
        details: null,
      },
      requestId,
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return reply.status(409).send({
        success: false,
        error: {
          code: 'CONFLICT',
          message: 'A record with this unique value already exists',
          details: null,
        },
        requestId,
      });
    }
    if (error.code === 'P2025') {
      return reply.status(404).send({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Requested record was not found',
          details: null,
        },
        requestId,
      });
    }
    if (error.code === 'P2003' || error.code === 'P2000') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'BAD_REQUEST',
          message:
            error.code === 'P2000'
              ? 'Provided field value exceeds maximum allowed length'
              : 'Invalid referenced resource ID',
          details: null,
        },
        requestId,
      });
    }
  }

  // 3. Handle Fastify-specific HTTP errors
  const fastifyErr = error as FastifyError;
  const statusCode = fastifyErr.statusCode || 500;
  const code = fastifyErr.code || (statusCode === 404 ? 'NOT_FOUND' : 'INTERNAL_SERVER_ERROR');

  // Redact internal error traces in production
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'An unexpected internal server error occurred'
      : error.message || 'Unknown server error';

  req.log.error({ requestId, err: error, statusCode }, 'Unhandled request error');

  return reply.status(statusCode).send({
    success: false,
    error: {
      code,
      message,
      details: null,
    },
    requestId,
  });
}
