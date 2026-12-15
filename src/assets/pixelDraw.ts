export function createPixelCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  w = 1,
  h = 1,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

export function mirrorPx(
  ctx: CanvasRenderingContext2D,
  wCanvas: number,
  x: number,
  y: number,
  color: string,
  w = 1,
  h = 1,
): void {
  px(ctx, x, y, color, w, h);
  px(ctx, wCanvas - x - w, y, color, w, h);
}

export function drawCirclePx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

export function applyOutline(
  canvas: HTMLCanvasElement,
  outlineHex = '#1A1423',
): HTMLCanvasElement {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const src = ctx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  out.data.set(src.data);

  const rOut = parseInt(outlineHex.slice(1, 3), 16);
  const gOut = parseInt(outlineHex.slice(3, 5), 16);
  const bOut = parseInt(outlineHex.slice(5, 7), 16);

  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return src.data[(y * w + x) * 4 + 3] > 20;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src.data[idx + 3] <= 20) {
        if (
          isOpaque(x - 1, y) ||
          isOpaque(x + 1, y) ||
          isOpaque(x, y - 1) ||
          isOpaque(x, y + 1)
        ) {
          out.data[idx] = rOut;
          out.data[idx + 1] = gOut;
          out.data[idx + 2] = bOut;
          out.data[idx + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

export function makeIdleBounceFrame(source: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, ctx } = createPixelCanvas(source.width, source.height);
  // Shift sprite 1px down for breathing idle frame
  ctx.drawImage(source, 0, 1);
  return canvas;
}

export function makeHitFlashFrame(source: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, ctx } = createPixelCanvas(source.width, source.height);
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] > 10) {
      img.data[i] = 255;
      img.data[i + 1] = 250;
      img.data[i + 2] = 245;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function drawChibiBase(
  ctx: CanvasRenderingContext2D,
  opts: {
    skin: string;
    body: string;
    bodyShade: string;
    pants?: string;
    shoes?: string;
    eyes?: string;
    blush?: string;
  },
): void {
  // Ground shadow handled by Three.js shadow map; keep bottom aligned y=30
  const pants = opts.pants ?? '#2B293D';
  const shoes = opts.shoes ?? '#1F1A2C';
  // Legs / boots (y 25..29)
  px(ctx, 11, 25, pants, 4, 3);
  px(ctx, 17, 25, pants, 4, 3);
  px(ctx, 10, 28, shoes, 5, 2);
  px(ctx, 17, 28, shoes, 5, 2);

  // Torso (y 17..24)
  px(ctx, 10, 17, opts.body, 12, 8);
  px(ctx, 10, 22, opts.bodyShade, 12, 3);
  // Arms
  px(ctx, 7, 18, opts.body, 3, 5);
  px(ctx, 22, 18, opts.body, 3, 5);
  px(ctx, 7, 23, opts.skin, 3, 2);
  px(ctx, 22, 23, opts.skin, 3, 2);

  // Big Chibi Head (45% ratio, y 5..16)
  px(ctx, 9, 6, opts.skin, 14, 11);
  px(ctx, 8, 8, opts.skin, 16, 8);
  // Eyes
  const eyeColor = opts.eyes ?? '#1A1423';
  px(ctx, 12, 11, eyeColor, 2, 3);
  px(ctx, 18, 11, eyeColor, 2, 3);
  px(ctx, 12, 11, '#FFFFFF', 1, 1);
  px(ctx, 18, 11, '#FFFFFF', 1, 1);

  if (opts.blush) {
    px(ctx, 10, 14, opts.blush, 2, 1);
    px(ctx, 20, 14, opts.blush, 2, 1);
  }
}
