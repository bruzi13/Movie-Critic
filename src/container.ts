import { App } from './app';
import type { Config } from './config/Config';
import { MongoDatabase } from './core/database/MongoDatabase';
import { DocsModule } from './core/docs/DocsModule';
import { OpenApiDocument } from './core/docs/OpenApiDocument';
import { HttpServer } from './core/http/HttpServer';
import type { Logger } from './core/logging/Logger';
import { Authenticator } from './core/middlewares/Authenticator';
import { ErrorHandler } from './core/middlewares/ErrorHandler';
import { OwnershipPolicy } from './core/policies/OwnershipPolicy';
import { BcryptPasswordHasher } from './core/security/PasswordHasher';
import { JwtTokenService } from './core/security/TokenService';
import { AuthController } from './modules/auth/AuthController';
import { AuthModule } from './modules/auth/AuthModule';
import { AuthService } from './modules/auth/AuthService';
import { HealthModule } from './modules/health/HealthModule';
import { MongoMovieRepository } from './modules/movies/MongoMovieRepository';
import { MovieController } from './modules/movies/MovieController';
import { MovieService } from './modules/movies/MovieService';
import { MoviesModule } from './modules/movies/MoviesModule';
import { RatingService } from './modules/ratings/RatingService';
import { MongoReviewRepository } from './modules/reviews/MongoReviewRepository';
import { ReviewController } from './modules/reviews/ReviewController';
import { ReviewService } from './modules/reviews/ReviewService';
import { ReviewsModule } from './modules/reviews/ReviewsModule';
import { MongoUserRepository } from './modules/users/MongoUserRepository';
import { UserController } from './modules/users/UserController';
import { UserService } from './modules/users/UserService';
import { UsersModule } from './modules/users/UsersModule';
import { Seeder } from './scripts/Seeder';

export class Container {
  readonly database: MongoDatabase;
  readonly app: App;
  readonly server: HttpServer;
  readonly seeder: Seeder;

  constructor(config: Config, logger: Logger = console) {
    this.database = new MongoDatabase(config.get('MONGO_URI'));
    const users = new MongoUserRepository(this.database.connection);
    const movies = new MongoMovieRepository(this.database.connection);
    const reviews = new MongoReviewRepository(this.database.connection);
    const ratings = new RatingService(reviews, movies);
    const tokens = new JwtTokenService(config.get('JWT_SECRET'), config.get('JWT_TTL_SECONDS'));
    const hasher = new BcryptPasswordHasher(config.get('BCRYPT_ROUNDS'));
    const authenticator = new Authenticator(tokens, users);
    const movieService = new MovieService(movies, reviews, this.database);
    const reviewService = new ReviewService(
      reviews,
      movies,
      users,
      ratings,
      new OwnershipPolicy(),
      this.database,
    );

    const modules = [
      new HealthModule(this.database),
      new AuthModule(
        new AuthController(new AuthService(users, hasher, tokens)),
        authenticator,
        config.get('AUTH_RATE_LIMIT'),
      ),
      new UsersModule(
        new UserController(new UserService(users, movies, reviews, ratings, this.database)),
        authenticator,
      ),
      new MoviesModule(new MovieController(movieService), authenticator),
      new ReviewsModule(new ReviewController(reviewService), authenticator),
    ];

    this.app = new App(
      [...modules, new DocsModule(new OpenApiDocument(App.apiPrefix), modules)],
      new ErrorHandler(logger),
    );
    this.server = new HttpServer(this.app, this.database, config.get('PORT'), logger);
    this.seeder = new Seeder(users, hasher, movieService, reviewService, this.database);
  }
}
