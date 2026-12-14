import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const expected = { postgres: 5432, 'java-api': 8080, 'node-ai': 4000, frontend: 3000 };

/** Accept normalized `docker compose config --format json`, not arbitrary YAML. */
export function validateLoopbackBindings(config) {
  if (!config?.services || typeof config.services !== 'object' || Array.isArray(config.services)) {
    return ['Compose services are missing or invalid.'];
  }
  const errors = [];
  for (const [name, number] of Object.entries(expected)) {
    const service = config.services[name];
    const ports = service?.ports;
    if (!service || !Array.isArray(ports) || ports.length !== 1 ||
      ports[0]?.host_ip !== '127.0.0.1' || ports[0]?.target !== number ||
      String(ports[0]?.published) !== String(number) || (ports[0]?.protocol ?? 'tcp') !== 'tcp') {
      errors.push(`${name} must publish only its expected TCP port on 127.0.0.1.`);
    }
  }
  for (const [name, service] of Object.entries(config.services)) {
    if (service?.network_mode === 'host' ||
      (!Object.hasOwn(expected, name) && service?.ports?.length)) {
      errors.push('Host networking or an unexpected published service requires an explicit safety review.');
    }
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    let input = '';
    let bytes = 0;
    for await (const chunk of process.stdin) {
      bytes += chunk.length;
      if (bytes > 1024 * 1024) throw new Error();
      input += chunk.toString('utf8');
    }
    const errors = validateLoopbackBindings(JSON.parse(input));
    if (errors.length) {
      console.error(errors.join('\n'));
      process.exitCode = 1;
    } else console.log('Compose loopback publication check passed.');
  } catch {
    // Resolved Compose configuration may contain credentials; never print input.
    console.error('Compose configuration could not be validated. Supply bounded normalized JSON on stdin.');
    process.exitCode = 1;
  }
}
