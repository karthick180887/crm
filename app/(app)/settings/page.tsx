import { db } from '@/lib/db';
import { DEFAULT_RATES, VEHICLE_LABELS } from '@/lib/quote';
import { PricingTable } from './pricing-table';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const rules = await db.pricingRule.findMany();
  const ruleMap = new Map(rules.map((r) => [r.vehicleClass, r]));
  const rows = (Object.keys(DEFAULT_RATES) as Array<keyof typeof DEFAULT_RATES>).map((k) => {
    const r = ruleMap.get(k as any);
    return {
      vehicleClass: k,
      label: VEHICLE_LABELS[k],
      ratePerKm: r?.ratePerKm ?? DEFAULT_RATES[k],
      bata: r?.bata ?? 300,
      minKm: r?.minKm ?? 130,
      active: r?.active !== false,
    };
  });

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-2xl">
      <h1 className="text-xl font-semibold">Settings</h1>

      <section className="card">
        <h2 className="font-medium mb-3">Pricing per vehicle class</h2>
        <PricingTable rows={rows} />
      </section>

      <section className="card">
        <h2 className="font-medium mb-2">Webhook URL for your website</h2>
        <p className="text-sm text-zinc-400 mb-2">Send POST requests to:</p>
        <code className="block bg-zinc-900 border border-zinc-800 rounded p-2 text-xs">
          {process.env.NEXT_PUBLIC_APP_URL || 'https://YOUR-CRM.vercel.app'}/api/leads
        </code>
        <p className="text-xs text-zinc-500 mt-2">
          Include header <code>x-webhook-secret: ...</code> with the value of <code>LEAD_WEBHOOK_SECRET</code>.
          See <code>docs/site-integration.md</code> for the exact patch.
        </p>
      </section>
    </div>
  );
}
