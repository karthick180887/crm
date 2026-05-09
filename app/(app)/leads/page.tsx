import Link from 'next/link';
import { db } from '@/lib/db';
import { StatusBadge } from '@/components/ui/primitives';
import { CopyablePhone } from '@/components/copyable-phone';
import { fmtDate, relTime } from '@/lib/utils';
import { LeadStatus } from '@prisma/client';

const PIPELINE: LeadStatus[] = ['NEW', 'CONTACTED', 'QUOTED', 'CONFIRMED', 'ASSIGNED', 'IN_TRIP', 'COMPLETED', 'FOLLOW_UP'];

export const dynamic = 'force-dynamic';

export default async function LeadsPage({ searchParams }: { searchParams: { status?: string; q?: string } }) {
  const status = searchParams.status?.toUpperCase() as LeadStatus | undefined;
  const q = searchParams.q?.trim();

  const leads = await db.lead.findMany({
    where: {
      ...(status && PIPELINE.includes(status) ? { status } : {}),
      ...(q ? {
        OR: [
          { phone: { contains: q } },
          { name: { contains: q, mode: 'insensitive' } },
          { pickupCity: { contains: q, mode: 'insensitive' } },
          { dropCity: { contains: q, mode: 'insensitive' } },
          { shortCode: { contains: q, mode: 'insensitive' } },
        ],
      } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { quotes: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });

  const counts = await db.lead.groupBy({
    by: ['status'],
    _count: { _all: true },
  });
  const countMap: Record<string, number> = {};
  for (const c of counts) countMap[c.status] = c._count._all;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl font-semibold">Leads</h1>
        <form className="flex-1 max-w-sm">
          <input
            name="q"
            defaultValue={q}
            placeholder="Search phone / name / city…"
            className="input"
          />
        </form>
        <Link href="/leads/new" className="btn-primary">+ New lead</Link>
      </header>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/leads"
          className={`badge ${!status ? 'bg-brand-500/20 text-brand-500' : 'bg-zinc-800 text-zinc-400'}`}
        >
          All ({Object.values(countMap).reduce((a, b) => a + b, 0)})
        </Link>
        {PIPELINE.map((s) => (
          <Link
            key={s}
            href={`/leads?status=${s}`}
            className={`badge ${status === s ? 'bg-brand-500/20 text-brand-500' : 'bg-zinc-800 text-zinc-400'}`}
          >
            {s.replace('_', ' ')} ({countMap[s] || 0})
          </Link>
        ))}
      </div>

      <div className="grid gap-2">
        {leads.length === 0 ? (
          <div className="card text-center text-zinc-400">No leads yet. They'll appear here as soon as your website webhook fires.</div>
        ) : leads.map((l) => (
          <Link key={l.id} href={`/leads/${l.id}`} className="card hover:border-brand-600 transition">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <StatusBadge status={l.status} />
                  <span className="text-xs text-zinc-500">{l.shortCode.slice(0, 8)}</span>
                  <span className="text-xs text-zinc-500">{relTime(l.createdAt)}</span>
                </div>
                <div className="font-medium flex items-center flex-wrap gap-x-2">
                  <span>{l.name || '(no name)'}</span>
                  <CopyablePhone phone={l.phone} className="text-zinc-400 font-normal text-sm" />
                </div>
                <div className="text-sm text-zinc-300 mt-0.5 truncate">
                  📍 {l.pickupCity || '—'} → {l.dropCity || '—'}
                  {l.travelDate ? <span className="text-zinc-500"> · {fmtDate(l.travelDate)}{l.travelTime ? ' ' + l.travelTime : ''}</span> : null}
                  {l.vehicleClass ? <span className="text-zinc-500"> · {l.vehicleClass}</span> : null}
                  {l.distanceKm ? <span className="text-zinc-500"> · {l.distanceKm} km</span> : null}
                </div>
              </div>
              <div className="text-right shrink-0">
                {l.quotes[0] ? (
                  <div className="text-base font-semibold text-emerald-300">
                    ₹{l.quotes[0].total.toLocaleString('en-IN')}
                  </div>
                ) : null}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
