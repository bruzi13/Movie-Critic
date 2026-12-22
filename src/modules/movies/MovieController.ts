import type { RequestHandler } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { IdParams } from '../../core/validation/idParams';
import type { MovieChanges, MovieInput, MovieSearch, TopMoviesQuery } from './movie.schemas';
import type { MovieService } from './MovieService';

export class MovieController extends BaseController {
  constructor(private readonly movies: MovieService) {
    super();
  }

  readonly search: RequestHandler = async (req, res) => {
    const query = req.query as unknown as MovieSearch;
    this.paginated(res, await this.movies.search(query), query);
  };

  readonly topRated: RequestHandler = async (req, res) => {
    this.ok(res, await this.movies.topRated(req.query as unknown as TopMoviesQuery));
  };

  readonly getById: RequestHandler<IdParams> = async (req, res) => {
    this.ok(res, await this.movies.getById(req.params.id));
  };

  readonly create: RequestHandler<Record<string, never>, unknown, MovieInput> = async (req, res) => {
    this.created(res, await this.movies.create(this.currentUser(req), req.body));
  };

  readonly update: RequestHandler<IdParams, unknown, MovieChanges> = async (req, res) => {
    this.ok(res, await this.movies.update(req.params.id, req.body));
  };

  readonly delete: RequestHandler<IdParams> = async (req, res) => {
    await this.movies.delete(req.params.id);
    this.noContent(res);
  };
}
