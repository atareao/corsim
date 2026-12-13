# Tasks

## 1. Backend: sim-core — Motor clínico (Bloques 1.1–1.6)

- [ ] 1.1 Crear submódulos `therapy/{dea,manual,pacer,audio}.rs` en `sim-core/src/` y exportar desde `lib.rs`; verificar `cargo test` compila.
- [ ] 1.2 **DEA state machine**: implementar enum `DeaState` + transiciones (`Idle`→`PadsConnect`→`Analyzing`→`ShockAdvised`|`NoShockAdvised`→`Charging`→`Armed`→`Delivered`|`Cancelled`); energía 200J para FV/TV; contador descargas. Tests: transiciones, solo ritmos shockables aconsejan shock, contador incrementa.
- [ ] 1.3 **Manual defib + Sync**: `ENERGY_LADDER` constante; `ManualState { energy, charge_state, impedance, sync }`; máquina de carga `Idle`→`Charging`→`Charged`→`Armed`→`Idle`; `Sync` bool + marcas R en `ecg_buffer` (posiciones fijas Sinusal); shock sincronizado espera R-wave. Tests: energía válida/inválida, ciclo carga, Sync marca R, shock synced vs unsynced.
- [ ] 1.4 **Pacer**: `PacerState { mode: Fixed|Demand, rate: 40–170, output: 0–200, capture_threshold }`; spikes en `ecg_buffer` cuando output > threshold; `Demand` inhibe si ritmo intrínseco ≥ rate; aviso electrodos ECG si accesorio ≠ `Elect`. Tests: defaults, demanda inhibe, fijo pacea, spikes generados, aviso electrodos.
- [ ] 1.5 **Regla palas**: en `Shock` delivery, si `source == Palas` requerir ambos botones; frontal ignorado. Tests: un botón rechazado, ambos aceptado.
- [ ] 1.6 **Audio events**: `AudioEvent::ChargeTone` (cada tick en `Charging`), `ShockDelivered` (en descarga); expuestos vía `SimEngine::audio_events() -> Vec<AudioEvent>` (drenados cada tick). Tests: eventos emitidos en momentos correctos.
- [ ] 1.7 **Límites alarma como constantes**: `HR_LIMITS=(120,50)`, `SPO2_LIMITS=(100,90)`, `RESP_LIMITS=(30,8)` expuestos públicamente; `SimEngine::alarm_limits()` los devuelve. Tests: constantes accesibles y correctas.
- [ ] 1.8 **Verificación bloque 1**: `cargo test -p sim-core` + `clippy -D warnings` + `fmt --check` verdes; todos los escenarios spec cubiertos.

## 2. Backend: protocol — Contrato extendido + TS

- [ ] 2.1 Extender `RoomState`: `therapy_mode: TherapyMode`, `dea_state: DeaStateView`, `manual_state: ManualStateView`, `pacer_state: PacerStateView`, `alarms: Vec<Alarm>`. `serde(camelCase)` + `ts-rs`.
- [ ] 2.2 Extender `ServerEvent`: añadir `AlarmLimits { hr: MinMax, spo2: MinMax, resp: MinMax }` y `Alarm { channel, severity, message }` (o dentro de `State`). `WaveChunk` gana `r_wave_marks: Vec<bool>` opcional para Sync.
- [ ] 2.3 `ClientCommand` nuevos variantes: `SetTherapyMode`, `DeaAction`, `ManualAction`, `PacerAction`, `SetEnergy` (ya existe), `Charge`, `Shock`, `SetSync`.
- [ ] 2.4 Exportar `ENERGY_LADDER: &[u16]` desde `protocol` con `#[ts(export)]`.
- [ ] 2.5 Regenerar TS: `cargo test -p protocol` (desde `backend/`) y confirmar `frontend/src/generated/` actualizado (`RoomState`, `ServerEvent`, `ClientCommand`, `AlarmLimits`, `ENERGY_LADDER`).
- [ ] 2.6 Tests serde roundtrip + claves JSON camelCase + export TS para todos los tipos nuevos.
- [ ] 2.7 **Verificación bloque 2**: `cargo test -p protocol` + `clippy -D warnings` + `fmt --check` verdes; `pnpm typecheck` en frontend compila tipos generados.

## 3. Backend: server — RoomActor alarmas + comandos terapia

- [ ] 3.1 `RoomActor` incluye `alarms` en `State` broadcast: evalúa vitales vs límites cada tick, deduplica (solo emite si cambia severidad/canal). `AlarmLimits` enviado al join (primer `State` o evento dedicado).
- [ ] 3.2 Manejo comandos terapia en `handle_command`: validación (Shock solo `Armed`; Pacer params en rango; DEA `StartAnalysis` solo en `PadsConnect`/`Idle`; etc.) y aplicación a `SimEngine`.
- [ ] 3.3 Log de acciones terapia: `LogEvent::Shock { joules, mode, sync }`, `LogEvent::PacerStart { rate, output }`, etc. persistidos y `LogAppended` broadcast.
- [ ] 3.4 Tests integración: flujo DEA completo (análisis→shock→contador), Manual Charge→Shock (synced/unsynced), Pacer start/stop, alarmas broadcast, límites recibidos al join.
- [ ] 3.5 **Verificación bloque 3**: `cargo test -p server` + `clippy -D warnings` + `fmt --check` verdes; 0 regresiones en tests existentes.

## 4. Frontend: Hooks terapia, alarmas, audio

