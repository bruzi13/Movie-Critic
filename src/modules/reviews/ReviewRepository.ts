import type { Page, Pagination } from '../../core/pagination/Pagination';
import type { NewReview, Review } from './Review';
import type { ReviewChanges, ReviewListQuery } from './review.schemas';

export interface MovieReviewRemover {
  deleteByMovie(movieId: string): Promise<void>;
}

export interface AuthorReviewRemover {
  deleteByAuthor(authorId: string): Promise<readonly string[]>;
}

export interface ReviewRepository extends MovieReviewRemover, AuthorReviewRemover {
  create(review: NewReview): Promise<Review>;
  findById(id: string): Promise<Review | null>;
  listByMovie(movieId: string, query: ReviewListQuery): Promise<Page<Review>>;
  listByAuthor(authorId: string, pagination: Pagination): Promise<Page<Review>>;
  update(id: string, changes: ReviewChanges): Promise<Review | null>;
  delete(id: string): Promise<boolean>;
}
