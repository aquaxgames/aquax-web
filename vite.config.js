import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  base: '/aquax-web/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), travelCoolmanTest: resolve(__dirname, 'travel-coolman-test.html') } },
  },
});
