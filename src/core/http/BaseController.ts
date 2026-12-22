import type { Request, Response } from 'express';
import type { User } from '../../modules/users/User';
import { UnauthorizedError } from '../errors/AppError';
import type { Page, Pagination } from '../pagination/Pagination';

export abstract class BaseController {
  protected ok(res: Response, data: unknown): void {
    res.status(200).json({ data });
  }

  protected created(res: Response, data: unknown): void {
    res.status(201).json({ data });
  }

  protected noContent(res: Response): void {
    res.status(204).end();
  }

  protected paginated<T>(res: Response, { items, total }: Page<T>, { page, limit }: Pagination): void {
    res.status(200).json({ data: items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  }

  protected currentUser(req: Request): User {
    if (!req.user) throw new UnauthorizedError();
    return req.user;
  }
}
