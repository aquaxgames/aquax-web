import { defineConfig } from 'vite';

export default defineConfig({
  base: '/aquax-web/',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
