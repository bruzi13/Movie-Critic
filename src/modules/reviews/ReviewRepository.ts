import type { Page, Pagination } from '../../core/pagination/Pagination';
import type { NewReview, Review } from './Review';
import type { ReviewChanges, ReviewListQuery } from './review.schemas';

export interface ReviewRepository {
  create(review: NewReview): Promise<Review>;
  findById(id: string): Promise<Review | null>;
  listByMovie(movieId: string, query: ReviewListQuery): Promise<Page<Review>>;
  listByAuthor(authorId: string, pagination: Pagination): Promise<Page<Review>>;
  update(id: string, changes: ReviewChanges): Promise<Review | null>;
  delete(id: string): Promise<boolean>;
}
