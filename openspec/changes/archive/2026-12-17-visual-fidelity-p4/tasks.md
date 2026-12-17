# tasks.md — visual-fidelity-p4

## TDD checklist (BDD style)

### RED – Tests failing

- [ ] **Backend:** `GET /api/theme` returns default theme.
    - Command: `cargo test -p server theme::get_theme_returns_default`
- [ ] **Backend:** Persist theme in SQLite and retrieve.
    - Command: `cargo test -p store theme::persist_and_retrieve`
- [ ] **Frontend:** `ThemeProvider` mounts and fetches `/api/theme`, defaults to `default`.
    - Command: `pnpm test ThemeProvider`
- [ ] **Frontend:** `MainLayout` applies tokens based on theme prop.
    - Command: `pnpm test MainLayout`

### GREEN – Minimal implementation passes

- [ ] Run `cargo test --workspace` and confirm all new tests **green**.
- [ ] Run `cargo clippy --workspace --all-targets -- -D warnings` with **zero warnings**.
- [ ] Run `pnpm test`, `pnpm typecheck`, `pnpm lint` — all pass.
- [ ] `just check` (backend + frontend + package) exit 0.

### REFACTOR – Tokens, lint, performance

- [ ] Consolidate all color/typography/spacing literals into `design-tokens`; remove hard‑coded values in components.
- [ ] Add tokens for paddles/patches (SVG data‑URI) and micro‑typography sizes/weights/line‑height.
- [ ] Verify `just check` passes without warnings.
- [ ] Write `docs/visual-fidelity-p4.md` (what changed, how to configure theme via `CORSIM_THEME` env var or DB, design decisions, follow‑ups: high‑contrast mode, instructor tema).
- [ ] Run `openspec archive visual-fidelity-p4` to merge delta into `openspec/specs/`.

---

**Approval gate:** All items in the **GREEN** column must be verified before moving to REFACTOR. The user must approve the `proposal.md`, `specs/` and this `tasks.md` before the TDD RED phase starts.
