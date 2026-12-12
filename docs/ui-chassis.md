# ui-chassis — Chasis de la UI del monitor BeneHeart D30 (Fase 5)

> Issue [#11](https://github.com/atareao/corsim/issues/11) · Épica [#1](https://github.com/atareao/corsim/issues/1) · Plan `plans/PLAN-002.md` · Change `openspec/changes/ui-chassis/` (archivado).

## Qué es

Primer entregable de la **UI de producto** del simulador: el **chasis** del monitor
Mindray BeneHeart D30 — carcasa, composición (~75% pantalla táctil + ~25% botonería
física), barra de estado superior, botonería física, pestañas de terapia y acciones
rápidas — con el **estado y los comandos cableados** al servidor de la Fase 4
(SSE + HTTP POST). Fase **frontend-only**: no toca `backend/` ni `protocol`.

Fuera de alcance (fases posteriores): trazados reales y numéricos clínicos (Fase 6),
lógica clínica DEA/Manual/Marcap (Fase 7), panel de instructor remoto (Fase 8).

## Ficheros implicados

Componentes (`frontend/src/components/`):
- `Chassis/` — cuerpo + bezel + branding (`mindray` / `BeneHeart D30`) y split 75/25; forwardea props opcionales a `StatusBar`/`PhysicalPanel` con fallback al contexto de sala.
- `StatusBar/` — `StatusBar`, `PatientProfile`, `ResuscitationTimer`, `SignalSource`, `AlertBanner`, `StatusClock`.
- `PhysicalPanel/` — Power, Energía `−`/`+`, Charge, Shock, AED y dial; `energySteps.ts` (escalera de energías).
- `TherapyTabs/` — pestañas `DEA`/`Manual`/`Marcap` (`tablist`/`tab`/`tabpanel`); `therapyModes.ts`.
- `TherapyArea/` — contenedor del panel de terapia (abrir/cerrar con `X` / `Función Desfib/Marcap`).
- `QuickActions/` — `Rest. alarma`, `Congelar`, `Registro Rescate`, `Imprimir`, `Menú princip`, `Función Desfib/Marcap`.
- `WaveformCanvas/` — contenedores `<canvas>` etiquetados ECG/Plet/Resp (dibujo real en Fase 6).
- `RoomProvider/` — contextos de estado y de ondas + `sendCommand`.
- `ConnectionIndicator/` — indicador «Conexión degradada».

Hooks (`frontend/src/hooks/`):
- `useRoomStream.ts` — `EventSource` inyectable, reducer de `state`/`wave`/`log`/`error`, buffer de ondas acotado (`MAX_WAVE_SAMPLES = 1200`), reset al cambiar sesión/rol.
- `useRoom.ts` — `useRoomState()`, `useSendCommand()`, `useWaves()` / `useWaveStore()`.
- `useResuscitationTimer.ts` — temporizador `mm:ss` (arranca al encender).

Otros: `pages/MonitorPage.tsx` (composición raíz dentro de `RoomProvider`, rol `monitor`), `App.tsx` (rutas `/` y `/instructor`), `theme/tokens.ts` (única fuente de estilo), `index.css`, `main.tsx` (inyecta `--corsim-screen-background` desde tokens).

Tests: colocados `*.test.tsx`/`*.test.ts` (16 ficheros, 53 tests) + `frontend/src/test/fakeEventSource.ts`.

## Cómo funciona

- **Composición**: `Chassis` divide su superficie en pantalla táctil (`flexBasis: 75%`) y columna física (`25%`) dentro de cuerpo+bezel. Apagado → pantalla negra, sin barra ni canvas.
- **Estado de tiempo real**: `RoomProvider` monta `useRoomStream(sessionId, role)`. El **estado lento** (`state`, `logs`, `connection`, `errorMessage`) va en `RoomStateContext`; las **ondas** van en un store separado (`WaveStoreContext`) consumido con `useSyncExternalStore`, de modo que un chunk de onda **no** re-renderiza el chasis. El buffer se recorta a `MAX_WAVE_SAMPLES`.
- **Comandos**: `useSendCommand()` → `POST /api/session/{id}/command` con `{ role, command }`. La energía seleccionada se refleja de forma optimista y se descarta al confirmar el `state` del servidor. `−`/`+` recorren la escalera permitida y se clavan en los extremos.
- **Charge/Shock**: el botón Shock parpadea (`@keyframes shock-flash` en `index.css`) cuando `chargeState` está armado.
- **Contrato SSE**: eventos con nombre `state`/`wave`/`log`/`error` con el `ServerEvent` en `data:`. Los `bigint` llegan como `number` por JSON.

## Variables / configuración

- `MonitorPage` acepta props inyectables para test/dev: `{ sessionId = 'default', eventSourceFactory?, fetchFn? }`.
- No hay variables de entorno nuevas en el frontend. La rama base del repo es `development`.

## Cómo ejecutar / verificar

Desde `frontend/`: `pnpm dev` (dev), `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`.
En la raíz: `just check` (backend + frontend). CI en `.github/workflows/ci.yml`.

Criterio de aceptación visual: comparar contra `docs/referencia/01..07*.png` (composición, colores, textos en español).

## Decisiones

- **Frontend-only** en esta fase; se consumen los tipos generados en `frontend/src/generated/` (ts-rs) sin duplicarlos.
- **Ondas fuera del estado lento**: evita re-render global por chunk y fuga de memoria a ~100 Hz.
- **`EventSource`/`fetch` inyectables** para testear sin red (jsdom no trae `EventSource`).
- **Tokens únicos**: cero literales de color en componentes; `index.css` usa una var CSS alimentada desde `tokens.ts`.
- **Escalera de energías** definida en frontend (`energySteps.ts`) porque ni el spec ni el backend dan peldaños (solo rango 1–360 J).

## Follow-ups (deuda explícita)

- **Fase 6**: consumir el buffer de ondas (`useWaves()`/`getWaves`) en los `<canvas>` y dibujar con uPlot; numéricos clínicos.
- **Fase 7**: lógica clínica DEA/Manual/Marcap, sincronía, marcapasos, audio de carga y **wire-up de `errorMessage`/alertas reales del servidor** al banner de la `StatusBar` (hoy prop-driven y sin origen en `RoomState`).
- **Fase 8**: panel de instructor remoto en `/instructor` (hoy placeholder).
- **Bootstrap de sesión**: `POST /api/sessions` desde la UI (hoy `sessionId` fijo `default`/inyectable).
- Batería/red de la barra son decorativas (sin telemetría del servidor).
