import { App } from './app';
import type { Config } from './config/Config';
import { MongoDatabase } from './core/database/MongoDatabase';
import { HttpServer } from './core/http/HttpServer';
import type { Logger } from './core/logging/Logger';
import { ErrorHandler } from './core/middlewares/ErrorHandler';
import { HealthModule } from './modules/health/HealthModule';

export class Container {
  readonly server: HttpServer;

  constructor(config: Config, logger: Logger = console) {
    const database = new MongoDatabase(config.get('MONGO_URI'));
    const app = new App([new HealthModule(database)], new ErrorHandler(logger));
    this.server = new HttpServer(app, database, config.get('PORT'), logger);
  }
}
