import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Mascot } from '../components/Mascot';

/**
 * Builds a pretty 1080×1350 share card (Instagram / WhatsApp friendly) entirely in the browser.
 * Only the text passed in is drawn — nothing else from the journal leaves the device.
 */
export interface CardContent {
  eyebrow: string;
  title: string;
  lines: string[];
  theme?: 'dusk' | 'mint' | 'butter' | 'lavender';
}

const THEMES = {
  dusk: ['#FFF3DC', '#FFE1D1', '#EFE2FF'],
  mint: ['#FFF6D6', '#DDF4E7', '#C9EDD9'],
  butter: ['#FFF8E1', '#FFF3C4', '#FFE9DA'],
  lavender: ['#FFE9DA', '#EFE7FF', '#DDD0FF'],
};

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      out.push(line);
      line = w;
    } else line = test;
  }
  if (line) out.push(line);
  return out;
}

async function lumiImage(): Promise<HTMLImageElement | null> {
  // Render Lumi on its own, so the card has the mascot whatever screen it was made from.
  const markup = renderToStaticMarkup(createElement(Mascot, { state: 'celebrating', size: 260 }))
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
    .replace(/ class="[^"]*"/g, '');
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    return null;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function makeCard(c: CardContent): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  await Promise.all([document.fonts.load('600 80px Fredoka'), document.fonts.load('600 40px "Nunito Sans"')]).catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const t = THEMES[c.theme ?? 'dusk'];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, t[0]);
  g.addColorStop(0.55, t[1]);
  g.addColorStop(1, t[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // confetti dots
  const dots = ['#FF8A73', '#FFE08A', '#C9B4FF', '#BCDCFF', '#BDEED6'];
  for (let i = 0; i < 40; i++) {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = dots[i % dots.length];
    ctx.beginPath();
    ctx.arc((i * 263) % W, (i * 149) % 520, 6 + (i % 5) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;


  // card, sized to its text
  const x = 70;
  const cw = W - 140;
  ctx.font = '600 72px Fredoka, sans-serif';
  const titleLines = wrap(ctx, c.title, cw - 120).slice(0, 3);
  ctx.font = '600 40px "Nunito Sans", sans-serif';
  const bodyLines = c.lines.map((para) => wrap(ctx, para, cw - 120));
  const bodyH = bodyLines.reduce((h, ls) => h + ls.length * 56 + 18, 0);
  const maxCh = H - 420 - 170;
  const ch = Math.min(maxCh, Math.max(380, 150 + titleLines.length * 82 + 20 + bodyH + 50));
  const y = 420 + Math.round((maxCh - ch) / 2);
  const lumi = await lumiImage();
  if (lumi) ctx.drawImage(lumi, W - 360, Math.max(30, y - 300), 260, 280);
  ctx.fillStyle = '#E0CCA9';
  ctx.beginPath();
  ctx.roundRect(x, y + 12, cw, ch, 48);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(x, y, cw, ch, 48);
  ctx.fill();

  ctx.fillStyle = '#3A2240';
  ctx.font = '700 34px "Nunito Sans", sans-serif';
  ctx.fillText(c.eyebrow.toUpperCase(), x + 60, y + 90);

  ctx.font = '600 72px Fredoka, sans-serif';
  let cy = y + 180;
  for (const l of titleLines) {
    ctx.fillText(l, x + 60, cy);
    cy += 82;
  }
  cy += 20;
  ctx.font = '600 40px "Nunito Sans", sans-serif';
  ctx.fillStyle = '#5B4560';
  for (const para of bodyLines) {
    for (const l of para) {
      if (cy > y + ch - 50) break;
      ctx.fillText(l, x + 60, cy);
      cy += 56;
    }
    cy += 18;
  }

  // footer
  ctx.fillStyle = '#3A2240';
  ctx.font = '600 46px Fredoka, sans-serif';
  ctx.fillText('AfterHours', 70, H - 80);
  ctx.font = '600 32px "Nunito Sans", sans-serif';
  ctx.fillStyle = '#6B5470';
  ctx.fillText('A little time for yourself', 70, H - 38);

  return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Card failed'))), 'image/png'));
}

/** Uses the phone's share sheet when available, otherwise downloads the image. */
export interface ShareRequest {
  blob: Blob;
  filename: string;
  text: string;
}

export function shareText(c: CardContent) {
  return `${c.title}\n${c.lines.join('\n')}\n\n🌙 Made with AfterHours, a little time for yourself: ${window.location.origin}`;
}

/** Phones: the native share sheet (WhatsApp, Instagram, Messages…). Elsewhere: our share menu. */
export async function shareCard(c: CardContent, filename = 'afterhours-card.png'): Promise<'shared' | 'menu' | 'cancelled'> {
  const blob = await makeCard(c);
  const text = shareText(c);
  const file = new File([blob], filename, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'AfterHours', text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  window.dispatchEvent(new CustomEvent<ShareRequest>('ah:share', { detail: { blob, filename, text } }));
  return 'menu';
}

export function shareApp() {
  const text = `I’ve been taking a little time for myself with AfterHours: talk it out with Lumi, keep a private journal, and write a Letter to Spring 💌 ${window.location.origin}`;
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav.share) return nav.share({ title: 'AfterHours', text }).catch(() => {});
  window.dispatchEvent(new CustomEvent<ShareRequest>('ah:share', { detail: { blob: new Blob(), filename: '', text } }));
}
