import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { NotFoundError } from './core/errors/AppError';
import type { RouteModule } from './core/http/RouteModule';
import type { ErrorHandler } from './core/middlewares/ErrorHandler';

export class App {
  static readonly apiPrefix = '/api/v1';

  readonly handler: Express = express();

  constructor(
    readonly modules: readonly RouteModule[],
    errorHandler: ErrorHandler,
  ) {
    this.handler.use(helmet(), cors(), express.json({ limit: '100kb' }));
    for (const { path, router } of modules) this.handler.use(`${App.apiPrefix}${path}`, router);
    this.handler.use((req) => {
      throw new NotFoundError(`Route ${req.method} ${req.originalUrl}`);
    });
    this.handler.use(errorHandler.handle);
  }
}
