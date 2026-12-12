/**
 * gen:types — exportación de tipos compartidos desde el crate `protocol`.
 *
 * Placeholder documentado: el crate `backend/crates/protocol` (con ts-rs)
 * todavía no existe en el repo, así que este script:
 *   - si el crate no existe, imprime el aviso y termina sin error (no inventa tipos);
 *   - si el crate existe, ejecuta `cargo test --package protocol` desde `backend/`,
 *     que es el mecanismo con el que ts-rs exporta los tipos a
 *     `frontend/src/generated/` (las exportaciones ocurren en los tests de ts-rs).
 *
 * Cuando el backend fije la ruta de salida de ts-rs, ajustar aquí si hace falta.
 */
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const backendRoot = join(frontendRoot, '..', 'backend');
const protocolManifest = join(backendRoot, 'crates', 'protocol', 'Cargo.toml');

if (!existsSync(protocolManifest)) {
  console.warn(
    '[gen:types] Placeholder: backend/crates/protocol aún no existe.\n' +
      '  Cuando el crate exporte tipos con ts-rs, este script ejecutará\n' +
      '  `cargo test --package protocol` (desde backend/) para regenerar\n' +
      '  frontend/src/generated/. Hasta entonces no hay tipos que generar.',
  );
  process.exit(0);
}

const result = spawnSync('cargo', ['test', '--package', 'protocol'], {
  cwd: backendRoot,
  stdio: 'inherit',
});

if (result.error) {
  console.error('[gen:types] No se pudo ejecutar cargo:', result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
