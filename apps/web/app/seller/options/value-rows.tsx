"use client";

import { useState } from "react";
import { fieldLabel, input } from "../../admin/ui";

/**
 * The value rows the old option form shows: one name per shop language, an image path
 * and a sort order, with add and remove. Names are indexed so the server action can read
 * them back in order, the same way the product form's row components do it.
 */

const addButton =
  "rounded-[var(--radius-card)] border border-line px-3 py-1.5 text-xs text-ink-soft hover:bg-brand-50";
const removeButton = "self-end rounded-[var(--radius-card)] border border-line px-3 py-1.5 text-xs text-accent-600";

export type ValueRow = {
  id?: number;
  image: string;
  sortOrder: number;
  names: { languageId: number; name: string }[];
};

export function OptionValueRows({
  languages,
  initial,
}: {
  languages: { language_id: number; name: string }[];
  initial: ValueRow[];
}) {
  const [rows, setRows] = useState<ValueRow[]>(
    initial.length > 0 ? initial : [{ image: "", sortOrder: 0, names: [] }],
  );

  const setRow = (index: number, patch: Partial<ValueRow>) =>
    setRows(rows.map((row, at) => (at === index ? { ...row, ...patch } : row)));

  const setName = (index: number, languageId: number, name: string) =>
    setRows(
      rows.map((row, at) =>
        at === index
          ? { ...row, names: [...row.names.filter((entry) => entry.languageId !== languageId), { languageId, name }] }
          : row,
      ),
    );

  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={index} className="grid gap-2 rounded-[var(--radius-card)] border border-line p-3 sm:grid-cols-2 lg:grid-cols-4">
          {row.id ? <input type="hidden" name={`value_${index}_id`} defaultValue={row.id} /> : null}
          {languages.map((language) => (
            <label key={language.language_id} className="block">
              <span className={fieldLabel}>القيمة ({language.name})</span>
              <input
                name={`value_${index}_name_${language.language_id}`}
                defaultValue={row.names.find((entry) => entry.languageId === language.language_id)?.name ?? ""}
                className={input}
                maxLength={128}
                onChange={(event) => setName(index, language.language_id, event.target.value)}
              />
            </label>
          ))}
          <label className="block">
            <span className={fieldLabel}>الصورة</span>
            <input
              name={`value_${index}_image`}
              defaultValue={row.image}
              className={input}
              dir="ltr"
              onChange={(event) => setRow(index, { image: event.target.value })}
            />
          </label>
          <label className="block">
            <span className={fieldLabel}>ترتيب الفرز</span>
            <input
              name={`value_${index}_sort`}
              type="number"
              defaultValue={row.sortOrder}
              className={input}
              dir="ltr"
              onChange={(event) => setRow(index, { sortOrder: Number(event.target.value) || 0 })}
            />
          </label>
          <button
            type="button"
            className={removeButton}
            onClick={() => setRows(rows.filter((_, at) => at !== index))}
          >
            حذف
          </button>
        </div>
      ))}
      <button
        type="button"
        className={addButton}
        onClick={() => setRows([...rows, { image: "", sortOrder: 0, names: [] }])}
      >
        إضافة صف
      </button>
    </div>
  );
}
