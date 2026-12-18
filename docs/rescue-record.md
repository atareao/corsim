# Registro Rescate — enganche de botones e historia clínica real
Metadatos: Issue #51 (https://github.com/atareao/corsim/issues/51) · Plan PLAN-019 · Rama `feature/rescue-record-wiring` · Fecha 2026-12-18.

**Qué es:** El modal «Registro Rescate» (`RescueRecordModal`) del monitor tenía botones muertos (sin `onClick`) y una «Hist. clínica» con filas ficticias hardcodeadas (`HISTORY_ROWS`). Tras este trabajo: todos los botones de fármacos/tratamientos y de la barra inferior operan, y la historia muestra la línea temporal REAL de la sesión.

**Ficheros implicados:**
- `frontend/src/components/RescueRecord/RescueRecordModal.tsx` (+ su `.test.tsx`)
- `frontend/src/pages/MonitorPage.tsx` (MonitorScreen) + `frontend/src/pages/MonitorPage.therapy.test.tsx`
- `frontend/src/hooks/deriveRescueEvents.ts` (+ `.test.ts`) — mapa canónico kind→etiqueta español (fuente única)
- `frontend/src/utils/formatTime.ts` (+ `.test.ts`) — `formatEventTime(iso)` compartido (HH:MM:SS, es-ES)
- `frontend/src/components/EventsModal/EventsModal.tsx` y `frontend/src/components/FullDisclosureModal/FullDisclosureModal.tsx` — reutilizan `deriveRescueEvents` (mapeo duplicado eliminado)

**Cómo funciona:**
1. Kinds canónicos (inglés camelCase; la etiqueta en español solo se aplica en el render): `Adrenaline`, `Amiodarone`, `Atropine`, `Lidocaine`, `Adenosine`, `Dopamine`, `Aminophylline`, `Naloxone`, `Oxygen`, `Ventilation`, `Intubation`, `CervicalSupport`, `Hemostasis`, `Bandage`, `Immobilization`, `VitalsSnapshot`. Retrocompatible: `Amiodarona`→Amiodarone, `Atropina`→Atropine, `Intubacion`→Intubation.
2. El modal recibe props `sessionId`, `onLogEvent`, `vitals`, `onPrint`, `fetchFn` (esta última inyectable para tests).
3. Fármacos/tratamientos → `onLogEvent(kind)` → `MonitorScreen` envía `sendCommand({ type: 'logEvent', kind, payload })` por el canal WS → backend `store::append_event` (sin cambios de backend).
4. «Hist. clínica» ← `useRescueSummary(sessionId)` (`GET /api/sessions/{id}/summary`) → `deriveRescueEvents(summary)` → filas `HH:MM:SS — etiqueta`. Estados: carga («Cargando historial...»), error («No se pudo cargar el resumen»), vacío («Sin eventos registrados»).
5. «Registro de constantes vitales» → `onLogEvent('VitalsSnapshot', { fc, spo2, fr })` con las constantes actuales de la sala (`RoomState.hrPpm`, `.spo2Percent`, `.respRpm`).
6. Corrección de carrera: `onLogEvent` puede devolver `void | Promise<void>`; `handleLogEvent` hace `await` antes de `reload()`, de modo que el summary se recarga SOLO después de que el backend haya persistido el evento.
7. «Imprimir» → `onPrint` (abre el PrintModal existente). «Guardar» → `reload()` + `onClose()`. «Revisar» → scroll de la historia al inicio; `▲`/`▼` → scroll ±80 px.

**Variables/config:** sin variables nuevas. Usa el canal de comandos WS y el REST `GET /api/sessions/{id}/summary` existentes.

**Cómo usar:** enciende el monitor y pulsa «Registro Rescate» (acciones rápidas inferiores). El modal abre con layout completo; administra fármacos/tratamientos y aparecen en «Hist. clínica».

**Decisiones (aprobadas):** D1 kinds canónicos en inglés camelCase + etiqueta española solo en render; D2 «Registro de constantes vitales» registra un evento `VitalsSnapshot`; D3 «Revisar» = scroll al inicio (▲/▼ ±80 px); D4 EventsModal/FullDisclosureModal reutilizan `deriveRescueEvents`.

**Verificación:** frontend 509 tests en verde (67 ficheros), `tsc --noEmit` 0 errores, `eslint .` 0 errores. QA visual `just shots`: `13-registro-rescate.png` muestra la «Hist. clínica» real («Sin eventos registrados»), no las filas ficticias. E2E contra el servidor: `Adrenaline`/`VitalsSnapshot`/`Intubation` → `logAppended` → el summary los devuelve con kind/payload correctos. Puerta completa del repo: `just check`.

**Follow-ups (fuera de alcance, pendientes de decisión):** el backend persiste los eventos `Shock` con claves inglesas `{ joules, mode }`, mientras `deriveRescueEvents`/`formatEventDetail` leen las españolas `{ julios, modo }`; por eso una descarga real puede mostrarse como «Descarga» sin joules en esos paneles. NO se corrige aquí (fuera de alcance del issue #51).