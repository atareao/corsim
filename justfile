# Corsim Scaffold Commands

# Variables
be := "backend"
fe := "frontend"

# Backend commands
be-fmt:
  cd backend && cargo fmt --check

be-lint:
  cd backend && cargo clippy --all-targets -- -D warnings

be-test:
  cd backend && cargo test

be-build:
  cd backend && cargo build

# Frontend commands
fe-install:
  cd frontend && pnpm install --frozen-lockfile

fe-typecheck:
  cd frontend && pnpm typecheck

fe-lint:
  cd frontend && pnpm lint

fe-test:
  cd frontend && pnpm test

fe-build:
  cd frontend && pnpm build

# Firmware commands
fw-test:
  cd backend && cargo test -p firmware

fw-run:
  cd backend && cargo run -p firmware --bin firmware_mock

# Utility commands
gen-types:
  cd frontend && pnpm gen:types

# Visual screenshots harness (dev tool, not CI): renders the 5 UI states to
# frontend/screenshots/*.png for comparison vs docs/referencia/. Starts the
# server on :3998 (STATIC_DIR=frontend/dist) if it is not already responding.
shots:
  #!/usr/bin/env bash
  set -euo pipefail
  if [ ! -f frontend/dist/index.html ]; then
    echo "shots: frontend/dist no existe, construyendo la SPA..."
    pnpm --dir frontend build
  fi
  if ! curl -sf http://127.0.0.1:3998/health >/dev/null 2>&1; then
    BIN="backend/target/release/server"
    if [ ! -x "$BIN" ]; then
      echo "shots: falta el binario $BIN (ejecuta: cd backend && cargo build --release -p server)" >&2
      exit 1
    fi
    echo "shots: arrancando server en :3998 (log: /tmp/corsim-shots.log)..."
    CORSIM_DB=/tmp/corsim-shots.db PORT=3998 STATIC_DIR="$PWD/frontend/dist" nohup "$BIN" >/tmp/corsim-shots.log 2>&1 &
    for _ in $(seq 1 30); do
      if curl -sf http://127.0.0.1:3998/health >/dev/null 2>&1; then break; fi
      sleep 0.5
    done
  fi
  curl -sf http://127.0.0.1:3998/health >/dev/null
  pnpm --dir frontend shots
  echo "shots: PNG generados en frontend/screenshots/ (comparar contra docs/referencia/)"
  ls -l frontend/screenshots/

# Combined checks
check:
  - just be-lint
  - just be-test
  - just fe-typecheck
  - just fe-lint
  - just fe-test

# Packaging: single binary with embedded SPA
package:
  cd frontend && pnpm build
  cd backend && cargo build --release -p server --features embed

# Build the packaged binary and smoke-test it without STATIC_DIR
package-smoke:
  #!/usr/bin/env bash
  set -euo pipefail
  just package
  BIN="backend/target/release/server"
  DB="$(mktemp -d)/corsim-smoke.db"
  PORT="3999"
  env -u STATIC_DIR CORSIM_DB="$DB" PORT="$PORT" "$BIN" >/tmp/corsim-package-smoke.log 2>&1 &
  PID=$!
  trap 'kill "$PID" 2>/dev/null || true' EXIT
  for _ in $(seq 1 30); do
    if curl -sf "http://127.0.0.1:$PORT/health" >/dev/null 2>&1; then break; fi
    sleep 0.5
  done
  curl -sf "http://127.0.0.1:$PORT/health" >/dev/null
  HDR="$(curl -sf -D - -o /tmp/corsim-smoke-index.html "http://127.0.0.1:$PORT/")"
  echo "$HDR" | grep -qi 'content-type: text/html'
  test -s /tmp/corsim-smoke-index.html
  echo "package-smoke OK (binario sirve el SPA sin STATIC_DIR)"

# Development environment (Note: Parallel execution requires external tooling/scripts, document intent)
dev:
  @echo "Start backend: cd backend && cargo watch (or similar)"
  @echo "Start frontend: cd frontend && pnpm dev"

# Default recipe lists all available recipes
default:
  just --list