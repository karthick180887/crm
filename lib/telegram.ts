/**
 * Minimal Telegram bot client. We don't use Telegraf — the operator only needs:
 *   - "new lead" notifications to a chat
 *   - reminder pings
 *   - inbound /commands handled in the webhook route
 */
import { env } from './env';

const API = (token: string, method: string) => `https://api.telegram.org/bot${token}/${method}`;

export async function sendTelegram(text: string, opts?: {
  chatId?: string;
  parseMode?: 'Markdown' | 'HTML' | 'MarkdownV2';
  disableWebPreview?: boolean;
  inlineKeyboard?: Array<Array<{ text: string; url?: string; callback_data?: string }>>;
}): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  const token = env.tg.botToken();
  const chatId = opts?.chatId ?? env.tg.operatorChatId();
  try {
    const r = await fetch(API(token, 'sendMessage'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: opts?.parseMode ?? 'Markdown',
        disable_web_page_preview: opts?.disableWebPreview ?? true,
        reply_markup: opts?.inlineKeyboard ? { inline_keyboard: opts.inlineKeyboard } : undefined,
      }),
    });
    const j = await r.json();
    if (!r.ok || !j.ok) return { ok: false, error: JSON.stringify(j) };
    return { ok: true, messageId: j.result?.message_id };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'unknown' };
  }
}

export async function setTelegramWebhook(url: string, secret: string): Promise<{ ok: boolean; error?: string }> {
  const token = env.tg.botToken();
  const r = await fetch(API(token, 'setWebhook'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url,
      secret_token: secret,
      // `channel_post` lets the bot ingest posts from a Telegram channel where it is admin.
      // `message` covers DMs to the bot AND group messages.
      allowed_updates: ['message', 'edited_message', 'channel_post', 'edited_channel_post', 'callback_query'],
    }),
  });
  const j = await r.json();
  return { ok: !!j.ok, error: j.ok ? undefined : JSON.stringify(j) };
}
