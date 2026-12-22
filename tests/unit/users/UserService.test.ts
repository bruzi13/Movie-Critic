import { Types } from 'mongoose';
import { ForbiddenError, NotFoundError } from '../../../src/core/errors/AppError';
import type { User } from '../../../src/modules/users/User';
import { UserService } from '../../../src/modules/users/UserService';
import { InMemoryUserRepository } from '../../support/fakes/InMemoryUserRepository';

const unknownId = new Types.ObjectId().toString();

describe('UserService', () => {
  let users: InMemoryUserRepository;
  let service: UserService;
  let admin: User;
  let neo: User;
  let trinity: User;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    service = new UserService(users);
    admin = await users.seed('morpheus', 'admin');
    neo = await users.seed('neo');
    trinity = await users.seed('trinity');
  });

  describe('getById', () => {
    it('lets a user read their own profile', async () => {
      await expect(service.getById(neo, neo.id)).resolves.toEqual(neo);
    });

    it('lets an admin read any profile', async () => {
      await expect(service.getById(admin, neo.id)).resolves.toEqual(neo);
    });

    it("forbids a user from reading another user's profile", async () => {
      await expect(service.getById(neo, trinity.id)).rejects.toThrow(ForbiddenError);
    });

    it('fails for an unknown user', async () => {
      await expect(service.getById(admin, unknownId)).rejects.toThrow(new NotFoundError('User'));
    });
  });

  it('lists users page by page', async () => {
    await expect(service.list({ page: 1, limit: 2 })).resolves.toEqual({ items: [trinity, neo], total: 3 });
  });

  describe('changeRole', () => {
    it("changes another user's role", async () => {
      await expect(service.changeRole(admin, neo.id, 'admin')).resolves.toMatchObject({ role: 'admin' });
    });

    it('forbids an admin from changing their own role', async () => {
      await expect(service.changeRole(admin, admin.id, 'user')).rejects.toThrow(
        new ForbiddenError('Admins cannot change their own role'),
      );
    });

    it('fails for an unknown user', async () => {
      await expect(service.changeRole(admin, unknownId, 'admin')).rejects.toThrow(NotFoundError);
    });
  });

  describe('delete', () => {
    it('deletes another user', async () => {
      await service.delete(admin, neo.id);

      await expect(users.findById(neo.id)).resolves.toBeNull();
    });

    it('forbids an admin from deleting themselves', async () => {
      await expect(service.delete(admin, admin.id)).rejects.toThrow(
        new ForbiddenError('Admins cannot delete themselves'),
      );
    });

    it('fails for an unknown user', async () => {
      await expect(service.delete(admin, unknownId)).rejects.toThrow(NotFoundError);
    });
  });
});
