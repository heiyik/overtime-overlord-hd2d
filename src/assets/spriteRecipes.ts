import {
  applyOutline,
  createPixelCanvas,
  drawChibiBase,
  drawCirclePx,
  makeHitFlashFrame,
  makeIdleBounceFrame,
  px,
} from './pixelDraw';

export interface SpriteFrames {
  idle0: HTMLCanvasElement;
  idle1?: HTMLCanvasElement;
  hit?: HTMLCanvasElement;
  active?: HTMLCanvasElement;
  extra?: HTMLCanvasElement; // e.g., hero_sylvie_trapped or torch frames
  extra2?: HTMLCanvasElement;
}

function makeGrassTile(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  px(ctx, 0, 0, '#8AC978', 32, 32);
  // Soft sunlit meadow patches
  px(ctx, 2, 3, '#9BD889', 9, 6);
  px(ctx, 18, 16, '#9BD889', 10, 7);
  px(ctx, 6, 20, '#78B666', 8, 5);
  px(ctx, 20, 4, '#78B666', 6, 4);
  // Tiny grass blades
  px(ctx, 5, 7, '#64A254', 1, 2);
  px(ctx, 7, 6, '#B7EB9D', 1, 2);
  px(ctx, 24, 21, '#64A254', 1, 2);
  px(ctx, 26, 20, '#B7EB9D', 1, 2);
  px(ctx, 14, 12, '#64A254', 1, 2);
  // Cute tiny wildflowers
  px(ctx, 9, 25, '#FFF8D6', 2, 2);
  px(ctx, 10, 26, '#FFB703', 1, 1);
  px(ctx, 25, 9, '#FFD1DC', 2, 2);
  px(ctx, 26, 10, '#FF758F', 1, 1);
  return { idle0: canvas };
}

function makeGrassBrushIcon(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  // Isometric/chibi turf cube icon for Fill Wall brush
  px(ctx, 5, 7, '#8AC978', 22, 10);
  px(ctx, 7, 8, '#A7E395', 18, 4);
  px(ctx, 5, 17, '#A47148', 22, 9);
  px(ctx, 7, 19, '#8B5A3C', 18, 5);
  px(ctx, 5, 16, '#64A254', 22, 2);
  // Cute flowers & spade sparkle
  px(ctx, 10, 10, '#FFF8D6', 2, 2);
  px(ctx, 19, 11, '#FFD1DC', 2, 2);
  const out = applyOutline(canvas);
  return { idle0: out };
}

function makeFloorStone(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  // Warm bright beige sandstone tiles (#E6D5B8 / #D8C3A5) for clear walkable area
  px(ctx, 0, 0, '#E6D5B8', 32, 32);
  // Subtle warm mortar seams
  px(ctx, 0, 0, '#BFA886', 32, 1);
  px(ctx, 0, 16, '#BFA886', 32, 1);
  px(ctx, 15, 0, '#BFA886', 1, 16);
  px(ctx, 31, 16, '#BFA886', 1, 16);
  px(ctx, 7, 16, '#BFA886', 1, 16);
  // Soft highlight bevels & subtle warm variation
  px(ctx, 1, 1, '#EFE2CA', 13, 2);
  px(ctx, 17, 1, '#EFE2CA', 13, 2);
  px(ctx, 8, 17, '#EFE2CA', 14, 2);
  px(ctx, 17, 18, '#D8C3A5', 12, 12);
  px(ctx, 2, 19, '#DECAA9', 5, 11);
  px(ctx, 21, 9, '#CBB390', 4, 1);
  px(ctx, 4, 24, '#CBB390', 5, 1);
  // Tiny subtle clover accent
  px(ctx, 1, 1, '#84C676', 3, 2);
  px(ctx, 2, 3, '#6AB05C', 2, 1);
  px(ctx, 27, 28, '#84C676', 3, 2);
  px(ctx, 26, 29, '#A4E296', 1, 1);
  return { idle0: canvas };
}

