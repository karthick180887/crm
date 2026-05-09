'use client';
import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { cn, formatPhone } from '@/lib/utils';

interface Props {
  phone: string;
  className?: string;
  /** When true, shows pretty international format ("+91 93420 46010"). Default true. */
  pretty?: boolean;
  /** Stop click from bubbling to a wrapping Link/card. Default true. */
  stopPropagation?: boolean;
}

/**
 * Shows a phone number that copies to the clipboard on click.
 *
 * Used inside lead cards (which are wrapped in <Link>), so by default we stop
 * propagation and prevent default — clicking the phone copies, not navigates.
 */
export function CopyablePhone({ phone, className, pretty = true, stopPropagation = true }: Props) {
  const [copied, setCopied] = useState(false);
  const display = pretty ? formatPhone(phone) : phone;

  const onClick = async (e: React.MouseEvent) => {
    if (stopPropagation) {
      e.preventDefault();
      e.stopPropagation();
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(phone);
      } else {
        // Fallback for non-secure contexts (e.g. http://192.168.x.x)
        const ta = document.createElement('textarea');
        ta.value = phone;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // silent — clipboard may be blocked by permissions
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      title={copied ? 'Copied' : 'Click to copy'}
      className={cn(
        'inline-flex items-center gap-1 rounded px-1 -mx-1 transition',
        copied ? 'bg-emerald-500/15 text-emerald-300' : 'hover:bg-zinc-800/60 hover:text-zinc-100',
        className,
      )}
    >
      <span className="tabular-nums">{display}</span>
      {copied
        ? <Check size={12} className="opacity-90" />
        : <Copy size={11} className="opacity-50" />}
    </button>
  );
}
