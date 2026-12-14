"use client";

import { useState } from "react";
import { fieldLabel, input } from "../../../admin/ui";

/**
 * The add-row control the old product form has on its attribute, special and discount tabs.
 *
 * Without it a tab could only ever hold the rows it started with, and saving replaced the
 * whole set — so a product with more values than the form showed lost the rest. Each row
 * keeps its name, so the server action still reads them in order with getAll().
 */

const addButton =
  "rounded-[var(--radius-card)] border border-line px-3 py-1.5 text-xs text-ink-soft hover:bg-brand-50";
const removeButton = "self-end rounded-[var(--radius-card)] border border-line px-3 py-1.5 text-xs text-accent-600";

export function AttributeRows({
  attributes,
  initial,
}: {
  attributes: { id: number; name: string }[];
  initial: { attributeId: number; text: string }[];
}) {
  const [rows, setRows] = useState(initial.length > 0 ? initial : [{ attributeId: 0, text: "" }]);
  const [removed, setRemoved] = useState<number[]>([]);
  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={index} className="grid gap-3 sm:grid-cols-[240px_1fr_auto]">
          <label className="block">
            <span className={fieldLabel}>الخاصية</span>
            <select name="attributeId" defaultValue={row.attributeId ? String(row.attributeId) : ""} className={input}>
              <option value="">—</option>
              {attributes.map((attribute) => (
                <option key={attribute.id} value={attribute.id}>{attribute.name}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={fieldLabel}>القيمة</span>
            <input name="attributeText" defaultValue={row.text} className={input} />
          </label>
          <button
            type="button"
            className={removeButton}
            onClick={() => {
              if (row.attributeId > 0) setRemoved([...removed, row.attributeId]);
              setRows(rows.filter((_, at) => at !== index));
            }}
          >
            حذف
          </button>
        </div>
      ))}
      {removed.map((id) => (
        <input key={id} type="hidden" name="removedAttributeIds" value={id} />
      ))}
      <button type="button" className={addButton} onClick={() => setRows([...rows, { attributeId: 0, text: "" }])}>
        إضافة صف
      </button>
    </div>
  );
}

type Window = { id: number; price: string; dateStart: string; dateEnd: string };

export function SpecialRows({ initial }: { initial: { id: number; price: number; dateStart: string; dateEnd: string }[] }) {
  const start: Window[] = initial.length > 0
    ? initial.map((row) => ({ id: row.id, price: String(row.price), dateStart: row.dateStart, dateEnd: row.dateEnd }))
    : [{ id: 0, price: "", dateStart: "", dateEnd: "" }];
  const [rows, setRows] = useState<Window[]>(start);
  const [removed, setRemoved] = useState<number[]>([]);
  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={index} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="block">
            <span className={fieldLabel}>السعر (ر.ع)</span>
            <input type="hidden" name="specialId" value={row.id || ""} />
            <input name="specialPrice" inputMode="decimal" dir="ltr" defaultValue={row.price} className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>من تاريخ</span>
            <input type="date" name="specialStart" defaultValue={row.dateStart} className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>إلى تاريخ</span>
            <input type="date" name="specialEnd" defaultValue={row.dateEnd} className={input} />
          </label>
          <button
            type="button"
            className={removeButton}
            onClick={() => {
              if (row.id > 0) setRemoved([...removed, row.id]);
              setRows(rows.filter((_, at) => at !== index));
            }}
          >
            حذف
          </button>
        </div>
      ))}
      {removed.map((id) => (
        <input key={id} type="hidden" name="removedIds" value={id} />
      ))}
      <button type="button" className={addButton} onClick={() => setRows([...rows, { id: 0, price: "", dateStart: "", dateEnd: "" }])}>
        إضافة صف
      </button>
    </div>
  );
}

type Discount = { id: number; quantity: string; price: string; dateStart: string; dateEnd: string };

export function DiscountRows({
  initial,
}: {
  initial: { id: number; quantity: number; price: number; dateStart: string; dateEnd: string }[];
}) {
  const start: Discount[] = initial.length > 0
    ? initial.map((row) => ({ id: row.id, quantity: String(row.quantity), price: String(row.price), dateStart: row.dateStart, dateEnd: row.dateEnd }))
    : [{ id: 0, quantity: "", price: "", dateStart: "", dateEnd: "" }];
  const [rows, setRows] = useState<Discount[]>(start);
  const [removed, setRemoved] = useState<number[]>([]);
  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={index} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]">
          <label className="block">
            <span className={fieldLabel}>الكمية</span>
            <input type="hidden" name="discountId" value={row.id || ""} />
            <input name="discountQuantity" inputMode="numeric" dir="ltr" defaultValue={row.quantity} className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>السعر (ر.ع)</span>
            <input name="discountPrice" inputMode="decimal" dir="ltr" defaultValue={row.price} className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>من تاريخ</span>
            <input type="date" name="discountStart" defaultValue={row.dateStart} className={input} />
          </label>
          <label className="block">
            <span className={fieldLabel}>إلى تاريخ</span>
            <input type="date" name="discountEnd" defaultValue={row.dateEnd} className={input} />
          </label>
          <button
            type="button"
            className={removeButton}
            onClick={() => {
              if (row.id > 0) setRemoved([...removed, row.id]);
              setRows(rows.filter((_, at) => at !== index));
            }}
          >
            حذف
          </button>
        </div>
      ))}
      {removed.map((id) => (
        <input key={id} type="hidden" name="removedIds" value={id} />
      ))}
      <button
        type="button"
        className={addButton}
        onClick={() => setRows([...rows, { id: 0, quantity: "", price: "", dateStart: "", dateEnd: "" }])}
      >
        إضافة صف
      </button>
    </div>
  );
}

type ImageRow = { id: number; image: string };

export function ImageRows({ initial }: { initial: { id: number; image: string }[] }) {
  const [rows, setRows] = useState<ImageRow[]>(initial.length > 0 ? initial : [{ id: 0, image: "" }]);
  const [removed, setRemoved] = useState<number[]>([]);
  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={index} className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="block">
            <span className={fieldLabel}>مسار الصورة</span>
            <input type="hidden" name="imageId" value={row.id || ""} />
            <input name="imagePath" dir="ltr" defaultValue={row.image} className={input} />
          </label>
          <button
            type="button"
            className={removeButton}
            onClick={() => {
              if (row.id > 0) setRemoved([...removed, row.id]);
              setRows(rows.filter((_, at) => at !== index));
            }}
          >
            حذف
          </button>
        </div>
      ))}
      {removed.map((id) => (
        <input key={id} type="hidden" name="removedIds" value={id} />
      ))}
      <button type="button" className={addButton} onClick={() => setRows([...rows, { id: 0, image: "" }])}>
        إضافة صورة
      </button>
    </div>
  );
}
