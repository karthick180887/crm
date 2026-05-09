'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Inbox, Users, Settings, Bell } from 'lucide-react';

const items = [
  { href: '/leads', label: 'Leads', icon: Inbox },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/reminders', label: 'Reminders', icon: Bell },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-56 flex-col border-r border-zinc-800 bg-zinc-950 p-4">
        <div className="mb-6">
          <div className="text-lg font-bold text-brand-500">Bharat One Way</div>
          <div className="text-xs text-zinc-500">Taxi CRM</div>
        </div>
        <nav className="flex flex-col gap-1">
          {items.map((it) => {
            const active = pathname === it.href || pathname.startsWith(it.href + '/');
            const Icon = it.icon;
            return (
              <Link
                key={it.href}
                href={it.href}
                className={cn(
                  'flex items-center gap-2 rounded-lg px-3 py-2 text-sm',
                  active ? 'bg-brand-500/10 text-brand-500' : 'text-zinc-300 hover:bg-zinc-800',
                )}
              >
                <Icon size={16} />
                {it.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Mobile bottom bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 gap-1 border-t border-zinc-800 bg-zinc-950 px-2 py-2">
        {items.map((it) => {
          const active = pathname === it.href || pathname.startsWith(it.href + '/');
          const Icon = it.icon;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-md py-1 text-xs',
                active ? 'text-brand-500' : 'text-zinc-400',
              )}
            >
              <Icon size={18} />
              {it.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
