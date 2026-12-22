import type { Page, Pagination } from '../../core/pagination/Pagination';
import type { NewUser, User, UserCredentials, UserRole } from './User';

export interface UserReader {
  findById(id: string): Promise<User | null>;
}

export interface UserRepository extends UserReader {
  create(user: NewUser): Promise<User>;
  findCredentialsByEmail(email: string): Promise<UserCredentials | null>;
  list(pagination: Pagination): Promise<Page<User>>;
  updateRole(id: string, role: UserRole): Promise<User | null>;
  delete(id: string): Promise<boolean>;
}
