import { describe, expect, it } from 'vitest';

import indexHtml from '../../index.html?raw';
import iconSvg from '../../public/icon.svg?raw';
import manifestRaw from '../../public/manifest.webmanifest?raw';

describe('PWA manifest (app-shell)', () => {
  it('index.html enlaza el manifest, theme-color e iconos', () => {
    expect(indexHtml).toContain('<link rel="manifest" href="/manifest.webmanifest">');
    expect(indexHtml).toMatch(/<meta[^>]*name="theme-color"[^>]*content="#0a1420"/);
    expect(indexHtml).toContain('<link rel="icon" type="image/svg+xml" href="/icon.svg">');
    expect(indexHtml).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png">');
  });

  it('manifest.webmanifest declara la app instalable', () => {
    const manifest = JSON.parse(manifestRaw) as Record<string, unknown>;
    expect(manifest.name).toBe('Corsim — Simulador BeneHeart D30');
    expect(manifest.short_name).toBe('Corsim');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe('#0a1420');
    expect(manifest.theme_color).toBe('#0a1420');
    const icons = manifest.icons as Array<Record<string, string>>;
    expect(Array.isArray(icons)).toBe(true);
    const svgIcon = icons.find((i) => i.type === 'image/svg+xml');
    expect(svgIcon).toBeDefined();
    expect(svgIcon?.src).toBe('/icon.svg');
    expect(svgIcon?.sizes).toBe('any');
    const p192 = icons.find((i) => i.src === '/icon-192.png');
    expect(p192).toBeDefined();
    expect(p192?.sizes).toBe('192x192');
    expect(p192?.type).toBe('image/png');
    expect(p192?.purpose).toBe('any');
    const p512Any = icons.find((i) => i.src === '/icon-512.png' && i.purpose === 'any');
    expect(p512Any).toBeDefined();
    expect(p512Any?.sizes).toBe('512x512');
    expect(p512Any?.type).toBe('image/png');
    const p512Mask = icons.find((i) => i.src === '/icon-512.png' && i.purpose === 'maskable');
    expect(p512Mask).toBeDefined();
    expect(p512Mask?.sizes).toBe('512x512');
    expect(p512Mask?.type).toBe('image/png');
  });

  it('icono SVG existe en public/', () => {
    expect(iconSvg).toContain('<svg');
  });
});

