import type { RouteConfig } from '@asteasolutions/zod-to-openapi';
import { Router } from 'express';
import { z } from 'zod';
import { dataResponse } from '../../core/docs/apiResponses';
import type { RouteModule } from '../../core/http/RouteModule';

export interface HealthIndicator {
  isHealthy(): boolean;
}

const statusSchema = z.object({ status: z.enum(['ok', 'unavailable']) });

export class HealthModule implements RouteModule {
  readonly path = '/health';
  readonly router = Router();
  readonly docs: readonly RouteConfig[] = [
    {
      method: 'get',
      path: '/',
      tags: ['Health'],
      summary: 'Service health',
      responses: {
        200: dataResponse('Service is healthy', statusSchema),
        503: dataResponse('Database is unavailable', statusSchema),
      },
    },
  ];

  constructor(private readonly indicator: HealthIndicator) {
    this.router.get('/', (_req, res) => {
      const healthy = this.indicator.isHealthy();
      res.status(healthy ? 200 : 503).json({ data: { status: healthy ? 'ok' : 'unavailable' } });
    });
  }
}
