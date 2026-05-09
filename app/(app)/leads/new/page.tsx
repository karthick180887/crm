import { NewLeadForm } from './form';

export default function NewLeadPage() {
  return (
    <div className="p-4 md:p-6 max-w-2xl">
      <h1 className="text-xl font-semibold mb-4">New lead</h1>
      <p className="text-sm text-zinc-400 mb-6">
        Use this for phone calls or walk-ins. Website enquiries flow in automatically via the webhook.
      </p>
      <NewLeadForm />
    </div>
  );
}
