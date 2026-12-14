"use client";

import { useState } from "react";

/** The table list of نسخة احتياطية, with the old screen's تحديد الكل / إلغاء تحديد الكل. */
export function TablePicker({ tables }: { tables: { name: string; rows: number }[] }) {
  const [ticked, setTicked] = useState<string[]>([]);
  const all = ticked.length === tables.length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          type="button"
          className="rounded-full border border-line px-3 py-1 text-ink-soft hover:bg-brand-50"
          onClick={() => setTicked(all ? [] : tables.map((row) => row.name))}
        >
          {all ? "إلغاء تحديد الكل" : "تحديد الكل"}
        </button>
        <span className="text-muted">{ticked.length} من {tables.length} جدول</span>
      </div>

      <div className="max-h-80 overflow-auto rounded-[var(--radius-card)] border border-line">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-line">
            {tables.map((row) => (
              <tr key={row.name}>
                <td className="w-10 px-3 py-2">
                  <input
                    type="checkbox"
                    name="t"
                    value={row.name}
                    form="backup-export"
                    checked={ticked.includes(row.name)}
                    onChange={(event) =>
                      setTicked((current) =>
                        event.target.checked
                          ? [...current, row.name]
                          : current.filter((name) => name !== row.name),
                      )
                    }
                  />
                </td>
                <td className="px-3 py-2 font-mono text-xs text-ink" dir="ltr">{row.name}</td>
                <td className="px-3 py-2 text-xs text-muted tabular-nums" dir="ltr">{row.rows.toLocaleString("en-OM")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form id="backup-export" action="/admin/backup/download" method="get">
        <button type="submit" className="rounded-[var(--radius-card)] bg-brand-600 px-4 py-2 text-sm text-white">
          تصدير
        </button>
      </form>
    </div>
  );
}
