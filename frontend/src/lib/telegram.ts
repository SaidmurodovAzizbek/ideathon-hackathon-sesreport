export interface TgWebApp {
  ready(): void;
  expand(): void;
  close(): void;
  sendData(data: string): void;
  setHeaderColor?(c: string): void;
  setBackgroundColor?(c: string): void;
  initData: string;
  initDataUnsafe?: { user?: { first_name?: string } };
  colorScheme?: 'light' | 'dark';
  platform?: string;
  HapticFeedback?: { selectionChanged(): void; notificationOccurred(t: 'success' | 'error' | 'warning'): void; impactOccurred(s: 'light' | 'medium'): void };
}

declare global {
  interface Window {
    Telegram?: { WebApp: TgWebApp };
  }
}

let loading: Promise<TgWebApp | null> | null = null;

export function loadTelegram(): Promise<TgWebApp | null> {
  if (window.Telegram?.WebApp) return Promise.resolve(window.Telegram.WebApp);
  loading ??= new Promise((res) => {
    const s = document.createElement('script');
    s.src = 'https://telegram.org/js/telegram-web-app.js';
    s.async = true;
    s.onload = () => res(window.Telegram?.WebApp ?? null);
    s.onerror = () => res(null);
    document.head.appendChild(s);
    setTimeout(() => res(window.Telegram?.WebApp ?? null), 3000);
  });
  return loading;
}

/** initData is empty outside Telegram */
export const insideTelegram = (tg: TgWebApp | null) => !!tg && !!tg.initData && tg.platform !== 'unknown';

export type BotReportPayload = {
  storeId?: string;
  newStore?: { name: string; address: string; lat: number; lng: number; kind: string };
  product: string;
  category: string;
  expiredOn: string;
  note: string;
  lat?: number;
  lng?: number;
  photosTakenAt: string[];
  videoTakenAt?: string;
};

/** Send the report with live photos & optional live video to the bot's HTTP endpoint, signed by initData */
export async function submitToBot(
  tg: TgWebApp,
  payload: BotReportPayload,
  photos: string[],
  video?: string,
): Promise<{ id: number }> {
  const fd = new FormData();
  fd.append('initData', tg.initData);
  fd.append('payload', JSON.stringify(payload));
  for (const [i, url] of photos.entries()) fd.append(`photo${i}`, await (await fetch(url)).blob(), `photo${i}.jpg`);
  if (video) {
    const vb = await (await fetch(video)).blob();
    const ext = vb.type.includes('mp4') ? 'mp4' : 'webm';
    fd.append('video0', vb, `video0.${ext}`);
  }
  let res: Response;
  try {
    res = await fetch('/api/webapp/report', { method: 'POST', body: fd });
  } catch {
    throw new Error("Bot serveriga ulanib bo'lmadi. Internetni tekshiring.");
  }
  const j = await res.json().catch(() => ({ ok: false, error: `Server xatosi (${res.status})` }));
  if (!j.ok) throw new Error(j.error || 'Xatolik');
  return { id: j.id };
}
