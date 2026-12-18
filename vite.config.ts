import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {port: 1420, strictPort: true, watch: {ignored: ['**/src-tauri/**', '**/engine/node_modules/**']}},
  build: {target: 'chrome120', chunkSizeWarningLimit: 900},
  // The looks are drawn by the engine's own components, which must share one React with the app.
  resolve: {dedupe: ['react', 'react-dom']},
});
