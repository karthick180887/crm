'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Field, Input, Select, StatusBadge, Textarea } from '@/components/ui/primitives';
import { CityAutocomplete, type CityValue } from '@/components/city-autocomplete';
import { CopyablePhone } from '@/components/copyable-phone';
import { fmtDate, fmtDateTime, inr, relTime } from '@/lib/utils';
import { quoteMessage, bookingConfirmMessage, tripReminderMessage, followUpMessage, VEHICLE_LABELS } from '@/lib/quote';
import { Phone, MessageCircle, Send, Clock, Pencil, Check, X } from 'lucide-react';

const STATUSES = ['NEW', 'CONTACTED', 'QUOTED', 'CONFIRMED', 'ASSIGNED', 'IN_TRIP', 'COMPLETED', 'FOLLOW_UP', 'LOST'] as const;
const VEHICLE_CLASSES = ['HATCHBACK', 'SEDAN', 'ETIOS', 'SUV', 'INNOVA', 'CRYSTA'] as const;

export function LeadDetailClient({ lead }: { lead: any }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [vehicle, setVehicle] = useState(lead.vehicleClass || 'SEDAN');
  const [distance, setDistance] = useState<string>(lead.distanceKm ? String(lead.distanceKm) : '');
  const [extra, setExtra] = useState('0');
  const [reminderAt, setReminderAt] = useState('');
  const [reminderNote, setReminderNote] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState<string>(lead.name || '');

  const latestQuote = lead.quotes?.[0];

  const updateField = (patch: Record<string, any>) => {
    start(async () => {
      const r = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (r.ok) router.refresh();
      else setErrMsg('Update failed');
    });
  };

  const generateQuote = () => {
    setErrMsg(null);
    start(async () => {
      const r = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          vehicleClass: vehicle,
          distanceKm: distance ? parseFloat(distance) : undefined,
          extra: parseInt(extra || '0', 10),
        }),
      });
      const j = await r.json();
      if (!r.ok) {
        setErrMsg(j.reason ? `${j.error}: ${j.reason}` : (j.error || 'Quote failed'));
        return;
      }
      router.refresh();
    });
  };

  const buildBody = (template: 'quote' | 'booking_confirm' | 'reminder' | 'follow_up'): string | null => {
    const pickup = lead.pickupAddress || lead.pickupCity || '—';
    const drop = lead.dropAddress || lead.dropCity || '—';
    const travelDate = lead.travelDate ? fmtDate(lead.travelDate) : null;
    if (template === 'quote') {
      if (!latestQuote) return null;
      return quoteMessage({
        customerName: lead.name,
        pickup, drop, travelDate,
        vehicleLabel: VEHICLE_LABELS[latestQuote.vehicleClass as keyof typeof VEHICLE_LABELS],
        q: {
          vehicleClass: latestQuote.vehicleClass,
          ratePerKm: latestQuote.ratePerKm,
          distanceKm: latestQuote.distanceKm,
          chargeableKm: latestQuote.distanceKm,
          baseFare: latestQuote.ratePerKm * latestQuote.distanceKm,
          bata: latestQuote.bata,
          toll: latestQuote.tollEstimate,
          extra: latestQuote.extraCharges,
          total: latestQuote.total,
        },
        tripType: lead.tripType,
      });
    }
    if (template === 'booking_confirm') {
      return bookingConfirmMessage({
        customerName: lead.name, pickup, drop, travelDate,
        total: latestQuote?.total ?? null,
      });
    }
    if (template === 'reminder') {
      return tripReminderMessage({ customerName: lead.name, pickup, drop, travelDate });
    }
    return followUpMessage({ customerName: lead.name });
  };

  /** Open WhatsApp click-to-chat with the rendered body and log the click. */
  const sendOnWhatsApp = (template: 'quote' | 'booking_confirm' | 'reminder' | 'follow_up') => {
    setErrMsg(null);
    const body = buildBody(template);
    if (body == null) {
      setErrMsg('Generate a quote first.');
      return;
    }
    const num = lead.phone.replace(/\D/g, '');
    const url = `https://wa.me/${num}?text=${encodeURIComponent(body)}`;
    // Open WhatsApp first so the action feels instant; log in the background.
    window.open(url, '_blank', 'noopener,noreferrer');
    start(async () => {
      await fetch('/api/messages/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          channel: 'WHATSAPP',
          toPhone: lead.phone,
          template: `${template}_click`,
          body,
        }),
      });
      router.refresh();
    });
  };

  const addReminder = () => {
    if (!reminderAt) return;
    start(async () => {
      const r = await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          kind: 'CALLBACK',
          dueAt: new Date(reminderAt).toISOString(),
          note: reminderNote,
        }),
      });
      if (r.ok) {
        setReminderAt('');
        setReminderNote('');
        router.refresh();
      }
    });
  };

  // Quick wa.me link (always works, even before Cloud API approval)
  const waMe = (() => {
    const num = lead.phone.replace(/\D/g, '');
    const appUrl = process.env.NEXT_PUBLIC_CUSTOMER_APP_URL;
    const lines = [
      `Hello ${lead.name || ''}, this is Bharat One Way Taxi about your enquiry from ${lead.pickupCity || ''} to ${lead.dropCity || ''}.`,
      appUrl ? `\n📱 Download our app for faster booking: ${appUrl}` : '',
    ].filter(Boolean).join('\n');
    return `https://wa.me/${num}?text=${encodeURIComponent(lines)}`;
  })();

  return (
    <div className="p-4 md:p-6 max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge status={lead.status} />
        <span className="text-xs text-zinc-500">{lead.shortCode}</span>
        <span className="text-xs text-zinc-500">created {relTime(lead.createdAt)}</span>
        <span className="text-xs text-zinc-500">{lead.source}</span>
      </div>

      {editingName ? (
        <div className="flex items-center gap-2">
          <Input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const v = nameDraft.trim();
                setEditingName(false);
                if (v !== (lead.name || '')) updateField({ name: v });
              } else if (e.key === 'Escape') {
                setNameDraft(lead.name || '');
                setEditingName(false);
              }
            }}
            placeholder="Customer name"
            className="text-2xl font-semibold !py-1.5"
          />
          <button
            type="button"
            title="Save"
            className="btn-primary !py-1.5 !px-2"
            onClick={() => {
              const v = nameDraft.trim();
              setEditingName(false);
              if (v !== (lead.name || '')) updateField({ name: v });
            }}
          >
            <Check size={16} />
          </button>
          <button
            type="button"
            title="Cancel"
            className="btn-ghost !py-1.5 !px-2"
            onClick={() => { setNameDraft(lead.name || ''); setEditingName(false); }}
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => { setNameDraft(lead.name || ''); setEditingName(true); }}
          className="group flex items-center gap-2 text-left"
          title="Click to edit name"
        >
          <h1 className="text-2xl font-semibold">{lead.name || '(no name)'}</h1>
          <Pencil size={14} className="opacity-30 group-hover:opacity-80 transition" />
        </button>
      )}

      <div className="text-zinc-300">
        <CopyablePhone phone={lead.phone} className="text-base" stopPropagation={false} />
      </div>

      <div className="flex flex-wrap gap-2">
        <a className="btn-primary" href={`tel:${lead.phone}`}>
          <Phone size={14} /> Call
        </a>
        <a className="btn-outline" href={waMe} target="_blank" rel="noreferrer">
          <MessageCircle size={14} /> WhatsApp (click to chat)
        </a>
      </div>

      {errMsg ? <div className="card border-red-700 text-red-300 text-sm">{errMsg}</div> : null}

      <section className="card">
        <h2 className="font-medium mb-3">Trip details</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <Field label="Pickup city">
            <CityAutocomplete
              value={lead.pickupAddress || lead.pickupCity || ''}
              onChange={(v: CityValue) => updateField({
                pickupCity: v.city,
                pickupAddress: v.formatted,
                pickupLat: v.lat,
                pickupLng: v.lng,
              })}
            />
          </Field>
          <Field label="Drop city">
            <CityAutocomplete
              value={lead.dropAddress || lead.dropCity || ''}
              onChange={(v: CityValue) => updateField({
                dropCity: v.city,
                dropAddress: v.formatted,
                dropLat: v.lat,
                dropLng: v.lng,
              })}
            />
          </Field>
          <Field label="Travel date" hint={lead.travelDate ? new Date(lead.travelDate).toLocaleDateString('en-IN', { weekday: 'long' }) : undefined}>
            <Input
              type="date"
              defaultValue={lead.travelDate ? new Date(lead.travelDate).toISOString().slice(0, 10) : ''}
              min={new Date().toISOString().slice(0, 10)}
              onBlur={(e) => updateField({ travelDate: e.currentTarget.value || undefined })}
            />
          </Field>
          <Field label="Travel time">
            <Input
              type="time"
              step="300"
              defaultValue={lead.travelTime || ''}
              onBlur={(e) => updateField({ travelTime: e.currentTarget.value })}
            />
          </Field>
          <Field label="Vehicle">
            <Select defaultValue={lead.vehicleClass || 'SEDAN'} onChange={(e) => updateField({ vehicleClass: e.currentTarget.value })}>
              {VEHICLE_CLASSES.map((v) => <option key={v} value={v}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={lead.status} onChange={(e) => updateField({ status: e.currentTarget.value })}>
              {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
            </Select>
          </Field>
          <Field label="Notes">
            <Textarea defaultValue={lead.notes || ''} onBlur={(e) => updateField({ notes: e.currentTarget.value })} />
          </Field>
          <div className="text-xs text-zinc-500 self-end">
            {lead.distanceKm ? `Routed: ${lead.distanceKm} km, ~${lead.estimatedDurationMin} min` : 'Distance not yet computed'}
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="font-medium mb-3">Quote</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Field label="Vehicle">
            <Select value={vehicle} onChange={(e) => setVehicle(e.currentTarget.value as any)}>
              {VEHICLE_CLASSES.map((v) => <option key={v} value={v}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Distance (km)">
            <Input value={distance} onChange={(e) => setDistance(e.currentTarget.value)} placeholder="auto" />
          </Field>
          <Field label="Extra (₹)">
            <Input value={extra} onChange={(e) => setExtra(e.currentTarget.value)} />
          </Field>
          <div className="self-end">
            <Button onClick={generateQuote} disabled={pending}>Compute & save</Button>
          </div>
        </div>
        {latestQuote ? (
          <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-2 text-sm">
            <div><span className="label">Vehicle</span><div>{latestQuote.vehicleClass}</div></div>
            <div><span className="label">Rate</span><div>₹{latestQuote.ratePerKm}/km</div></div>
            <div><span className="label">Distance</span><div>{latestQuote.distanceKm} km</div></div>
            <div><span className="label">Bata + Toll</span><div>{inr(latestQuote.bata + latestQuote.tollEstimate)}</div></div>
            <div><span className="label">Total</span><div className="text-emerald-300 font-semibold text-base">{inr(latestQuote.total)}</div></div>
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button disabled={!latestQuote || pending} onClick={() => sendOnWhatsApp('quote')} title="Opens WhatsApp with the full quote pre-filled">
            <Send size={14} /> Send quote on WhatsApp
          </Button>
          <Button variant="outline" disabled={pending} onClick={() => sendOnWhatsApp('booking_confirm')}>
            Booking confirm
          </Button>
          <Button variant="outline" disabled={pending} onClick={() => sendOnWhatsApp('reminder')}>
            Trip reminder
          </Button>
          <Button variant="outline" disabled={pending} onClick={() => sendOnWhatsApp('follow_up')}>
            Follow-up
          </Button>
        </div>
        <p className="text-xs text-zinc-500 mt-2">
          Each button opens WhatsApp on this device with the message pre-filled — no Cloud API setup needed. The send is logged in the activity timeline below.
        </p>
      </section>

      <section className="card">
        <h2 className="font-medium mb-3 flex items-center gap-2"><Clock size={16} /> Reminders</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="When">
            <Input type="datetime-local" value={reminderAt} onChange={(e) => setReminderAt(e.currentTarget.value)} />
          </Field>
          <Field label="Note">
            <Input value={reminderNote} onChange={(e) => setReminderNote(e.currentTarget.value)} placeholder="callback after lunch" />
          </Field>
          <div className="self-end">
            <Button onClick={addReminder} disabled={!reminderAt || pending}>Add reminder</Button>
          </div>
        </div>
        {lead.reminders?.length ? (
          <ul className="mt-4 space-y-1 text-sm">
            {lead.reminders.map((r: any) => (
              <li key={r.id} className="flex items-center gap-2">
                <span className={r.done ? 'line-through text-zinc-500' : ''}>
                  {fmtDateTime(r.dueAt)} — {r.note || r.kind}
                </span>
                {r.done ? <span className="badge bg-emerald-500/15 text-emerald-300">done</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="card">
        <h2 className="font-medium mb-3">Activity</h2>
        {lead.messages?.length ? (
          <ul className="space-y-2 text-sm">
            {lead.messages.map((m: any) => (
              <li key={m.id} className="border-b border-zinc-800 pb-2">
                <div className="flex justify-between text-xs text-zinc-500">
                  <span>{m.channel} · {m.direction.toLowerCase()}{m.template ? ' · ' + m.template : ''}</span>
                  <span>{fmtDateTime(m.createdAt)} · {m.status || ''}</span>
                </div>
                <div className="whitespace-pre-wrap text-zinc-200">{m.body}</div>
              </li>
            ))}
          </ul>
        ) : <div className="text-sm text-zinc-500">No messages yet.</div>}
      </section>
    </div>
  );
}
