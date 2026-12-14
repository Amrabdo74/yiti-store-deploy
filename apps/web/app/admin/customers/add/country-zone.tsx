"use client";

import { useState } from "react";
import { input } from "../../ui";

type Country = { id: number; name: string };
type Zone = { id: number; name: string; countryId: number };

/**
 * البلد and المنطقة/الدولة, the pair the old customer form drives together: the zone list only ever shows
 * the zones of the chosen country, so a Jordanian address cannot be given an Omani governorate.
 */
export function CountryZoneFields({
  countries,
  zones,
  defaultCountryId,
  defaultZoneId,
}: {
  countries: Country[];
  zones: Zone[];
  defaultCountryId?: number;
  defaultZoneId?: number;
}) {
  const [countryId, setCountryId] = useState<number>(defaultCountryId ?? 0);
  const shown = zones.filter((zone) => zone.countryId === countryId);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1">
        <span className="text-xs font-medium text-muted">البلد</span>
        <select
          name="country_id"
          value={countryId}
          onChange={(event) => setCountryId(Number(event.target.value))}
          className={input}
        >
          <option value={0}>— اختار البلد —</option>
          {countries.map((country) => (
            <option key={country.id} value={country.id}>
              {country.name}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1">
        <span className="text-xs font-medium text-muted">المنطقة / الدولة</span>
        <select name="zone_id" defaultValue={defaultZoneId ?? 0} className={input} disabled={shown.length === 0}>
          <option value={0}>{shown.length === 0 ? "— اختار البلد الأول —" : "— اختار المنطقة —"}</option>
          {shown.map((zone) => (
            <option key={zone.id} value={zone.id}>
              {zone.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
