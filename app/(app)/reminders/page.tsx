import { db } from '@/lib/db';
import { fmtDateTime } from '@/lib/utils';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function RemindersPage() {
  const reminders = await db.reminder.findMany({
    where: { done: false },
    orderBy: { dueAt: 'asc' },
    take: 100,
    include: { lead: { select: { id: true, name: true, phone: true, pickupCity: true, dropCity: true, shortCode: true } } },
  });
  const now = Date.now();

  return (
    <div className="p-4 md:p-6 space-y-4">
      <h1 className="text-xl font-semibold">Open reminders</h1>
      <div className="grid gap-2">
        {reminders.length === 0 ? (
          <div className="card text-center text-zinc-400">All clear. 🎉</div>
        ) : reminders.map((r) => {
          const overdue = r.dueAt.getTime() < now;
          return (
            <div key={r.id} className={`card ${overdue ? 'border-red-700/60' : ''}`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm">{fmtDateTime(r.dueAt)} {overdue ? <span className="text-red-300 text-xs">overdue</span> : null}</div>
                  <div className="text-base">
                    {r.lead ? (
                      <Link href={`/leads/${r.lead.id}`} className="hover:text-brand-500">
                        {r.lead.name || r.lead.phone} — {r.lead.pickupCity || '?'} → {r.lead.dropCity || '?'}
                      </Link>
                    ) : <span>{r.kind}</span>}
                  </div>
                  {r.note ? <div className="text-sm text-zinc-400">{r.note}</div> : null}
                </div>
                <span className="badge bg-zinc-800 text-zinc-300">{r.kind}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
