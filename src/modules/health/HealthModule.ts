import { Router } from 'express';
import type { RouteModule } from '../../core/http/RouteModule';

export interface HealthIndicator {
  isHealthy(): boolean;
}

export class HealthModule implements RouteModule {
  readonly path = '/health';
  readonly router = Router();

  constructor(private readonly indicator: HealthIndicator) {
    this.router.get('/', (_req, res) => {
      const healthy = this.indicator.isHealthy();
      res.status(healthy ? 200 : 503).json({ data: { status: healthy ? 'ok' : 'unavailable' } });
    });
  }
}
