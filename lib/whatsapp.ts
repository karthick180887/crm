/**
 * WhatsApp Cloud API client.
 *
 * Two ways to send:
 *  - sendTemplate(): for outbound messages outside the 24h customer window — must be a
 *    pre-approved template in WhatsApp Manager (e.g. quote_v1, booking_confirm_v1).
 *  - sendText(): free-form text, only works inside the 24h service window after a
 *    customer message.
 *
 * Webhook handling lives in /app/api/whatsapp/webhook/route.ts.
 */
import { env } from './env';

const GRAPH_BASE = 'https://graph.facebook.com/v21.0';

export interface TemplateParam {
  type: 'text' | 'currency' | 'date_time';
  text?: string;
}

interface TemplateOpts {
  to: string;                     // E.164, no +, e.g. '919342046010'
  template: string;               // template name registered in Meta
  language?: string;              // e.g. 'en' | 'en_US' | 'ta' | 'hi'
  bodyParams?: string[];          // positional {{1}}, {{2}}, ...
  buttonUrlParam?: string;        // for url buttons that take a parameter
}

export async function sendTemplate(opts: TemplateOpts): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const phoneId = env.wa.phoneNumberId();
  const token = env.wa.accessToken();

  const components: any[] = [];
  if (opts.bodyParams?.length) {
    components.push({
      type: 'body',
      parameters: opts.bodyParams.map((t) => ({ type: 'text', text: String(t) })),
    });
  }
  if (opts.buttonUrlParam) {
    components.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: opts.buttonUrlParam }],
    });
  }

  const payload = {
    messaging_product: 'whatsapp',
    to: opts.to.replace(/\+/g, ''),
    type: 'template',
    template: {
      name: opts.template,
      language: { code: opts.language || 'en' },
      components,
    },
  };

  try {
    const r = await fetch(`${GRAPH_BASE}/${phoneId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    const j = await r.json();
    if (!r.ok) return { ok: false, error: JSON.stringify(j) };
    return { ok: true, messageId: j.messages?.[0]?.id };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'unknown' };
  }
}

export async function sendText(to: string, body: string): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const phoneId = env.wa.phoneNumberId();
  const token = env.wa.accessToken();
  try {
    const r = await fetch(`${GRAPH_BASE}/${phoneId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: to.replace(/\+/g, ''),
        type: 'text',
        text: { body },
      }),
    });
    const j = await r.json();
    if (!r.ok) return { ok: false, error: JSON.stringify(j) };
    return { ok: true, messageId: j.messages?.[0]?.id };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'unknown' };
  }
}

/** Build a wa.me click-to-chat URL with a pre-filled message. Always available even without Cloud API. */
export function clickToChat(phoneE164: string, message: string): string {
  const num = phoneE164.replace(/\D/g, '');
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
}
