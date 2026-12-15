// The "share this find" picture: 1080×1920 (9:16), made for Instagram Stories and WhatsApp status,
// and fine in any chat. Drawn in the browser, so nothing about the visitor is sent anywhere.
import type { Grade } from "./scoring";

export const SHARE_CARD_SIZE = { width: 1080, height: 1920 } as const;

const GREEN = "#1d5a3c";
const DEEP = "#123c28";
const PAPER = "#f8f5ea";
const LIME = "#c5ee4f";
const INK = "#16241c";
const MUTED = "#4d6256";
const GRADE_FILL: Record<Grade, string> = {
  great: "#2e8a52",
  ok: "#9bd13a",
  limit: "#e5a732",
  avoid: "#c2362a",
};
const GRADE_TEXT: Record<Grade, string> = { great: PAPER, ok: INK, limit: INK, avoid: PAPER };
const SEGMENTS: Grade[] = ["avoid", "limit", "ok", "great"];
const SANS = 'Archivo, "Helvetica Neue", Arial, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';

export interface ShareCardInput {
  name: string;
  brand: string;
  score: number;
  grade: Grade;
  gradeLabel: string;
  scoreLabel: string;
  findingsTitle: string;
  findings: { good: boolean; text: string }[];
  cta: string;
  imageUrl: string | null;
}

/** Lines of text that fit maxWidth; the last line ends with … when the text is cut. */
export function wrapLines(
  measure: (text: string) => number,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : (words[i] ?? "");
    if (measure(next) <= maxWidth || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = words[i] ?? "";
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && line) lines.push(line);
  const cut = lines.length === maxLines && lines.join(" ").length < words.join(" ").length;
  if (cut) {
    let last = lines[maxLines - 1] ?? "";
    while (last && measure(`${last}…`) > maxWidth) last = last.slice(0, -1).trimEnd();
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

async function loadFonts() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load("900 120px Archivo"),
        document.fonts.load("800 60px Archivo"),
        document.fonts.load("700 34px Archivo"),
        document.fonts.load('600 26px "IBM Plex Mono"'),
      ]),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  } catch {
    // The system font is used instead.
  }
}

/** The product photo, or null when it cannot be read into a canvas (no CORS, offline, slow). */
function loadImage(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 3000);
    image.onload = () => {
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    image.src = url;
  });
}

function barcode(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  // Fixed pattern: the same picture every time.
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.fillStyle = INK;
  for (let cx = x; cx < x + w - 6;) {
    const bar = [3, 3, 4, 6, 8][Math.floor(next() * 5)] ?? 3;
    ctx.fillRect(cx, y, bar, h);
    cx += bar + ([3, 4, 5, 7][Math.floor(next() * 4)] ?? 4);
  }
}

