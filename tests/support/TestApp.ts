import { Types } from 'mongoose';
import request from 'supertest';
import { Config } from '../../src/config/Config';
import { Container } from '../../src/container';
import type { User, UserRole } from '../../src/modules/users/User';
import type { Seeder } from '../../src/scripts/Seeder';
import { InMemoryMongo } from './InMemoryMongo';

export interface Session {
  readonly user: User;
  readonly authorization: string;
}

export class TestApp {
  private readonly mongo = new InMemoryMongo();
  private container?: Container;

  constructor(env: NodeJS.ProcessEnv = {}) {
    beforeAll(async () => {
      await this.mongo.start();
      const config = new Config({
        MONGO_URI: this.mongo.uri,
        JWT_SECRET: 't'.repeat(32),
        BCRYPT_ROUNDS: '4',
        AUTH_RATE_LIMIT: '1000',
        ...env,
      });
      this.container = new Container(config, { info: jest.fn(), error: jest.fn() });
      await this.container.database.connect();
    });
    afterAll(async () => {
      await this.container?.database.disconnect();
      await this.mongo.stop();
    });
    beforeEach(() => this.mongo.clear(this.running.database.connection));
  }

  get http() {
    return request(this.running.app.handler);
  }

  get seeder(): Seeder {
    return this.running.seeder;
  }

  async signUp(username: string, role: UserRole = 'user'): Promise<Session> {
    const response = await this.http
      .post('/api/v1/auth/register')
      .send({ username, email: `${username}@matrix.io`, password: 'Password1' });
    const { user, token } = (response.body as { data: { user: User; token: string } }).data;
    if (role !== 'user') {
      await this.running.database.connection
        .collection('users')
        .updateOne({ _id: new Types.ObjectId(user.id) }, { $set: { role } });
    }
    return { user: { ...user, role }, authorization: `Bearer ${token}` };
  }

  private get running(): Container {
    if (!this.container) throw new Error('TestApp is not running');
    return this.container;
  }
}
