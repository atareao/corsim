import { Table } from 'antd';

import { useTheme } from '../Theme/ThemeProvider';
import {
  downloadTextFile,
  formatEventDetail,
  summaryToCsv,
  summaryToJson,
  type RescueSummary,
} from '../../utils/summaryExport';

export interface RescueSummaryPanelProps {
  summary: RescueSummary | null;
  loading: boolean;
  error: string | null;
}

interface SummaryRow {
  key: string;
  at: string;
  kind: string;
  detail: string;
}

/**
 * Línea temporal del resumen de rescate (antd `Table`) + descarga JSON/CSV.
 * Los eventos ya llegan ordenados del backend (`at ASC, id ASC`); se respeta
 * ese orden tal cual.
 */
export function RescueSummaryPanel({ summary, loading, error }: RescueSummaryPanelProps) {
  const { tokens } = useTheme();
  const { colors, radii, spacing, typography } = tokens;
  const rows: SummaryRow[] = (summary?.events ?? []).map((event, index) => ({
    key: `${event.at}-${index}`,
    at: event.at,
    kind: event.kind,
    detail: formatEventDetail(event.payload),
  }));

  return (
    <section
      aria-label="Resumen de rescate"
      style={{
        backgroundColor: colors.therapyPanel,
        padding: spacing.base,
        borderRadius: radii.md,
        display: 'flex',
        flexDirection: 'column',
        gap: spacing.sm,
      }}
    >
      <h2 style={{ margin: 0, fontSize: typography.fontSize.lg, color: colors.textPrimary }}>
        Resumen de rescate
      </h2>

      {error ? (
        <p role="alert" style={{ margin: 0, color: colors.alarmCritical, fontSize: typography.fontSize.sm }}>
          {error}
        </p>
      ) : null}

      {loading && !summary ? (
        <p style={{ margin: 0, color: colors.textMuted, fontSize: typography.fontSize.sm }}>
          Cargando resumen…
        </p>
      ) : null}

      <div data-testid="rescue-summary-table">
        <Table<SummaryRow>
          size="small"
          pagination={false}
          loading={loading}
          dataSource={rows}
          locale={{ emptyText: 'Sin eventos en el resumen' }}
          columns={[
            { title: 'Hora', dataIndex: 'at', key: 'at' },
            { title: 'Tipo', dataIndex: 'kind', key: 'kind' },
            { title: 'Detalle', dataIndex: 'detail', key: 'detail' },
          ]}
        />
      </div>

      <div style={{ display: 'flex', gap: spacing.sm, flexWrap: 'wrap' }}>
        <button
          type="button"
          data-testid="download-json"
          disabled={!summary}
          onClick={() => {
            if (!summary) return;
            downloadTextFile(`resumen-${summary.session_id}.json`, summaryToJson(summary), 'application/json');
          }}
          style={{
            backgroundColor: colors.buttonFace,
            color: colors.buttonText,
            border: 'none',
            borderRadius: radii.sm,
            padding: `${spacing.xs}px ${spacing.md}px`,
            fontFamily: typography.fontFamily,
            cursor: summary ? 'pointer' : 'not-allowed',
            opacity: summary ? 1 : 0.5,
          }}
        >
          Descargar JSON
        </button>
        <button
          type="button"
          data-testid="download-csv"
          disabled={!summary}
          onClick={() => {
            if (!summary) return;
            downloadTextFile(`resumen-${summary.session_id}.csv`, summaryToCsv(summary), 'text/csv');
          }}
          style={{
            backgroundColor: colors.buttonFace,
            color: colors.buttonText,
            border: 'none',
            borderRadius: radii.sm,
            padding: `${spacing.xs}px ${spacing.md}px`,
            fontFamily: typography.fontFamily,
            cursor: summary ? 'pointer' : 'not-allowed',
            opacity: summary ? 1 : 0.5,
          }}
        >
          Descargar CSV
        </button>
      </div>
    </section>
  );
}
