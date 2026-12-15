import * as THREE from 'three';
import { buildAllSpriteCanvases, SpriteFrames } from './spriteRecipes';

export type FrameVariant = 'idle0' | 'idle1' | 'hit' | 'active' | 'extra' | 'extra2';

class SpriteAtlas {
  private canvases: Record<string, SpriteFrames> | null = null;
  private textures = new Map<string, THREE.CanvasTexture>();
  private dataUrls = new Map<string, string>();
  private externalOverrides = new Map<string, string>();

  private ensureCanvases(): Record<string, SpriteFrames> {
    if (!this.canvases) {
      this.canvases = buildAllSpriteCanvases();
    }
    return this.canvases;
  }

  public getIds(): string[] {
    return Object.keys(this.ensureCanvases());
  }

  public getCanvas(id: string, variant: FrameVariant = 'idle0'): HTMLCanvasElement {
    const map = this.ensureCanvases();
    const frames = map[id] ?? map.tile_floor_stone;
    return frames[variant] ?? frames.idle0;
  }

  public getTexture(id: string, variant: FrameVariant = 'idle0'): THREE.CanvasTexture {
    const key = `${id}:${variant}`;
    const cached = this.textures.get(key);
    if (cached) return cached;

    const canvas = this.getCanvas(id, variant);
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;

    this.textures.set(key, texture);
    return texture;
  }

  public getThumbnailUrl(id: string, variant: FrameVariant = 'idle0'): string {
    const key = `${id}:${variant}`;
    const override = this.externalOverrides.get(key);
    if (override) return override;

    const cached = this.dataUrls.get(key);
    if (cached) return cached;

    const canvas = this.getCanvas(id, variant);
    const url = canvas.toDataURL('image/png');
    this.dataUrls.set(key, url);
    return url;
  }

  public registerSpriteOverride(
    id: string,
    imageUrl: string,
    variant: FrameVariant = 'idle0',
  ): void {
    const key = `${id}:${variant}`;
    this.externalOverrides.set(key, imageUrl);
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tex = this.getTexture(id, variant);
      const canvas = tex.image as HTMLCanvasElement;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        tex.needsUpdate = true;
        this.dataUrls.set(key, canvas.toDataURL('image/png'));
      }
    };
    img.src = imageUrl;
  }
}

export const spriteAtlas = new SpriteAtlas();
