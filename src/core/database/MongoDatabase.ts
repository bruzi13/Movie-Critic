import mongoose, { type Connection } from 'mongoose';
import type { HealthIndicator } from '../../modules/health/HealthModule';

export class MongoDatabase implements HealthIndicator {
  readonly connection: Connection = mongoose.createConnection();

  constructor(private readonly uri: string) {}

  async connect(): Promise<void> {
    await this.connection.openUri(this.uri);
    await this.connection.syncIndexes();
  }

  async disconnect(): Promise<void> {
    await this.connection.close();
  }

  isHealthy(): boolean {
    return this.connection.readyState === mongoose.ConnectionStates.connected;
  }
}