export async function renderShareCard(input: ShareCardInput): Promise<Blob> {
  const { width: W, height: H } = SHARE_CARD_SIZE;
  const [image] = await Promise.all([loadImage(input.imageUrl), loadFonts()]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  const measure = (text: string) => ctx.measureText(text).width;

  // Background: deep green with a light from the top right and a faint barcode pattern.
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.9, 120, 0, W * 0.9, 120, 1100);
  glow.addColorStop(0, "#2f7a50");
  glow.addColorStop(1, "rgba(47,122,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  const shade = ctx.createRadialGradient(0, H, 0, 0, H, 1200);
  shade.addColorStop(0, DEEP);
  shade.addColorStop(1, "rgba(18,60,40,0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = PAPER;
  for (let x = 420; x < W; x += 26) ctx.fillRect(x, 0, x % 3 === 0 ? 6 : 3, H);
  ctx.globalAlpha = 1;

  // Brand (clear of the top 250 px that Stories covers).
  const mark = 64;
  roundRect(ctx, 90, 270, mark, mark, 15);
  ctx.fillStyle = GREEN;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(248,245,234,0.3)";
  ctx.stroke();
  ctx.fillStyle = PAPER;
  for (const [bx, bw] of [
    [13, 4],
    [20, 2],
    [25, 6],
    [34, 2],
    [39, 4],
  ] as const) {
    ctx.fillRect(90 + (bx / 64) * mark, 270 + (16 / 64) * mark, (bw / 64) * mark, (32 / 64) * mark);
  }
  ctx.fillStyle = LIME;
  ctx.fillRect(90 + (46 / 64) * mark, 270 + (16 / 64) * mark, (5 / 64) * mark, (32 / 64) * mark);
  ctx.fillStyle = PAPER;
  ctx.font = `800 36px ${SANS}`;
  ctx.textBaseline = "middle";
  ctx.fillText("Scan & Score", 174, 303);

  // The label card.
  const cardX = 90;
  const cardY = 370;
  const cardW = 900;
  const cardH = 800;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 24;
  roundRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  roundRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.stroke();

  const pad = 56;
  let textX = cardX + pad;
  const top = cardY + pad;
  if (image) {
    const size = 150;
    ctx.save();
    roundRect(ctx, textX, top, size, size, 18);
    ctx.clip();
    ctx.fillStyle = "#fff";
    ctx.fillRect(textX, top, size, size);
    const scale = Math.min(size / image.width, size / image.height);
    ctx.drawImage(
      image,
      textX + (size - image.width * scale) / 2,
      top + (size - image.height * scale) / 2,
      image.width * scale,
      image.height * scale,
    );
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    roundRect(ctx, textX, top, size, size, 18);
    ctx.stroke();
    textX += size + 36;
  }
  const textW = cardX + cardW - pad - textX;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = MUTED;
  ctx.font = `600 26px ${MONO}`;
  const brand = input.brand.trim().toUpperCase();
  if (brand) ctx.fillText(wrapLines(measure, brand, textW, 1)[0] ?? "", textX, top + 28);
  ctx.fillStyle = INK;
  ctx.font = `800 58px ${SANS}`;
  const nameLines = wrapLines(measure, input.name, textW, 3);
  nameLines.forEach((line, i) => ctx.fillText(line, textX, top + 90 + i * 64));

  // Score.
  const scoreY = cardY + 540;
  ctx.fillStyle = GREEN;
  ctx.font = `900 250px ${SANS}`;
  ctx.fillText(String(input.score), cardX + pad, scoreY);
  const scoreW = measure(String(input.score));
  ctx.fillStyle = MUTED;
  ctx.font = `800 64px ${SANS}`;
  ctx.fillText("/100", cardX + pad + scoreW + 16, scoreY);
  ctx.font = `600 24px ${MONO}`;
  ctx.fillText(input.scoreLabel.toUpperCase(), cardX + pad + scoreW + 20, scoreY - 90);

  // Grade meter and label.
  const barY = scoreY + 40;
  const segW = (cardW - pad * 2 - 3 * 10) / 4;
  SEGMENTS.forEach((grade, i) => {
    ctx.globalAlpha = grade === input.grade ? 1 : 0.28;
    ctx.fillStyle = GRADE_FILL[grade];
    roundRect(ctx, cardX + pad + i * (segW + 10), barY, segW, 14, 7);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.font = `700 34px ${SANS}`;
  const pillW = Math.min(cardW - pad * 2, measure(input.gradeLabel) + 56);
  roundRect(ctx, cardX + pad, barY + 40, pillW, 62, 31);
  ctx.fillStyle = GRADE_FILL[input.grade];
  ctx.fill();
  ctx.fillStyle = GRADE_TEXT[input.grade];
  ctx.textBaseline = "middle";
  ctx.fillText(
    wrapLines(measure, input.gradeLabel, pillW - 40, 1)[0] ?? "",
    cardX + pad + 28,
    barY + 72,
  );
  ctx.textBaseline = "alphabetic";
  barcode(ctx, cardX + pad, cardY + cardH - pad - 40, cardW - pad * 2, 40);

  // Key findings.
  let y = cardY + cardH + 80;
  ctx.fillStyle = LIME;
  ctx.font = `600 26px ${MONO}`;
  ctx.fillText(input.findingsTitle.toUpperCase(), 90, y);
  y += 30;
  ctx.font = `600 34px ${SANS}`;
  for (const finding of input.findings.slice(0, 3)) {
    const lines = wrapLines(measure, finding.text, W - 90 * 2 - 70, 2);
    const rowH = 30 + lines.length * 42;
    ctx.fillStyle = finding.good ? LIME : "#f0a58f";
    ctx.beginPath();
    ctx.arc(90 + 16, y + 40, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PAPER;
    lines.forEach((line, i) => ctx.fillText(line, 90 + 70, y + 54 + i * 42));
    y += rowH + 16;
  }

  // Footer.
  ctx.fillStyle = LIME;
  ctx.font = `800 40px ${SANS}`;
  ctx.fillText(input.cta, 90, y + 44);
  ctx.fillStyle = "rgba(248,245,234,0.8)";
  ctx.font = `600 30px ${MONO}`;
  ctx.fillText("scanandscore.com", 90, y + 94);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/png"),
  );
}
