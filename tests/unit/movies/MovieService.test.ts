import { Types } from 'mongoose';
import { NotFoundError } from '../../../src/core/errors/AppError';
import type { Movie } from '../../../src/modules/movies/Movie';
import { createMovieSchema, movieSearchSchema } from '../../../src/modules/movies/movie.schemas';
import { MovieService } from '../../../src/modules/movies/MovieService';
import type { User } from '../../../src/modules/users/User';
import { InMemoryMovieRepository } from '../../support/fakes/InMemoryMovieRepository';

const unknownId = new Types.ObjectId().toString();
const admin: User = {
  id: new Types.ObjectId().toString(),
  username: 'morpheus',
  email: 'morpheus@matrix.io',
  role: 'admin',
  createdAt: new Date(),
};
const input = createMovieSchema.parse({
  title: 'The Matrix',
  releaseYear: 1999,
  genres: ['SciFi'],
  director: 'Lana Wachowski',
});

describe('MovieService', () => {
  let movies: InMemoryMovieRepository;
  let service: MovieService;

  beforeEach(() => {
    movies = new InMemoryMovieRepository();
    service = new MovieService(movies);
  });

  it('records the admin who created a movie', async () => {
    const created = await service.create(admin, input);

    expect(created).toMatchObject({ ...input, createdBy: admin.id, averageRating: null, reviewCount: 0 });
  });

  it('passes the search query to the repository', async () => {
    const query = movieSearchSchema.parse({ search: 'matrix', sort: 'rating' });

    await service.search(query);

    expect(movies.search).toHaveBeenCalledWith(query);
  });

  describe('with an existing movie', () => {
    let matrix: Movie;

    beforeEach(async () => {
      matrix = await service.create(admin, input);
    });

    it('gets a movie by id', async () => {
      await expect(service.getById(matrix.id)).resolves.toEqual(matrix);
    });

    it('updates a movie', async () => {
      await expect(service.update(matrix.id, { releaseYear: 2000 })).resolves.toMatchObject({
        id: matrix.id,
        releaseYear: 2000,
      });
    });

    it('deletes a movie', async () => {
      await service.delete(matrix.id);

      await expect(service.getById(matrix.id)).rejects.toThrow(NotFoundError);
    });
  });

  it.each([
    ['getById', (target: MovieService) => target.getById(unknownId)],
    ['update', (target: MovieService) => target.update(unknownId, { title: 'Ghost' })],
    ['delete', (target: MovieService) => target.delete(unknownId)],
  ])('fails %s for an unknown movie', async (_name, action) => {
    await expect(action(service)).rejects.toThrow(new NotFoundError('Movie'));
  });
});
