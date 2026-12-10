import {defineConfig} from 'vitest/config';

export default defineConfig({
    resolve: {
        tsconfigPaths: true,
    },
    test: {
        environment: 'jsdom',
        globals: false,
        server: {
            deps: {
                inline: ['@gravity-ui/uikit'],
            },
        },
        setupFiles: ['./src/test/setup.ts'],
    },
});
