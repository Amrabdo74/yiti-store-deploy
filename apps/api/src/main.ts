import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/all-exceptions.filter";

/**
 * API entrypoint.
 *
 * Everything the storefront reads or writes goes through here: the web app has
 * no database access of its own.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api");
  app.useGlobalFilters(new AllExceptionsFilter());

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
