import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const bundled = `${homedir()}/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3`;
const python = process.env.ICS_REPORT_PYTHON || (existsSync(bundled) ? bundled : 'python3');
const result = spawnSync(python, [fileURLToPath(new URL('./build_reports.py', import.meta.url)), ...process.argv.slice(2)], { stdio: 'inherit' });
if (result.error) console.error('Set ICS_REPORT_PYTHON to Python with reportlab and pypdf installed.',result.error.message);
process.exit(result.status ?? 1);
