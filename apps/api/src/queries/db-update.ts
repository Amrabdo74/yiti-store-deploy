import { db } from "../common/db";

/**
 * تحديث قاعدة البيانات: the migrations this database has actually run.
 *
 * The old screen ran pending SQL from an update package. Here the schema is applied
 * by the app's own migrations at deploy time, so the screen shows their real state
 * instead of offering a button that would run something.
 */
export type MigrationRow = {
  name: string;
  state: string;
  startedAt: string;
  finishedAt: string | null;
  steps: number;
};

export async function listMigrations(): Promise<MigrationRow[]> {
  let rows: Record<string, unknown>[] = [];
  try {
    rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      "SELECT migration_name, started_at, finished_at, rolled_back_at, applied_steps_count FROM _prisma_migrations ORDER BY started_at DESC",
    );
  } catch {
    return [];
  }
  const stamp = (value: unknown) =>
    value instanceof Date ? value.toISOString().slice(0, 19).replace("T", " ") : value ? String(value) : "";
  return rows.map((row) => {
    const finished = row.finished_at;
    const rolledBack = row.rolled_back_at;
    const state = rolledBack ? "تم التراجع" : finished ? "مطبّق" : "غير مكتمل";
    return {
      name: String(row.migration_name ?? ""),
      state,
      startedAt: stamp(row.started_at),
      finishedAt: finished ? stamp(finished) : null,
      steps: Number(row.applied_steps_count ?? 0),
    };
  });
}
