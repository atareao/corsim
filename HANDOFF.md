# HANDOFF — corsim · feature/manual-fidelity (P5)
Estado: feature P5 (issue #31) **completa** en `feature/manual-fidelity` (base `development`): backend (Casos 1–5) + frontend (Casos 1–7) + fix de tipos. Change OpenSpec archivado; `plans/PLAN-009-ARCHIVED.md`; `docs/manual-fidelity.md` creado.
Verificación: `just check` EXIT 0 (backend sim-core 125 / protocol 52 / server 30 / store 9; frontend 46 archivos / 304 tests; clippy/typecheck/lint/build OK). Auditoría `@react-reviewer` sin blockers pendientes.
Pendiente: fusionar el PR a `development` (squash) que se abre desde `feature/manual-fidelity`; tras el merge, borrar la rama.
Contexto útil: arnés `just shots` (capturas nuevas `12-menu-principal`, `13-registro-rescate`); material del manual con copyright en local (gitignored).