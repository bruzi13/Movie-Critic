import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { App } from '../../app';
import type { MongoDatabase } from '../database/MongoDatabase';
import type { Logger } from '../logging/Logger';

export class HttpServer {
  private server?: Server;

  constructor(
    private readonly app: App,
    private readonly database: MongoDatabase,
    private readonly port: number,
    private readonly logger: Logger,
  ) {}

  get address(): AddressInfo {
    const address = this.server?.address();
    if (!address || typeof address === 'string') throw new Error('Server is not listening');
    return address;
  }

  async start(): Promise<void> {
    await this.database.connect();
    this.server = this.app.handler.listen(this.port);
    await once(this.server, 'listening');
    this.logger.info(`Server listening on port ${String(this.address.port)}`);
  }

  async stop(): Promise<void> {
    if (this.server?.listening) await once(this.server.close(), 'close');
    await this.database.disconnect();
  }
}
