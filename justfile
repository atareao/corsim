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

# Development environment (Note: Parallel execution requires external tooling/scripts, document intent)
dev:
  @echo "Start backend: cd backend && cargo watch (or similar)"
  @echo "Start frontend: cd frontend && pnpm dev"

# Default recipe lists all available recipes
default:
  just --list