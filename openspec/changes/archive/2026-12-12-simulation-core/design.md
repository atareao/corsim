# Design: simulation-core

## Context

Fase 2 del roadmap. `sim-core` debe ser el núcleo puro y determinista; `protocol` la fuente única de tipos. Decisiones globales en `plans/PLAN-001.md`.

## Goals / Non-Goals

**Goals**
- Motor puro, determinista y testeable sin I/O ni tiempo real (tick explícito).
- Frontera clara `sim-core` (lógica) ↔ `protocol` (wire/TS).

**Non-Goals**
- Tiempo real, concurrencia, red o persistencia (fases posteriores).

## Decisions

- **Tick determinista**: el motor avanza con `dt` fijo (p. ej. 1/100 s). Las ondas son funciones puras del estado + tiempo, sin aleatoriedad no sembrada → reproducible en tests.
- **Generadores de onda paramétricos**: ECG sintetizado a partir de un latido base escalado por frecuencia; cada ritmo (Sinusal, FV, TV, Asistolia, PEA) tiene su forma. Asistolia = línea plana; PEA = ritmo organizado con flag de ausencia de pulso. Plet/Resp como formas simples dependientes de constantes.
- **Máquina de estados de carga**: `Idle → Charging → Charged → (Shock) → Idle`. La descarga solo es válida en `Charged`; rango de energía manual **1..360 J**.
- **Regla de palas**: con fuente `Palas`, la descarga requiere **ambos** botones de pala; el botón frontal queda bloqueado (se modela como comando inválido).
- **Transición clínica**: descarga sobre ritmo desfibrilable (FV/TV) → pasa a Sinusal; sobre no desfibrilable, sin efecto.
- **Marcapasos**: `PacerMode::{Fijo, Demanda}`; `rate` por defecto 70 ppm, `output` 30 mA; en Demanda solo estimula por debajo de la frecuencia programada.
- **Tipos compartidos**: `protocol` reexporta/deriva `ts-rs` con `export_to` relativo a `TS_RS_EXPORT_DIR` (`backend/.cargo/config.toml`), como en Fase 1.
- **Límites de alarma**: constantes de dominio (FC 120/50; Resp 30/8) expuestas por `sim-core`.

## Risks / Trade-offs

- **Fidelidad de las ondas**: una forma paramétrica no es un ECG real; suficiente para formación. Se documentará y se podrá afinar en fases de UI.
- **Semántica de transiciones**: la respuesta a la descarga (a qué ritmo pasa) se hace configurable por el instructor en la fase de servidor; aquí se fija el comportamiento por defecto.

## Migration Plan

Sin migración de datos. Flujo SDD+TDD: este change → apply (Red-Green-Refactor en `sim-core`) → archivar.

## Open Questions

- (ninguna para esta fase)
