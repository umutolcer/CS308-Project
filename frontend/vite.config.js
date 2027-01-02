import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Read frontend/.env; variables without the VITE_ prefix stay out of the browser bundle
  const env = loadEnv(mode, import.meta.dirname, '');
  const backendUrl = env.BACKEND_URL || 'http://localhost:5000';

  return {
    plugins: [react()],
    server: {
      port: 5173,
      // Forward /api requests to the Express backend so the browser sees a single origin
      proxy: {
        '/api': backendUrl,
        // The support chat runs on the same backend; ws also forwards its WebSocket
        '/socket.io': { target: backendUrl, ws: true },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './tests/setup.js',
    },
  };
});
