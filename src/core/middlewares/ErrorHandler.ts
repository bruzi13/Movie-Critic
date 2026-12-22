import type { ErrorRequestHandler } from 'express';
import { AppError, BadRequestError, InternalError, PayloadTooLargeError } from '../errors/AppError';
import type { Logger } from '../logging/Logger';

export class ErrorHandler {
  constructor(private readonly logger: Logger) {}

  readonly handle: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    const { statusCode, code, message, details } = this.toAppError(error);
    res.status(statusCode).json({ error: { code, message, ...(details && { details }) } });
  };

  private toAppError(error: unknown): AppError {
    if (error instanceof AppError) return error;
    const bodyParserError = ErrorHandler.fromBodyParser(error);
    if (bodyParserError) return bodyParserError;
    this.logger.error('Unhandled error', error);
    return new InternalError();
  }

  private static fromBodyParser(error: unknown): AppError | undefined {
    if (!(error instanceof Error) || !('type' in error)) return undefined;
    if (error.type === 'entity.parse.failed') return new BadRequestError('Malformed JSON body');
    if (error.type === 'entity.too.large') return new PayloadTooLargeError();
    return undefined;
  }
}