function makeFloorCarpet(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  px(ctx, 0, 0, '#D94E5F', 32, 32);
  // Warm golden trim (#FFD45E)
  px(ctx, 0, 0, '#FFD45E', 32, 2);
  px(ctx, 0, 30, '#FFD45E', 32, 2);
  px(ctx, 0, 0, '#FFD45E', 2, 32);
  px(ctx, 30, 0, '#FFD45E', 2, 32);
  // Cheerful royal runner motif
  px(ctx, 4, 4, '#B83B4A', 24, 24);
  px(ctx, 6, 6, '#E86171', 20, 20);
  px(ctx, 14, 12, '#FFD45E', 4, 8);
  px(ctx, 12, 14, '#FFD45E', 8, 4);
  px(ctx, 14, 14, '#D94E5F', 4, 4);
  return { idle0: canvas };
}

function makeFloorSwamp(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  px(ctx, 0, 0, '#43B581', 32, 32);
  px(ctx, 2, 3, '#5FD19A', 11, 7);
  px(ctx, 16, 14, '#5FD19A', 13, 10);
  px(ctx, 4, 20, '#329669', 9, 8);
  // Cute glowing mint bubbles
  drawCirclePx(ctx, 9, 9, 2, 2, '#99F6CC');
  px(ctx, 8, 8, '#FFFFFF', 1, 1);
  drawCirclePx(ctx, 23, 22, 3, 2, '#99F6CC');
  px(ctx, 22, 21, '#FFFFFF', 1, 1);
  px(ctx, 26, 6, '#B8FFE0', 2, 2);
  return { idle0: canvas };
}

function makeFloorEntrance(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  px(ctx, 0, 0, '#D8C3A5', 32, 32);
  px(ctx, 2, 2, '#E6D5B8', 28, 28);
  // Warm stone welcome steps motif
  for (let i = 0; i < 4; i++) {
    px(ctx, 4, 4 + i * 6, '#F4E9D4', 24, 4);
    px(ctx, 4, 8 + i * 6, '#BFA886', 24, 2);
  }
  // Directional chevron pointing south
  px(ctx, 11, 11, '#38BDF8', 10, 2);
  px(ctx, 13, 13, '#38BDF8', 6, 2);
  px(ctx, 15, 15, '#38BDF8', 2, 2);
  return { idle0: canvas };
}

function makeWallBrick(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  // Dark slate stone facade (#4A4E69 / #3A3D56) with bright 2px top highlight lip
  px(ctx, 0, 0, '#3A3D56', 32, 32);
  // Top 2px crisp highlight edge
  px(ctx, 0, 0, '#8D99AE', 32, 2);
  px(ctx, 0, 2, '#27293D', 32, 1);
  // Courses of dark slate masonry blocks
  for (let row = 0; row < 3; row++) {
    const y = 3 + row * 9;
    const h = row === 2 ? 10 : 8;
    px(ctx, 0, y + h, '#27293D', 32, 1);
    const offset = row % 2 === 0 ? 0 : 8;
    for (let x = offset; x < 32; x += 16) {
      px(ctx, x, y, '#27293D', 1, h);
      px(ctx, x + 1, y + 1, '#4A4E69', 14, h - 2);
      px(ctx, x + 2, y + 1, '#5B607D', 12, 1);
    }
  }
  // Bottom contact rim grounding wall onto beige floor
  px(ctx, 0, 30, '#22223B', 32, 2);
  return { idle0: canvas };
}

function makeWallTop(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  // Dark slate stone top face (#3A3D56) + inner masonry blocks (#4A4E69)
  px(ctx, 0, 0, '#3A3D56', 32, 32);
  px(ctx, 3, 3, '#4A4E69', 12, 12);
  px(ctx, 17, 3, '#4A4E69', 12, 12);
  px(ctx, 3, 17, '#4A4E69', 12, 12);
  px(ctx, 17, 17, '#4A4E69', 12, 12);
  px(ctx, 15, 2, '#27293D', 2, 28);
  px(ctx, 2, 15, '#27293D', 28, 2);
  // Crisp 2px bright highlight border (#8D99AE) on all 4 edges
  px(ctx, 0, 0, '#8D99AE', 32, 2);
  px(ctx, 0, 30, '#8D99AE', 32, 2);
  px(ctx, 0, 0, '#8D99AE', 2, 32);
  px(ctx, 30, 0, '#8D99AE', 2, 32);
  // Corner bright pixels for sharp voxel rim
  px(ctx, 0, 0, '#B8C4D8', 2, 2);
  px(ctx, 30, 0, '#B8C4D8', 2, 2);
  px(ctx, 0, 30, '#B8C4D8', 2, 2);
  px(ctx, 30, 30, '#B8C4D8', 2, 2);
  return { idle0: canvas };
}

