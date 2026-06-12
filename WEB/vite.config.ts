import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { fileURLToPath } from 'node:url';
import constants from './src/web-constants.json';

export default defineConfig({
  plugins: process.env.HTTPS ? [basicSsl()] : [],
  server: {
    host: true,
    port: constants.devServerPort,
    proxy: {
      [constants.wsPath]: {
        target: 'ws://localhost:' + constants.apiWsPort,
        ws: true,
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('index.html', import.meta.url)),
        controller: fileURLToPath(new URL('controller/index.html', import.meta.url)),
      },
    },
  },
});
