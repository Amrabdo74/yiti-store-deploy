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
import { getCustomerProfile } from "../queries/customers";
import { customerHistory } from "../queries/customer-history";
import { changePassword, updateProfile, type ProfileInput } from "./profile";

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

  /** Step one of حذف الحساب: write the code and, when the flag is on, mail the confirmation link. */
  async requestDeletion(customerId: number) {
    const { requestAccountDeletion } = await import("../queries/account-deletion");
    return requestAccountDeletion(customerId);
  }

  /** Step two: the link from the mail. No session needed — the code is the proof. */
  async confirmDeletion(code: string) {
    const { confirmAccountDeletion } = await import("../queries/account-deletion");
    return confirmAccountDeletion(code);
  }

  countries() {
    return listCountries();
  }

  /** What the customer has downloaded, earned and paid, and their newsletter switch. */
  history(customerId: number) {
    return customerHistory(customerId);
  }

  /** The customer's own details, and the two writes they are allowed on them. */
  async profile(customerId: number) {
    const profile = await getCustomerProfile(customerId);
    if (!profile) throw apiError(404, "not_found", "الحساب مش موجود.");
    return profile;
  }

  async saveProfile(customerId: number, body: unknown) {
    if (!dbWritesEnabled()) throw apiError(403, "writes_disabled", "تعديل البيانات متوقف في البيئة دي.");
    return updateProfile(customerId, (body ?? {}) as ProfileInput);
  }

  async savePassword(customerId: number, body: unknown) {
    if (!dbWritesEnabled()) throw apiError(403, "writes_disabled", "تغيير كلمة السر متوقف في البيئة دي.");
    const raw = (body ?? {}) as { currentPassword?: unknown; newPassword?: unknown };
    await changePassword(customerId, String(raw.currentPassword ?? ""), String(raw.newPassword ?? ""));
    return { ok: true };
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