function makeDemonCore(): SpriteFrames {
  const makeFrame = (offsetY: number): HTMLCanvasElement => {
    const { canvas, ctx } = createPixelCanvas(64, 64);
    // Golden base pedestal
    px(ctx, 16, 48, '#9A6B22', 32, 8);
    px(ctx, 18, 46, '#E5B84B', 28, 4);
    px(ctx, 22, 43, '#FFF0A8', 20, 3);
    px(ctx, 12, 54, '#6E4A16', 40, 6);
    // Purple crystal orb (#9D4EDD)
    const cy = 24 + offsetY;
    drawCirclePx(ctx, 32, cy, 14, 15, '#5A189A');
    drawCirclePx(ctx, 32, cy, 12, 13, '#9D4EDD');
    drawCirclePx(ctx, 29, cy - 3, 7, 8, '#C77DFF');
    drawCirclePx(ctx, 27, cy - 6, 3, 4, '#F3D9FF');
    // Floating runes
    px(ctx, 13, cy + 2, '#E0AAFF', 3, 3);
    px(ctx, 48, cy - 3, '#E0AAFF', 3, 3);
    return applyOutline(canvas);
  };
  return { idle0: makeFrame(0), idle1: makeFrame(-2) };
}

function makeOverlord(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  // Burgundy fur cloak + white shirt + red tie
  drawChibiBase(ctx, {
    skin: '#D6B9FF',
    body: '#F8F9FA',
    bodyShade: '#D0D6E0',
    pants: '#1D1A2B',
    shoes: '#110E1A',
    eyes: '#FFD166',
  });
  // Red tie
  px(ctx, 15, 17, '#E63946', 2, 6);
  // Burgundy cloak shoulders & fur trim
  px(ctx, 7, 16, '#7B1E3A', 4, 9);
  px(ctx, 21, 16, '#7B1E3A', 4, 9);
  px(ctx, 9, 15, '#E9D8E4', 14, 3);
  // Crooked golden horned crown
  px(ctx, 9, 4, '#E5B84B', 14, 3);
  px(ctx, 8, 2, '#FFD166', 2, 4);
  px(ctx, 22, 1, '#FFD166', 2, 5);
  px(ctx, 15, 3, '#E63946', 2, 2);
  // Left hand: Financial Clipboard
  px(ctx, 3, 18, '#B07D4F', 5, 7);
  px(ctx, 4, 19, '#FFF8E7', 3, 5);
  // Right hand: Skull Staff
  px(ctx, 25, 10, '#6F4E37', 2, 18);
  px(ctx, 24, 7, '#F8F9FA', 4, 4);
  px(ctx, 25, 8, '#E63946', 1, 1);
  px(ctx, 27, 8, '#E63946', 1, 1);

  const outlined = applyOutline(canvas);
  return {
    idle0: outlined,
    idle1: makeIdleBounceFrame(outlined),
    hit: makeHitFlashFrame(outlined),
  };
}

function makeTorch(): SpriteFrames {
  const makeFrame = (phase: number): HTMLCanvasElement => {
    const { canvas, ctx } = createPixelCanvas(16, 24);
    // Iron handle
    px(ctx, 7, 11, '#4A465C', 2, 10);
    px(ctx, 5, 10, '#6E6885', 6, 3);
    // Flame (#FF5400 -> #FFBD00 -> #FFF3B0)
    const tipX = phase === 0 ? 7 : phase === 1 ? 8 : 6;
    px(ctx, 5, 6, '#FF5400', 6, 4);
    px(ctx, 6, 3, '#FF5400', 4, 4);
    px(ctx, tipX, 1, '#FF5400', 2, 3);
    px(ctx, 6, 5, '#FFBD00', 4, 4);
    px(ctx, 7, 4, '#FFF3B0', 2, 4);
    return applyOutline(canvas);
  };
  return { idle0: makeFrame(0), extra: makeFrame(1), extra2: makeFrame(2) };
}

