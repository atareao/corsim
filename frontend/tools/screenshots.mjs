#!/usr/bin/env node
/**
 * Arnés de capturas visuales (herramienta de desarrollo local, NO gate de CI).
 *
 * Renderiza los 5 estados de la UI del BeneHeart D30 y guarda un PNG por
 * estado en `frontend/screenshots/` para compararlos contra las fotos reales
 * de `docs/referencia/`:
 *
 *   01-apagado.png         pantalla apagada (al cargar)
 *   03-monitorizacion.png  monitorización base (tras Encender/Apagar)
 *   04-dea.png             pestaña DEA
 *   05-manual.png          pestaña Manual
 *   06-marcap.png          pestaña Marcap
 *
 * Uso:
 *   pnpm --dir frontend shots        (o `just shots` desde la raíz)
 *
 * Configuración por env y/o args (`--url=`, `--out-dir=`, `--chrome-path=`):
 *   URL         URL de la SPA        (default: http://127.0.0.1:3998/)
 *   OUT_DIR     carpeta de salida    (default: frontend/screenshots/)
 *   CHROME_PATH ejecutable Chromium  (default: auto-detección, ver abajo)
 *
 * Auto-detección de Chrome si CHROME_PATH no está fijado:
 *   (a) cache de Playwright en ~/.cache/ms-playwright/ (chrome-headless-shell o chrome)
 *   (b) Chrome/Chromium del sistema en PATH (google-chrome-stable, chrome, chromium…)
 */
import { accessSync, constants, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url)); // frontend/tools/
const frontendDir = path.dirname(scriptDir); // frontend/

