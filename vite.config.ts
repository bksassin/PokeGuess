import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

declare const process: { env: Record<string, string | undefined> };

// `host: true` lets a phone on the same Wi-Fi open the dev server.
export default defineConfig({
  plugins: [react()],
  server: { port: Number(process.env.PORT) || 5180, host: true },
});