function makeTrapSpike(): SpriteFrames {
  const { canvas: idle, ctx: cIdle } = createPixelCanvas(32, 32);
  px(cIdle, 2, 2, '#2B293D', 28, 28);
  px(cIdle, 4, 4, '#4B4863', 24, 24);
  for (const sx of [8, 20]) {
    for (const sy of [8, 20]) {
      px(cIdle, sx, sy, '#161421', 4, 4);
      px(cIdle, sx + 1, sy + 1, '#8D99AE', 2, 2);
    }
  }

  const { canvas: active, ctx: cAct } = createPixelCanvas(32, 32);
  cAct.drawImage(idle, 0, 0);
  for (const sx of [7, 19]) {
    for (const sy of [6, 18]) {
      px(cAct, sx + 2, sy - 3, '#E5E7EB', 2, 9);
      px(cAct, sx + 1, sy + 1, '#CBD5E1', 4, 5);
      px(cAct, sx + 2, sy - 3, '#DC2626', 2, 2); // blood tip
    }
  }
  return { idle0: idle, active };
}

function makeTrapSlimePad(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawCirclePx(ctx, 16, 16, 12, 10, '#2D6A4F');
  drawCirclePx(ctx, 16, 16, 10, 8, '#52B788');
  drawCirclePx(ctx, 12, 13, 3, 2, '#95D5B2');
  px(ctx, 11, 12, '#FFFFFF', 2, 1);
  px(ctx, 21, 18, '#FFFFFF', 2, 2);
  return { idle0: applyOutline(canvas) };
}

function makeTrapArrowWall(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  px(ctx, 4, 4, '#584B3E', 24, 24);
  px(ctx, 6, 6, '#9C6644', 20, 20);
  px(ctx, 8, 8, '#7F5539', 16, 16);
  // Glowing red beast eyes
  px(ctx, 9, 10, '#EF233C', 3, 3);
  px(ctx, 20, 10, '#EF233C', 3, 3);
  // Arrow mouth slit
  px(ctx, 11, 17, '#1A1423', 10, 5);
  px(ctx, 15, 18, '#FFD166', 2, 3);
  return { idle0: applyOutline(canvas) };
}

function makeTrapSpring(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawCirclePx(ctx, 16, 16, 12, 12, '#8D1B22');
  drawCirclePx(ctx, 16, 16, 10, 10, '#E63946');
  // White directional arrow pointing North (-Z / up)
  px(ctx, 14, 9, '#FFFFFF', 4, 14);
  px(ctx, 12, 11, '#FFFFFF', 8, 3);
  px(ctx, 10, 13, '#FFFFFF', 12, 2);
  return { idle0: applyOutline(canvas) };
}

function makeTrapFlameVent(): SpriteFrames {
  const { canvas: idle, ctx: cIdle } = createPixelCanvas(32, 32);
  px(cIdle, 4, 4, '#2B2228', 24, 24);
  px(cIdle, 6, 6, '#6A1B21', 20, 20);
  px(cIdle, 9, 8, '#FFB703', 3, 3);
  px(cIdle, 20, 8, '#FFB703', 3, 3);
  px(cIdle, 10, 15, '#1A1423', 12, 8);
  px(cIdle, 12, 17, '#FF5400', 8, 4);

  const { canvas: active, ctx: cAct } = createPixelCanvas(32, 96);
  drawCirclePx(cAct, 16, 78, 10, 14, '#FF5400');
  drawCirclePx(cAct, 16, 52, 11, 22, '#FF7B00');
  drawCirclePx(cAct, 16, 30, 8, 22, '#FFBD00');
  drawCirclePx(cAct, 16, 46, 5, 28, '#FFF3B0');
  return { idle0: applyOutline(idle), active };
}

function makeTrapGravityRune(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  for (let a = 0; a < 32; a++) {
    const rad = (a / 32) * Math.PI * 2;
    const x = Math.round(16 + Math.cos(rad) * 12);
    const y = Math.round(16 + Math.sin(rad) * 12);
    px(ctx, x, y, '#9D4EDD', 2, 2);
    const ix = Math.round(16 + Math.cos(rad) * 7);
    const iy = Math.round(16 + Math.sin(rad) * 7);
    px(ctx, ix, iy, '#E0AAFF', 1, 1);
  }
  px(ctx, 14, 10, '#C77DFF', 4, 12);
  px(ctx, 10, 14, '#C77DFF', 12, 4);
  px(ctx, 15, 15, '#FFFFFF', 2, 2);
  return { idle0: canvas };
}

