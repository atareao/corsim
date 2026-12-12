# Tasks: ui-chassis

TDD estricto con **evidencia RED** por requisito (test que falla por la razón correcta antes de implementar). Frontend: `npx vitest run`, `npx tsc --noEmit`, `npm run lint`.

## 1. Tokens y andamiaje
- [x] 1.1 (RED) Test: `tokens.ts` exporta la paleta completa (colores ECG/SpO2/Resp/Charge/Shock, tipografía, spacing, radii). Evidencia RED.
- [x] 1.2 (GREEN) Afinar `frontend/src/theme/tokens.ts` contra `docs/referencia/` (fondo, verdes, cianes, amarillos, naranjas).

## 2. Chasis y composición
- [x] 2.1 (RED) Test: `Chassis` renderiza el área táctil (~75%) y la columna física (~25%), cuerpo y bezel. Evidencia RED.
- [x] 2.2 (GREEN) `Chassis` con layout split y branding `mindray` / `BeneHeart D30`.

## 3. Power y temporizador
- [x] 3.1 (RED) Test: el equipo arranca apagado; pulsar Power enciende y muestra la monitorización; volver a pulsar apaga. Evidencia RED.
- [x] 3.2 (GREEN) Estado de encendido y `PowerButton`.
- [x] 3.3 (RED) Test: `ResuscitationTimer` arranca en `00:00` al encender, avanza y se reinicia en el ciclo de apagado/encendido. Evidencia RED.
- [x] 3.4 (GREEN) `ResuscitationTimer` (`mm:ss`, `vi.useFakeTimers`).

## 4. Barra de estado
- [x] 4.1 (RED) Test: `StatusBar` visible estando encendido y oculta apagado; muestra perfil, fuente/gain, alerta y reloj. Evidencia RED.
- [x] 4.2 (GREEN) `StatusBar` + `PatientProfile` (Adulto por defecto, conmutable) + reloj.
- [x] 4.3 (RED) Test: la etiqueta de fuente refleja `accessory` del estado (`Elect`/`Parche`/`Palas`, `x2`). Evidencia RED.
- [x] 4.4 (GREEN) `SignalSource` derivado de `RoomState`.
- [x] 4.5 (RED) Test: `AlertBanner` neutro por defecto y crítico (rojo) con alerta activa. Evidencia RED.
- [x] 4.6 (GREEN) `AlertBanner` con estilos info/crítico.

## 5. Botonería física
- [x] 5.1 (RED) Test: la columna muestra Power, `−`, `+`, `Charge`, `Shock` (⚡), `AED` y dial. Evidencia RED.
- [x] 5.2 (GREEN) `PhysicalPanel` con `EnergyButtons`, `ChargeButton`, `ShockButton`, `AedButton`, `NavDial`.
- [x] 5.3 (RED) Test: `−`/`+` suben/bajan la energía por la escalera permitida y se clavan en los extremos. Evidencia RED.
- [x] 5.4 (GREEN) Lógica de energía (escalera + clamp) y feedback.
- [x] 5.5 (RED) Test: Shock parpadea y Charge muestra carga/ready según `chargeState` (armado). Evidencia RED.
- [x] 5.6 (GREEN) Estados visuales de Charge/Shock ligados a `chargeState`.

## 6. Pestañas y acciones rápidas
- [x] 6.1 (RED) Test: pestañas `DEA`/`Manual`/`Marcap` seleccionables (roles tab/tablist). Evidencia RED.
- [x] 6.2 (GREEN) `TherapyTabs` + `TherapyPanel`.
- [x] 6.3 (RED) Test: la `X` oculta el panel; `Función Desfib/Marcap` lo reabre. Evidencia RED.
- [x] 6.4 (GREEN) Cierre/apertura del panel de terapia.
- [x] 6.5 (RED) Test: las seis acciones rápidas (`Rest. alarma`, `Congelar`, `Registro Rescate`, `Imprimir`, `Menú princip`, `Función Desfib/Marcap`) son visibles. Evidencia RED.
- [x] 6.6 (GREEN) `QuickActions`.

## 7. Trazados (contenedores)
- [x] 7.1 (RED) Test: hay tres `<canvas>` etiquetados ECG, Plet/SpO2 y Resp con sus numéricos placeholder. Evidencia RED.
- [x] 7.2 (GREEN) `WaveformCanvas` (contenedor reservado; dibujo real en Fase 6).

## 8. Tiempo real (SSE + comandos)
- [x] 8.1 (RED) Test: `useRoomStream` abre un `EventSource` a `/api/session/{id}/stream?role=monitor` y lo cierra en cleanup (EventSource inyectado). Evidencia RED.
- [x] 8.2 (GREEN) `useRoomStream` con reducer de `state`/`wave`/`log`/`error` y buffer de onda.
- [x] 8.3 (RED) Test: un evento `state` actualiza la UI (energía/accesorio/chargeState/ritmo). Evidencia RED.
- [x] 8.4 (GREEN) `RoomProvider` + `useRoomState()` cableados a la UI.
- [x] 8.5 (RED) Test: cambiar energía hace `POST /api/session/{id}/command` con `{ role, command:{ type:'setEnergy' } }` (fetch mockeado). Evidencia RED.
- [x] 8.6 (GREEN) `sendCommand` + `useSendCommand()`.
- [x] 8.7 (RED) Test: fallo del stream → indicador de conexión degradada. Evidencia RED.
- [x] 8.8 (GREEN) Estado de conexión (connecting/open/error) en la UI.

## 9. Verificación y cierre
- [x] 9.1 `npx vitest run`, `npx tsc --noEmit`, `npm run lint` verdes; `just check`/CI verdes.
- [x] 9.2 Revisión visual contra `docs/referencia/01..07*.png` (composición, colores, textos ES).
- [x] 9.3 `docs/ui-chassis.md`; PR a `development`; archivar el change.
