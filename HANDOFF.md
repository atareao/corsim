# Handoff — corsim — 2026-12-17 11:15

## Estado
- Rama `feature/visual-fidelity-p4-integration` (PR #41 abierto contra `development`), pushed hasta `ae02e15`.
- completado: escalera de energía COMPLETA del manual D30 (23 escalones, 1–360 J) en backend (ENERGY_LADDER, EnergyLadder [u16;23]), bindings TS regenerados y frontend (ENERGY_STEPS). Change OpenSpec `energy-ladder-full` archivado como `2026-12-17-energy-ladder-full`. GAP en docs/firmware-integration.md cerrado.
- completado: fixes lint/typecheck preexistentes (MonitorPage destructure duplicado, ThemeProvider type imports + export dup, MainLayout test cast, ThemeProvider test process.nextTick -> setTimeout).
- Verificado: cargo test --workspace verde, pnpm test 360/360, typecheck OK, lint 1 warning aceptable (react-refresh ThemeProvider), clippy -D warnings OK, fmt OK, just check OK.
- Decisiones permanentes: "sigue siempre el manual" (fuente de verdad). Material externo en /home/lorenzo/Descargas/doc/ (manual.txt, monitor_images/).

## Pendiente
1. Merge PR #41 (cuando CI/usuario lo apruebe).
2. Issue #42: QA visual manual contra docs/referencia/01-07 + monitor_images/.
3. Issue #40: skeleton firmware (contrato ya documentado en docs/firmware-integration.md).
4. Issue #43: migrar componentes restantes a useTheme() (Chassis, PhysicalPanel, panels...).
5. Server local previo (:3333) puede seguir vivo; parar si no se usa.

## Punto de partida
```sh
cd /data/rust/corsim && git status && just check
```

## Metodología
SDD+TDD. Gitflow: feature/* desde development, PR a development, conventional commits + gitmoji. Issue antes de plan/spec.
