# PLAN-002 — Fase 5: UI de producto (chasis del BeneHeart D30)

> Issue: [#11](https://github.com/atareao/corsim/issues/11) · Épica: [#1](https://github.com/atareao/corsim/issues/1) · Repo: https://github.com/atareao/corsim · Rama base: `development` · Change OpenSpec: `openspec/changes/ui-chassis/`

## Contexto

- Fases 1–4 completadas y mergeadas en `development` (scaffold, `sim-core`, `store`, `server` SSE+POST). Ver `plans/PLAN-001-ARCHIVED.md`.
- El frontend Vite + React 19 + antd 6 + TS 5.9.3 solo tiene páginas placeholder (`MonitorPage`, `InstructorPage`) y tokens base (`frontend/src/theme/tokens.ts`).
- La Fase 5 (épica #1) es la **primera de las cuatro fases de UI** (5 chasis · 6 trazados+vitales · 7 modos DEA/Manual/Marcap · 8 panel instructor).
- Fidelidad visual CRÍTICA: las fotos de `docs/referencia/01..07*.png` son el criterio de aceptación visual.
- Trazados SIEMPRE en `<canvas>` (uPlot), nunca SVG. Etiquetas en español idénticas al equipo.

## Alcance de la Fase 5 (change `ui-chassis`)

- Carcasa: branding `mindray` / `BeneHeart D30`, cuerpo y bezel.
- Composición ~75% pantalla táctil + ~25% botonería física (columna derecha).
- Barra de estado superior: perfil de paciente, temporizador de reanimación (arranca al encender), fuente/gain (`Elect`/`Parche`/`Palas`, `x2`), banner de alerta (info/crítico), batería/red/reloj.
- Botonería física: Power, Energía −/+, Charge (amarillo), Shock (naranja ⚡, parpadea armado), AED, dial.
- Pestañas de terapia `DEA`/`Manual`/`Marcap` cerrables (X) — contenedor y selección (contenido en Fase 7).
- Acciones rápidas: `Rest. alarma`, `Congelar`, `Registro Rescate`, `Imprimir`, `Menú princip`, `Función Desfib/Marcap`.
- Contenedores `<canvas>` ECG/SpO2/Resp con numéricos placeholder (dibujo real en Fase 6).
- Cliente SSE (`GET /api/session/{id}/stream?role=monitor`) + comandos (`POST /api/session/{id}/command`).
- Tokens de diseño en `frontend/src/theme/tokens.ts` afinados contra `docs/referencia/`.

## Fuera de alcance (fases posteriores)

- Fase 6: trazados reales (uPlot) y numéricos clínicos.
- Fase 7: lógica clínica de DEA/Manual/Marcap, energía real, sync, marcapasos, audio de carga.
- Fase 8: panel de instructor remoto (`/instructor`) consumiendo la misma sala.

## Decisiones

- **Frontend-only**: no se toca `backend/` ni el `protocol`. Se consumen los tipos generados en `frontend/src/generated/`.
- **Estado**: un `RoomProvider` (React Context) con `useRoomStream` expone `{ state, waves, logs, connection, sendCommand }`; los componentes consumen hooks (`useRoomState()`, `useSendCommand()`).
- **Testabilidad**: `EventSource` y `fetch` se inyectan/mockean para tests con `vitest` + `@testing-library/react`.
- **Tokens**: único módulo de estilo; sin literales de color en componentes.
- **Rutas**: `/` = monitor (con `RoomProvider`); `/instructor` se mantiene como placeholder hasta Fase 8.

## Flujo SDD + TDD

1. Issue [#11](https://github.com/atareao/corsim/issues/11) (punto de entrada) — hecho.
2. Change OpenSpec `ui-chassis` con proposal + spec deltas (13 reqs) + design + tasks — hecho; **gate de aprobación del usuario**.
3. TDD Red-Green-Refactor por requisito (evidencia RED en `tasks.md`).
4. Verificación: `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `just check`, CI verde; revisión visual contra `docs/referencia/`.
5. `docs/ui-chassis.md`; PR a `development`; archivar el change.

## Tareas

- [x] Aprobar el spec del change `ui-chassis` (gate).
- [x] Ejecutar los bloques 1–9 de `openspec/changes/ui-chassis/tasks.md` con TDD y evidencia RED.
- [x] PR a `development` con gitmoji (`✨ feat(ui): …`).
- [x] Escribir `docs/ui-chassis.md` y archivar el change.
