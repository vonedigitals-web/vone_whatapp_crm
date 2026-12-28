import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

function mpaPlugin(): Plugin {
  return {
    name: 'mpa-entry',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = (req.url || '/').split('?')[0];

        // Never touch Vite's internal module/resource requests
        if (
          url.startsWith('/@') ||
          url.startsWith('/src/') ||
          url.startsWith('/node_modules/') ||
          url.startsWith('/api') ||
          url.startsWith('/webhook') ||
          /\.(js|mjs|css|ts|tsx|jsx|json|png|jpg|jpeg|svg|gif|ico|webp|woff2?|ttf|otf|eot|map|html|htm)$/i.test(url)
        ) {
          return next();
        }

        const isAdmin = url.startsWith('/admin');
        const isLanding = url === '/' || url === '/landing';
        req.url = isAdmin ? '/admin.html' : isLanding ? '/landing.html' : '/tenant.html';
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), mpaPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@admin': fileURLToPath(new URL('./src/admin', import.meta.url)),
      '@tenant': fileURLToPath(new URL('./src/tenant', import.meta.url)),
      '@shared': fileURLToPath(new URL('./src/shared', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        landing: fileURLToPath(new URL('./landing.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin.html', import.meta.url)),
        tenant: fileURLToPath(new URL('./tenant.html', import.meta.url)),
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/webhook': 'http://127.0.0.1:8000',
    },
  },
});
