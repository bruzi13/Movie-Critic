import { App } from '../../../src/app';
import { MongoDatabase } from '../../../src/core/database/MongoDatabase';
import { HttpServer } from '../../../src/core/http/HttpServer';
import { ErrorHandler } from '../../../src/core/middlewares/ErrorHandler';
import { HealthModule } from '../../../src/modules/health/HealthModule';
import { InMemoryMongo } from '../../support/InMemoryMongo';

describe('HttpServer', () => {
  const mongo = new InMemoryMongo();

  beforeAll(() => mongo.start());
  afterAll(() => mongo.stop());

  it('connects the database, serves requests and shuts down cleanly', async () => {
    const logger = { info: jest.fn(), error: jest.fn() };
    const database = new MongoDatabase(mongo.uri);
    const app = new App([new HealthModule(database)], new ErrorHandler(logger));
    const server = new HttpServer(app, database, 0, logger);

    await server.start();
    const { port } = server.address;
    const response = await fetch(`http://localhost:${String(port)}/api/v1/health`);
    await server.stop();

    expect(response.status).toBe(200);
    expect(logger.info).toHaveBeenCalledWith(`Server listening on port ${String(port)}`);
    expect(database.isHealthy()).toBe(false);
  });
});
