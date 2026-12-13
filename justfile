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

# Utility commands
gen-types:
  cd frontend && pnpm gen:types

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