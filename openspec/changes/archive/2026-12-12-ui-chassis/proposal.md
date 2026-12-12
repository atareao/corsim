# Proposal: ui-chassis

> Change de **Fase 5** (`plans/PLAN-002.md`, épica #1). Primer entregable de la UI de producto: el **chasis** del monitor BeneHeart D30 con el estado y los comandos ya cableados al servidor de la Fase 4.

## Why

El backend ya simula (`sim-core`), persiste (`store`) y difunde por SSE (`server`), pero el frontend solo tiene páginas placeholder (`MonitorPage`/`InstructorPage`). Sin la carcasa y la composición fiel del equipo no hay superficie donde montar los trazados (Fase 6) ni los modos clínicos (Fase 7). Esta fase entrega el **marco visual verificable** contra `docs/referencia/` y la **integración en tiempo real** extremo a extremo.

## What Changes

- **Chasis del equipo**: branding `mindray`/`BeneHeart D30`, cuerpo y bezel, y composición **~75% pantalla táctil + ~25% botonería física** (derecha).
- **Barra de estado superior** siempre visible con el equipo encendido: perfil de paciente, temporizador de reanimación (arranca al encender), fuente de señal/gain (`Elect`/`Parche`/`Palas`, `x2`), banner de alerta (info / crítico), batería/red/reloj.
- **Botonería física fija** (columna derecha): Power, Energía −/+, Charge (amarillo), Shock (naranja ⚡, parpadea cuando está armado), AED y dial de navegación.
- **Pestañas de terapia** inferiores `DEA`/`Manual`/`Marcap`, cerrables (X), con el contenedor y la selección (contenido en Fase 7).
- **Acciones rápidas** inferiores: Rest. alarma, Congelar, Registro Rescate, Imprimir, Menú princip, Función Desfib/Marcap.
- **Áreas de trazado** ECG/SpO2/Resp como contenedores `<canvas>` reservados con sus etiquetas y numéricos (dibujo real en Fase 6).
- **Cliente de tiempo real**: hook que se suscribe a `GET /api/session/{id}/stream?role=monitor` (SSE), reduce `state`/`wave`/`log`/`error` a estado React y expone `sendCommand` (`POST /api/session/{id}/command`).
- **Tokens de diseño** en `frontend/src/theme/tokens.ts` afinados contra las fotos.

## Capabilities

### New Capabilities
- `ui-chassis`: comportamiento verificable del chasis del monitor — composición, barra de estado, botonería física, pestañas de terapia, acciones rápidas y binding al stream SSE/HTTP.

### Modified Capabilities
- (ninguna)

## Non-goals

- Sin trazados reales ni numéricos clínicos (Fase 6).
- Sin lógica clínica de DEA/Manual/Marcap (Fase 7).
- Sin panel de instructor remoto (Fase 8).
- Sin audio real (el tono de carga es Fase 7).
- Sin cambios en el backend ni en el protocolo (se consume tal cual).

## Impact

- Modifica `frontend/` (nuevos componentes, hooks, tema; rutas `/` y `/instructor`).
- Consume la API SSE/POST y los tipos generados en `frontend/src/generated/` (Fase 4).
- No toca `backend/`. Tests con vitest + @testing-library/react.
