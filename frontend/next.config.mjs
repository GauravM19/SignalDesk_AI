/** @type {import('next').NextConfig} */
import { validatePublicOrigins } from './scripts/public-config.mjs';
const nextConfig = { output: 'standalone', env: validatePublicOrigins(process.env) };
export default nextConfig;

