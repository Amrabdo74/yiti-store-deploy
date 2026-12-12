import { EmptyState } from "@/components/store/empty-state";
import { DataUnavailable } from "@/components/store/data-unavailable";
import { getAccountHistory, type HistoryTable } from "@/lib/api/account";
import { getT } from "@/lib/i18n/server";
import { logFailure } from "@/lib/log";

/**
 * One page of the customer's history: the downloads, the reward points and the
 * transactions all read the same way.
 *
 * The old store shows a sentence rather than an error when a customer has none
 * of something, so an empty table, and a table this database does not have yet,
 * both end in the same message.
 */
export async function HistoryPage({
  title,
  pick,
  emptyTitle,
  emptyBody,
}: {
  title: string;
  pick: (history: Awaited<ReturnType<typeof getAccountHistory>>) => HistoryTable;
  emptyTitle: string;
  emptyBody: string;
}) {
  const t = await getT();

  let table: HistoryTable | null = null;
  try {
    table = pick(await getAccountHistory());
  } catch (error) {
    logFailure("account:history", error);
    return <DataUnavailable section={title} />;
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-4">
        <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      </header>

      {!table.exists || table.count === 0 ? (
        <EmptyState title={emptyTitle} description={emptyBody} />
      ) : (
        <ul className="space-y-3">
          {table.items.map((row, index) => (
            <li key={index} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <dl className="grid gap-1 text-sm sm:grid-cols-2">
                {Object.entries(row).map(([key, value]) => (
                  <div key={key} className="flex gap-2">
                    <dt className="text-muted">{key}</dt>
                    <dd className="text-ink">{String(value)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}

      {table.exists && table.count > 0 ? (
        <p className="text-xs text-muted">{t("الإجمالي")}: {table.count}</p>
      ) : null}
    </div>
  );
}
