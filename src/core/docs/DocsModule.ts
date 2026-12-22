import type { RouteConfig } from '@asteasolutions/zod-to-openapi';
import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import type { RouteModule } from '../http/RouteModule';
import type { OpenApiDocument } from './OpenApiDocument';

export class DocsModule implements RouteModule {
  readonly path = '/docs';
  readonly router = Router();
  readonly docs: readonly RouteConfig[] = [
    {
      method: 'get',
      path: '/openapi.json',
      tags: ['Docs'],
      summary: 'OpenAPI document',
      responses: { 200: { description: 'The OpenAPI document of this API' } },
    },
  ];

  constructor(document: OpenApiDocument, modules: readonly RouteModule[]) {
    const spec = document.generate([...modules, this]);
    this.router
      .get('/openapi.json', (_req, res) => {
        res.json(spec);
      })
      .use('/', swaggerUi.serve, swaggerUi.setup(spec));
  }
}
