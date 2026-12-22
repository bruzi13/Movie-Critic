import { type InferSchemaType, Schema, type Types } from 'mongoose';
import { caseInsensitive } from '../../core/database/collations';
import { firstFilmYear, genres } from './Movie';

export const movieSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    releaseYear: { type: Number, required: true, min: firstFilmYear },
    genres: {
      type: [{ type: String, enum: genres }],
      validate: {
        validator: (values: readonly string[]) => values.length > 0,
        message: 'Genres are required',
      },
    },
    director: { type: String, required: true, trim: true, maxlength: 100 },
    cast: { type: [String], default: [] },
    description: { type: String, default: '', maxlength: 2000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    averageRating: { type: Number, default: null, min: 1, max: 10 },
    reviewCount: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true },
);

movieSchema.index({ title: 1, releaseYear: 1 }, { unique: true, collation: caseInsensitive });
movieSchema.index({ genres: 1 });
movieSchema.index({ releaseYear: -1 });
movieSchema.index({ averageRating: -1 });

export type MovieRecord = InferSchemaType<typeof movieSchema> & { _id: Types.ObjectId };

export type CreditedMovieRecord = Omit<MovieRecord, 'createdBy'> & {
  createdBy: { username: string } | null;
};
