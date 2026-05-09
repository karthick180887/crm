// Centralised env access. Keeps server-only secrets from leaking into client bundles.
function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}
function opt(name: string): string | undefined {
  return process.env[name] || undefined;
}

export const env = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  driverBata: parseInt(process.env.DRIVER_BATA_INR || '300', 10),
  /** Skip Supabase auth in local dev. Never set this in production. */
  devAuthBypass: process.env.DEV_AUTH_BYPASS === 'true',

  // Webhooks / cron
  leadWebhookSecret: () => need('LEAD_WEBHOOK_SECRET'),
  cronSecret: () => need('CRON_SECRET'),

  // WhatsApp Cloud API
  wa: {
    phoneNumberId: () => need('WHATSAPP_PHONE_NUMBER_ID'),
    accessToken: () => need('WHATSAPP_ACCESS_TOKEN'),
    verifyToken: () => need('WHATSAPP_VERIFY_TOKEN'),
    appSecret: () => opt('WHATSAPP_APP_SECRET'),
  },

  // Telegram
  tg: {
    botToken: () => need('TELEGRAM_BOT_TOKEN'),
    operatorChatId: () => need('TELEGRAM_OPERATOR_CHAT_ID'),
    webhookSecret: () => need('TELEGRAM_WEBHOOK_SECRET'),
  },

  // Supabase (server)
  sb: {
    url: () => need('NEXT_PUBLIC_SUPABASE_URL'),
    anon: () => need('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    serviceRole: () => need('SUPABASE_SERVICE_ROLE_KEY'),
  },
};
