import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: ['.next/**', '.netlify/**', 'node_modules/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**', 'public/sw.js'] },
];
export default config;
