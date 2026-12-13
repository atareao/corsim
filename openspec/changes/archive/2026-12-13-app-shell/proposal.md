# Proposal

## Why

El simulador se usa en tablet; conviene poder **instalarlo** como app (pantalla completa, sin barra del navegador) y ofrecer un **fullscreen real** independiente del modo "Réplica". Además quedan **literales geométricos** residuales en componentes que deberían vivir en `tokens.ts` (fuente única de estilo).

## What Changes

- **PWA**: `manifest.webmanifest` (nombre, `start_url`, `display: standalone`, colores, iconos), `<meta name="theme-color">`, enlaces de icono y **service worker** de app-shell registrado solo en producción.
- **Fullscreen real**: control (hook `useFullscreen` + botón discreto) para entrar/salir de pantalla completa vía Fullscreen API, en `/` y `/instructor`.
- **Tokenización**: mover literales geométricos residuales (`maxWidth`, `minWidth`, `width`, `height`, `minHeight`) a `layout`/`responsive` en `tokens.ts`.

## Capabilities

### New Capabilities
- `app-shell`: instalabilidad (manifest + iconos), offline app-shell (service worker) y control de pantalla completa.

### Modified Capabilities
- `ui-chassis`: dimensiones geométricas provienen de `tokens.ts` (sin literales absolutos en componentes).

## Impact
- `frontend/public/` (manifest, iconos, sw.js), `frontend/index.html`.
- `frontend/src/hooks/useFullscreen.ts`, `frontend/src/components/FullscreenToggle/`.
- `frontend/src/components/{Chassis,StatusBar,DeaPanel,PacerPanel}/`, `frontend/src/pages/InstructorPage.tsx`, `frontend/src/theme/tokens.ts`.
- Sin cambios de backend (`ServeDir`/`mime_guess` sirven `.webmanifest`/`.js` con el MIME correcto).

## Non-Goals
- Offline completo (solo app-shell).
- Iconos PNG de alta resolución (se usa SVG; PNG/iOS apple-touch-icon queda como follow-up).
- Autenticación.
