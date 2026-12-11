import { HttpException } from "@nestjs/common";

/** The error body every endpoint returns, so the web can branch on `code`. */
export type ApiErrorBody = {
  code: string;
  message: string;
  problems?: string[];
};

export function apiError(
  status: number,
  code: string,
  message: string,
  problems?: string[],
): HttpException {
  const body: ApiErrorBody = { code, message };
  if (problems && problems.length > 0) body.problems = problems;
  return new HttpException(body, status);
}
