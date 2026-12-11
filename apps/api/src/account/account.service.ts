import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { apiError } from "../common/errors";
import { dbWritesEnabled } from "../common/flags";
import { parseWith } from "../common/zod";
import {
  createAddress,
  deleteAddress,
  listAddresses,
  listCountries,
} from "../queries/addresses";

const addressSchema = z.object({
  firstname: z.string().trim().min(1).max(32),
  lastname: z.string().trim().min(1).max(32),
  company: z.string().trim().max(40).default(""),
  address1: z.string().trim().min(3).max(128),
  address2: z.string().trim().max(128).default(""),
  city: z.string().trim().min(1).max(128),
  postcode: z.string().trim().max(10).default(""),
  countryId: z.number().int().positive(),
  zoneId: z.number().int().min(0).default(0),
});

/** The customer's address book. Every call is scoped to the session's customer. */
@Injectable()
export class AccountService {
  addresses(customerId: number) {
    return listAddresses(customerId);
  }

  countries() {
    return listCountries();
  }

  async add(customerId: number, body: unknown) {
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "حفظ العناوين متوقف في البيئة دي.");
    }
    const input = parseWith(addressSchema, body);
    const id = await createAddress(customerId, input);
    return { id };
  }

  async remove(customerId: number, addressId: number) {
    if (!dbWritesEnabled()) {
      throw apiError(403, "writes_disabled", "حذف العناوين متوقف في البيئة دي.");
    }
    const removed = await deleteAddress(customerId, addressId);
    if (removed === 0) throw apiError(404, "not_found", "العنوان مش موجود.");
    return { ok: true };
  }
}
