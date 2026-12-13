import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findPrivateEnvPaths } from './check-secret-files.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const runGit = (cwd, args, input) => spawnSync('git', args, { cwd, input, encoding: 'utf8' });

function fixture() {
  const path = mkdtempSync(join(tmpdir(), 'signaldesk-secret-policy-'));
  assert.equal(runGit(path, ['init', '-q']).status, 0);
  writeFileSync(join(path, '.gitignore'), readFileSync(join(root, '.gitignore')));
  return path;
}

test('environment filename guard catches nested, case-varied, disguised and Windows paths', () => {
  const privatePaths = ['.env', '.env.local', '.env.production', 'frontend/.env.test',
    'node-ai/.ENV', 'java-service/.Env.local', 'frontend\\.env.local',
    '.env.example.backup', '.env.example/secret'];
  assert.deepEqual(findPrivateEnvPaths([...privatePaths, '.env.example', 'frontend/.env.example',
    'docs/environment.md', 'node-ai/src/provider.ts']), privatePaths);
});

test('actual Git ignore rules exclude private dotenv variants but preserve example templates', () => {
  const cwd = fixture();
  try {
    for (const path of ['.env', '.env.local', '.env.production', '.ENV', 'frontend/.env.local',
      'node-ai/.env.test', 'java-service/.Env.development', '.env.example.backup']) {
      assert.equal(runGit(cwd, ['check-ignore', '--no-index', '-q', path]).status, 0, path);
    }
    for (const path of ['.env.example', 'frontend/.env.example', 'README.md']) {
      assert.equal(runGit(cwd, ['check-ignore', '--no-index', '-q', path]).status, 1, path);
    }
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('tracked-file CLI rejects force-added env files without reading or printing their contents', () => {
  const cwd = fixture();
  const script = join(root, 'scripts/check-secret-files.mjs');
  try {
    writeFileSync(join(cwd, '.env.example'), 'GEMINI_API_KEY=\n');
    assert.equal(runGit(cwd, ['add', '.gitignore', '.env.example']).status, 0);
    assert.equal(spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' }).status, 0);
    mkdirSync(join(cwd, 'frontend'));
    writeFileSync(join(cwd, 'frontend/.env.local'), 'PRIVATE_FIXTURE_CONTENT_DO_NOT_PRINT');
    assert.equal(runGit(cwd, ['add', '-f', 'frontend/.env.local']).status, 0);
    const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /frontend\/\.env.local/);
    assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE_FIXTURE_CONTENT_DO_NOT_PRINT/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('tracked-file CLI fails closed outside a Git checkout', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'signaldesk-no-checkout-'));
  try {
    const result = spawnSync(process.execPath, [join(root, 'scripts/check-secret-files.mjs')], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1);assert.match(result.stderr, /Run from a Git checkout/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('each actual Compose build context has secret and generated-file Docker exclusions', () => {
  const compose = readFileSync(join(root, 'docker-compose.yml'), 'utf8');
  for (const context of ['frontend', 'node-ai', 'java-service']) {
    assert.ok(compose.includes('build: ./' + context) || compose.includes('context: ./' + context));
    const patterns = readFileSync(join(root, context, '.dockerignore'), 'utf8')
      .split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'));
    for (const pattern of ['.[eE][nN][vV]', '.[eE][nN][vV].*', '**/.[eE][nN][vV]',
      '**/.[eE][nN][vV].*', '.git', 'node_modules', '.next', 'dist', 'target']) {
      assert.ok(patterns.includes(pattern), context + ': ' + pattern);
    }
    assert.ok(!patterns.some(pattern => pattern.startsWith('!')), context + ': no secret re-inclusion');
  }
});

test('committed environment example contains no OpenAI or Gemini API key values', () => {
  const template = readFileSync(join(root, '.env.example'), 'utf8');
  for (const key of ['OPENAI_API_KEY', 'GEMINI_API_KEY']) {
    const line = template.split(/\r?\n/).find(line => line.startsWith(key + '='));
    assert.equal(line, key + '=');
  }
});

