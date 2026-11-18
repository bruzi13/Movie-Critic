import { Types } from 'mongoose';
import { MongoDatabase } from '../../../src/core/database/MongoDatabase';
import { ConflictError } from '../../../src/core/errors/AppError';
import { MongoUserRepository } from '../../../src/modules/users/MongoUserRepository';
import { InMemoryMongo } from '../../support/InMemoryMongo';

const newUser = { username: 'neo', email: 'neo@matrix.io', passwordHash: 'hash' };
const unknownId = new Types.ObjectId().toString();

describe('MongoUserRepository', () => {
  const mongo = new InMemoryMongo();
  let database: MongoDatabase;
  let users: MongoUserRepository;

  beforeAll(async () => {
    await mongo.start();
    database = new MongoDatabase(mongo.uri);
    users = new MongoUserRepository(database.connection);
    await database.connect();
  });

  afterAll(async () => {
    await database.disconnect();
    await mongo.stop();
  });

  beforeEach(() => mongo.clear(database.connection));

  it('creates a user with the default role and no password hash', async () => {
    const user = await users.create({ ...newUser, email: ' Neo@Matrix.IO ' });

    expect(user).toEqual({
      id: expect.any(String),
      username: 'neo',
      email: 'neo@matrix.io',
      role: 'user',
      createdAt: expect.any(Date),
    });
  });

  it.each([
    ['email', { ...newUser, username: 'trinity', email: 'NEO@matrix.io' }, 'Email is already registered'],
    ['username', { ...newUser, username: 'NEO', email: 'other@matrix.io' }, 'Username is already taken'],
  ])('rejects a duplicate %s regardless of case', async (_field, duplicate, message) => {
    await users.create(newUser);

    await expect(users.create(duplicate)).rejects.toThrow(new ConflictError(message));
  });

  it('finds a user by id', async () => {
    const { id } = await users.create(newUser);

    await expect(users.findById(id)).resolves.toMatchObject({ id, username: 'neo' });
    await expect(users.findById(unknownId)).resolves.toBeNull();
  });

  it('finds credentials by email including the password hash', async () => {
    const { id } = await users.create(newUser);

    await expect(users.findCredentialsByEmail('NEO@matrix.io')).resolves.toEqual({
      user: expect.objectContaining({ id }),
      passwordHash: 'hash',
    });
    await expect(users.findCredentialsByEmail('nobody@matrix.io')).resolves.toBeNull();
  });

  it('lists users newest first with the total count', async () => {
    for (const name of ['a', 'b', 'c']) {
      await users.create({ username: name, email: `${name}@matrix.io`, passwordHash: 'hash' });
    }

    const { items, total } = await users.list({ page: 2, limit: 2 });

    expect(total).toBe(3);
    expect(items.map((user) => user.username)).toEqual(['a']);
  });

  it('updates a role', async () => {
    const { id } = await users.create(newUser);

    await expect(users.updateRole(id, 'admin')).resolves.toMatchObject({ id, role: 'admin' });
    await expect(users.updateRole(unknownId, 'admin')).resolves.toBeNull();
  });

  it('deletes a user', async () => {
    const { id } = await users.create(newUser);

    await expect(users.delete(id)).resolves.toBe(true);
    await expect(users.delete(id)).resolves.toBe(false);
  });
});
