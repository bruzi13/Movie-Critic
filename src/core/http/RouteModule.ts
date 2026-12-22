import type { RouteConfig } from '@asteasolutions/zod-to-openapi';
import type { Router } from 'express';

export interface RouteModule {
  readonly path: string;
  readonly router: Router;
  readonly docs: readonly RouteConfig[];
}
