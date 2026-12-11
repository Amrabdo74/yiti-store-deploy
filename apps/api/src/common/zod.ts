import { BadRequestException } from "@nestjs/common";
import type { ZodType } from "zod";

/**
 * Validates a request body against a shared schema.
 *
 * The same schema object lives in @yiti/shared and is used by the web forms,
 * so the two sides cannot drift. Zod messages are English and internal; the
 * shopper sees the Arabic message the endpoint attaches.
 */
export function parseWith<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    throw new BadRequestException({
      code: "invalid_request",
      message: "البيانات المرسلة مش صحيحة.",
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return result.data;
}
