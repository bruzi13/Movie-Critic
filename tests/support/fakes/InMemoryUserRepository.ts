import { Types } from 'mongoose';
import { ConflictError } from '../../../src/core/errors/AppError';
import type { Page, Pagination } from '../../../src/core/pagination/Pagination';
import type { NewUser, User, UserCredentials, UserRole } from '../../../src/modules/users/User';
import type { UserRepository } from '../../../src/modules/users/UserRepository';

export class InMemoryUserRepository implements UserRepository {
  private readonly records = new Map<string, UserCredentials>();

  create({ username, email, passwordHash }: NewUser): Promise<User> {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = [...this.records.values()].map(({ user }) => user);
    if (existing.some((user) => user.email === normalizedEmail)) {
      return Promise.reject(new ConflictError('Email is already registered'));
    }
    if (existing.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
      return Promise.reject(new ConflictError('Username is already taken'));
    }
    const user: User = {
      id: new Types.ObjectId().toString(),
      username,
      email: normalizedEmail,
      role: 'user',
      createdAt: new Date(),
    };
    this.records.set(user.id, { user, passwordHash });
    return Promise.resolve(user);
  }

  async seed(username: string, role: UserRole = 'user'): Promise<User> {
    const { id } = await this.create({
      username,
      email: `${username}@matrix.io`,
      passwordHash: `hash:${username}`,
    });
    return (await this.updateRole(id, role)) ?? Promise.reject(new Error('Seeded user disappeared'));
  }

  findById(id: string): Promise<User | null> {
    return Promise.resolve(this.records.get(id)?.user ?? null);
  }

  findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    const normalizedEmail = email.trim().toLowerCase();
    return Promise.resolve(
      [...this.records.values()].find(({ user }) => user.email === normalizedEmail) ?? null,
    );
  }

  list({ page, limit }: Pagination): Promise<Page<User>> {
    const users = [...this.records.values()].map(({ user }) => user).reverse();
    return Promise.resolve({ items: users.slice((page - 1) * limit, page * limit), total: users.length });
  }

  updateRole(id: string, role: UserRole): Promise<User | null> {
    const record = this.records.get(id);
    if (!record) return Promise.resolve(null);
    const user = { ...record.user, role };
    this.records.set(id, { ...record, user });
    return Promise.resolve(user);
  }

  delete(id: string): Promise<boolean> {
    return Promise.resolve(this.records.delete(id));
  }
}
