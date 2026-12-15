import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('.test-dist');
fs.rmSync(outDir, { recursive: true, force: true });

await build({
  entryPoints: ['tests/dates.test.ts', 'tests/timelineEngine.test.ts'],
  outdir: outDir,
  bundle: true,
  platform: 'node',
  format: 'esm',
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
