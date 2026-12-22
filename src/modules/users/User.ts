export const userRoles = ['user', 'admin'] as const;

export type UserRole = (typeof userRoles)[number];

export interface User {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly role: UserRole;
  readonly createdAt: Date;
}

export interface NewUser {
  readonly username: string;
  readonly email: string;
  readonly passwordHash: string;
}

export interface UserCredentials {
  readonly user: User;
  readonly passwordHash: string;
}
