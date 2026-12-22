import request from 'supertest';
import { Config } from '../../src/config/Config';
import { Container } from '../../src/container';
import type { OpenApiSpec } from '../../src/core/docs/OpenApiDocument';

const { app } = new Container(
  new Config({ MONGO_URI: 'mongodb://127.0.0.1:1/unused', JWT_SECRET: 't'.repeat(32) }),
  { info: jest.fn(), error: jest.fn() },
);

const routesOf = ({ path, router }: (typeof app.modules)[number]) =>
  router.stack.flatMap(({ route }) =>
    (route?.stack ?? []).map(({ method }) => {
      const openApiPath = `${path}${route?.path ?? ''}`.replace(/:(\w+)/g, '{$1}').replace(/\/$/, '');
      return `${method} ${openApiPath}`;
    }),
  );

const documentedRoutes = ({ paths = {} }: OpenApiSpec) =>
  Object.entries(paths).flatMap(([path, operations]) =>
    Object.keys(operations).map((method) => `${method} ${path}`),
  );

describe('API documentation', () => {
  let spec: OpenApiSpec;

  beforeAll(async () => {
    spec = (await request(app.handler).get('/api/v1/docs/openapi.json')).body as OpenApiSpec;
  });

  it('serves an OpenAPI 3.1 document for the versioned API with JWT auth', () => {
    expect(spec).toMatchObject({
      openapi: '3.1.0',
      servers: [{ url: '/api/v1' }],
      components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } },
    });
  });

  it('documents exactly the routes the app serves', () => {
    const served = app.modules.flatMap(routesOf);

    expect(documentedRoutes(spec).sort()).toEqual([...new Set(served)].sort());
  });

  it('serves the Swagger UI', async () => {
    const response = await request(app.handler).get('/api/v1/docs/');

    expect(response.status).toBe(200);
    expect(response.text).toContain('swagger-ui');
  });
});
