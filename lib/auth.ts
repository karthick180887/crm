import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { env } from './env';

export function supabaseServer() {
  const cookieStore = cookies();
  return createServerClient(env.sb.url(), env.sb.anon(), {
    cookies: {
      get: (name: string) => cookieStore.get(name)?.value,
      set: (name: string, value: string, options: CookieOptions) => {
        try { cookieStore.set({ name, value, ...options }); } catch { /* RSC read-only */ }
      },
      remove: (name: string, options: CookieOptions) => {
        try { cookieStore.set({ name, value: '', ...options }); } catch { /* RSC read-only */ }
      },
    },
  });
}

export async function getCurrentUser() {
  if (env.devAuthBypass) {
    return { id: 'dev-user', email: 'dev@local', user_metadata: { name: 'Dev' } } as any;
  }
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  return user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}
