import { db } from "../common/db";

/**
 * Customers waiting for approval.
 *
 * A group can be set to require approval; a customer who joins it gets a row in
 * `oc_customer_approval` and cannot sign in until someone clears it. Approving
 * removes the row and switches the account on; refusing removes the row and
 * leaves the account closed, which is what the old admin did.
 */
export type AdminApprovalRow = {
  customerId: number;
  name: string;
  email: string;
  telephone: string;
  group: string;
  type: string;
  at: string;
  status: boolean;
};

export async function listApprovals(): Promise<AdminApprovalRow[]> {
  const approvals = await db.customerApproval.findMany({ orderBy: { date_added: "desc" }, take: 300 });
  if (approvals.length === 0) return [];

  const ids = Array.from(new Set(approvals.map((row) => row.customer_id)));
  const [customers, groups] = await Promise.all([
    db.customer.findMany({
      where: { customer_id: { in: ids } },
      select: {
        customer_id: true,
        firstname: true,
        lastname: true,
        email: true,
        telephone: true,
        status: true,
        customer_group_id: true,
      },
    }),
    db.customerGroupDescription.findMany({ select: { customer_group_id: true, name: true } }),
  ]);
  const byId = new Map(customers.map((row) => [row.customer_id, row]));
  const groupName = new Map(groups.map((row) => [row.customer_group_id, row.name]));

  return approvals
    .filter((row) => byId.has(row.customer_id))
    .map((row) => {
      const customer = byId.get(row.customer_id)!;
      return {
        customerId: row.customer_id,
        name: `${customer.firstname} ${customer.lastname}`.trim(),
        email: customer.email,
        telephone: customer.telephone,
        group: groupName.get(customer.customer_group_id) ?? "",
        type: row.type,
        at: row.date_added.toISOString(),
        status: customer.status,
      };
    });
}

/** Clears the approval and switches the account on. */
export async function approveCustomer(customerId: number): Promise<void> {
  await db.$transaction([
    db.customerApproval.deleteMany({ where: { customer_id: customerId } }),
    db.customer.update({ where: { customer_id: customerId }, data: { status: true } }),
  ]);
}

/** Clears the approval and leaves the account closed. */
export async function refuseCustomer(customerId: number): Promise<void> {
  await db.$transaction([
    db.customerApproval.deleteMany({ where: { customer_id: customerId } }),
    db.customer.update({ where: { customer_id: customerId }, data: { status: false } }),
  ]);
}
