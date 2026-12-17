import { useTheme } from '../Theme/ThemeProvider';

/**
 * Gráfico de colocación de parches DEA con silueta de torso humano.
 * Fidelidad visual: `docs/referencia/04-modo-dea.png` - torso con electrodos anti-laterales.
 *
 * Composición:
 * - Silueta de torso (cabeza + hombros + torso)
 * - Electrodo Sternum (supraclavicular derecho del paciente): arriba a la derecha del torso
 * - Electrodo Apex (infraaxilar izquierdo del paciente): abajo a la izquierda del torso
 * - Línea de cable conector entre ambos
 * - Etiquetas Apex y Sternum
 */
export function PadPlacementGraphic() {
  const { tokens } = useTheme();
  const { colors, layout, typography } = tokens;
  const electrodeFill = '#7fd7d0';
  const electrodeStroke = '#4fb9b0';

  return (
    <svg
      data-testid="dea-pad-graphic"
      width={layout.deaPadGraphicWidth}
      height={layout.deaPadGraphicHeight}
      viewBox="0 0 200 240"
      aria-label="Colocación de parches"
      role="img"
      style={{ flexShrink: 0 }}
    >
      {/* Silueta de torso humano (vista frontal) */}
      <path
        d={[
          'M100 28',
          'C112 28 120 36 120 48',
          'C120 58 114 64 106 68',
          'L106 78',
          'L140 86',
          'C156 90 168 104 170 124',
          'L176 200',
          'C176 214 164 224 150 224',
          'L50 224',
          'C36 224 24 214 24 200',
          'L30 124',
          'C32 104 44 90 60 86',
          'L94 78',
          'L94 68',
          'C86 64 80 58 80 48',
          'C80 36 88 28 100 28',
          'Z',
        ].join(' ')}
        fill="#2a3a4a"
        stroke={colors.textMuted}
        strokeWidth="2"
      />
      {/* Línea central suave del torso (referencia) */}
      <line x1="100" y1="86" x2="100" y2="210" stroke={colors.textMuted} strokeWidth="1" opacity="0.35" />

      {/* Cable conector entre electrodos */}
      <path
        d="M132 96 C150 118 146 150 128 162 C118 168 98 168 86 160"
        fill="none"
        stroke={colors.textMuted}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Conector/caja pequeña */}
      <rect x="118" y="122" width="18" height="10" rx="2" fill={colors.screenBackground} stroke={colors.textMuted} strokeWidth="1.5" />

      {/* Electrodo Sternum: supraclavicular derecho del paciente (arriba a la derecha del torso) */}
      <g data-testid="dea-pad-sternum">
        <rect x="122" y="78" width="28" height="36" rx="5" fill={electrodeFill} stroke={electrodeStroke} strokeWidth="2" />
        <rect x="130" y="84" width="12" height="10" rx="2" fill="#d9f3f1" opacity="0.5" />
        <line x1="136" y1="114" x2="136" y2="124" stroke={electrodeStroke} strokeWidth="2" />
      </g>
      <text
        x="136"
        y="72"
        textAnchor="middle"
        fontSize={layout.deaPadLabelFontSize}
        fill={colors.textPrimary}
        fontFamily={typography.fontFamily}
        fontWeight={typography.fontWeight.semibold}
      >
        Sternum
      </text>

      {/* Electrodo Apex: infraaxilar izquierdo del paciente (abajo a la izquierda del torso) */}
      <g data-testid="dea-pad-apex">
        <rect x="48" y="146" width="28" height="36" rx="5" fill={electrodeFill} stroke={electrodeStroke} strokeWidth="2" />
        <rect x="56" y="152" width="12" height="10" rx="2" fill="#d9f3f1" opacity="0.5" />
        <line x1="76" y1="158" x2="86" y2="158" stroke={electrodeStroke} strokeWidth="2" />
      </g>
      <text
        x="62"
        y="196"
        textAnchor="middle"
        fontSize={layout.deaPadLabelFontSize}
        fill={colors.textPrimary}
        fontFamily={typography.fontFamily}
        fontWeight={typography.fontWeight.semibold}
      >
        Apex
      </text>
    </svg>
  );
}
