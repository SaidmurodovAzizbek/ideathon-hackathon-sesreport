// Telegram bot havolasi .env orqali beriladi: VITE_TG_BOT_URL=https://t.me/<bot_username>
export const BOT_URL: string = import.meta.env.VITE_TG_BOT_URL || 'https://t.me/';

// test mode: photo step can be skipped; disable with VITE_ALLOW_SKIP_PHOTOS=0
export const ALLOW_SKIP_PHOTOS: boolean = import.meta.env.VITE_ALLOW_SKIP_PHOTOS !== '0';
