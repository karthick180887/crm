'use client';
import { cn } from '@/lib/utils';
import { ButtonHTMLAttributes, forwardRef, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'outline' }>(
  function Button({ variant = 'primary', className, ...rest }, ref) {
    const base = variant === 'primary' ? 'btn-primary' : variant === 'outline' ? 'btn-outline' : 'btn-ghost';
    return <button ref={ref} className={cn(base, className)} {...rest} />;
  },
);

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={cn('input', className)} {...rest} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={cn('input min-h-[80px]', className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cn('input pr-8', className)} {...rest}>
        {children}
      </select>
    );
  },
);

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1">
      <span className="label">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-zinc-500">{hint}</span> : null}
    </label>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    NEW: 'badge-new',
    CONTACTED: 'badge-contacted',
    QUOTED: 'badge-quoted',
    CONFIRMED: 'badge-confirmed',
    ASSIGNED: 'badge-assigned',
    IN_TRIP: 'badge-intrip',
    COMPLETED: 'badge-completed',
    FOLLOW_UP: 'badge-followup',
    LOST: 'badge-lost',
  };
  return <span className={map[status] ?? 'badge'}>{status.replace('_', ' ')}</span>;
}
