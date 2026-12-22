import type { RequestHandler } from 'express';
import type { ZodError, ZodType } from 'zod';
import { type ErrorDetail, ValidationError } from '../errors/AppError';

const locations = ['params', 'query', 'body'] as const;

export type RequestSchemas = Partial<Record<(typeof locations)[number], ZodType>>;

export class RequestValidator {
  constructor(private readonly schemas: RequestSchemas) {}

  readonly handle: RequestHandler = (req, _res, next) => {
    const details: ErrorDetail[] = [];
    for (const location of locations) {
      const result = this.schemas[location]?.safeParse(req[location]);
      if (!result) continue;
      if (result.success) {
        Object.defineProperty(req, location, { value: result.data, writable: true, enumerable: true });
      } else {
        details.push(...RequestValidator.toDetails(result.error));
      }
    }
    if (details.length > 0) throw new ValidationError(details);
    next();
  };

  private static toDetails(error: ZodError): ErrorDetail[] {
    return error.issues.map(({ path, message }) => ({ path: path.map(String).join('.'), message }));
  }
}
