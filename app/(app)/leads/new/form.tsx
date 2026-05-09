'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Field, Input, Select, Textarea } from '@/components/ui/primitives';
import { CityAutocomplete, type CityValue } from '@/components/city-autocomplete';

const VEHICLES = ['HATCHBACK', 'SEDAN', 'ETIOS', 'SUV', 'INNOVA', 'CRYSTA'] as const;
const TRIPS = ['ONE_WAY', 'ROUND_TRIP', 'AIRPORT', 'LOCAL'] as const;
const SOURCES = ['PHONE', 'WALK_IN', 'WHATSAPP', 'TELEGRAM', 'REFERRAL', 'OTHER'] as const;

interface FormState {
  name: string; phone: string; email: string;
  tripType: string; vehicleClass: string;
  travelDate: string; travelTime: string;
  notes: string; source: string;
  pickupCity: string; pickupAddress: string; pickupLat?: number; pickupLng?: number; pickupPlaceId?: string;
  dropCity: string; dropAddress: string; dropLat?: number; dropLng?: number; dropPlaceId?: string;
}

export function NewLeadForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({
    name: '', phone: '', email: '',
    tripType: 'ONE_WAY',
    pickupCity: '', pickupAddress: '',
    dropCity: '', dropAddress: '',
    travelDate: '', travelTime: '',
    vehicleClass: 'SEDAN',
    notes: '', source: 'PHONE',
  });

  const set = (k: keyof FormState, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const setPickup = (v: CityValue) => setForm((f) => ({
    ...f,
    pickupCity: v.city,
    pickupAddress: v.formatted,
    pickupLat: v.lat,
    pickupLng: v.lng,
    pickupPlaceId: v.placeId,
  }));
  // For typed text without dropdown selection: keep both fields aligned, clear coords.
  const setPickupText = (t: string) => setForm((f) => ({
    ...f,
    pickupCity: t,
    pickupAddress: t,
    pickupLat: undefined,
    pickupLng: undefined,
    pickupPlaceId: undefined,
  }));
  const setDrop = (v: CityValue) => setForm((f) => ({
    ...f,
    dropCity: v.city,
    dropAddress: v.formatted,
    dropLat: v.lat,
    dropLng: v.lng,
    dropPlaceId: v.placeId,
  }));
  const setDropText = (t: string) => setForm((f) => ({
    ...f,
    dropCity: t,
    dropAddress: t,
    dropLat: undefined,
    dropLng: undefined,
    dropPlaceId: undefined,
  }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const sourceMap: Record<string, string> = { PHONE: 'PHONE', WALK_IN: 'OTHER', WHATSAPP: 'WHATSAPP', TELEGRAM: 'TELEGRAM', REFERRAL: 'REFERRAL', OTHER: 'OTHER' };
    const r = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, source: sourceMap[form.source] }),
    });
    setBusy(false);
    const j = await r.json();
    if (!r.ok) { setErr(j.error || JSON.stringify(j.details) || 'Failed'); return; }
    router.push(`/leads/${j.leadId}`);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {err ? <div className="card border-red-700 text-red-300 text-sm">{err}</div> : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Name"><Input value={form.name} onChange={(e) => set('name', e.currentTarget.value)} placeholder="Customer name" /></Field>
        <Field label="Phone *" hint="Indian: 9876543210. International: +1 415 555 2671">
          <Input
            required
            type="tel"
            inputMode="tel"
            value={form.phone}
            onChange={(e) => set('phone', e.currentTarget.value)}
            placeholder="+91 98765 43210"
            pattern="^[+]?[0-9\s\-()]{7,20}$"
          />
        </Field>

        <Field label="Trip type">
          <Select value={form.tripType} onChange={(e) => set('tripType', e.currentTarget.value)}>
            {TRIPS.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
          </Select>
        </Field>
        <Field label="Source">
          <Select value={form.source} onChange={(e) => set('source', e.currentTarget.value)}>
            {SOURCES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </Select>
        </Field>

        <Field label="Pickup city" hint={form.pickupLat ? `📍 ${form.pickupLat.toFixed(4)}, ${form.pickupLng?.toFixed(4)}` : 'Type 2+ letters for suggestions'}>
          <CityAutocomplete value={form.pickupAddress} onChange={setPickup} onTextChange={setPickupText} placeholder="Salem" />
        </Field>
        <Field label="Drop city" hint={form.dropLat ? `📍 ${form.dropLat.toFixed(4)}, ${form.dropLng?.toFixed(4)}` : 'Type 2+ letters for suggestions'}>
          <CityAutocomplete value={form.dropAddress} onChange={setDrop} onTextChange={setDropText} placeholder="Chennai" />
        </Field>

        <Field label="Travel date" hint={form.travelDate ? new Date(form.travelDate).toLocaleDateString('en-IN', { weekday: 'long' }) : undefined}>
          <Input
            type="date"
            value={form.travelDate}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => set('travelDate', e.currentTarget.value)}
          />
        </Field>
        <Field label="Travel time">
          <Input
            type="time"
            step="300"
            value={form.travelTime}
            onChange={(e) => set('travelTime', e.currentTarget.value)}
          />
        </Field>

        <Field label="Vehicle">
          <Select value={form.vehicleClass} onChange={(e) => set('vehicleClass', e.currentTarget.value)}>
            {VEHICLES.map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Email (optional)"><Input type="email" value={form.email} onChange={(e) => set('email', e.currentTarget.value)} /></Field>
      </div>

      <Field label="Notes">
        <Textarea value={form.notes} onChange={(e) => set('notes', e.currentTarget.value)} placeholder="Anything the customer mentioned..." />
      </Field>

      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save lead'}</Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>Cancel</Button>
      </div>
    </form>
  );
}
