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

## Actualización 2026-12-17 11:45
- Bug fix: set_energy_j validaba rango (10..=360) en vez de escalera; SetEnergy rechazaba 1/5/9 J y aceptaba 11 J. Corregido (MIN_ENERGY_J=1, validación ENERGY_LADDER), TDD red-green, commit 7dd95cd, tests 234/234.
- Servidor local reiniciado con build actualizado (:3333, CORSIM_DB=/tmp/opencode/corsim/corsim.db, shell bg sh_2838140e1001kdTj84PnUwkmZb).
- QA en navegador (playwright-core + chromium cache): ThemeProvider fetch /api/theme OK, color token rgb(5,8,13) OK, SignalSource "Elect x2" OK, selector 23 escalones OK, 5 J OK, botonería 5->1->2 J OK. Capturas en /tmp/opencode/corsim/qa/.
- Pendiente: QA #42 lado a lado vs docs/referencia + monitor_images; merge PR #41; #40 firmware skeleton; #43 migración tokens.

## Actualización 2026-12-17 12:10 — PLAN-014 completado
- QA visual (#42): 7 brechas de fidelidad corregidas en frontend (T1 bisel inferior a ancho completo, T2 banner colapsa con live region ARIA, T3 bloques de alarma, T4 barra RCP en Manual, T5 aviso Marcap, T6 torso DEA, T7 cromo instructor discreto con hover).
- Auditoría @react-reviewer: aprobado; fixes ARIA (AlertBanner null→display:none) y hover (mutación style→useState) aplicados.
- Verificación: 363/363 tests, typecheck, lint, just check verdes; just package + servidor :3333 reiniciado (PID 606844, shell sh_283ab5b40001tx9FZsUV6ckkh4); capturas post-fix en /tmp/opencode/corsim/qa/post/ (10-15) verificadas contra docs/referencia/.
- Menores aplazados anotados en issue #42 (layout selector energía, etiquetas Modo fijo/deman., gauge 100/120, Adulto apilado, iconos accesorio, bisel superior).
- Pendiente: merge PR #41; #40 firmware skeleton; #43 migración tokens restante.
