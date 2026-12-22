import type { User } from '../modules/users/User';

declare module 'express-serve-static-core' {
  interface Request {
    user?: User;
  }
}
