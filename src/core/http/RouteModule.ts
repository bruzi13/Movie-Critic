import type { Router } from 'express';

export interface RouteModule {
  readonly path: string;
  readonly router: Router;
}
