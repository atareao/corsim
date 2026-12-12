# Scaffold Overview: BeneHeart D30 Simulator (corsim)

## 1. Feature Description
This repository is the scaffold for the interactive web simulator of the Mindray BeneHeart D30 defibrillator monitor. The structure includes a Rust backend workspace and a React/Vite frontend, ready for feature implementation following the SDD+TDD workflow.

## 2. Structure
- **Backend:** Rust workspace located in `backend/`. Contains four core crates: `sim-core`, `protocol`, `store`, and `server`.
- **Frontend:** React application using Vite and Ant Design, located in `frontend/`.
- **Configuration:** Server port defaults to `PORT=3000`.

## 3. Commands
All commands are managed via `justfile` in the root directory.
- **Root:** `just check` (runs full backend/frontend checks), `just --list`.
- **Backend:** `just be-test`, `just be-lint`, `just be-build`.
- **Frontend:** `just fe-test`, `just fe-lint`, `just fe-build`.
- **Development:** `just dev` (documents intent for parallel startup).
- **Type Generation:** `just gen-types` (delegates to `frontend/scripts/gen-types.mjs`).

## 4. Technical Decisions & Configuration
- **Pinned Versions:** Axum 0.8.9, React 19.3.1, Ant Design 6.7.3, Vite 8.4.2.
- **TypeScript Version:** TypeScript was downgraded from 7.0.2 to 5.9.3 due to incompatibility with `typescript-eslint@8.75` during linting. This fallback is documented in `docs/design.md`.
- **Type Generation (`ts-rs` v12):** The `ts-rs` v12 tool does not expose a direct `export` feature; `TS::export` requires passing `&Config`. The `export_to` path is relative to `backend/.cargo/config.toml`'s `TS_RS_EXPORT_DIR`.
- **Core Logic:** `sim-core` is designed without dependencies on `tokio`, `axum`, or `sqlx` to maintain a minimal, testable core.

## 5. Follow-ups
- The concrete SQLite schema will be implemented in the `store` crate phase.
- WebSocket/room logic will be developed in the `server` crate phase.
- The final product UI fidelity must match the visual references in `docs/referencia/`.

## 6. References
- PRD: `docs/ayuda de gemini ia DF.docx`
- Visual Reference: `docs/APP Monitor DF.pptx`
- Commands: `justfile`