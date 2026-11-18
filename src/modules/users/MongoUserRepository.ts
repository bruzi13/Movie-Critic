import type { Connection, Model } from 'mongoose';
import { MongoRepository } from '../../core/database/MongoRepository';
import type { Page, Pagination } from '../../core/pagination/Pagination';
import type { NewUser, User, UserCredentials, UserRole } from './User';
import { type UserRecord, userSchema } from './user.model';
import type { UserRepository } from './UserRepository';

export class MongoUserRepository extends MongoRepository implements UserRepository {
  private static readonly duplicateMessages = {
    username: 'Username is already taken',
    email: 'Email is already registered',
  };

  private readonly model: Model<UserRecord>;

  constructor(connection: Connection) {
    super();
    this.model = connection.model<UserRecord>('User', userSchema);
  }

  async create(user: NewUser): Promise<User> {
    const created = await this.guardDuplicates(
      this.model.create(user),
      MongoUserRepository.duplicateMessages,
    );
    return this.toUser(created.toObject());
  }

  async findById(id: string): Promise<User | null> {
    const record = await this.model.findById(id).lean<UserRecord>();
    return record && this.toUser(record);
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    const record = await this.model.findOne({ email }).select('+passwordHash').lean<UserRecord>();
    return record && { user: this.toUser(record), passwordHash: record.passwordHash };
  }

  async list({ page, limit }: Pagination): Promise<Page<User>> {
    const [records, total] = await Promise.all([
      this.model
        .find()
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<UserRecord[]>(),
      this.model.countDocuments(),
    ]);
    return { items: records.map((record) => this.toUser(record)), total };
  }

  async updateRole(id: string, role: UserRole): Promise<User | null> {
    const record = await this.model
      .findByIdAndUpdate(id, { role }, { returnDocument: 'after', runValidators: true })
      .lean<UserRecord>();
    return record && this.toUser(record);
  }

  async delete(id: string): Promise<boolean> {
    const { deletedCount } = await this.model.deleteOne({ _id: id });
    return deletedCount === 1;
  }

  private toUser({ _id, username, email, role, createdAt }: UserRecord): User {
    return { id: _id.toString(), username, email, role, createdAt };
  }
}
