import { RatingService } from '../../../src/modules/ratings/RatingService';
import { InMemoryMovieRepository } from '../../support/fakes/InMemoryMovieRepository';
import { InMemoryUserRepository } from '../../support/fakes/InMemoryUserRepository';

describe('RatingService', () => {
  let movies: InMemoryMovieRepository;
  let movieId: string;

  beforeEach(async () => {
    const users = new InMemoryUserRepository();
    const { id: creatorId } = await users.seed('morpheus', 'admin');
    movies = new InMemoryMovieRepository(users);
    ({ id: movieId } = await movies.create({
      title: 'The Matrix',
      releaseYear: 1999,
      genres: ['SciFi'],
      director: 'Lana Wachowski',
      cast: [],
      description: '',
      creatorId,
    }));
  });

  const recalculateWith = async (ratings: readonly number[]) => {
    const total = ratings.reduce((sum, rating) => sum + rating, 0);
    const service = new RatingService(
      { ratingStats: () => Promise.resolve({ total, count: ratings.length }) },
      movies,
    );
    await service.recalculate(movieId);
    return movies.findById(movieId);
  };

  it.each([
    [[7, 8, 8], 7.7],
    [[10], 10],
    [[1, 2], 1.5],
    [[...Array<number>(17).fill(7), 8, 8, 8], 7.2],
  ])('stores the average of %j rounded to one decimal', async (ratings, averageRating) => {
    await expect(recalculateWith(ratings)).resolves.toMatchObject({
      averageRating,
      reviewCount: ratings.length,
    });
  });

  it('stores no average when there are no reviews', async () => {
    await expect(recalculateWith([])).resolves.toMatchObject({ averageRating: null, reviewCount: 0 });
  });
});
