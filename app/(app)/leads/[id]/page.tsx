import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { LeadDetailClient } from './client';

export const dynamic = 'force-dynamic';

export default async function LeadPage({ params }: { params: { id: string } }) {
  const lead = await db.lead.findUnique({
    where: { id: params.id },
    include: {
      quotes: { orderBy: { createdAt: 'desc' } },
      reminders: { orderBy: { dueAt: 'asc' } },
      messages: { orderBy: { createdAt: 'desc' }, take: 50 },
      booking: true,
      customer: true,
    },
  });
  if (!lead) notFound();
  return <LeadDetailClient lead={JSON.parse(JSON.stringify(lead))} />;
}
