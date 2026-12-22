import { type InferSchemaType, Schema, type Types } from 'mongoose';
import { caseInsensitive } from '../../core/database/collations';
import { userRoles } from './User';

export const userSchema = new Schema(
  {
    username: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: userRoles, required: true, default: 'user' },
  },
  { timestamps: true },
);

userSchema.index({ username: 1 }, { unique: true, collation: caseInsensitive });
userSchema.index({ email: 1 }, { unique: true });

export type UserRecord = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
