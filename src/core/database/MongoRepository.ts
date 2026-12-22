import { mongo } from 'mongoose';
import { ConflictError } from '../errors/AppError';

export abstract class MongoRepository {
  protected async guardDuplicates<T>(
    operation: Promise<T>,
    messages: Readonly<Record<string, string>>,
  ): Promise<T> {
    try {
      return await operation;
    } catch (error) {
      if (!(error instanceof mongo.MongoServerError) || error.code !== 11000) throw error;
      const [field = ''] = Object.keys((error.keyPattern ?? {}) as object);
      throw new ConflictError(messages[field] ?? 'Resource already exists');
    }
  }
}