function makeChest(
  bodyColor: string,
  trimColor: string,
  claspColor: string,
  kind: 'wood' | 'poison' | 'mimic' | 'gold',
): SpriteFrames {
  const { canvas: closed, ctx: cC } = createPixelCanvas(32, 32);
  px(cC, 6, 12, bodyColor, 20, 15);
  px(cC, 6, 10, trimColor, 20, 4);
  px(cC, 6, 17, trimColor, 20, 2);
  px(cC, 6, 12, trimColor, 2, 15);
  px(cC, 24, 12, trimColor, 2, 15);
  px(cC, 14, 15, claspColor, 4, 5);
  if (kind === 'poison') {
    px(cC, 15, 16, '#E2E8F0', 2, 2); // tiny skull clasp
  }
  if (kind === 'gold') {
    px(cC, 15, 16, '#E63946', 2, 2); // ruby gem
    px(cC, 9, 7, '#FFF3B0', 2, 2);
    px(cC, 22, 8, '#FFF3B0', 2, 2);
  }

  const { canvas: open, ctx: cO } = createPixelCanvas(32, 32);
  px(cO, 6, 16, bodyColor, 20, 11);
  px(cO, 6, 16, trimColor, 20, 2);
  px(cO, 7, 13, '#1A1423', 18, 4);
  px(cO, 6, 7, bodyColor, 20, 6);
  px(cO, 6, 7, trimColor, 20, 2);
  if (kind === 'mimic') {
    // Fanged jaws & long pink tongue
    for (let tx = 8; tx < 24; tx += 3) {
      px(cO, tx, 12, '#FFFFFF', 2, 2);
      px(cO, tx + 1, 16, '#FFFFFF', 2, 2);
    }
    px(cO, 13, 14, '#FF4D6D', 6, 9);
    px(cO, 14, 21, '#FF758F', 4, 4);
    px(cO, 11, 9, '#FFD166', 2, 2);
    px(cO, 19, 9, '#FFD166', 2, 2);
  } else if (kind === 'poison') {
    drawCirclePx(cO, 16, 12, 5, 3, '#7209B7');
    drawCirclePx(cO, 16, 10, 3, 2, '#80ED99');
  } else {
    px(cO, 10, 14, '#FFD166', 12, 3);
  }

  return {
    idle0: applyOutline(closed),
    active: applyOutline(open),
  };
}

