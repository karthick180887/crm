import { Nav } from '@/components/nav';
import { requireUser } from '@/lib/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="flex min-h-screen">
      <Nav />
      <main className="flex-1 overflow-auto pb-20 md:pb-6">{children}</main>
    </div>
  );
}
