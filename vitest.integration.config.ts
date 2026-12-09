import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.integration.test.ts'],
    passWithNoTests: true,
    // Vitest normally runs files side by side. Integration tests often
    // share one database, so they take turns.
    fileParallelism: false,
  },
});
