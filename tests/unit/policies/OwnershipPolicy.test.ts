import { Types } from 'mongoose';
import { ForbiddenError } from '../../../src/core/errors/AppError';
import { OwnershipPolicy } from '../../../src/core/policies/OwnershipPolicy';
import type { User, UserRole } from '../../../src/modules/users/User';

const user = (role: UserRole): User => ({
  id: new Types.ObjectId().toString(),
  username: role,
  email: `${role}@matrix.io`,
  role,
  createdAt: new Date(),
});

describe('OwnershipPolicy', () => {
  const policy = new OwnershipPolicy();
  const owner = user('user');

  it('allows the owner', () => {
    expect(() => {
      policy.assertCanModify(owner, owner.id);
    }).not.toThrow();
  });

  it('allows an admin', () => {
    expect(() => {
      policy.assertCanModify(user('admin'), owner.id);
    }).not.toThrow();
  });

  it('forbids anyone else', () => {
    expect(() => {
      policy.assertCanModify(user('user'), owner.id);
    }).toThrow(ForbiddenError);
  });
});
