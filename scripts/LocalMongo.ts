import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

class LocalMongo {
  private static readonly port = 27018;
  private static readonly replicaSet = 'rs0';
  private static readonly dataPath = path.resolve(__dirname, '..', '.data', 'mongo');

  private replSet?: MongoMemoryReplSet;

  async start(): Promise<void> {
    await mkdir(LocalMongo.dataPath, { recursive: true });
    this.replSet = await MongoMemoryReplSet.create({
      instanceOpts: [{ port: LocalMongo.port, dbPath: LocalMongo.dataPath }],
      replSet: { name: LocalMongo.replicaSet, count: 1, storageEngine: 'wiredTiger' },
    });
    console.info(`Local MongoDB is running. Data is stored in ${LocalMongo.dataPath}`);
    console.info(`MONGO_URI=${this.replSet.getUri('movie-critic')}`);
  }

  async stop(): Promise<void> {
    await this.replSet?.stop({ doCleanup: false });
  }
}

const mongo = new LocalMongo();

const shutdown = (): void => {
  mongo.stop().then(
    () => process.exit(0),
    () => process.exit(1),
  );
};

process.once('SIGINT', shutdown).once('SIGTERM', shutdown);

mongo.start().catch((error: unknown) => {
  console.error('Failed to start local MongoDB', error);
  process.exit(1);
});
