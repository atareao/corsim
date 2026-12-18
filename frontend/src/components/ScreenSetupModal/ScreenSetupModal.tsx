import { useState } from 'react';

import { useTheme } from '../Theme/ThemeProvider';

export interface ScreenSetupModalProps {
  currentGrid: boolean;
  currentScale: 5 | 10 | 20;
  currentSweep: 25 | 50;
  onClose: () => void;
  onChange: (settings: { grid: boolean; scaleMmPerMv: 5 | 10 | 20; sweepMmPerSec: 25 | 50 }) => void;
}

export function ScreenSetupModal({
  currentGrid, currentScale, currentSweep, onClose, onChange,
}: ScreenSetupModalProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography } = tokens;
  const [grid, setGrid] = useState<boolean>(currentGrid);
  const [scaleMmPerMv, setScaleMmPerMv] = useState<5 | 10 | 20>(currentScale);
  const [sweepMmPerSec, setSweepMmPerSec] = useState<25 | 50>(currentSweep);

  const handleGridChange = () => {
    const next = !grid;
    setGrid(next);
    onChange({ grid: next, scaleMmPerMv, sweepMmPerSec });
  };

  const handleScaleChange = (e: { target: { value: string } }) => {
    const next = Number(e.target.value) as 5 | 10 | 20;
    setScaleMmPerMv(next);
    onChange({ grid, scaleMmPerMv: next, sweepMmPerSec });
  };

  const handleSweepChange = (e: { target: { value: string } }) => {
    const next = Number(e.target.value) as 25 | 50;
    setSweepMmPerSec(next);
    onChange({ grid, scaleMmPerMv, sweepMmPerSec: next });
  };

  const close = () => onClose();

  return (
    <div
      role="dialog"
      aria-label="Ajuste de pantalla"
      data-testid="screen-setup-modal"
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onKeyDown={(e) => { if (e.key === 'Escape') close(); }}
    >
      <div style={{ backgroundColor: colors.screenBackground, padding: spacing.lg, borderRadius: tokens.radii.lg, color: colors.textPrimary, fontFamily: typography.fontFamily, minWidth: 300 }}>
        <h2 style={{ marginTop: 0, marginBottom: spacing.md, fontSize: typography.fontSize.lg }}>Ajuste de pantalla</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.md }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: spacing.xs }}>
            <input
              type="checkbox"
              checked={grid}
              onChange={handleGridChange}
              aria-label="Mostrar rejilla"
            />
            Mostrar rejilla
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
            Escala (mm/mV)
            <select value={String(scaleMmPerMv)} onChange={handleScaleChange} aria-label="Escala mm/mV">
              <option value={5}>5 mm/mV</option>
              <option value={10}>10 mm/mV</option>
              <option value={20}>20 mm/mV</option>
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
            Velocidad barrido (mm/s)
            <select value={String(sweepMmPerSec)} onChange={handleSweepChange} aria-label="Velocidad barrido">
              <option value={25}>25 mm/s</option>
              <option value={50}>50 mm/s</option>
            </select>
          </label>
        </div>
        <div style={{ marginTop: spacing.lg, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" data-testid="screen-setup-close" onClick={close}
            style={{ padding: `${spacing.xs}px ${spacing.md}px`, borderRadius: tokens.radii.sm, border: `1px solid ${colors.controlBorder}`, backgroundColor: colors.buttonFace, color: colors.buttonText, cursor: 'pointer' }}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
