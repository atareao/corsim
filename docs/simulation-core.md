# simulation-core

Fase 2 del roadmap: motor de simulación puro y tipos de dominio compartidos. Base lógica de todo lo que vendrá (servidor, UI, trazados).

## Qué es
- **`sim-core`** (`backend/crates/sim-core`): motor determinista y **puro** (sin `tokio`/`axum`/`sqlx`, sin I/O). Modela ritmos, ondas, carga/descarga, palas, marcapasos y límites de alarma.
- **`protocol`** (`backend/crates/protocol`): tipos "wire" compartidos con `serde` + `ts-rs`, que exportan TypeScript a `frontend/src/generated/`.

## Ficheros implicados
- `backend/crates/sim-core/src/lib.rs` — motor + tests.
- `backend/crates/protocol/src/lib.rs` — tipos wire + conversiones `From`/`Into` con `sim-core` + tests.
- `frontend/src/generated/*.ts` — tipos TS regenerados por `ts-rs`.

## Cómo funciona
- **Tick determinista**: `TICK_SECS = 0.01` (100 Hz). Sin aleatoriedad no sembrada → misma entrada produce la misma salida (probado comparando dos motores).
- **Ondas ECG** (`ecg_buffer(samples)`): Asistolia = línea plana; Sinusal/PEA = latido paramétrico (gaussianas P-QRS-T escaladas por frecuencia); TV = seno + armónico; FV = suma determinista de senos inarmónicos. Todo acotado a ±2 mV.
- **Pulso**: `has_pulse()` verdadero solo en Sinusal (TV sin pulso en este modelo).
- **Carga/descarga**: `ChargeState::{Idle,Charging,Charged}`; carga determinista de 3,0 s (300 ticks); energía por defecto 200 J; rango manual **1..360 J**; fuera de rango se **rechaza** (`Err`, no clamp). Descarga solo válida en `Charged`.
- **Regla de palas**: fuente `Palas` → exige **ambos** botones de pala (`PaddleButtons`); el botón frontal se rechaza.
- **Transición por descarga**: descarga válida sobre FV/TV → Sinusal; sobre no desfibrilable → sin cambio.
- **Marcapasos**: `PacerMode::{Fijo,Demanda}`; `PacerSettings` default **70 ppm / 30 mA**; Demanda estimula solo si la frecuencia efectiva del paciente < programada.
- **Límites de alarma**: `HR_LIMITS = (120, 50)`, `RESP_LIMITS = (30, 8)`.

## Configuración
- Exportación TS: `backend/.cargo/config.toml` fija `TS_RS_EXPORT_DIR`; `protocol` usa `export_to="../../../frontend/src/generated/"`. Regenerar con `cargo test -p protocol` o `just gen-types`.
- Puerto del servidor (fase posterior): variable `PORT`, default 3000.

## Cómo verificar
```bash
cd backend && cargo test          # sim-core 20 + protocol 18
cargo clippy --all-targets -- -D warnings
cargo fmt --check
cd .. && just check
```

## Decisiones
- Motor puro y determinista para poder testear la lógica clínica sin red ni tiempo real.
- Energía fuera de rango **rechazada** (no clamp) por ser más explícita.
- Semántica de transición post-descarga fija por defecto; el instructor la hará configurable en la fase de servidor.

## Follow-ups
- La transición post-descarga configurable (cambio de ritmo en vivo) llega con el panel de instructor.
- Forma de onda paramétrica es una aproximación de formación; afinable en fases de UI.
- Streaming (WS) y salas: fase `server`. Persistencia: fase `store`.
