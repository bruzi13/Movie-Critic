import type { MovieInput } from '../modules/movies/movie.schemas';
import type { ReviewInput } from '../modules/reviews/review.schemas';

type Reviewer = 'noa' | 'daniel' | 'maya';

export interface SampleMovie {
  readonly movie: MovieInput;
  readonly reviews: Readonly<Partial<Record<Reviewer, ReviewInput>>>;
}

export const sampleMovies: readonly SampleMovie[] = [
  {
    movie: {
      title: 'The Matrix',
      releaseYear: 1999,
      genres: ['Action', 'SciFi'],
      director: 'Lana Wachowski, Lilly Wachowski',
      cast: ['Keanu Reeves', 'Laurence Fishburne', 'Carrie-Anne Moss'],
      description:
        'A hacker discovers that his world is a simulation and joins the fight against its creators.',
    },
    reviews: {
      noa: { rating: 10, text: 'Changed the way action movies look.' },
      daniel: { rating: 9, text: 'Smart, stylish and still fresh.' },
      maya: { rating: 8, text: null },
    },
  },
  {
    movie: {
      title: 'The Godfather',
      releaseYear: 1972,
      genres: ['Crime', 'Drama'],
      director: 'Francis Ford Coppola',
      cast: ['Marlon Brando', 'Al Pacino', 'James Caan'],
      description: 'The head of a crime family hands control of his empire to his reluctant son.',
    },
    reviews: {
      noa: { rating: 10, text: 'A masterpiece from start to finish.' },
      daniel: { rating: 10, text: null },
      maya: { rating: 9, text: 'Slow at times, but unforgettable.' },
    },
  },
  {
    movie: {
      title: 'Spirited Away',
      releaseYear: 2001,
      genres: ['Animation', 'Family', 'Fantasy'],
      director: 'Hayao Miyazaki',
      cast: ['Rumi Hiiragi', 'Miyu Irino'],
      description: 'A girl enters a world of spirits and must work in a bathhouse to free her parents.',
    },
    reviews: {
      noa: { rating: 9, text: 'Beautiful in every frame.' },
      daniel: { rating: 7, text: null },
      maya: { rating: 10, text: 'My favorite animated movie.' },
    },
  },
  {
    movie: {
      title: 'Titanic',
      releaseYear: 1997,
      genres: ['Drama', 'Romance'],
      director: 'James Cameron',
      cast: ['Leonardo DiCaprio', 'Kate Winslet'],
      description: 'Two passengers from different classes fall in love aboard the doomed ship.',
    },
    reviews: {
      noa: { rating: 7, text: null },
      daniel: { rating: 6, text: 'Impressive, but too long.' },
      maya: { rating: 9, text: 'I cried again.' },
    },
  },
  {
    movie: {
      title: 'Get Out',
      releaseYear: 2017,
      genres: ['Horror', 'Mystery', 'Thriller'],
      director: 'Jordan Peele',
      cast: ['Daniel Kaluuya', 'Allison Williams'],
      description: "A weekend with his girlfriend's family turns into a nightmare for a young photographer.",
    },
    reviews: { daniel: { rating: 8, text: 'Tense and clever.' } },
  },
  {
    movie: {
      title: 'Free Solo',
      releaseYear: 2018,
      genres: ['Documentary'],
      director: 'Elizabeth Chai Vasarhelyi, Jimmy Chin',
      cast: ['Alex Honnold'],
      description: 'A climber prepares to scale El Capitan without a rope.',
    },
    reviews: {},
  },
];
