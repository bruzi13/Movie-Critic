export const reviewSortFields = ['newest', 'rating'] as const;

export type ReviewSortField = (typeof reviewSortFields)[number];

export interface Review {
  readonly id: string;
  readonly movieId: string;
  readonly authorId: string;
  readonly author: string;
  readonly rating: number;
  readonly text: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface NewReview {
  readonly movieId: string;
  readonly authorId: string;
  readonly rating: number;
  readonly text: string | null;
}
