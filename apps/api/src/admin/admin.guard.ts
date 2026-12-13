import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { PATH_METADATA } from "@nestjs/common/constants";
import { apiError } from "../common/errors";
import { readAdminToken } from "../auth/token";
import { adminPermissions } from "./admin-permissions";
import { routeFor } from "./route-access";

/**
 * The route check the permission tree exists for.
 *
 * Every dashboard endpoint is matched to the old admin route it belongs to, and
 * the signed-in admin's group must hold that route's flag: "change" for a write,
 * "open" for a read. Without this the tree would be decoration - a group limited
 * to orders would still reach every other screen.
 *
 * The store's administrator group is never limited. Anyone else is refused,
 * including on an endpoint this API added and nobody mapped yet: a missing row
 * is a gap in the table, not a grant.
 */
@Injectable()
export class AdminPermissionGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const method: string = request.method ?? "GET";
    // Reads and writes are the only distinction the old admin makes; a HEAD or
    // an OPTIONS preflight carries no permission of its own.
    if (method !== "GET" && method !== "POST" && method !== "DELETE" && method !== "PUT") return true;

    const base = segment(Reflect.getMetadata(PATH_METADATA, context.getClass()));
    const leaf = segment(Reflect.getMetadata(PATH_METADATA, context.getHandler()));
    const path = [base, leaf].filter((part) => part !== "").join("/");
    const rule = routeFor(method, path);
    if (rule && rule.route === null) return true;

    const header: string = request.headers?.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : undefined;
    const adminId = readAdminToken(token);
    if (adminId === null) throw apiError(401, "unauthenticated", "سجّل الدخول.");

    const permissions = await adminPermissions(adminId);
    if (!permissions) throw apiError(401, "unauthenticated", "سجّل الدخول.");
    if (permissions.isAdministrator) return true;

    if (!rule) {
      throw apiError(403, "no_route", "الشاشة دي مش مربوطة بمسار في قائمة الصلاحيات.");
    }

    const allowed =
      method === "GET"
        ? permissions.access.has(rule.route as string)
        : permissions.modify.has(rule.route as string);
    if (allowed) return true;

    throw apiError(403, "forbidden", `مجموعتك مش مسموح لها بالمسار ${rule.route}.`);
  }
}

function segment(value: unknown): string {
  if (typeof value === "string") return value.replace(/^\/+|\/+$/g, "");
  if (Array.isArray(value) && typeof value[0] === "string") return value[0].replace(/^\/+|\/+$/g, "");
  return "";
}
