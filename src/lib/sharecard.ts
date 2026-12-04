import { Capacitor } from '@capacitor/core';
import type { Run } from '../core/types';
import { fmtDist, fmtDuration, fmtPace, paceLabel, type Units } from '../core/units';
import type { Recap } from './recap';

/**
 * Draws a story-sized (1080×1920) result image for a run and hands it to the share
 * sheet. Characters are passed in as live <svg> nodes and rasterised here.
 */
const W = 1080, H = 1920;
const FONT = "'Figtree Variable', Figtree, system-ui, sans-serif";

function svgImage(node: SVGElement, px: number): Promise<HTMLImageElement> {
  const clone = node.cloneNode(true) as SVGElement;
  clone.setAttribute('width', String(px));
  clone.setAttribute('height', String(px));
  clone.removeAttribute('class');
  const xml = new XMLSerializer().serializeToString(clone);
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxW && line) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function drawCard(run: Run, rc: Recap, u: Units, art: SVGElement[]): Promise<Blob> {
  try { await document.fonts.load(`900 100px ${FONT}`); } catch { /* fall back to system font */ }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const bg = rc.win ? '#ffe100' : '#0a0a0a';
  const fg = rc.win ? '#0a0a0a' : '#ffffff';
  const soft = rc.win ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.65)';
  const panel = rc.win ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.1)';
  const accent = rc.win ? '#0a0a0a' : '#ffe100';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  // header
  ctx.fillStyle = fg;
  ctx.font = `900 76px ${FONT}`;
  ctx.fillText('chase.', 80, 170);
  ctx.font = `700 38px ${FONT}`;
  ctx.fillStyle = soft;
  ctx.textAlign = 'right';
  ctx.fillText(new Date(run.startedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), W - 80, 165);
  ctx.textAlign = 'left';

  // headline
  ctx.fillStyle = fg;
  ctx.font = `900 124px ${FONT}`;
  let y = 400;
  for (const line of wrap(ctx, rc.title, W - 160).slice(0, 2)) { ctx.fillText(line, 76, y); y += 126; }
  ctx.font = `700 46px ${FONT}`;
  ctx.fillStyle = soft;
  for (const line of rc.lines.slice(0, 2)) { ctx.fillText(line, 80, y - 40); y += 60; }

  // the number
  ctx.fillStyle = accent;
  ctx.font = `900 400px ${FONT}`;
  const dist = fmtDist(run.distance, u);
  const dw = ctx.measureText(dist).width;
  const scale = Math.min(1, (W - 330) / dw);
  ctx.save();
  ctx.translate(64, 1030);
  ctx.scale(scale, scale);
  ctx.fillText(dist, 0, 0);
  ctx.restore();
  ctx.fillStyle = fg;
  ctx.font = `900 64px ${FONT}`;
  ctx.fillText(u === 'mi' ? 'MI' : 'KM', 64 + dw * scale + 24, 1030);

  // stats
  const enc = run.chase?.zombies?.encounters.filter((e) => !e.skipped) ?? [];
  const stats: [string, string][] = [
    [fmtDuration(run.movingTime), 'TIME'],
    [`${fmtPace(run.movingTime ? run.distance / run.movingTime : 0, u)}`, `PACE ${paceLabel(u).toUpperCase()}`],
    enc.length ? [`${enc.filter((e) => e.escaped).length}/${enc.length}`, 'ZOMBIES ESCAPED'] : [String(run.calories), 'CALORIES'],
  ];
  stats.forEach(([v, l], i) => {
    const x = 80 + i * 320;
    ctx.fillStyle = fg;
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText(v, x, 1190);
    ctx.fillStyle = soft;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(l, x, 1238);
  });

  // route
  const px = 80, py = 1300, pw = W - 160, ph = 400;
  ctx.fillStyle = panel;
  roundRect(ctx, px, py, pw, ph, 48);
  ctx.fill();
  if (run.route.length > 1) {
    let a = Infinity, b = -Infinity, cMin = Infinity, d = -Infinity;
    for (const [la, lo] of run.route) { a = Math.min(a, la); b = Math.max(b, la); cMin = Math.min(cMin, lo); d = Math.max(d, lo); }
    const k = Math.cos((((a + b) / 2) * Math.PI) / 180);
    const sx = (d - cMin) * k || 1e-6, sy = b - a || 1e-6;
    const s = Math.min((pw - 120) / sx, (ph - 120) / sy);
    const ox = px + (pw - sx * s) / 2, oy = py + (ph - sy * s) / 2;
    ctx.beginPath();
    run.route.forEach(([la, lo], i) => {
      const X = ox + (lo - cMin) * k * s, Y = py + ph - (oy - py) - (la - a) * s;
      if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    });
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = fg; ctx.lineWidth = 12;
    ctx.stroke();
  }

  // the cast, overlapping the top edge of the route panel
  const imgs = await Promise.all(art.slice(0, 4).map((n) => svgImage(n, 220).catch(() => null)));
  let ax = W - 70;
  for (const img of imgs.reverse()) {
    if (!img) continue;
    ax -= 190;
    ctx.drawImage(img, ax, py + ph - 150, 220, 220);
  }

  // footer
  ctx.fillStyle = soft;
  ctx.font = `800 36px ${FONT}`;
  ctx.fillText('Run like someone’s chasing you.', 80, H - 80);

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no image'))), 'image/png'));
}

/** Share sheet with the image when possible; otherwise save it. */
export async function shareImage(blob: Blob, text: string): Promise<'shared' | 'saved' | 'failed'> {
  const name = 'chase-run.png';
  try {
    if (Capacitor.isNativePlatform()) {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
      const data = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result).split(',')[1]);
        r.onerror = rej;
        r.readAsDataURL(blob);
      });
      const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
      await Share.share({ text, files: [uri] });
      return 'shared';
    }
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return 'shared'; }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'failed';
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return 'saved';
  } catch { return 'failed'; }
}
