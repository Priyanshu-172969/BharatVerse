import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('.test-dist');
fs.rmSync(outDir, { recursive: true, force: true });

const testFiles = fs
  .readdirSync(path.resolve('tests'))
  .filter((f) => f.endsWith('.test.ts'))
  .sort()
  .map((f) => path.join('tests', f));

await build({
  entryPoints: testFiles,
  outdir: outDir,
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  target: 'node20',
  logLevel: 'silent',
});

const builtFiles = fs
  .readdirSync(outDir)
  .filter((f) => f.endsWith('.js'))
  .map((f) => path.join(outDir, f));

const res = spawnSync(process.execPath, ['--test', ...builtFiles], {
  stdio: 'inherit',
});

fs.rmSync(outDir, { recursive: true, force: true });
process.exit(res.status ?? 1);
