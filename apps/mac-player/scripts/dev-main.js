#!/usr/bin/env node
/**
 * Robust local dev launcher for Vibba macOS Electron main process.
 * 1. Ensures better-sqlite3 native addon matches the host Mac's Electron architecture
 *    (multi-arch electron-builder builds leave arm64 binaries on x64 hosts).
 * 2. Compiles main/preload TypeScript into dist/.
 * 3. Waits for Vite dev server at http://localhost:5173 before launching Electron.
 * 4. Strips ELECTRON_RUN_AS_NODE so Electron always launches as a GUI app even from IDE terminals.
 */

const { execFileSync, spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const appDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appDir, '../..');
const viteUrl = 'http://127.0.0.1:5173';

function getElectronVersion() {
  const pkgPath = require.resolve('electron/package.json', { paths: [appDir, repoRoot] });
  return JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version;
}

function getSqliteNodePath() {
  const coreDir = path.dirname(require.resolve('@vibba/db/package.json', { paths: [appDir, repoRoot] }));
  const bsqlDir = path.dirname(require.resolve('better-sqlite3/package.json', { paths: [appDir, coreDir, repoRoot] }));
  return path.join(bsqlDir, 'build', 'Release', 'better_sqlite3.node');
}

function ensureNativeModulesMatchHost() {
  try {
    const nodeAddonPath = getSqliteNodePath();
    const hostArch = os.arch() === 'arm64' ? 'arm64' : 'x64';
    const expectedMachArch = hostArch === 'arm64' ? 'arm64' : 'x86_64';
    let needsRebuild = !fs.existsSync(nodeAddonPath);

    if (!needsRebuild && process.platform === 'darwin') {
      const info = execFileSync('file', [nodeAddonPath], { encoding: 'utf8' });
      if (!info.includes(expectedMachArch)) {
        needsRebuild = true;
      }
    }

    if (needsRebuild) {
      const electronVersion = getElectronVersion();
      console.log(`[dev-main] Rebuilding better-sqlite3 for Electron ${electronVersion} (${hostArch})...`);
      const rebuildBin = path.join(repoRoot, 'node_modules', '.bin', 'electron-rebuild');
      execFileSync(rebuildBin, ['-f', '-w', 'better-sqlite3', '-v', electronVersion, '--arch', hostArch], {
        cwd: appDir,
        stdio: 'inherit',
      });
    }
  } catch (err) {
    console.warn('[dev-main] Native check warning:', err.message);
  }
}

function waitForVite(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() >= deadline) {
          reject(new Error(`Timed out waiting for Vite dev server at ${url}`));
          return;
        }
        setTimeout(check, 150);
      });
      req.setTimeout(1000, () => {
        req.destroy();
      });
    };
    check();
  });
}

async function run() {
  ensureNativeModulesMatchHost();

  const tscBin = path.join(appDir, 'node_modules', '.bin', 'tsc');
  execFileSync(tscBin, [], { cwd: appDir, stdio: 'inherit' });

  console.log(`[dev-main] Waiting for Vite at ${viteUrl}...`);
  await waitForVite(viteUrl);
  console.log('[dev-main] Vite ready, launching Electron...');

  const electronBin = path.join(appDir, 'node_modules', '.bin', 'electron');
  const childEnv = { ...process.env, NODE_ENV: 'development' };
  delete childEnv.ELECTRON_RUN_AS_NODE;

  const child = spawn(electronBin, ['.'], {
    cwd: appDir,
    env: childEnv,
    stdio: 'inherit',
  });

  const forwardSignal = (sig) => {
    if (!child.killed) child.kill(sig);
  };
  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));
  process.on('SIGHUP', () => forwardSignal('SIGTERM'));

  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
}

run().catch((err) => {
  console.error('[dev-main] Failed to start:', err);
  process.exit(1);
});
