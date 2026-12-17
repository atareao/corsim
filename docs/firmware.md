# Firmware (cliente esqueleto) — corsim

## Qué es

Crate cliente `firmware` (`backend/crates/firmware`) que emula en host el firmware real (nRF52/ESP32) del monitor Mindray BeneHeart D30 contra el contrato del backend de corsim. Permite validar la integración de extremo a extremo sin hardware: alta/suscripción de sesión, consumo de SSE y envío de comandos con control por rol, reutilizando los tipos del crate `protocol` (cero deriva de serialización).

- Issue: [#40 — Integración firmware simulador](https://github.com/atareao/corsim/issues/40) (skeleton).
- Contrato de referencia: [`docs/firmware-integration.md`](firmware-integration.md).
- Diseño del change: `openspec/changes/firmware-skeleton/design.md`.

## Ficheros implicados

```text
backend/crates/firmware/
├── Cargo.toml
├── src/
│   ├── lib.rs              # FirmwareClient: ciclo de vida (sesión, stream, cola/emisor, reconnect)
│   ├── config.rs           # Config desde entorno (CORSIM_*) + Role (monitor|instructor)
│   ├── session.rs          # Alta de sesión (POST /api/sessions) y construcción de URL de stream
│   ├── sse.rs              # Parser SSE agnóstico del transporte + ExponentialBackoff
│   ├── commands.rs         # Role-gate exhaustivo, parse_initial_command, cola FIFO + canal mpsc
│   └── bin/
│       └── firmware_mock.rs  # Binario de ejemplo: conecta, observa SSE y (opcional) envía un comando
└── tests/
    └── firmware_integration.rs  # Integración contra el router real (mock firmware → backend)
```

## Cómo funciona

1. **Configuración**: `Config::from_env()` lee las variables `CORSIM_*` (ver tabla). El rol se parsea en modo case-insensitive (`monitor`|`instructor`); un valor inválido falla con `ConfigError::InvalidRole`.
2. **Alta de sesión**: `FirmwareClient::ensure_session()` reutiliza `CORSIM_SESSION_ID` si está definida; si falta, crea una sesión con `POST {base_url}/api/sessions` y guarda el `session_id` devuelto.
3. **Suscripción SSE**: `open_stream()` hace `GET {base_url}/api/session/{id}/stream?role=<monitor|instructor>` y devuelve el stream de bytes. `SseParser` (agnóstico del transporte) decodifica frames `event:`/`data:` (incluye `data:` multilínea y chunks partidos) y emite los eventos SSE conocidos (`state`, `wave`, `log`, `error`, `alarmLimits`, `alarms`); el payload `data` es JSON compatible con los tipos del crate `protocol`.
4. **Comandos (cola + role-gate)**: `send_command()` aplica primero el gate local (`gate_command`/`is_instructor_only`, espejo exhaustivo de `handle_command` del servidor) y solo entonces encola el comando en un canal `mpsc` (buffer 64). Una única tarea emisora drena la cola en FIFO y realiza el `POST /api/session/{id}/command`; los fallos se registran y no rompen la suscripción. El gate clasifica como solo-instructor los 13 comandos restringidos por el servidor (`SetRhythm`, `SetAccessory`, `SetPatientProfile`, `SetTherapyMode`, `DeaStartAnalysis`, `DeaCancel`, `SetManualEnergy`, `SetManualSync`, `SetImpedance`, `SetPacerMode`, `SetPacerRate`, `SetPacerOutput`, `SetPacerEnabled`) y permite a ambos roles (`SetEnergy`, `Charge`, `Shock`, `LogEvent`, `SetFrozen`, `SetAlarmLimits`). El servidor sigue siendo la autoridad final.
5. **Reconexión**: ante fin de stream o error de lectura/conexión se reintenta con `ExponentialBackoff` (backoff exponencial, tope 30 s; defecto del firmware). Los errores permanentes (denegación por rol/config y HTTP 4xx, p. ej. sesión inexistente o rol inválido) no se reintentan; los transitorios (red/timeout/HTTP 5xx/EOF) sí.
6. **Binario `firmware_mock`**: carga config, asegura sesión, (opcional) parsea `CORSIM_COMMAND` y lo envía (el gate de rol se aplica dentro de `send_command`; un formato desconocido solo se avisa por log) y entra en el bucle de suscripción SSE con reconexión, registrando cada evento (`event` + `data`) por `tracing`.

## Variables de entorno

| Variable | Defecto | Descripción |
|---|---|---|
| `CORSIM_BASE_URL` | `http://127.0.0.1:3000` | URL base del backend corsim. |
| `CORSIM_ROLE` | `monitor` | Rol del cliente: `monitor` o `instructor` (case-insensitive). |
| `CORSIM_SESSION_ID` | *(vacío/ausente)* | ID de sesión existente. Si falta o está vacío, el cliente crea una sesión nueva al arrancar. |
| `CORSIM_COMMAND` | *(vacío/ausente)* | Comando inicial opcional a enviar tras preparar la sesión. Formatos aceptados: `setEnergy:<J>` (p. ej. `setEnergy:200`) y `setRhythm:<Ritmo>` (p. ej. `setRhythm:Fv`; ritmos: `Sinusal`, `Fv`, `Tv`, `Asistolia`, `Pea`). Está sujeto al role-gate: con rol `monitor`, `setRhythm:*` se deniega localmente. |

## Cómo ejecutar

Requisitos: backend corsim en marcha (por defecto en `http://127.0.0.1:3000`).

```bash
# 1. Arrancar el servidor (en otra terminal)
cd backend && CORSIM_DB=/tmp/corsim.db PORT=3000 cargo run -p server

# 2. Ejecutar el mock de firmware (rol instructor, crea sesión y observa el stream)
CORSIM_ROLE=instructor just fw-run

# 3. (Opcional) Enviar un comando inicial al arrancar
CORSIM_ROLE=instructor CORSIM_COMMAND=setEnergy:200 just fw-run

# 4. Ejecutar solo los tests del crate firmware
just fw-test
```

Ejemplo de observación (salida del mock, con `tracing`): al conectar muestra `session ready` y luego líneas `sse event` por cada frame recibido, p. ej.

```text
INFO firmware_mock: session ready session_id=...
INFO firmware_mock: sse connected
INFO firmware_mock: sse event event="state" data="{\"kind\":\"state\",...}"
```

Para inspeccionar el mismo stream manualmente (sustituye `<id>` por el `session_id` impreso):

```bash
curl -N "http://127.0.0.1:3000/api/session/<id>/stream?role=monitor"
```

## Decisiones

- **Crate en el workspace backend** (`backend/crates/firmware`) reutilizando `protocol`: sin deriva de serialización y cubierto por el CI (`cargo test --workspace`). No forma parte del binario `server`.
- **Parser SSE propio** sobre bytes (`reqwest` stream), agnóstico del transporte (recibe chunks, emite eventos), para facilitar el port futuro a nRF52/ESP32. Reconexión con backoff exponencial (tope 30 s).
- **Role-gate exhaustivo en cliente**: espejo de `handle_command` del servidor con `match` exhaustivo sobre `ClientCommand` (sin wildcard en variantes guardadas), de modo que el compilador obliga a clasificar variantes nuevas. El servidor sigue siendo la autoridad final.
- **Cola integrada**: canal `mpsc` + única tarea emisora que consume en FIFO y hace POST; los fallos se registran y no rompen la suscripción. `send_command` espera el resultado (oneshot).
- **Clientes HTTP separados**: uno con timeouts (connect 5 s, respuesta 15 s) para sesión/comandos y otro sin timeout global (solo connect 5 s) para el stream SSE de larga duración.
- **Errores permanentes vs. transitorios**: 4xx, denegación por rol y errores de config no se reintentan; red/timeout/5xx/EOF sí.
- **Configuración por entorno** (sin secretos en el repo; el rol no es secreto).

## Follow-ups

Ninguno abierto.

Decisión 2026-12-17: corsim es un **simulador** — nunca habrá hardware real del D30. El crate `firmware` (emulación en host contra el contrato del backend, PR #45) es el entregable completo de la integración #40. Los follow-ups previously enumerated (port real nRF52/ESP32, TLS, HL7/FTP según manual cap. 21, tokens de auth más allá del rol, telemetría de campo) estaban condicionados a un despliegue real inexistente: **descartados, fuera de alcance**.
