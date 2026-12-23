import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import { fileURLToPath } from 'node:url';
import islands from './src/islands/vite-plugin.mjs';

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

// Публичните страници се сглобяват предварително (output: 'static'); само /api/* и /files/* работят при заявка.
export default defineConfig({
  site: 'https://souvalchidol.com',
  output: 'static',
  session: false, // без KV за сесии — не трябват
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  adapter: cloudflare({ prerenderEnvironment: 'node', imageService: 'passthrough', remoteBindings: false }),
  vite: {
    plugins: [islands(r('.'))],
    resolve: {
      alias: {
        'next/cache': r('./src/shims/next-cache.ts'),
        'next/link': r('./src/shims/next-link.tsx'),
        'next/navigation': r('./src/shims/next-navigation.ts'),
        'next/headers': r('./src/shims/next-headers.ts'),
        'next/server': r('./src/shims/next-server.ts'),
        '@opennextjs/cloudflare': r('./src/shims/opennext.ts'),
        next: r('./src/shims/next.ts'),
      },
    },
    esbuild: { jsx: 'automatic' },
  },
});
