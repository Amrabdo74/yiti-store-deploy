import "reflect-metadata";
import { RequestMethod } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/all-exceptions.filter";
import { UPLOAD_DIR, ensureUploadDir } from "./admin/product-images";

/**
 * API entrypoint.
 *
 * Everything the storefront reads or writes goes through here: the web app has
 * no database access of its own.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // The uploads route serves pictures at /uploads/... and is registered
  // outside the API prefix; everything else stays under /api.
  app.setGlobalPrefix("api", {
    exclude: [{ path: "uploads/(.*)", method: RequestMethod.GET }],
  });
  app.useGlobalFilters(new AllExceptionsFilter());
  // Product pictures the dashboard uploaded, served next to the API.
  ensureUploadDir();
  app.useStaticAssets(UPLOAD_DIR, { prefix: "/uploads/" });

  const origin = process.env.CORS_ORIGIN;
  if (origin) {
    app.enableCors({ origin: origin.split(",").map((value) => value.trim()) });
  }

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  // No request or row data in the log: this store holds real customer data.
  console.log(`[api] listening on port ${port}`);
}

void bootstrap();
