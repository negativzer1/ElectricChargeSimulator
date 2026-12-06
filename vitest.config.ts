import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [resolve(import.meta.dirname, 'core'), resolve(import.meta.dirname, 'controller/vitest.config.ts')],
  },
});
