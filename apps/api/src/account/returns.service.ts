import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { parseWith } from "../common/zod";
import { LanguageService } from "../catalog/language.service";
import {
  createReturn,
  guestOrderLines,
  listReturnReasons,
  listReturnsForCustomer,
} from "../queries/returns";

const returnSchema = z.object({
  orderId: z.number().int().positive(),
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(99),
  opened: z.boolean().default(false),
  reasonId: z.number().int().min(0).default(0),
  comment: z.string().trim().max(3000).default(""),
});

const guestReturnSchema = returnSchema.extend({
  email: z.string().trim().email().max(96),
});

@Injectable()
export class ReturnsService {
  constructor(private readonly language: LanguageService) {}

  async list(customerId: number, lang?: string) {
    const language = await this.language.resolve(undefined, lang);
    return listReturnsForCustomer(customerId, language.id);
  }

  /** The lines of a guest's order, opened with the email it was placed with. */
  async guestLines(orderId: number, email: string) {
    const lines = await guestOrderLines(orderId, email);
    if (!lines) throw apiError(404, "not_found", "مفيش طلب بالرقم والبريد دول.");
    return { lines };
  }

  /** A return asked for without an account. */
  async createGuest(body: unknown) {
    if (!dbWritesEnabled()) throw apiError(403, "writes_disabled", "طلبات الإرجاع متوقفة في البيئة دي.");
    const input = parseWith(guestReturnSchema, body);
    const result = await createReturn({ email: input.email.trim().toLowerCase() }, input);
    if ("error" in result) {
      throw result.error === "order"
        ? apiError(404, "not_found", "مفيش طلب بالرقم والبريد دول.")
        : apiError(400, "invalid_line", "المنتج أو الكمية مش صح في الطلب ده.");
    }
    return { returnId: result.returnId };
  }

  async reasons(lang?: string) {
    const language = await this.language.resolve(undefined, lang);
    return listReturnReasons(language.id);
  }

  async create(customerId: number, body: unknown) {
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "طلبات الإرجاع متوقفة في البيئة دي.");
    }
    const input = parseWith(returnSchema, body);
    const result = await createReturn({ customerId }, input);
    if ("error" in result) {
      throw result.error === "order"
        ? apiError(404, "not_found", "الطلب مش موجود على حسابك.")
        : apiError(400, "invalid_line", "المنتج أو الكمية مش صح في الطلب ده.");
    }
    return { returnId: result.returnId };
  }
}
