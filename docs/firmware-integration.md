# Firmware Integration (#40) — contrato y hallazgos del manual

Fuente: `/home/lorenzo/Descargas/doc/manual.txt` (extraído de `manual.pdf`, operador del D30).
Este doc conecta el contrato de comunicación con el backend Rust (Axum) del simulador.

## 1. Qué comunica el equipo real (del manual, cap. 21 "Data Communication")
- Red **con cableada o inalámbrica** (WLAN/celular) hacia CMS, eGateway, sistemas de rescate.
- Protocolos de salida de datos: **HL7** (tiempo real, ondas, alarmas) y **FTP** (informe ECG 12 derivaciones).
- Con CMS/eGateway: sincronización de información de paciente, alarmas, estado.
- Reconexión automática tras caída de red; reenvío de datos offline.

## 2. Traducción al simulador corsim
El "equipo" en corsim es el **backend Rust** que ya expone:
- `POST /api/session/{id}/command` — aplica `ClientCommand` al motor de sala.
- `GET /api/session/{id}/stream?role=monitor|instructor` — stream SSE con eventos nombrados `event:`/`data:` (state|wave|log|error).
- `GET /api/theme` — tema visual (P4).
- `GET /api/sessions/{id}/summary` — resumen de rescate.
- Comandos restringidos por rol: `monitor` no puede `SetRhythm`/`SetAccessory`; `instructor` sí.

El firmware (nRF52/ESP32) actúa como **cliente** que se suscribe al SSE y envía comandos,
emulando lo que el equipo real haría hacia un CMS.

## 3. Contrato de firmware (propuesto, alineado con backend)
- **Transporte**: TCP/TLS o bridge UART→TCP.
- **Alta**: crear sesión (`POST /api/sessions`) → obtiene `session_id` → se suscribe al SSE con `role`.
- **SSE**: cada mensaje lleva `event:` (state|wave|log|error) y `data:` JSON (`ServerEvent`).
- **Comando**: `POST /api/session/{id}/command` con JSON `ClientCommand`.
- **Autenticación/rol**: rol fijado al suscribirse (`monitor`/`instructor`); comandos de instructor rechazados si `monitor`.

## 4. Fidelidad de especificaciones (del manual A.7) — GAP CERRADO (energy-ladder-full)
Manual D30 (defibrillation externa):
- **Escalera de energía externa completa**: 1,2,3,4,5,6,7,8,9,10,15,20,25,30,50,70,100,120,150,170,200,300,360 J
- **Impedancia externa**: 25–300 Ω
- **Modos**: Manual defib, sincronizada, AED; onda BTE con compensación por impedancia
- **Análisis de ritmo**: <5 s; descarga sincronizada local <60 ms desde pico R

Backend actual `ENERGY_LADDER` (sim-core/src/therapy/manual.rs):
```
[10, 15, 20, 25, 30, 50, 70, 100, 120, 150, 170, 200, 300, 360]
```
**RESUELTO** (2026-12-17, change `energy-ladder-full`): el backend y el frontend adoptaron
la escalera completa del manual (23 escalones, 1–360 J). `ENERGY_LADDER` (sim-core),
`EnergyLadder` (protocol, `[u16; 23]`) y `ENERGY_STEPS` (frontend) están alineados.

## 5. Tareas skeleton firmware
Completadas en `backend/crates/firmware` (skeleton, issue #40):
1. [x] Cliente HTTP/SSE hacia backend corsim (`src/lib.rs`, `src/session.rs`).
2. [x] Handler de suscripción SSE con reconexión ante caída (`src/sse.rs`, `src/lib.rs`).
3. [x] Cola de comandos + función de envío (canal mpsc + emisor único, FIFO) (`src/commands.rs`, `src/lib.rs`).
4. [x] Parser de eventos SSE (state/wave/log/error/alarmLimits/alarms) (`src/sse.rs`).
5. [x] Gating de comandos por rol (espejo exhaustivo del servidor) (`src/commands.rs`).
6. [x] Test de integración mock firmware → backend (router real) (`tests/firmware_integration.rs`).

## 6. Criterios de aceptación
- [x] SSE estable (reconecta ante caída) — `SseParser` + `next_event_with_reconnect`/`ExponentialBackoff` (`backend/crates/firmware`).
- [x] Firmware envía SetEnergy/SetRhythm — `FirmwareClient::send_command` + `parse_initial_command` (`setEnergy:<J>`, `setRhythm:<Ritmo>`).
- [x] Frontend recibe actualizaciones de estado vía SSE — validado por la ruta SSE existente consumida por el cliente firmware (stream `state|wave|log|error`).
- [x] Restricciones de rol aplicadas — gate local exhaustivo + rechazo servidor (`commands.rs`, test de integración).
- [x] Test de integración pasa (mock firmware → router real) — `backend/crates/firmware/tests/firmware_integration.rs`.
- [x] (GAP cerrado) Escalera de energía: completa del manual (23 escalones) implementada
