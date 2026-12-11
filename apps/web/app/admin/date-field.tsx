"use client";

import { useState } from "react";
import { input } from "./ui";

const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

/**
 * A date, typed the way an Arabic panel reads it: day, month, year.
 *
 * The browser's own date control prints in the browser's language, not the
 * page's, so an Arabic dashboard showed mm/dd/yyyy. Three selects keep the order
 * the reader expects, and the value that is posted is the same YYYY-MM-DD the
 * API already takes.
 */
export function DateField({
  name,
  defaultValue,
  label,
}: {
  name: string;
  defaultValue?: string | null;
  label: string;
}) {
  const initial = (defaultValue ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const [day, setDay] = useState(initial ? initial[3] : "");
  const [month, setMonth] = useState(initial ? initial[2] : "");
  const [year, setYear] = useState(initial ? initial[1] : "");

  const value = day && month && year ? `${year}-${month}-${day}` : "";
  const years = Array.from({ length: 8 }, (_, index) => String(new Date().getFullYear() - 1 + index));

  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <input type="hidden" name={name} value={value} />
      <span className="flex items-center gap-1.5" dir="ltr">
        <select
          aria-label={`${label} — اليوم`}
          value={day}
          onChange={(event) => setDay(event.target.value)}
          className={`${input} w-auto`}
        >
          <option value="">يوم</option>
          {Array.from({ length: 31 }, (_, index) => String(index + 1).padStart(2, "0")).map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
        <select
          aria-label={`${label} — الشهر`}
          value={month}
          onChange={(event) => setMonth(event.target.value)}
          className={`${input} w-auto`}
        >
          <option value="">شهر</option>
          {MONTHS.map((option, index) => (
            <option key={option} value={String(index + 1).padStart(2, "0")}>{option}</option>
          ))}
        </select>
        <select
          aria-label={`${label} — السنة`}
          value={year}
          onChange={(event) => setYear(event.target.value)}
          className={`${input} w-auto`}
        >
          <option value="">سنة</option>
          {years.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </span>
    </label>
  );
}
