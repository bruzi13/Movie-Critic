import { MongoDatabase } from '../../../src/core/database/MongoDatabase';
import { InMemoryMongo } from '../../support/InMemoryMongo';

describe('MongoDatabase', () => {
  const mongo = new InMemoryMongo();

  beforeAll(() => mongo.start());
  afterAll(() => mongo.stop());

  it('reports health according to the connection state', async () => {
    const database = new MongoDatabase(mongo.uri);
    expect(database.isHealthy()).toBe(false);

    await database.connect();
    expect(database.isHealthy()).toBe(true);

    await database.disconnect();
    expect(database.isHealthy()).toBe(false);
  });
});
