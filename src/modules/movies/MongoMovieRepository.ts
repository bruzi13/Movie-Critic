import type { Connection, Model, QueryFilter } from 'mongoose';
import { caseInsensitive } from '../../core/database/collations';
import { MongoRepository } from '../../core/database/MongoRepository';
import type { Page } from '../../core/pagination/Pagination';
import { defaultSortOrder, type Movie, type MovieRating, type MovieSortField, type NewMovie } from './Movie';
import { type CreditedMovieRecord, type MovieRecord, movieSchema } from './movie.model';
import type { MovieChanges, MovieSearch, TopMoviesQuery } from './movie.schemas';
import type { MovieRepository } from './MovieRepository';

export class MongoMovieRepository extends MongoRepository implements MovieRepository {
  private static readonly duplicateMessages = {
    title: 'A movie with this title and release year already exists',
  };

  private static readonly sortPaths: Readonly<Record<MovieSortField, string>> = {
    rating: 'averageRating',
    year: 'releaseYear',
    title: 'title',
    newest: 'createdAt',
  };

  private static readonly searchablePaths = ['title', 'director', 'cast', 'description'] as const;

  private readonly model: Model<MovieRecord>;

  constructor(connection: Connection) {
    super();
    this.model = connection.model<MovieRecord>('Movie', movieSchema);
  }

  async create({ creatorId, ...movie }: NewMovie): Promise<Movie> {
    const { _id } = await this.guardDuplicates(
      this.model.create({ ...movie, createdBy: creatorId }),
      MongoMovieRepository.duplicateMessages,
    );
    const created = await this.findById(_id.toString());
    if (!created) throw new Error('Created movie was not found');
    return created;
  }

  async findById(id: string): Promise<Movie | null> {
    const record = await this.model
      .findById(id)
      .populate('createdBy', 'username')
      .lean<CreditedMovieRecord>();
    return record && this.toMovie(record);
  }

  async exists(id: string): Promise<boolean> {
    return (await this.model.exists({ _id: id })) !== null;
  }

  async updateRating(id: string, rating: MovieRating): Promise<void> {
    await this.model.updateOne({ _id: id }, rating);
  }

  async clearCreator(userId: string): Promise<void> {
    await this.model.updateMany({ createdBy: userId }, { createdBy: null });
  }

  async search(query: MovieSearch): Promise<Page<Movie>> {
    const { page, limit, sort, order = defaultSortOrder[sort] } = query;
    const filter = this.filterOf(query);
    const [records, total] = await Promise.all([
      this.model
        .find(filter)
        .collation(caseInsensitive)
        .sort({ [MongoMovieRepository.sortPaths[sort]]: order, _id: order })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('createdBy', 'username')
        .lean<CreditedMovieRecord[]>(),
      this.model.countDocuments(filter),
    ]);
    return { items: records.map((record) => this.toMovie(record)), total };
  }

  async topRated({ limit, minReviews }: TopMoviesQuery): Promise<readonly Movie[]> {
    const records = await this.model
      .find({ reviewCount: { $gte: minReviews } })
      .sort({ averageRating: -1, reviewCount: -1, _id: -1 })
      .limit(limit)
      .populate('createdBy', 'username')
      .lean<CreditedMovieRecord[]>();
    return records.map((record) => this.toMovie(record));
  }

  async update(id: string, changes: MovieChanges): Promise<Movie | null> {
    const record = await this.guardDuplicates(
      this.model
        .findByIdAndUpdate(id, changes, { returnDocument: 'after', runValidators: true })
        .populate('createdBy', 'username')
        .lean<CreditedMovieRecord>(),
      MongoMovieRepository.duplicateMessages,
    );
    return record && this.toMovie(record);
  }

  async delete(id: string): Promise<boolean> {
    const { deletedCount } = await this.model.deleteOne({ _id: id });
    return deletedCount === 1;
  }

  private filterOf({ search, genre, year, director, minRating }: MovieSearch): QueryFilter<MovieRecord> {
    return {
      ...(search && {
        $or: MongoMovieRepository.searchablePaths.map((path) => ({ [path]: this.containing(search) })),
      }),
      ...(genre && { genres: genre }),
      ...(year && { releaseYear: year }),
      ...(director && { director: this.containing(director) }),
      ...(minRating && { averageRating: { $gte: minRating } }),
    };
  }

  private containing(text: string): RegExp {
    return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  private toMovie(record: CreditedMovieRecord): Movie {
    return {
      id: record._id.toString(),
      title: record.title,
      releaseYear: record.releaseYear,
      genres: record.genres,
      director: record.director,
      cast: record.cast,
      description: record.description,
      createdBy: record.createdBy?.username ?? null,
      averageRating: record.averageRating ?? null,
      reviewCount: record.reviewCount,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
