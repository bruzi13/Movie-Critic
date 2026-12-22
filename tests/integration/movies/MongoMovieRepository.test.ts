import { Types } from 'mongoose';
import { MongoDatabase } from '../../../src/core/database/MongoDatabase';
import { ConflictError } from '../../../src/core/errors/AppError';
import type { Movie, NewMovie } from '../../../src/modules/movies/Movie';
import { movieSearchSchema } from '../../../src/modules/movies/movie.schemas';
import { MongoMovieRepository } from '../../../src/modules/movies/MongoMovieRepository';
import { MongoUserRepository } from '../../../src/modules/users/MongoUserRepository';
import { InMemoryMongo } from '../../support/InMemoryMongo';

const unknownId = new Types.ObjectId().toString();

let creatorId: string;

const movie = (overrides: Partial<NewMovie> = {}): NewMovie => ({
  title: 'The Matrix',
  releaseYear: 1999,
  genres: ['SciFi', 'Action'],
  director: 'Lana Wachowski',
  cast: ['Keanu Reeves', 'Carrie-Anne Moss'],
  description: 'A hacker learns the truth about reality.',
  creatorId,
  ...overrides,
});

describe('MongoMovieRepository', () => {
  const mongo = new InMemoryMongo();
  let database: MongoDatabase;
  let movies: MongoMovieRepository;
  let users: MongoUserRepository;

  beforeAll(async () => {
    await mongo.start();
    database = new MongoDatabase(mongo.uri);
    movies = new MongoMovieRepository(database.connection);
    users = new MongoUserRepository(database.connection);
    await database.connect();
  });

  afterAll(async () => {
    await database.disconnect();
    await mongo.stop();
  });

  beforeEach(async () => {
    await mongo.clear(database.connection);
    creatorId = await addUser('morpheus');
  });

  const addUser = async (username: string) =>
    (await users.create({ username, email: `${username}@matrix.io`, passwordHash: 'hash' })).id;

  const rate = (id: string, averageRating: number) =>
    database.connection
      .collection('movies')
      .updateOne({ _id: new Types.ObjectId(id) }, { $set: { averageRating, reviewCount: 1 } });

  const search = async (query: Record<string, unknown> = {}) => {
    const { items, total } = await movies.search(movieSearchSchema.parse(query));
    return { titles: items.map(({ title }) => title), total };
  };

  it('creates a movie with no rating and no reviews', async () => {
    const { title, releaseYear, genres, director, cast, description } = movie();

    await expect(movies.create(movie())).resolves.toEqual({
      title,
      releaseYear,
      genres,
      director,
      cast,
      description,
      createdBy: 'morpheus',
      id: expect.any(String),
      averageRating: null,
      reviewCount: 0,
      createdAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
  });

  it('rejects the same title and release year regardless of case', async () => {
    await movies.create(movie());

    await expect(movies.create(movie({ title: 'the matrix' }))).rejects.toThrow(
      new ConflictError('A movie with this title and release year already exists'),
    );
  });

  it('allows the same title in a different year', async () => {
    await movies.create(movie());

    await expect(movies.create(movie({ releaseYear: 2021 }))).resolves.toMatchObject({ releaseYear: 2021 });
  });

  it('finds a movie by id', async () => {
    const created = await movies.create(movie());

    await expect(movies.findById(created.id)).resolves.toEqual(created);
    await expect(movies.findById(unknownId)).resolves.toBeNull();
  });

  describe('update', () => {
    let matrix: Movie;

    beforeEach(async () => {
      matrix = await movies.create(movie());
    });

    it('changes only the given fields', async () => {
      const updated = await movies.update(matrix.id, { director: 'The Wachowskis' });

      expect(updated).toEqual({ ...matrix, director: 'The Wachowskis', updatedAt: expect.any(Date) });
    });

    it('rejects a change that duplicates another movie', async () => {
      const reloaded = await movies.create(movie({ title: 'The Matrix Reloaded', releaseYear: 2003 }));

      await expect(movies.update(reloaded.id, { title: 'The Matrix', releaseYear: 1999 })).rejects.toThrow(
        ConflictError,
      );
    });

    it('returns null for an unknown movie', async () => {
      await expect(movies.update(unknownId, { title: 'Ghost' })).resolves.toBeNull();
    });
  });

  it('tells whether a movie exists', async () => {
    const created = await movies.create(movie());

    await expect(movies.exists(created.id)).resolves.toBe(true);
    await expect(movies.exists(unknownId)).resolves.toBe(false);
  });

  it('stores the rating computed from reviews', async () => {
    const created = await movies.create(movie());

    await movies.updateRating(created.id, { averageRating: 7.7, reviewCount: 3 });

    await expect(movies.findById(created.id)).resolves.toMatchObject({ averageRating: 7.7, reviewCount: 3 });
  });

  it('clears the creator only from their own movies', async () => {
    const matrix = await movies.create(movie());
    const inception = await movies.create(movie({ title: 'Inception', creatorId: await addUser('trinity') }));

    await movies.clearCreator(creatorId);

    await expect(movies.findById(matrix.id)).resolves.toMatchObject({ createdBy: null });
    await expect(movies.findById(inception.id)).resolves.toMatchObject({ createdBy: 'trinity' });
  });

  it('deletes a movie once', async () => {
    const created = await movies.create(movie());

    await expect(movies.delete(created.id)).resolves.toBe(true);
    await expect(movies.delete(created.id)).resolves.toBe(false);
  });

  it('ranks movies by average, then by review count, ignoring those with too few reviews', async () => {
    const rated = async (title: string, averageRating: number, reviewCount: number) =>
      movies.updateRating((await movies.create(movie({ title }))).id, { averageRating, reviewCount });
    await movies.create(movie({ title: 'Unrated' }));
    await rated('Few reviews', 10, 2);
    await rated('Popular', 8.5, 9);
    await rated('Less popular', 8.5, 3);
    await rated('Best', 9.1, 3);

    const titles = async (limit: number) =>
      (await movies.topRated({ limit, minReviews: 3 })).map(({ title }) => title);

    await expect(titles(10)).resolves.toEqual(['Best', 'Popular', 'Less popular']);
    await expect(titles(2)).resolves.toEqual(['Best', 'Popular']);
  });

  describe('search', () => {
    beforeEach(async () => {
      const matrix = await movies.create(movie());
      const inception = await movies.create(
        movie({
          title: 'Inception',
          releaseYear: 2010,
          genres: ['SciFi', 'Thriller'],
          director: 'Christopher Nolan',
          cast: ['Leonardo DiCaprio'],
          description: 'A thief steals secrets through dreams (and plants one).',
        }),
      );
      await movies.create(
        movie({
          title: 'amélie',
          releaseYear: 2001,
          genres: ['Comedy', 'Romance'],
          director: 'Jean-Pierre Jeunet',
          cast: ['Audrey Tautou'],
          description: 'A shy waitress changes lives in Paris.',
        }),
      );
      await rate(matrix.id, 8.7);
      await rate(inception.id, 9.1);
    });

    it('returns the newest movies first by default', async () => {
      await expect(search()).resolves.toEqual({ titles: ['amélie', 'Inception', 'The Matrix'], total: 3 });
    });

    it.each([
      ['title', 'MATR', ['The Matrix']],
      ['director', 'nolan', ['Inception']],
      ['cast', 'tautou', ['amélie']],
      ['description', 'waitress', ['amélie']],
    ])('finds partial, case-insensitive matches in the %s', async (_field, text, titles) => {
      await expect(search({ search: text })).resolves.toEqual({ titles, total: titles.length });
    });

    it('treats search text literally', async () => {
      await expect(search({ search: '(and' })).resolves.toEqual({ titles: ['Inception'], total: 1 });
      await expect(search({ search: '.*' })).resolves.toEqual({ titles: [], total: 0 });
    });

    it.each([
      [{ genre: 'SciFi' }, ['Inception', 'The Matrix']],
      [{ year: '2001' }, ['amélie']],
      [{ director: 'wachowski' }, ['The Matrix']],
      [{ minRating: '9' }, ['Inception']],
      [{ genre: 'SciFi', search: 'dream' }, ['Inception']],
    ])('filters by %j', async (query, titles) => {
      await expect(search(query)).resolves.toEqual({ titles, total: titles.length });
    });

    it.each([
      [{ sort: 'rating' }, ['Inception', 'The Matrix', 'amélie']],
      [{ sort: 'year' }, ['Inception', 'amélie', 'The Matrix']],
      [{ sort: 'year', order: 'asc' }, ['The Matrix', 'amélie', 'Inception']],
      [{ sort: 'title' }, ['amélie', 'Inception', 'The Matrix']],
      [{ sort: 'newest', order: 'asc' }, ['The Matrix', 'Inception', 'amélie']],
    ])('sorts by %j', async (query, titles) => {
      await expect(search(query)).resolves.toEqual({ titles, total: 3 });
    });

    it('paginates with the total of all matches', async () => {
      await expect(search({ sort: 'title', page: '2', limit: '2' })).resolves.toEqual({
        titles: ['The Matrix'],
        total: 3,
      });
    });
  });
});
