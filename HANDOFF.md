# Handoff — corsim — 2026-12-17 14:00

## Estado
- Rama `development` sincronizada tras merge PR #45.
- completado: issue #40 fusionado (PR #45, merge f8da7e8) y cerrado; fix CI de ruta DB (6716458) incluido.
- completado: issue #40 — esqueleto firmware (`backend/crates/firmware`): cliente con alta de sesión, suscripción SSE por rol, parser propio con reconexión backoff exponencial (tope 30 s) y clasificación de errores permanentes (4xx) vs transitorios, cola de comandos mpsc con tarea emisora + role-gate exhaustivo (13 comandos instructor-only, replica `handle_command`), binario `firmware_mock` por env (`CORSIM_BASE_URL`, `CORSIM_ROLE`, `CORSIM_SESSION_ID`, `CORSIM_COMMAND`). Reutiliza tipos del crate `protocol` (cero deriva de serialización).
- completado: change OpenSpec `firmware-skeleton` archivado como `2026-12-17-firmware-skeleton`; spec nueva `openspec/specs/firmware-client/`. `docs/firmware.md` creado; `docs/firmware-integration.md` actualizado (secciones 5-6 marcadas); recetas `fw-test`/`fw-run` en justfile.
- completado: auditoría @rust-reviewer (RECHAZADO inicial → correcciones B1 test reconexión, B2 gate exhaustivo, M3-M6, N7-N9 → re-auditoría APROBADO).
- Verificado: `cargo test --workspace` 261 tests backend verdes (firmware 23 lib + 4 integración), frontend 364/364, `clippy -D warnings` 0, fmt OK, `just check` verde.

## Pendiente
1. Follow-ups de #40 (documentados en docs/firmware.md): port real a nRF52/ESP32 (núcleo agnóstico del transporte preparado), TLS, HL7/FTP, tokens de auth más allá del rol.
2. Change OpenSpec `theme-integration` sigue sin implementar (0/6 tareas, sin proposal.md) — decidir implementar o descartar.

## Punto de partida
```sh
cd /data/rust/corsim && git status && just check
```

## Metodología
SDD+TDD. Gitflow: feature/* desde development, PR a development, conventional commits + gitmoji. Issue antes de plan/spec.
