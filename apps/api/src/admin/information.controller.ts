import { Body, Controller, Get, Headers, Post, UseGuards } from "@nestjs/common";
import { AdminPermissionGuard } from "./admin.guard";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { readAdminToken } from "../auth/token";
import { getAdminById } from "../queries/admin";
import { informationRows, saveInformation } from "./information";

/** The information pages: read for the editor, written by it. */
@UseGuards(AdminPermissionGuard)
@Controller("admin/information")
export class InformationController {
  private async guard(token: string | undefined, write: boolean): Promise<void> {
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (!(await getAdminById(adminId))) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (write && !dbWritesEnabled()) throw apiError(403, "writes_disabled", "تعديل الصفحات متوقف في البيئة دي.");
  }

  @Get()
  async list(@Headers("authorization") authorization?: string) {
    await this.guard(tokenOf(authorization), false);
    return { rows: await informationRows() };
  }

  @Post()
  async save(@Headers("authorization") authorization: string | undefined, @Body() body: unknown) {
    await this.guard(tokenOf(authorization), true);
    const raw = (body ?? {}) as Record<string, unknown>;
    await saveInformation({
      id: Number(raw.id ?? 0),
      status: raw.status === true,
      languages: Array.isArray(raw.languages)
        ? (raw.languages as { languageId: unknown; title: unknown; description: unknown }[]).map((entry) => ({
            languageId: Number(entry.languageId ?? 0),
            title: String(entry.title ?? ""),
            description: String(entry.description ?? ""),
          }))
        : [],
    });
    return { ok: true };
  }
}

function tokenOf(authorization: string | undefined): string | undefined {
  return authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : undefined;
}