// ---------------------------------------------------------------------------
// Args / env
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq !== -1) {
      out[arg.slice(2, eq)] = arg.slice(eq + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
      out[arg.slice(2)] = argv[i + 1];
      i += 1;
    } else {
      out[arg.slice(2)] = 'true';
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const URL =
  args.url || args.URL || process.env.URL || 'http://127.0.0.1:3998/';
const outDirRaw =
  args['out-dir'] || args.out || process.env.OUT_DIR || null;
const OUT_DIR = outDirRaw
  ? path.resolve(process.cwd(), outDirRaw)
  : path.join(frontendDir, 'screenshots');
const CHROME_PATH =
  args['chrome-path'] || args.chrome || process.env.CHROME_PATH || null;

// ---------------------------------------------------------------------------
// Detección de Chromium
// ---------------------------------------------------------------------------
function isExecutable(file) {
  try {
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function findOnPath(name) {
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    const candidate = path.join(dir, name);
    if (isExecutable(candidate)) return candidate;
  }
  for (const dir of ['/usr/bin', '/usr/local/bin', '/bin']) {
    const candidate = path.join(dir, name);
    if (isExecutable(candidate)) return candidate;
  }
  return null;
}

/** Busca recursivamente (profundidad acotada) un fichero con nombre dado. */
function findByName(root, names, maxDepth = 4) {
  const stack = [{ dir: root, depth: 0 }];
  while (stack.length > 0) {
    const { dir, depth } = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (depth < maxDepth) stack.push({ dir: full, depth: depth + 1 });
      } else if (names.includes(entry.name) && isExecutable(full)) {
        return full;
      }
    }
  }
  return null;
}

function findInPlaywrightCache() {
  const cacheDir = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (!existsSync(cacheDir)) return null;

  let versions = [];
  try {
    versions = readdirSync(cacheDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()
      .reverse(); // versión más reciente primero (p.ej. …-1255)
  } catch {
    return null;
  }

  const preferredRelatives = [
    'chrome-headless-shell-linux64/chrome-headless-shell',
    'chrome-linux64/chrome-headless-shell',
    'chrome-linux/chrome-headless-shell',
    'chrome-linux64/chrome',
    'chrome-linux/chrome',
    'chrome-mac-arm64/chrome-headless-shell',
    'chrome-mac/chrome-headless-shell',
    'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  ];
  for (const version of versions) {
    for (const rel of preferredRelatives) {
      const candidate = path.join(cacheDir, version, rel);
      if (isExecutable(candidate)) return candidate;
    }
  }
  // Fallback genérico: cualquier chrome-headless-shell / chrome en el cache.
  for (const version of versions) {
    const found = findByName(path.join(cacheDir, version), [
      'chrome-headless-shell',
      'chrome',
    ]);
    if (found) return found;
  }
  return null;
}

function detectChromeExecutable() {
  if (CHROME_PATH) {
    if (isExecutable(CHROME_PATH)) return CHROME_PATH;
    throw new Error(
      `CHROME_PATH="${CHROME_PATH}" no es un ejecutable. ` +
        'Ajusta CHROME_PATH o elimínalo para auto-detectar el navegador.',
    );
  }
  const cached = findInPlaywrightCache();
  if (cached) return cached;
  for (const name of [
    'google-chrome-stable',
    'google-chrome',
    'chromium',
    'chromium-browser',
  ]) {
    const found = findOnPath(name);
    if (found) return found;
  }
  throw new Error(
    'No se encontró ningún ejecutable de Chromium/Chrome. ' +
      'Instala Chrome/Chromium, descarga el navegador de Playwright ' +
      '(~/.cache/ms-playwright/) o fija CHROME_PATH a un binario válido.',
  );
}

// ---------------------------------------------------------------------------
// playwright-core (instalado en frontend/node_modules)
// ---------------------------------------------------------------------------
async function loadChromium() {
  try {
    const mod = await import('playwright-core');
    const chromium = mod.chromium ?? mod.default?.chromium;
    if (chromium) return chromium;
    throw new Error('playwright-core no exporta `chromium`');
  } catch (firstError) {
    // Fallback: resolución directa contra frontend/node_modules, por si el
    // script se ejecuta fuera del árbol (p.ej. vía enlace simbólico).
    const candidate = pathToFileURL(
      path.join(frontendDir, 'node_modules', 'playwright-core', 'index.mjs'),
    ).href;
    try {
      const mod = await import(candidate);
      const chromium = mod.chromium ?? mod.default?.chromium;
      if (chromium) return chromium;
      throw new Error('playwright-core no exporta `chromium`');
    } catch {
      throw new Error(
        `No se pudo importar playwright-core (${firstError.message}). ` +
          'Ejecuta `pnpm install` en frontend/ (devDependency playwright-core).',
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Capturas
// ---------------------------------------------------------------------------
const SHOT_TIMEOUT = 15_000;

async function shoot(page, name) {
  const dest = path.join(OUT_DIR, `${name}.png`);
  await page.screenshot({ path: dest });
  const { size } = statSync(dest);
  if (size === 0) throw new Error(`Captura vacía (0 bytes): ${dest}`);
  console.log(`  ✓ ${dest} (${size} bytes)`);
  return dest;
}

async function clickTab(page, tabName, file) {
  const tab = page.getByRole('tab', { name: tabName, exact: true });
  await tab.waitFor({ state: 'visible', timeout: SHOT_TIMEOUT });
  await tab.click();
  // Espera a que la pestaña quede seleccionada antes de capturar.
  await page
    .waitForFunction(
      (expected) => {
        const el = document.querySelector('[role="tab"][aria-selected="true"]');
        return el !== null && el.textContent.trim() === expected;
      },
      tabName,
      { timeout: SHOT_TIMEOUT },
    )
    .catch(() => undefined);
  await page.waitForTimeout(1_800); // asienta panel + trazas (canvas)
  await shoot(page, file);
}

async function main() {
  const executablePath = detectChromeExecutable();
  const chromium = await loadChromium();

  mkdirSync(OUT_DIR, { recursive: true });
  console.log(`shots: URL=${URL}`);
  console.log(`shots: OUT_DIR=${OUT_DIR}`);
  console.log(`shots: chrome=${executablePath}`);

  const browser = await chromium.launch({
    executablePath,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--hide-scrollbars',
    ],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    });

    await page.goto(URL, { waitUntil: 'load', timeout: 25_000 });

    const power = page.getByRole('button', {
      name: 'Encender/Apagar',
      exact: true,
    });
    await power.waitFor({ state: 'visible', timeout: SHOT_TIMEOUT });
    // Espera a que pinte el canvas (uPlot) antes de la primera captura.
    await page
      .locator('canvas')
      .first()
      .waitFor({ state: 'attached', timeout: SHOT_TIMEOUT })
      .catch(() => undefined);
    await page.waitForTimeout(2_000);
    await shoot(page, '01-apagado');

    // Encender → monitorización base.
    await power.click();
    const funcion = page.getByRole('button', {
      name: 'Función Desfib/Marcap',
      exact: true,
    });
    await funcion.waitFor({ state: 'visible', timeout: SHOT_TIMEOUT });
    await page.waitForTimeout(2_500);
    await shoot(page, '03-monitorizacion');

    // Abrir terapia y recorrer las pestañas DEA / Manual / Marcap.
    await funcion.click();
    await clickTab(page, 'DEA', '04-dea');
    await clickTab(page, 'Manual', '05-manual');
    await clickTab(page, 'Marcap', '06-marcap');

    // Menú principal («Menú princip») y registro de rescate.
    const menuPrincip = page.getByRole('button', { name: 'Menú princip', exact: true });
    await menuPrincip.waitFor({ state: 'visible', timeout: SHOT_TIMEOUT });
    await menuPrincip.click();
    await page.waitForTimeout(1_800);
    await shoot(page, '12-menu-principal');

    await page.getByTestId('main-menu-close').click();
    const rescue = page.getByRole('button', { name: 'Registro Rescate', exact: true });
    await rescue.waitFor({ state: 'visible', timeout: SHOT_TIMEOUT });
    await rescue.click();
    await page.waitForTimeout(1_800);
    await shoot(page, '13-registro-rescate');
  } finally {
    await browser.close().catch(() => undefined);
  }
  console.log(`shots: OK — PNG en ${OUT_DIR}`);
}

main().catch((error) => {
  console.error(`shots: ERROR — ${error?.message ?? error}`);
  process.exit(1);
});
