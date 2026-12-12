import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Filename guard only: it does not read secret files or claim to scan all secrets. */
export function findPrivateEnvPaths(paths) {
  return paths.filter(path => {
    const segments = path.replaceAll('\\', '/').split('/');
    return segments.some((segment, index) => /^\.env(?:\.|$)/i.test(segment)
      && !(segment === '.env.example' && index === segments.length - 1));
  });
}

export function checkTrackedEnvironmentFiles(cwd = process.cwd()) {
  let paths;
  try {
    paths = execFileSync('git', ['ls-files', '-z'], {
      cwd, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']
    }).split('\0').filter(Boolean);
  } catch {
    console.error('Cannot inspect the Git tracked-file list. Run from a Git checkout.');
    return 1;
  }
  const privatePaths = findPrivateEnvPaths(paths);
  if (privatePaths.length) {
    console.error('Private environment files are tracked. Remove them from Git and rotate any exposed credentials.');
    for (const path of privatePaths) console.error(JSON.stringify(path));
    return 1;
  }
  console.log('Tracked environment-file check passed; only example templates are permitted.');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = checkTrackedEnvironmentFiles();
}
