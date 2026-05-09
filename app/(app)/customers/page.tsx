import { db } from '@/lib/db';
import { CopyablePhone } from '@/components/copyable-phone';
import { fmtDate, inr } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function CustomersPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = searchParams.q?.trim();
  const customers = await db.customer.findMany({
    where: q ? {
      OR: [
        { phone: { contains: q } },
        { name: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
      ],
    } : {},
    orderBy: [{ totalTrips: 'desc' }, { createdAt: 'desc' }],
    take: 200,
    include: { _count: { select: { leads: true } } },
  });

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Customers</h1>
        <form className="flex-1 max-w-sm">
          <input name="q" defaultValue={q} placeholder="Search…" className="input" />
        </form>
      </header>

      <div className="grid gap-2">
        {customers.length === 0 ? (
          <div className="card text-center text-zinc-400">No customers yet.</div>
        ) : customers.map((c) => (
          <div key={c.id} className="card">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-medium flex items-center flex-wrap gap-x-2">
                  <span>{c.name || '(no name)'}</span>
                  <CopyablePhone phone={c.phone} className="text-zinc-500 text-sm font-normal" stopPropagation={false} />
                </div>
                <div className="text-xs text-zinc-500">{c.city || '—'} · joined {fmtDate(c.createdAt)}</div>
              </div>
              <div className="text-right text-sm">
                <div>{c._count.leads} enquiries · {c.totalTrips} trips</div>
                <div className="text-emerald-300">{inr(c.totalSpent)} lifetime</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
