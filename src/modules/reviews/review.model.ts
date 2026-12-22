import { type InferSchemaType, Schema, type Types } from 'mongoose';

export const reviewSchema = new Schema(
  {
    movie: { type: Schema.Types.ObjectId, ref: 'Movie', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 10, validate: Number.isInteger },
    text: { type: String, default: null, maxlength: 2000 },
  },
  { timestamps: true },
);

reviewSchema.virtual('author', { ref: 'User', localField: 'user', foreignField: '_id', justOne: true });

reviewSchema.index({ movie: 1, user: 1 }, { unique: true });
reviewSchema.index({ movie: 1, createdAt: -1 });
reviewSchema.index({ movie: 1, rating: -1 });
reviewSchema.index({ user: 1, createdAt: -1 });

export type ReviewRecord = InferSchemaType<typeof reviewSchema> & { _id: Types.ObjectId };

export type AuthoredReviewRecord = ReviewRecord & { author: { username: string } | null };
