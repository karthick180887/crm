/**
 * One-shot: register the Telegram bot's webhook with the deployed CRM.
 * Run after deploy:
 *   NEXT_PUBLIC_APP_URL=https://your-crm.vercel.app npm run telegram:set-webhook
 */
import 'dotenv/config';
import { setTelegramWebhook } from '../lib/telegram';

async function main() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!appUrl) throw new Error('NEXT_PUBLIC_APP_URL must be set');
  if (!secret) throw new Error('TELEGRAM_WEBHOOK_SECRET must be set');
  const url = `${appUrl.replace(/\/$/, '')}/api/telegram/webhook`;
  const r = await setTelegramWebhook(url, secret);
  console.log(r.ok ? `✓ webhook set to ${url}` : `✗ failed: ${r.error}`);
}
main();
