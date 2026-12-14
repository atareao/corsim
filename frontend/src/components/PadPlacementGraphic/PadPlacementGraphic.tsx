import { colors, layout, typography } from '../../theme/tokens';

/**
 * Gráfico de colocación de parches (EuroPads / parches adhesivos).
 * Fidelidad visual: `docs/referencia/07-parches-europads.png` y lámina 4 del PPT.
 *
 * Se usa en dos contextos (sin divergencia):
 * 1. Panel DEA (`DeaPanel`) — guía permanente mientras el modo DEA está activo.
 * 2. Chassis (`Chassis`) — dock visible cuando `accessory === 'Parche'` y el equipo está encendido.
 */
export function PadPlacementGraphic() {
  return (
    <svg
      data-testid="dea-pad-graphic"
      width={layout.deaPadGraphicWidth}
      height={layout.deaPadGraphicHeight}
      viewBox="0 0 170 132"
      aria-label="Colocación de parches"
      role="img"
      style={{ flexShrink: 0 }}
    >
      <rect x="6" y="6" width="158" height="120" rx="10" fill={colors.screenBackground} stroke={colors.statusBar} strokeWidth="1.5" />
      <ellipse cx="82" cy="68" rx="30" ry="48" fill={colors.therapyPanel} stroke={colors.textMuted} strokeWidth="1.2" />
      <circle cx="82" cy="18" r="10" fill={colors.therapyPanel} stroke={colors.textMuted} strokeWidth="1" />
      <rect x="102" y="28" width="38" height="28" rx="5" fill={colors.textPrimary} fillOpacity={layout.opacityPadFill} stroke={colors.screenBackground} strokeWidth="1" />
      <rect x="28" y="76" width="38" height="28" rx="5" fill={colors.spo2} fillOpacity={layout.opacityPadFill} stroke={colors.screenBackground} strokeWidth="1" />
      <path d="M 121 56 C 140 72, 132 96, 104 104" fill="none" stroke={colors.textMuted} strokeWidth="1.8" />
      <circle cx="121" cy="56" r="3.5" fill={colors.textMuted} />
      <text x="121" y="44" textAnchor="middle" fontSize={layout.deaPadLabelFontSize} fill={colors.textPrimary} fontFamily={typography.fontFamily}>Apex</text>
      <text x="47" y="120" textAnchor="middle" fontSize={layout.deaPadLabelFontSize} fill={colors.textPrimary} fontFamily={typography.fontFamily}>Sternum</text>
    </svg>
  );
}
