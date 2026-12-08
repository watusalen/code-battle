import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Relative paths: the build works from any address (GitHub Pages serves it under /NomeDoRepositorio/).
  base: './',
  server: { port: 5173 },
  test: { include: ['tests/**/*.test.ts'] },
});
