import { type Connection, type Model, type QueryFilter, type SortOrder, Types } from 'mongoose';
import { MongoRepository } from '../../core/database/MongoRepository';
import type { Page, Pagination } from '../../core/pagination/Pagination';
import type { RatingStats, RatingStatsSource } from '../ratings/RatingService';
import type { NewReview, Review, ReviewSortField } from './Review';
import { type AuthoredReviewRecord, type ReviewRecord, reviewSchema } from './review.model';
import type { ReviewChanges, ReviewListQuery } from './review.schemas';
import type { ReviewRepository } from './ReviewRepository';

export class MongoReviewRepository extends MongoRepository implements ReviewRepository, RatingStatsSource {
  private static readonly duplicateMessages = { movie: 'You have already reviewed this movie' };

  private static readonly deletedAuthor = 'deleted user';

  private static readonly sorts: Readonly<Record<ReviewSortField, Record<string, SortOrder>>> = {
    newest: { createdAt: -1, _id: -1 },
    rating: { rating: -1, createdAt: -1, _id: -1 },
  };

  private readonly model: Model<ReviewRecord>;

  constructor(connection: Connection) {
    super();
    this.model = connection.model<ReviewRecord>('Review', reviewSchema);
  }

  async create({ movieId, authorId, rating, text }: NewReview): Promise<Review> {
    const { _id } = await this.guardDuplicates(
      this.model.create({ movie: movieId, user: authorId, rating, text }),
      MongoReviewRepository.duplicateMessages,
    );
    const created = await this.findById(_id.toString());
    if (!created) throw new Error('Created review was not found');
    return created;
  }

  async findById(id: string): Promise<Review | null> {
    const record = await this.model.findById(id).populate('author', 'username').lean<AuthoredReviewRecord>();
    return record && this.toReview(record);
  }

  listByMovie(movieId: string, { sort, ...pagination }: ReviewListQuery): Promise<Page<Review>> {
    return this.list({ movie: movieId }, pagination, MongoReviewRepository.sorts[sort]);
  }

  listByAuthor(authorId: string, pagination: Pagination): Promise<Page<Review>> {
    return this.list({ user: authorId }, pagination, MongoReviewRepository.sorts.newest);
  }

  async update(id: string, changes: ReviewChanges): Promise<Review | null> {
    const record = await this.model
      .findByIdAndUpdate(id, changes, { returnDocument: 'after', runValidators: true })
      .populate('author', 'username')
      .lean<AuthoredReviewRecord>();
    return record && this.toReview(record);
  }

  async delete(id: string): Promise<boolean> {
    const { deletedCount } = await this.model.deleteOne({ _id: id });
    return deletedCount === 1;
  }

  async deleteByMovie(movieId: string): Promise<void> {
    await this.model.deleteMany({ movie: movieId });
  }

  async deleteByAuthor(authorId: string): Promise<readonly string[]> {
    const movieIds = await this.model.distinct('movie', { user: authorId });
    await this.model.deleteMany({ user: authorId });
    return movieIds.map((id) => id.toString());
  }

  async ratingStats(movieId: string): Promise<RatingStats> {
    const [stats] = await this.model.aggregate<RatingStats>([
      { $match: { movie: new Types.ObjectId(movieId) } },
      { $group: { _id: null, total: { $sum: '$rating' }, count: { $sum: 1 } } },
      { $project: { _id: 0, total: 1, count: 1 } },
    ]);
    return stats ?? { total: 0, count: 0 };
  }

  private async list(
    filter: QueryFilter<ReviewRecord>,
    { page, limit }: Pagination,
    sort: Record<string, SortOrder>,
  ): Promise<Page<Review>> {
    const [records, total] = await Promise.all([
      this.model
        .find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('author', 'username')
        .lean<AuthoredReviewRecord[]>(),
      this.model.countDocuments(filter),
    ]);
    return { items: records.map((record) => this.toReview(record)), total };
  }

  private toReview(record: AuthoredReviewRecord): Review {
    return {
      id: record._id.toString(),
      movieId: record.movie.toString(),
      authorId: record.user.toString(),
      author: record.author?.username ?? MongoReviewRepository.deletedAuthor,
      rating: record.rating,
      text: record.text ?? null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
