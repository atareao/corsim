# Design: ui-chassis

## Context

Fase 5. El backend de la Fase 4 ya expone SSE (`GET /api/session/{id}/stream?role=monitor`) y comandos por `POST /api/session/{id}/command`, con tipos TS generados en `frontend/src/generated/`. Esta fase monta el **chasis visual** del equipo y lo cablea a esa API. Es una fase **frontend-only**.

## Goals / Non-Goals

**Goals**
- Composición fiel (75/25) y botonería física siempre visible, comparada contra `docs/referencia/`.
- Barra de estado superior y pestañas de terapia como superficie estable para las fases 6–7.
- Binding SSE/HTTP tipado, testable con `EventSource` mockeado.
- Un único módulo de tokens.

**Non-Goals**
- Trazados reales, lógica clínica, panel de instructor, audio, backend.

## Decisions

- **Estructura de componentes** (`frontend/src/components/`):
  - `Chassis` — cuerpo/bezel/branding; compone `TouchScreen` + `PhysicalPanel`.
  - `StatusBar` — perfil, `ResuscitationTimer`, `SignalSource`, `AlertBanner`, batería/red/reloj.
  - `PhysicalPanel` — `PowerButton`, `EnergyButtons`, `ChargeButton`, `ShockButton`, `AedButton`, `NavDial`.
  - `TherapyTabs` + `TherapyPanel` (contenedor con `DEA`/`Manual`/`Marcap` y `X`).
  - `QuickActions` — fila inferior de acciones.
  - `WaveformCanvas` — `<canvas>` etiquetado y contenedor de buffer (dibujo real en Fase 6).
- **Estado**: un único `RoomProvider` (React Context) que posee el hook `useRoomStream` y expone `{ state, waves, logs, connection, sendCommand }`. Los componentes consumen vía hooks (`useRoomState()`, `useSendCommand()`), evitando prop-drilling.
- **`useRoomStream(sessionId, role)`**: crea un `EventSource` a `/api/session/{id}/stream?role=…`, registra listeners por evento con nombre (`state`, `wave`, `log`, `error`) y reduce a `useReducer`. Cierra el `EventSource` en el cleanup del `useEffect`. El `EventSource` es **inyectable** (prop/fábrica) para poder mockearlo en los tests.
- **`sendCommand(cmd)`**: `fetch('/api/session/{id}/command', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ role, command: cmd }) })`. Sin estado global adicional; los errores se reflejan en `connection`/banner.
- **Energía**: los botones `−`/`+` calculan el siguiente valor de la escalera de energías y envían `setEnergy`; el valor "verdadero" lo confirma el `state` del servidor (UI optimista solo como feedback local transitorio).
- **Temporizador**: `ResuscitationTimer` arranca al pasar a encendido y cuenta con `setInterval`/`requestAnimationFrame` a nivel de segundo; se reinicia al apagar.
- **Tokens**: se amplían `colors`/`typography`/`spacing`/`radii` en `tokens.ts` con los valores medidos en las fotos (fondo azul muy oscuro, ECG verde, SpO2 cian, Resp amarillo, Charge amarillo, Shock naranja). Ningún componente usa literales de color.
- **Accesibilidad**: la botonería física son `<button>` reales con `aria-label` en español; las pestañas usan roles `tab`/`tablist`/`tabpanel`.
- **Enrutado**: `/` monta el `RoomProvider` en modo `monitor`; `/instructor` se mantiene como placeholder (Fase 8) sin romper el build.

## Risks / Trade-offs

- **Sin backend nuevo**: si el `RoomState` de la Fase 4 es insuficiente para algún indicador (p. ej. perfil de paciente, sync), se reflejará como follow-up y NO se extiende el protocolo en esta fase.
- **EventSource no existe en jsdom**: se inyecta una fábrica para testear; los tests de integración usan un fake mínimo de `EventSource`.
- **Fidelidad visual evalúa por foto**: la comparación es manual contra `docs/referencia/`; no hay snapshot visual automatizado en esta fase (posible follow-up con Playwright).

## Migration Plan

Sin migración. Flujo SDD+TDD: proposal → specs (gate) → RED/GREEN/REFACTOR → PR a `development` → archivar. Fases 6–8 se abren como changes independientes.
