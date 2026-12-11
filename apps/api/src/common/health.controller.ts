import { Controller, Get } from "@nestjs/common";
import { dbWritesEnabled } from "./flags";

@Controller("health")
export class HealthController {
  @Get()
  health() {
    return { status: "ok", writes: dbWritesEnabled() };
  }
}
