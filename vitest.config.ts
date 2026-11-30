import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'Core',
      'controller/vitest.config.ts',
    ],
  },
});
