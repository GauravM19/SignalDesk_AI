import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Next traces server dependencies, but does not copy static/public assets itself.
const destination = resolve('.next/standalone');
if (!existsSync(resolve(destination, 'server.js'))) throw new Error('Run next build before preparing standalone output.');
mkdirSync(resolve(destination, '.next'), { recursive: true });
cpSync(resolve('.next/static'), resolve(destination, '.next/static'), { recursive: true });
if (existsSync(resolve('public'))) cpSync(resolve('public'), resolve(destination, 'public'), { recursive: true });
console.log('Standalone server and browser assets are ready.');
