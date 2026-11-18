import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb connection string'),
  JWT_SECRET: z.string().min(32),
  JWT_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(20),
});

export type Env = z.infer<typeof envSchema>;

export class Config {
  private readonly values: Readonly<Env>;

  constructor(source: NodeJS.ProcessEnv = process.env) {
    const result = envSchema.safeParse(source);
    if (!result.success) {
      throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
    }
    this.values = Object.freeze(result.data);
  }

  get<K extends keyof Env>(key: K): Env[K] {
    return this.values[key];
  }
}
