# Panel de instructor (Fase 8)

Superficie de control del instructor para guiar la simulación en vivo y exportar el resumen del rescate.

- **Issue:** [#19](https://github.com/atareao/corsim/issues/19) · **Plan:** `plans/PLAN-003.md` · **Change OpenSpec:** `openspec/changes/instructor-panel/` (archivado en `openspec/specs/instructor-panel/`).

## Qué es

Página `/instructor` que se une a la **misma sesión** que el monitor mediante `?session=<id>` y opera con rol `instructor`. Permite cambiar el ritmo y la fuente de accesorio en vivo, simular mala impedancia, registrar eventos de rescate (fármacos/intubación) y ver/exportar la línea temporal del rescate.

## Ficheros implicados

**Backend**
- `backend/crates/sim-core/src/therapy/manual.rs` — `MIN_IMPEDANCE_OHM`/`MAX_IMPEDANCE_OHM`, error `ImpedanceOutOfRange`, `ManualEngine::set_impedance`.
- `backend/crates/sim-core/src/lib.rs` — `SimEngine::set_impedance` (delega en el motor Manual).
- `backend/crates/protocol/src/lib.rs` — `ClientCommand::SetImpedance { ohm }` (tag `setImpedance`).
- `backend/crates/server/src/lib.rs` — handler de `SetImpedance` **solo instructor**.

**Frontend**
- `frontend/src/pages/InstructorPage.tsx` — página (estados "falta id"/"sesión desconocida" + superficie de control).
- `frontend/src/utils/parseSessionFromUrl.ts` — lee/valida `?session=`.
- `frontend/src/hooks/useRescueSummary.ts` — `GET /api/sessions/{id}/summary` (con `AbortController`).
- `frontend/src/utils/summaryExport.ts` — `formatEventDetail`, `summaryToJson`, `summaryToCsv`, `downloadTextFile`.
- `frontend/src/components/InstructorControls/` — ritmo, accesorio, impedancia, eventos de rescate.
- `frontend/src/components/RescueSummaryPanel/` — tabla del resumen + descargas.
- `frontend/src/components/Chassis/Chassis.tsx` + `frontend/src/pages/MonitorPage.tsx` — enlace a `/instructor?session=<id>` en la barra superior del monitor.

## Cómo funciona

- **Sesión compartida:** el monitor expone su id y un enlace `/instructor?session=<id>`. El instructor abre esa URL (mismo dispositivo u otro) y `RoomProvider` se conecta al stream SSE con `role="instructor"`.
- **Ritmo:** botones Sinusal/FV/TV/Asistolia/PEA → `ClientCommand::SetRhythm`.
- **Accesorio:** Elect/Parche/Palas → `SetAccessory`.
- **Impedancia:** 0..=300 Ω (`0` = circuito abierto) → `SetImpedance` (instructor-only; rango validado en backend).
- **Eventos de rescate:** Adrenalina 1 mg / Amiodarona 300 mg / Atropina / Intubación → `LogEvent` con kinds `Adrenaline`/`Amiodarone`/`Atropine`/`Intubation`.
- **Resumen:** tabla con la línea temporal (encendido, fármacos, intubación, cada descarga con julios+modo) + descarga **JSON** y **CSV** (`hora,tipo,detalle`).

## Variables / configuración

- Sin variables nuevas. La sesión se pasa por query string (`?session=<id>`). El `role` de la conexión es `instructor`.

## Cómo habilitar / desplegar

- No requiere despliegue especial: es una ruta del SPA. Con el servidor sirviendo `frontend/dist`, abrir `/instructor?session=<id>`.
- Endurecimiento de red (tailnet) es responsabilidad del entorno; no hay autenticación en la app.

## Decisiones

- **Sesión por URL** (descartado listar sesiones activas o panel oculto en el monitor).
- **`SetImpedance` en backend** (la impedancia era solo de lectura).
- **Export JSON + CSV** en la propia superficie del instructor.
- Menores (del reviewer): `formatEventDetail` única para tabla y CSV; `parseSessionFromUrl` como función pura en `utils/`; errores de envío mostrados con `role="alert"`.

## Follow-ups

- **Impedancia fuera de Manual:** `manualState.impedanceOhm` solo llega en modo Manual; el panel recuerda el último valor fijado y lo muestra con sufijo «(fijada)», o `--` si no hay ninguno.
- **Contraste de botones:** los botones del panel usan tokens `colors.controlBg/controlBgActive/controlBorder/controlText/controlTextActive` (legibles sobre el fondo oscuro).
- Los medicamentos usan `LogEvent` genérico (kinds conocidos en `store::EventKind`); no hay validación de dosis.
- Observaciones de estilo del `@rust-reviewer` (redundancias en `ImpedanceOutOfRange::source()` / cota inferior de `u16`) — no bloqueantes.