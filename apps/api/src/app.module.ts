import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { CatalogModule } from "./catalog/catalog.module";
import { HealthController } from "./common/health.controller";
import { OrdersModule } from "./orders/orders.module";

@Module({
  imports: [CatalogModule, AuthModule, OrdersModule],
  controllers: [HealthController],
})
export class AppModule {}
