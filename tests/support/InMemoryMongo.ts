import { MongoMemoryReplSet } from 'mongodb-memory-server';
import type { Connection } from 'mongoose';

export class InMemoryMongo {
  private replSet?: MongoMemoryReplSet;

  get uri(): string {
    if (!this.replSet) throw new Error('InMemoryMongo is not running');
    return this.replSet.getUri();
  }

  async start(): Promise<void> {
    this.replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  }

  async stop(): Promise<void> {
    await this.replSet?.stop();
  }

  async clear(connection: Connection): Promise<void> {
    await Promise.all(Object.values(connection.collections).map((collection) => collection.deleteMany({})));
  }
}
