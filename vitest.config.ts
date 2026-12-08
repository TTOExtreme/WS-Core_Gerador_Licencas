import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['Server/**/*.test.ts'],
        environment: 'node',
    },
});
