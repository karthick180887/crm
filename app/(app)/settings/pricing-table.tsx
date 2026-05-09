'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

type VehicleKey = 'HATCHBACK' | 'SEDAN' | 'ETIOS' | 'SUV' | 'INNOVA' | 'CRYSTA';

interface Row {
  vehicleClass: VehicleKey;
  label: string;
  ratePerKm: number;
  bata: number;
  minKm: number;
  active: boolean;
}

interface Props { rows: Row[] }

/** A single editable numeric / boolean cell. Saves on blur or Enter. */
function Cell({
  value, type, onSave, suffix, prefix,
}: {
  value: number | boolean;
  type: 'number' | 'bool';
  onSave: (v: number | boolean) => Promise<boolean>;
  suffix?: string;
  prefix?: string;
}) {
  const [draft, setDraft] = useState<string>(String(value));
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(0);
  const showSaved = savedAt > 0 && Date.now() - savedAt < 1500;

  if (type === 'bool') {
    const checked = value === true;
    return (
      <label className="inline-flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={checked}
          disabled={saving}
          onChange={async (e) => {
            const next = e.currentTarget.checked;
            setSaving(true);
            const ok = await onSave(next);
            setSaving(false);
            if (ok) setSavedAt(Date.now());
          }}
          className="h-4 w-4 accent-brand-600"
        />
        <span className="text-xs text-zinc-400">{checked ? 'yes' : 'no'}</span>
        {showSaved ? <Check size={12} className="text-emerald-400" /> : null}
      </label>
    );
  }

  const commit = async () => {
    const trimmed = draft.trim();
    const n = parseInt(trimmed, 10);
    if (isNaN(n) || String(n) !== trimmed) {
      setDraft(String(value));
      return;
    }
    if (n === value) return;
    setSaving(true);
    const ok = await onSave(n);
    setSaving(false);
    if (ok) setSavedAt(Date.now());
    else setDraft(String(value));
  };

  return (
    <div className="inline-flex items-center gap-1">
      {prefix ? <span className="text-zinc-500 text-xs">{prefix}</span> : null}
      <input
        type="number"
        inputMode="numeric"
        value={draft}
        disabled={saving}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          else if (e.key === 'Escape') { setDraft(String(value)); (e.target as HTMLInputElement).blur(); }
        }}
        className={cn(
          'input !px-2 !py-1 text-right tabular-nums w-20',
          saving && 'opacity-60',
        )}
      />
      {suffix ? <span className="text-zinc-500 text-xs">{suffix}</span> : null}
      {showSaved ? <Check size={12} className="text-emerald-400" /> : null}
    </div>
  );
}

export function PricingTable({ rows }: Props) {
  const router = useRouter();
  const [, start] = useTransition();
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const save = (vehicleClass: VehicleKey, field: 'ratePerKm' | 'bata' | 'minKm' | 'active') =>
    async (v: number | boolean): Promise<boolean> => {
      setErrMsg(null);
      try {
        const r = await fetch('/api/pricing', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vehicleClass, [field]: v }),
        });
        if (!r.ok) {
          const j = await r.json().catch(() => ({}));
          setErrMsg(j.error || `Save failed (${r.status})`);
          return false;
        }
        start(() => router.refresh());
        return true;
      } catch (e: any) {
        setErrMsg(e?.message || 'Network error');
        return false;
      }
    };

  return (
    <div className="space-y-2">
      {errMsg ? <div className="card border-red-700 text-red-300 text-sm py-2">{errMsg}</div> : null}
      <table className="w-full text-sm">
        <thead className="text-zinc-400 text-xs uppercase tracking-wide">
          <tr>
            <th className="text-left py-2">Vehicle</th>
            <th className="text-right">Rate / km</th>
            <th className="text-right">Bata</th>
            <th className="text-right">Min km</th>
            <th className="text-right">Active</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.vehicleClass} className="border-t border-zinc-800">
              <td className="py-2">{r.label}</td>
              <td className="text-right">
                <Cell value={r.ratePerKm} type="number" prefix="₹" onSave={save(r.vehicleClass, 'ratePerKm')} />
              </td>
              <td className="text-right">
                <Cell value={r.bata} type="number" prefix="₹" onSave={save(r.vehicleClass, 'bata')} />
              </td>
              <td className="text-right">
                <Cell value={r.minKm} type="number" suffix="km" onSave={save(r.vehicleClass, 'minKm')} />
              </td>
              <td className="text-right">
                <Cell value={r.active} type="bool" onSave={save(r.vehicleClass, 'active')} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-zinc-500">
        Edits save on blur (or Enter). Changes apply to *new* quotes — existing leads keep their saved rate.
      </p>
    </div>
  );
}
