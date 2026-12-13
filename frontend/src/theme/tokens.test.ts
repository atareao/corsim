import { describe, expect, it } from 'vitest';

import { colors, layout, radii, responsive, spacing, tokens, typography } from './tokens';

describe('tokens', () => {
  it('exporta la paleta completa del chasis', () => {
    // Pantalla / cuerpo
    // P2 (visual-fidelity): fondo casi negro neutro.
    expect(colors.screenBackground).toBe('#05080d');
    expect(colors.screenOff).toBe('#000000');
    expect(colors.therapyPanel).toBe('#12233a');
    expect(colors.bodyCharcoal).toBe('#23272e');
    expect(colors.bodyLight).toBe('#c9ccd1');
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

describe('tokens responsive (issue #17)', () => {
  it('define mínimo táctil 44, alturas full-viewport y safe-area', () => {
    expect(responsive.minTouchTarget).toBe(44);
    expect(responsive.minTouchTargetCss).toBe('44px');
    expect(responsive.fullViewportHeight).toBe('100dvh');
    expect(responsive.replicaAspectRatio).toBe('4 / 3');
    expect(responsive.landscapeTouchscreenBasis).toContain('79%');
    expect(responsive.landscapePanelBasis).toContain('21%');
    expect(responsive.landscapePanelBasis).toBe('clamp(16%, 21%, 30%)');
    expect(responsive.therapyPanelMaxHeightPortrait).toContain('dvh');
    expect(responsive.therapyPanelMaxHeightLandscape).toBe('none');
    // Geometría del bisel/carcasa (issue visual-fidelity P1): tokens, sin literales en JSX
    expect(responsive.bezelPadding).toBe('clamp(6px, 1.2vmin, 14px)');
    expect(responsive.chassisFramePadding).toBe('clamp(8px, 1.6vmin, 20px)');
    expect(responsive.bezelGap).toContain('clamp');
    expect(layout.screenBorderWidth).toBe(3);
    expect(layout.physicalButtonWidthPct).toBe('50%');
    expect(layout.energyPairWidthPct).toBe('68%');
    expect(layout.chargeButtonWidthPct).toBe('58%');
    expect(layout.aedButtonWidthPct).toBe('58%');
    expect(layout.dialWidthPct).toBe('70%');
    expect(layout.portraitControlWidthPct).toBe('72%');
    expect(layout.portraitDialSize).toBe(56);
    expect(layout.powerButtonAspectRatio).toBe('1 / 1');
    expect(responsive.portraitDockColumns).toContain('repeat(2');
    expect(responsive.portraitDockMaxHeight).toBe('208px');
    expect(responsive.waveformsMinHeight).not.toBe('0px');
    expect(layout.waveformPortraitRowMinHeightEcg).toBeGreaterThan(0);
    expect(layout.waveformPortraitRowMinHeightPleth).toBeGreaterThan(0);
    expect(layout.waveformPortraitRowMinHeightResp).toBeGreaterThan(0);
    expect(responsive.safeAreaTop).toContain('env(safe-area-inset-top');
    expect(responsive.safeAreaBottom).toContain('env(safe-area-inset-bottom');
    expect(tokens.responsive).toBe(responsive);
  });
});
