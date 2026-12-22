import type { RequestHandler, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { Page, Pagination } from '../../core/pagination/Pagination';
import type { IdParams } from '../../core/validation/idParams';
import type { Review } from './Review';
import type {
  MovieIdParams,
  ReviewChanges,
  ReviewInput,
  ReviewListQuery,
  UserIdParams,
} from './review.schemas';
import type { ReviewService } from './ReviewService';

export class ReviewController extends BaseController {
  constructor(private readonly reviews: ReviewService) {
    super();
  }

  readonly listByMovie: RequestHandler<MovieIdParams> = async (req, res) => {
    const query = req.query as unknown as ReviewListQuery;
    this.page(res, await this.reviews.listByMovie(req.params.movieId, query), query);
  };

  readonly listByAuthor: RequestHandler<UserIdParams> = async (req, res) => {
    const pagination = req.query as unknown as Pagination;
    this.page(res, await this.reviews.listByAuthor(req.params.userId, pagination), pagination);
  };

  readonly getById: RequestHandler<IdParams> = async (req, res) => {
    this.ok(res, ReviewController.present(await this.reviews.getById(req.params.id)));
  };

  readonly create: RequestHandler<MovieIdParams, unknown, ReviewInput> = async (req, res) => {
    const review = await this.reviews.create(this.currentUser(req), req.params.movieId, req.body);
    this.created(res, ReviewController.present(review));
  };

  readonly update: RequestHandler<IdParams, unknown, ReviewChanges> = async (req, res) => {
    const review = await this.reviews.update(this.currentUser(req), req.params.id, req.body);
    this.ok(res, ReviewController.present(review));
  };

  readonly delete: RequestHandler<IdParams> = async (req, res) => {
    await this.reviews.delete(this.currentUser(req), req.params.id);
    this.noContent(res);
  };

  private page(res: Response, { items, total }: Page<Review>, pagination: Pagination): void {
    this.paginated(
      res,
      { items: items.map((review) => ReviewController.present(review)), total },
      pagination,
    );
  }

  private static present({ id, movieId, author, rating, text, createdAt, updatedAt }: Review) {
    return { id, movieId, author, rating, text, createdAt, updatedAt };
  }
}
