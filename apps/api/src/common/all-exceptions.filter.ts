import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from "@nestjs/common";
import type { Response } from "express";
import { logFailure } from "./log";

/**
 * Turns every failure into the same small JSON body.
 *
 * Two reasons this exists. The web branches on `code`, so an error has to have
 * one. And a database failure must not reach the client or the log with its
 * original text: Prisma errors can carry the values it tried to write, and this
 * store holds real customer and order data.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      response
        .status(exception.getStatus())
        .json(typeof body === "string" ? { code: "error", message: body } : body);
      return;
    }

    logFailure("api:unhandled", exception);
    response.status(HttpStatus.BAD_GATEWAY).json({
      code: "store_unavailable",
      message: "تعذّر الوصول لبيانات المتجر دلوقتي. جرّب تاني بعد شوية.",
    });
  }
}