- [ ] 4.1 `useTherapy.ts`: estado derivado de `RoomState` (`therapyMode`, `deaState`, `manualState`, `pacerState`); `sendTherapyCommand` tipado para cada variante; tests: comandos se disparan con payload correcto.
- [ ] 4.2 `useAlarms.ts`: consume `State.alarms` + `AlarmLimits`; expone `alarmsByChannel`, `hasCritical`, `bannerMessage`; tests: alarma crítica HR → banner rojo, límites desde servidor (no hardcoded).
- [ ] 4.3 `useChargeTone.ts`: Web Audio API `AudioContext` lazy; `startChargeTone()` (oscilador 400→1200Hz ascendente), `stopChargeTone()`, `playShockBeep()`; `resume()` en primer gesto; fallback silencioso en tests (mock `AudioContext`). Tests: tono inicia/para, beep disparado, sin errores en jsdom.
- [ ] 4.4 **Verificación bloque 4**: `pnpm test src/hooks/useTherapy.test.ts src/hooks/useAlarms.test.ts src/hooks/useChargeTone.test.ts` + `typecheck` + `lint` verdes.

## 5. Frontend: Componentes DEA

- [ ] 5.1 `DeaPanel.tsx`: gráfico parches (SVG simple apex/sternum), display estado guiado (textos: "Conectar parches", "Analizando...", "Descarga aconsejada", "No aconseja descarga", "Pulse Shock"), energía + contador descargas. Todo con `tokens.ts`. Tests: render por estado, textos correctos.
- [ ] 5.2 `RcpEventBar.tsx`: botones `Adrenalina 1 mg`, `Amiodarona 300 mg`, `Atropina`, `Resumen de rescate`, `Volumen`, `Menú principal`; disparan `LogEvent` via `useSendCommand`. Tests: cada botón envía comando correcto.
- [ ] 5.3 Integración en `TherapyTabs`/`TherapyArea`: pestaña DEA monta `DeaPanel` + `RcpEventBar`. Tests: cambio pestaña muestra panel correcto.
- [ ] 5.4 **Verificación bloque 5**: tests unitarios + integración pestaña DEA funcionales; `typecheck`/`lint` verdes.

## 6. Frontend: Componentes Manual

- [ ] 6.1 `ManualPanel.tsx`: CPM gauge (uPlot o SVG arco 0–150, zona 100–120 verde), timer ciclo 2:00 regresivo, selector energía (lista `ENERGY_LADDER` desde generated, sync con botonería física), impedancia display, toggle `Sync` (actualiza `ManualState.sync`), botón `Charge` (llama `useChargeTone.startChargeTone`), botón `Shock` (parpadea naranja `chargeState==Armed` via CSS animation), regla palas: `Shock` deshabilitado si `accessory==Palas`. Tests: gauge, timer, sync energy, Sync toggle, Charge tone, Shock flash, palas rule.
- [ ] 6.2 `WaveformCanvas` overlay pacing spikes: `hooks.draw` uPlot dibuja spikes verticales cuando `pacerState.active && output > threshold` (datos desde `useTherapy`).
- [ ] 6.3 **Verificación bloque 6**: tests unitarios + integración Manual panel; `typecheck`/`lint` verdes.

## 7. Frontend: Componentes Pacer

- [ ] 7.1 `PacerPanel.tsx`: toggle `Fixed`/`Demand`, steppers `Rate` (40–170) / `Output` (0–200) con validación, banner "Electrodos ECG requeridos" si `accessory!=Elect`, botones `Bloq. pant.` / `Rest. alarma`. Tests: toggle, steppers límites, banner condicional.
- [ ] 7.2 Spikes pacing en `WaveformCanvas` (ver 6.2) — compartido.
- [ ] 7.3 **Verificación bloque 7**: tests unitarios + integración Pacer panel; `typecheck`/`lint` verdes.

## 8. Integración completa + E2E tests

- [ ] 8.1 `MonitorPage.tsx`: cablear `useTherapy`, `useAlarms`, `useChargeTone`; propagar `therapyMode` a `TherapyTabs`; banner alarmas desde `useAlarms`; `WaveformCanvas` recibe `pacerSpikes` + `rWaveMarks` (Sync).
- [ ] 8.2 Tests integración `MonitorPage.therapy.test.tsx`: flujo DEA (análisis→shock→contador), Manual (Charge→Shock synced/unsynced, palas rule), Pacer (spikes, electrodos warning), alarmas reales (HR crítico → banner rojo, límites desde servidor), audio (Charge tone, Shock beep).
- [ ] 8.3 Ajustar fakes `fakeEventSource.ts` para nuevos `State`/`AlarmLimits`/`Alarm`/`WaveChunk.r_wave_marks`.
- [ ] 8.4 **Verificación final**: `pnpm test` (todos) + `pnpm typecheck` + `pnpm lint` (0 warnings) + `cargo test` (backend) + `just check` (raíz) **todos verdes**.

## 9. Documentación y cierre

- [ ] 9.1 Escribir `docs/therapy-modes.md` (qué es, ficheros, cómo funciona, variables, decisiones, follow-ups).
- [ ] 9.2 `openspec archive therapy-modes --yes` (fusiona deltas a `openspec/specs/`, añade `clinical-logic`).
- [ ] 9.3 `git mv plans/PLAN-004.md plans/PLAN-004-ARCHIVED.md`; actualizar `HANDOFF.md`.
- [ ] 9.4 PR a `development` con descripción completa; asignar reviewers.
