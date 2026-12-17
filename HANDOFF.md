# Handoff — corsim — 2026-12-17 09:40

## Objetivo
Integrar el sistema de tema (P4) en la UI y preparar siguiente bloque (fidelidad visual + firmware).

## Estado
- Hecho: P4 completado y archivado (OpenSpec `2026-12-17-visual-fidelity-p4`). Backend: `VisualTheme` enum, `ThemeRepo` (SQLite/sqlx), `GET /api/theme`, migración `0002_visual_theme.sql`. Frontend: `designTokens`, `ThemeProvider`, `useTheme`, `MainLayout`.
- Hecho: ThemeProvider integrado en `main.tsx`; `MonitorPage`/`MonitorScreen` usan `useTheme()` en lugar de import estático de tokens.
- Hecho: Fix fidelidad menor - `SignalSource` añadido a `StatusBar` (testid `status-signal-source`) para mostrar fuente/ganancia en barra superior.
- Hecho: Issue #39 creado (integración theme en UI) e Issue #40 creado (scaffold firmware nRF52/ESP32).
- Hecho: `docs/visual-fidelity-review.md` con checklist de fidelidad y gaps.
- Hecho: `PLAN-013.md` creado (milestones: integración tema, fidelidad vs fotos, firmware scaffold). OpenSpec change `theme-integration` creado (specs/tasks).
- Verificado: `cargo test --workspace` (233/233), `pnpm test` (360/360), `just check` OK.
- Rama actual: `development` (base: `main`)
- Working tree: sucio (cambios P4 + integración + docs/planes)

## Pendiente
1. Commit/PR de los cambios P4+integración (seguir gitflow: feature branch desde development, PR a development).
2. QA visual manual contra `docs/referencia/01-07` y abrir issues por gaps concretos.
3. Definir protocolo de conexión firmware (issue #40): transporte (TCP/UART), formato comandos, auth/rol.

## Punto de partida
```sh
cd /data/rust/corsim
git status
# crear rama feature desde development, commitear por hitos, PR a development
just check
```

## Metodología / reglas
SDD+TDD (OpenSpec change aprobado antes de código; RED→GREEN→REFACTOR). Rama `feature/*` desde `development`, PR a `development`. Conventional commits + gitmoji. No commits directos a `main`/`development`. Issue antes de plan/spec.

## Riesgos y notas
- No se hizo comparación pixel-perfect contra PNGs (solo auditoría de código). Quedan posibles gaps de micro-tipografía/iconografía.
- `ThemeProvider` integrado pero la mayoría de componentes aún leen tokens estáticos; migración gradual recomendada.
- Server local previo (PID 758863, :3333) puede seguir vivo; parar si no se usa.
