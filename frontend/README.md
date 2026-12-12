# corsim — frontend

Andamiaje (Fase 1, change `scaffold-monorepo`): app Vite + React + TypeScript
+ antd arrancable, con rutas vacías y tooling. Sin UI de producto ni lógica
clínica todavía.

## Comandos

```bash
pnpm install
pnpm dev        # servidor de desarrollo (Vite)
pnpm build      # tsc --noEmit && vite build
pnpm preview    # vista previa del build
pnpm lint       # eslint . (flat config)
pnpm test       # vitest run (jsdom + @testing-library/jest-dom)
pnpm typecheck  # tsc --noEmit (strict)
pnpm gen:types  # ver abajo
```

## Rutas (placeholders)

- `/` — Monitor
- `/instructor` — Instructor

## Design tokens

Único módulo compartido de estilo: `src/theme/tokens.ts` (paleta base del
equipo Mindray BeneHeart D30, tipografía sans condicionada sin descargar
fuentes y escala de espaciados). Los componentes lo consumen directamente.

## gen:types (placeholder)

`pnpm gen:types` ejecuta `scripts/gen-types.mjs`. El crate
`backend/crates/protocol` (ts-rs) aún no existe: el script imprime el aviso y
termina sin error. Cuando el crate exista, ejecutará
`cargo test --package protocol` desde `backend/` para regenerar
`src/generated/`.

## Versiones

Todas las dependencias van pinneadas sin `^` en `package.json`, con lockfile
de pnpm (`pnpm-lock.yaml`). Cualquier degradación respecto a las versiones
objetivo se anota en este fichero junto con su motivo.
