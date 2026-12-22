import type { User } from '../../modules/users/User';
import { ForbiddenError } from '../errors/AppError';

export class OwnershipPolicy {
  assertCanModify(actor: User, ownerId: string): void {
    if (actor.role !== 'admin' && actor.id !== ownerId) throw new ForbiddenError();
  }
}
