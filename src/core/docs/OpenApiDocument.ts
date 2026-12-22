import { OpenApiGeneratorV31, OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import type { RouteModule } from '../http/RouteModule';

export type OpenApiSpec = ReturnType<OpenApiGeneratorV31['generateDocument']>;

export class OpenApiDocument {
  constructor(private readonly basePath: string) {}

  generate(modules: readonly RouteModule[]): OpenApiSpec {
    const registry = new OpenAPIRegistry();
    registry.registerComponent('securitySchemes', 'bearerAuth', {
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    });
    for (const { path, docs } of modules) {
      for (const route of docs) {
        registry.registerPath({ ...route, path: `${path}${route.path}`.replace(/\/$/, '') });
      }
    }
    return new OpenApiGeneratorV31(registry.definitions).generateDocument({
      openapi: '3.1.0',
      info: { title: 'Movie Critic API', version: '1.0.0', description: 'Movies, reviews and ratings' },
      servers: [{ url: this.basePath }],
    });
  }
}
