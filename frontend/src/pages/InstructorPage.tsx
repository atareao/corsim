import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { FullscreenToggle } from '../components/FullscreenToggle/FullscreenToggle';
import { InstructorControls } from '../components/InstructorControls/InstructorControls';
import { RescueSummaryPanel } from '../components/RescueSummaryPanel/RescueSummaryPanel';
import { RoomProvider, type FetchLike } from '../components/RoomProvider/RoomProvider';
import { useRoomState } from '../hooks/useRoom';
import { useRescueSummary } from '../hooks/useRescueSummary';
import type { SummaryFetchLike } from '../hooks/useRescueSummary';
import type { EventSourceFactory } from '../hooks/useRoomStream';
import { parseSessionFromUrl } from '../utils/parseSessionFromUrl';
import { useTheme } from '../components/Theme/ThemeProvider';

export interface InstructorPageProps {
  /** Fábrica de `EventSource` inyectable (tests). */
  eventSourceFactory?: EventSourceFactory;
  /** `fetch` inyectable (tests). */
  fetchFn?: FetchLike & SummaryFetchLike;
}

function connectionLabel(connection: string): string {
  switch (connection) {
    case 'open':
      return 'Conectada';
    case 'error':
      return 'Conexión degradada';
    default:
      return 'Conectando…';
  }
}

/**
 * Superficie de control del instructor.
 * Se une a la misma sesión que el monitor mediante `?session=<id>` y opera
 * con rol `instructor`. Sin id muestra un formulario para introducirlo.
 */
export function InstructorPage({ eventSourceFactory, fetchFn }: InstructorPageProps) {
  const { tokens } = useTheme();
  const { colors, layout, radii, spacing, typography } = tokens;
  const location = useLocation();
  const navigate = useNavigate();
  const { sessionId } = parseSessionFromUrl(location.search);
  const [draftId, setDraftId] = useState('');

  const handleJoinSession = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draftId.trim();
    if (trimmed.length === 0) return;
    navigate(`/instructor?session=${encodeURIComponent(trimmed)}`);
  };

  if (!sessionId) {
    return (
      <main
        style={{
          minHeight: '100vh',
          backgroundColor: colors.screenBackground,
          color: colors.textPrimary,
          fontFamily: typography.fontFamily,
          padding: spacing.xl,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: spacing.base,
            marginBottom: spacing.lg,
          }}
        >
          <h1 style={{ fontSize: typography.fontSize.display, margin: 0 }}>
            Instructor
          </h1>
          <FullscreenToggle />
        </div>
        <section
          aria-label="Unirse a sesión"
          style={{
            backgroundColor: colors.therapyPanel,
            borderRadius: radii.md,
            padding: spacing.base,
            maxWidth: layout.instructorFormMaxWidth,
            display: 'flex',
            flexDirection: 'column',
            gap: spacing.sm,
          }}
        >
          <p style={{ margin: 0, color: colors.textMuted, fontSize: typography.fontSize.sm }}>
            Introduce el identificador de la sesión del monitor para unirte como instructor.
          </p>
          <form
            onSubmit={handleJoinSession}
            style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}
          >
            <label htmlFor="session-id-input" style={{ fontSize: typography.fontSize.sm }}>
              ID de sesión
            </label>
            <input
              id="session-id-input"
              type="text"
              value={draftId}
              onChange={(e) => setDraftId(e.target.value)}
              placeholder="p. ej. 550e8400-..."
              style={{
                backgroundColor: colors.screenBackground,
                color: colors.textPrimary,
                border: `1px solid ${colors.textMuted}`,
                borderRadius: radii.sm,
                padding: `${spacing.xs}px ${spacing.sm}px`,
                fontFamily: typography.fontFamily,
                fontSize: typography.fontSize.base,
              }}
            />
            <button
              type="submit"
              style={{
                alignSelf: 'flex-start',
                backgroundColor: colors.buttonFace,
                color: colors.buttonText,
                border: 'none',
                borderRadius: radii.sm,
                padding: `${spacing.xs}px ${spacing.md}px`,
                fontFamily: typography.fontFamily,
                fontSize: typography.fontSize.base,
                cursor: 'pointer',
              }}
            >
              Entrar
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <RoomProvider
      sessionId={sessionId}
      role="instructor"
      eventSourceFactory={eventSourceFactory}
      fetchFn={fetchFn}
    >
      <InstructorConnected sessionId={sessionId} fetchFn={fetchFn} />
    </RoomProvider>
  );
}

interface InstructorConnectedProps {
  sessionId: string;
  fetchFn?: SummaryFetchLike;
}

function InstructorConnected({ sessionId, fetchFn }: InstructorConnectedProps) {
  const { tokens } = useTheme();
  const { colors, radii, spacing, typography } = tokens;
  const { state, logs, connection, errorMessage } = useRoomState();
  const { summary, loading, error, reload } = useRescueSummary(sessionId, fetchFn);

  return (
    <main
      style={{
        minHeight: '100vh',
        backgroundColor: colors.screenBackground,
        color: colors.textPrimary,
        fontFamily: typography.fontFamily,
        padding: spacing.xl,
        display: 'flex',
        flexDirection: 'column',
        gap: spacing.base,
      }}
    >
      <header style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: spacing.base }}>
          <h1 style={{ fontSize: typography.fontSize.display, margin: 0 }}>Instructor</h1>
          <FullscreenToggle />
        </div>
        <p style={{ margin: 0, color: colors.textMuted, fontSize: typography.fontSize.sm }}>
          Sesión: <span data-testid="instructor-session-id">{sessionId}</span>
        </p>
        <p
          data-testid="instructor-connection"
          aria-live="polite"
          style={{
            margin: 0,
            fontSize: typography.fontSize.sm,
            color: connection === 'error' ? colors.alarmCritical : colors.textMuted,
          }}
        >
          Estado: {connectionLabel(connection)}
        </p>
        {errorMessage ? (
          <p
            role="alert"
            style={{
              margin: 0,
              color: colors.alarmCritical,
              backgroundColor: colors.bannerCriticalBg,
              padding: `${spacing.xs}px ${spacing.sm}px`,
              borderRadius: radii.sm,
              fontSize: typography.fontSize.sm,
            }}
          >
            {errorMessage}
          </p>
        ) : null}
      </header>

      <InstructorControls state={state} logs={logs} />

      <RescueSummaryPanel summary={summary} loading={loading} error={error} />
      <div>
        <button
          type="button"
          onClick={reload}
          style={{
            backgroundColor: colors.buttonFace,
            color: colors.buttonText,
            border: 'none',
            borderRadius: radii.sm,
            padding: `${spacing.xs}px ${spacing.md}px`,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.sm,
            cursor: 'pointer',
          }}
        >
          Actualizar resumen
        </button>
      </div>
    </main>
  );
}
