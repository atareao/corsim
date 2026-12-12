# Tasks: simulation-core

Todos los pasos siguen TDD (RED → GREEN → REFACTOR) con `cargo test` real.

## 1. Dominio compartido (`protocol`)
- [x] 1.1 (RED) Añadir tests de serialización/exportación para los nuevos tipos (`Accessory`, `Energy`, `ChargeState`, `PacerMode`, `PacerSettings`, `Sync`).
- [x] 1.2 (GREEN) Definir los tipos en `protocol` con `serde` + `ts-rs` (`#[ts(export)]`), reutilizando/convirtiendo desde `sim-core` donde aplique.
- [x] 1.3 Verificar: `cargo test -p protocol` verde y `frontend/src/generated/*.ts` regenerados sin errores.

## 2. Ritmos y determinismo (`sim-core`)
- [x] 2.1 (RED) Test: clasificación desfibrilable solo para FV/TV; no desfibrilable para Sinusal/Asistolia/PEA.
- [x] 2.2 (GREEN) Implementar clasificación (`is_shockable`).
- [x] 2.3 (RED) Test de determinismo: misma secuencia de comandos+ticks produce las mismas muestras.
- [x] 2.4 (GREEN) Implementar el avance por tick fijo sin aleatoriedad no sembrada.

## 3. Generación de ondas ECG
- [x] 3.1 (RED) Test: Asistolia → buffer plano (≈0 en tolerancia).
- [x] 3.2 (RED) Test: Sinusal → buffer periódico, acotado y no constante.
- [x] 3.3 (GREEN) Implementar el generador paramétrico por ritmo (latido base escalado por frecuencia).
- [x] 3.4 (RED/GREEN) Cubrir TV y PEA (organizado) con test de forma.

## 4. PEA sin pulso
- [x] 4.1 (RED) Test: PEA → ECG organizado y flag de pulso falso.
- [x] 4.2 (GREEN) Implementar el flag de pulso por ritmo.

## 5. Transición por descarga
- [x] 5.1 (RED) Test: descarga válida sobre FV/TV → Sinusal.
- [x] 5.2 (RED) Test: descarga sobre Asistolia → sin cambio.
- [x] 5.3 (GREEN) Implementar la transición clínica por defecto.

## 6. Máquina de estados carga/descarga
- [x] 6.1 (RED) Test: energía fuera de 1..360 J rechazada/clamp.
- [x] 6.2 (RED) Test: descarga solo válida en `Charged`; si no, rechazada.
- [x] 6.3 (RED) Test: ciclo `Idle → Charging → Charged`.
- [x] 6.4 (GREEN) Implementar la máquina de estados y el rango de energía.

## 7. Regla de palas
- [x] 7.1 (RED) Test: fuente `Palas` + un solo botón → descarga rechazada.
- [x] 7.2 (RED) Test: fuente `Palas` + ambos botones estando `Charged` → descarga aplicada.
- [x] 7.3 (GREEN) Implementar la validación de descarga según fuente y botones.

## 8. Marcapasos
- [x] 8.1 (RED) Test: defaults (70 ppm, 30 mA).
- [x] 8.2 (RED) Test: modo Demanda solo estimula por debajo de la frecuencia programada.
- [x] 8.3 (GREEN) Implementar `PacerMode` y la lógica de estimulación.

## 9. Límites de alarma
- [x] 9.1 (RED/GREEN) Exponer constantes FC 120/50 y Resp 30/8 con test.

## 10. Verificación y cierre
- [x] 10.1 `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check` verdes; `sim-core` sigue sin tokio/axum/sqlx.
- [x] 10.2 `just check` verde y CI en verde; crear `docs/simulation-core.md`; archivar el change.
