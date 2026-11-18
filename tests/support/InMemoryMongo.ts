import { MongoMemoryReplSet } from 'mongodb-memory-server';
import type { Connection } from 'mongoose';

export class InMemoryMongo {
  private replSet?: MongoMemoryReplSet;

  constructor() {
    beforeAll(async () => {
      this.replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    }, 120_000);
    afterAll(async () => {
      await this.replSet?.stop();
    });
  }

  get uri(): string {
    if (!this.replSet) throw new Error('InMemoryMongo is not running');
    return this.replSet.getUri();
  }

  async clear(connection: Connection): Promise<void> {
    await Promise.all(Object.values(connection.collections).map((collection) => collection.deleteMany({})));
  }
}
