import type { MovieRatingWriter } from '../movies/MovieRepository';

export interface RatingStats {
  readonly total: number;
  readonly count: number;
}

export interface RatingStatsSource {
  ratingStats(movieId: string): Promise<RatingStats>;
}

export interface RatingCalculator {
  recalculate(movieId: string): Promise<void>;
}

export class RatingService implements RatingCalculator {
  constructor(
    private readonly stats: RatingStatsSource,
    private readonly movies: MovieRatingWriter,
  ) {}

  async recalculate(movieId: string): Promise<void> {
    const { total, count } = await this.stats.ratingStats(movieId);
    await this.movies.updateRating(movieId, {
      averageRating: count === 0 ? null : Math.round((total * 10) / count) / 10,
      reviewCount: count,
    });
  }
}
