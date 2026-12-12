import { describe, expect, it } from 'vitest';

import { colors, radii, spacing, tokens, typography } from './tokens';

describe('tokens', () => {
  it('exporta la paleta completa del chasis', () => {
    // Pantalla / cuerpo
    expect(colors.screenBackground).toBe('#0a1420');
    expect(colors.screenOff).toBe('#000000');
    expect(colors.therapyPanel).toBe('#12233a');
    expect(colors.bodyCharcoal).toBe('#23272e');
    expect(colors.bezel).toBe('#14171c');
    expect(colors.physicalPanel).toBe('#1a1f27');

    // Barra de estado y banners
    expect(colors.statusBar).toBe('#2b4a7a');
    expect(colors.statusBarText).toBe('#e8eef5');
    expect(colors.bannerInfoBg).toBe('#1e3a5f');
    expect(colors.bannerCriticalBg).toBe('#d62b2b');

    // Trazados
    expect(colors.ecg).toBe('#39ff88');
    expect(colors.spo2).toBe('#37d6e0');
    expect(colors.resp).toBe('#ffe14d');

    // Botones físicos
    expect(colors.charge).toBe('#e8c33a');
    expect(colors.shock).toBe('#f07a20');
    expect(colors.buttonFace).toBe('#3a3f47');
    expect(colors.buttonText).toBe('#f2f5f8');

    // Texto / alarmas
    expect(colors.textPrimary).toBe('#e8eef5');
    expect(colors.textMuted).toBe('#8fa3b8');
    expect(colors.alarmCritical).toBe('#d62b2b');
  });

  it('exporta tipografía, spacing y radii', () => {
    expect(typography.fontFamily).toContain('sans-serif');
    expect(typography.fontSize.display).toBe(32);
    expect(typography.fontSize.numeric).toBe(48);
    expect(typography.fontWeight.bold).toBe(700);

    expect(spacing.xs).toBe(4);
    expect(spacing.xl).toBe(32);

    expect(radii.sm).toBe(4);
    expect(radii.lg).toBe(16);

    expect(tokens.colors).toBe(colors);
    expect(tokens.typography).toBe(typography);
    expect(tokens.spacing).toBe(spacing);
    expect(tokens.radii).toBe(radii);
  });
});
