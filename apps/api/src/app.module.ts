import { Module } from "@nestjs/common";
import { AccountModule } from "./account/account.module";
import { AdminModule } from "./admin/admin.module";
import { AuthModule } from "./auth/auth.module";
import { CatalogModule } from "./catalog/catalog.module";
import { HealthController } from "./common/health.controller";
import { OrdersModule } from "./orders/orders.module";
import { PaymentsController } from "./payments/payments.controller";

@Module({
  imports: [CatalogModule, AuthModule, OrdersModule, AdminModule, AccountModule],
  controllers: [HealthController, PaymentsController],
})
export class AppModule {}
