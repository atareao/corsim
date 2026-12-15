# Feature: Cableado de botones (button-wiring)

## Qué es
Conecta los controles de la interfaz que eran decorativos/sin efecto a su función real (issue #37, PLAN-011, rama `feature/button-wiring`).

## Ficheros implicados
- `frontend/src/pages/MonitorPage.tsx` — orquestación: handlers QuickActions (silencio, congelar, imprimir), modales (imprimir/límites/ritmo/volumen/prueba usuario/bloqueo pantalla), `dialFocus` derivado y acciones de dial seguras por contexto.
- `frontend/src/components/QuickActions/QuickActions.tsx` — prop `frozen` (muestra “Reanudar”/`aria-pressed`).
- `frontend/src/components/TherapyArea/TherapyArea.tsx` — propaga `frozen`.
- `frontend/src/components/WaveformCanvas/WaveformCanvas.tsx` — prop `frozen`: congela actualización de muestras y muestra badge “Congelado”.
- `frontend/src/components/MainMenu/MainMenuPanel.tsx` — `onItemSelect(group,item)`; 7 items funcionales (Prueba usuario, Bloq. pant., Volumen, Imprimir, Límites, Arritmia, Ajust.) y resto `disabled` real + tooltip.
- `frontend/src/components/PhysicalPanel/PhysicalPanel.tsx` + `Chassis/Chassis.tsx` — dial interactivo (`onDialRotate`/`onDialPress`, wheel/teclado/focus ring).
- Modales nuevos: `PrintModal/`, `AlarmLimitsModal/`, `UserTestModal/`, `VolumeSlider/`, `RhythmPicker/`.
- `frontend/src/pages/dialActions.ts` — helpers DOM del dial (navegación menú, ajuste input límites, confirmar).
- Backend: `backend/crates/protocol/src/lib.rs` (`ClientCommand::SetFrozen/SetAlarmLimits`, `RoomState.frozen`, `AlarmLimits::is_valid`), `backend/crates/sim-core/src/lib.rs` (`set_frozen`/`set_alarm_limits` validado sin mutar en error), `backend/crates/server/src/lib.rs` (dispatch + join SSE con límites reales). Tipos TS regenerados: `generated/ClientCommand.ts`, `generated/RoomState.ts`.

## Cómo funciona
- **Congelar**: fuente de verdad `state.frozen` del servidor (`setFrozen`). La UI refleja “Reanudar” y `WaveformCanvas` deja de aplicar samples mientras está congelado.
- **Límites**: `AlarmLimitsModal` valida (high>=low, finito) antes de confirmar; envía `setAlarmLimits`; el server rechaza inválidos sin mutar y el join SSE publica los límites reales.
- **Dial**: foco derivado (`menu` > `alarmLimits` > `therapy`). En menú rota foco entre botones habilitados y Enter/click confirma; en límites ajusta el input numérico enfocado; en terapia cambia modo (la pulsación NO dispara carga, solo telemetría) — decisión de seguridad.
- **Menú/otros**: Arritmia→`setRhythm`, Volumen→estado local+`logEvent Volume`, Bloq. pant.→overlay, Imprimir→`PrintModal` (`window.print()`).

## Decisiones / límites
- `SetFrozen`/`SetAlarmLimits` sin gate de instructor (acciones de pantalla monitor, coherente con SetEnergy/Charge/LogEvent).
- Congelado es flag de estado (no pausa el motor de simulación); efecto observable en UI (trazados en hold).
- Impresión simula `window.print()` de la página (no render de tira clínica).
- Pendiente menor: overlay rgba repetido en modales; volumen no cableado a audio real.
