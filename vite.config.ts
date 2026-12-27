import { defineConfig } from 'vitest/config';

// Relative paths: the build runs on GitHub Pages, in a subfolder or on its own domain.
export default defineConfig({
  base: './',
  test: { include: ['tests/**/*.test.ts'] },
});