function makeMonsterSlime(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawCirclePx(ctx, 16, 20, 10, 8, '#219EBC');
  drawCirclePx(ctx, 16, 19, 9, 7, '#4CC9F0');
  px(ctx, 10, 14, '#90E0EF', 4, 3);
  // White "Victory" headband
  px(ctx, 7, 14, '#FFFFFF', 18, 3);
  px(ctx, 25, 15, '#FFFFFF', 3, 2);
  px(ctx, 14, 15, '#E63946', 4, 1); // headband emblem
  // Sleepy dark eye circles + eyes
  px(ctx, 11, 20, '#1D3557', 3, 2);
  px(ctx, 18, 20, '#1D3557', 3, 2);
  px(ctx, 12, 19, '#1A1423', 2, 2);
  px(ctx, 19, 19, '#1A1423', 2, 2);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeMonsterGoblin(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, {
    skin: '#70E000',
    body: '#6B4F3B',
    bodyShade: '#4A3628',
    eyes: '#FFBE0B',
  });
  // Yellow construction hard hat
  px(ctx, 8, 4, '#FFD166', 16, 5);
  px(ctx, 6, 8, '#F4A261', 20, 2);
  // Wooden bow on right
  px(ctx, 24, 13, '#8B5A2B', 2, 12);
  px(ctx, 23, 14, '#E5E7EB', 1, 10);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeMonsterSkeleton(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, {
    skin: '#F8F9FA',
    body: '#1D3557',
    bodyShade: '#14243D',
    eyes: '#1A1423',
  });
  // Security uniform peaked cap
  px(ctx, 9, 4, '#1D3557', 14, 4);
  px(ctx, 8, 7, '#0B132B', 16, 2);
  px(ctx, 14, 5, '#FFD166', 4, 2);
  // Riot shield (left) & baton
  px(ctx, 3, 15, '#212529', 6, 12);
  px(ctx, 4, 18, '#4CC9F0', 4, 2);
  px(ctx, 24, 17, '#343A40', 2, 7);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeMonsterSuccubus(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, {
    skin: '#FCE4EC',
    body: '#2B2D42',
    bodyShade: '#1A1B29',
    eyes: '#F72585',
  });
  // Pink-purple hair (#F72585)
  px(ctx, 8, 4, '#F72585', 16, 5);
  px(ctx, 7, 7, '#F72585', 3, 10);
  px(ctx, 22, 7, '#F72585', 3, 10);
  // Black-rimmed HR glasses
  px(ctx, 11, 11, '#111111', 4, 3);
  px(ctx, 17, 11, '#111111', 4, 3);
  px(ctx, 15, 12, '#111111', 2, 1);
  px(ctx, 12, 12, '#A8DADC', 2, 1);
  px(ctx, 18, 12, '#A8DADC', 2, 1);
  // Little devil wings
  px(ctx, 4, 17, '#7209B7', 3, 5);
  px(ctx, 25, 17, '#7209B7', 3, 5);
  // KPI clipboard
  px(ctx, 22, 20, '#FFFFFF', 5, 5);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeMonsterGargoyle(): SpriteFrames {
  const buildGargoyle = (redEyes: boolean): HTMLCanvasElement => {
    const { canvas, ctx } = createPixelCanvas(32, 32);
    // Stone wings
    px(ctx, 4, 10, '#495057', 6, 12);
    px(ctx, 22, 10, '#495057', 6, 12);
    px(ctx, 6, 8, '#6C757D', 4, 10);
    px(ctx, 22, 8, '#6C757D', 4, 10);
    // Crouched stone body & head
    px(ctx, 10, 15, '#6C757D', 12, 13);
    px(ctx, 10, 7, '#ADB5BD', 12, 9);
    // Horns
    px(ctx, 9, 4, '#495057', 3, 4);
    px(ctx, 20, 4, '#495057', 3, 4);
    // Eyes
    const eye = redEyes ? '#FF0000' : '#343A40';
    px(ctx, 12, 11, eye, 2, 2);
    px(ctx, 18, 11, eye, 2, 2);
    return applyOutline(canvas);
  };
  const statue = buildGargoyle(false);
  const attack = buildGargoyle(true);
  return {
    idle0: statue,
    idle1: attack,
    active: attack,
    hit: makeHitFlashFrame(attack),
  };
}

function makeMonsterLich(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  // Floating black & gold robe
  px(ctx, 9, 15, '#1A1423', 14, 13);
  px(ctx, 9, 15, '#FFD166', 14, 2);
  px(ctx, 15, 17, '#FFD166', 2, 10);
  // Skull head
  px(ctx, 10, 5, '#F8F9FA', 12, 10);
  px(ctx, 12, 9, '#7209B7', 2, 2);
  px(ctx, 18, 9, '#7209B7', 2, 2);
  // Floating coin runes
  px(ctx, 4, 11, '#FFD166', 3, 3);
  px(ctx, 25, 11, '#FFD166', 3, 3);
  px(ctx, 14, 1, '#FFD166', 4, 3);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeAdvWarrior(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, { skin: '#FFD7BA', body: '#6D4C3D', bodyShade: '#4B3227' });
  // Iron pot helmet
  px(ctx, 8, 4, '#ADB5BD', 16, 6);
  px(ctx, 6, 8, '#8D99AE', 20, 2);
  // Sword + wood shield
  px(ctx, 4, 17, '#8B5A2B', 4, 8);
  px(ctx, 24, 13, '#E2E8F0', 2, 10);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeAdvRogue(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, { skin: '#FFD7BA', body: '#2D6A4F', bodyShade: '#1B4332' });
  // Green hood + sack + twin daggers
  px(ctx, 8, 4, '#2D6A4F', 16, 7);
  px(ctx, 21, 16, '#B07D4F', 6, 9);
  px(ctx, 4, 19, '#CBD5E1', 3, 5);
  px(ctx, 24, 21, '#CBD5E1', 3, 4);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeAdvMage(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, { skin: '#FFD7BA', body: '#3A86FF', bodyShade: '#1D5FD6' });
  // Pointed blue wizard hat
  px(ctx, 6, 8, '#3A86FF', 20, 2);
  px(ctx, 10, 4, '#3A86FF', 12, 5);
  px(ctx, 13, 1, '#3A86FF', 6, 4);
  // Staff
  px(ctx, 24, 11, '#8B5A2B', 2, 17);
  px(ctx, 23, 9, '#90E0EF', 4, 3);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeAdvCleric(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, { skin: '#FFD7BA', body: '#F8F9FA', bodyShade: '#DEE2E6' });
  px(ctx, 9, 5, '#FFF3B0', 14, 4);
  // Golden cross scepter
  px(ctx, 24, 11, '#FFD166', 2, 17);
  px(ctx, 22, 13, '#FFD166', 6, 2);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeAdvTank(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, { skin: '#ADB5BD', body: '#6C757D', bodyShade: '#495057' });
  px(ctx, 8, 4, '#CED4DA', 16, 8);
  px(ctx, 11, 9, '#1A1423', 10, 2);
  // Huge tower shield
  px(ctx, 3, 13, '#8D99AE', 8, 15);
  px(ctx, 5, 16, '#FFD166', 4, 9);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeAdvSapper(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, {
    skin: '#FFD7BA',
    body: '#9C6644',
    bodyShade: '#7F5539',
    blush: '#E63946',
  });
  // Goggles
  px(ctx, 9, 8, '#6F4E37', 14, 3);
  px(ctx, 11, 8, '#90E0EF', 4, 3);
  px(ctx, 17, 8, '#90E0EF', 4, 3);
  // Red powder keg on back
  px(ctx, 21, 14, '#D62828', 7, 10);
  px(ctx, 21, 16, '#FFD166', 7, 2);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeHeroLeon(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, { skin: '#FFE5D9', body: '#F8F9FA', bodyShade: '#D0D6E0' });
  // Bright blue spiky hair (#00B4D8)
  px(ctx, 8, 3, '#00B4D8', 16, 6);
  px(ctx, 10, 1, '#48CAE4', 4, 3);
  px(ctx, 16, 2, '#48CAE4', 5, 2);
  // White & gold hero cloak
  px(ctx, 7, 16, '#E5B84B', 18, 2);
  // Shining holy sword
  px(ctx, 24, 8, '#90E0EF', 3, 15);
  px(ctx, 23, 21, '#FFD166', 5, 2);
  // Sparkle
  px(ctx, 4, 6, '#FFF3B0', 2, 2);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeHeroSylvie(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, { skin: '#FFF0F3', body: '#F8F9FA', bodyShade: '#E0E1DD' });
  // Silver twin-tails (#E0E1DD) + pointed elf ears
  px(ctx, 8, 4, '#E0E1DD', 16, 5);
  px(ctx, 5, 7, '#E0E1DD', 4, 14);
  px(ctx, 23, 7, '#E0E1DD', 4, 14);
  px(ctx, 6, 11, '#FFF0F3', 3, 2);
  px(ctx, 23, 11, '#FFF0F3', 3, 2);
  // Gold robe trim + crescent ruby staff
  px(ctx, 10, 17, '#E5B84B', 12, 2);
  px(ctx, 25, 9, '#8B5A2B', 2, 19);
  px(ctx, 24, 5, '#FFD166', 4, 4);
  px(ctx, 25, 6, '#E63946', 2, 2);
  const out = applyOutline(canvas);

  // Special frame: hero_sylvie_trapped (bitten by mimic, legs kicking in the air!)
  const { canvas: trapped, ctx: cT } = createPixelCanvas(32, 32);
  // Mimic chest base
  px(cT, 6, 16, '#8B5A2B', 20, 12);
  px(cT, 6, 15, '#9C6644', 20, 3);
  px(cT, 7, 13, '#FFFFFF', 18, 3);
  // Sylvie's kicking boots & white cloak sticking straight up!
  px(cT, 10, 8, '#F8F9FA', 12, 7);
  px(cT, 11, 2, '#1F1A2C', 4, 7);
  px(cT, 17, 4, '#1F1A2C', 4, 6);
  px(cT, 10, 1, '#E5B84B', 5, 2);
  px(cT, 17, 3, '#E5B84B', 5, 2);
  const trappedOut = applyOutline(trapped);

  return {
    idle0: out,
    idle1: makeIdleBounceFrame(out),
    hit: makeHitFlashFrame(out),
    extra: trappedOut,
  };
}

function makeHeroBarnaby(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, {
    skin: '#FFE5D9',
    body: '#F8F9FA',
    bodyShade: '#DEE2E6',
    blush: '#FF4D6D',
  });
  // Grass green hair (#55A630)
  px(ctx, 9, 4, '#55A630', 14, 5);
  // Green bottle in right hand
  px(ctx, 23, 16, '#2B9348', 4, 9);
  px(ctx, 24, 14, '#55A630', 2, 2);
  // Holy tome in left
  px(ctx, 4, 18, '#FFD166', 4, 6);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

function makeHeroDurin(): SpriteFrames {
  const { canvas, ctx } = createPixelCanvas(32, 32);
  drawChibiBase(ctx, {
    skin: '#F4C095',
    body: '#9D0208',
    bodyShade: '#6A040F',
  });
  // Twin-horned Viking helmet
  px(ctx, 8, 4, '#8D99AE', 16, 6);
  px(ctx, 5, 2, '#F8F9FA', 3, 5);
  px(ctx, 24, 2, '#F8F9FA', 3, 5);
  // Thick brown beard
  px(ctx, 9, 13, '#6F4E37', 14, 8);
  px(ctx, 11, 19, '#583101', 10, 3);
  // Twin battle axes
  px(ctx, 3, 12, '#CED4DA', 5, 8);
  px(ctx, 24, 12, '#CED4DA', 5, 8);
  const out = applyOutline(canvas);
  return { idle0: out, idle1: makeIdleBounceFrame(out), hit: makeHitFlashFrame(out) };
}

export function buildAllSpriteCanvases(): Record<string, SpriteFrames> {
  return {
    tile_grass: makeGrassTile(),
    obj_grass_brush: makeGrassBrushIcon(),
    tile_floor_stone: makeFloorStone(),
    tile_floor_carpet: makeFloorCarpet(),
    tile_floor_swamp: makeFloorSwamp(),
    tile_floor_entrance: makeFloorEntrance(),
    tile_wall_brick: makeWallBrick(),
    tile_wall_top: makeWallTop(),
    obj_demon_core: makeDemonCore(),
    obj_overlord: makeOverlord(),
    obj_torch_wall: makeTorch(),
    trap_spike: makeTrapSpike(),
    trap_slime_pad: makeTrapSlimePad(),
    trap_arrow_wall: makeTrapArrowWall(),
    trap_spring: makeTrapSpring(),
    trap_flame_vent: makeTrapFlameVent(),
    trap_gravity_rune: makeTrapGravityRune(),
    chest_wood: makeChest('#8B5A2B', '#D4A373', '#FFD166', 'wood'),
    chest_poison: makeChest('#2D6A4F', '#40916C', '#95D5B2', 'poison'),
    chest_mimic: makeChest('#8B5A2B', '#D4A373', '#E63946', 'mimic'),
    chest_cursed_gold: makeChest('#D4A017', '#FFE066', '#E63946', 'gold'),
    mon_slime: makeMonsterSlime(),
    mon_goblin: makeMonsterGoblin(),
    mon_skeleton: makeMonsterSkeleton(),
    mon_succubus: makeMonsterSuccubus(),
    mon_gargoyle: makeMonsterGargoyle(),
    mon_lich: makeMonsterLich(),
    adv_warrior: makeAdvWarrior(),
    adv_rogue: makeAdvRogue(),
    adv_mage: makeAdvMage(),
    adv_cleric: makeAdvCleric(),
    adv_tank: makeAdvTank(),
    adv_sapper: makeAdvSapper(),
    hero_leon: makeHeroLeon(),
    hero_sylvie: makeHeroSylvie(),
    hero_barnaby: makeHeroBarnaby(),
    hero_durin: makeHeroDurin(),
  };
}
