import { Schema } from 'mongoose';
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

  describe('run', () => {
    const database = new MongoDatabase('');
    const notes = database.connection.model('Note', new Schema({ text: String }));

    beforeAll(async () => {
      await database.connection.openUri(mongo.uri);
      await notes.createCollection();
    });
    afterAll(() => database.disconnect());
    beforeEach(() => mongo.clear(database.connection));

    it('commits all the work together', async () => {
      const result = await database.run(async () => {
        await notes.create({ text: 'first' });
        await notes.updateOne({ text: 'first' }, { text: 'second' });
        return notes.countDocuments();
      });

      expect(result).toBe(1);
      await expect(notes.find().distinct('text')).resolves.toEqual(['second']);
    });

    it('rolls back all the work when any step fails', async () => {
      const failure = database.run(async () => {
        await notes.create({ text: 'first' });
        await notes.deleteMany({});
        await notes.create({ text: 'second' });
        throw new Error('step failed');
      });

      await expect(failure).rejects.toThrow('step failed');
      await expect(notes.countDocuments()).resolves.toBe(0);
    });
  });
});
