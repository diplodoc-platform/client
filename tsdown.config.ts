import {defineConfig} from 'tsdown';

export default defineConfig({
    entry: {
        index: 'src/client/index.ts',
        'article-metadata': 'src/client/entities/article/model/open-graph.ts',
        ui: 'src/client/ui.ts',
        standard: 'src/client/standard.ts',
        'search-worker': 'src/client/entities/local-search/worker.ts',
        'structured-page': 'src/client/pages/article/ui/structured-page-content.tsx',
        gallery: 'src/client/entities/article/lib/gallery-runtime.ts',
        server: 'src/server/index.ts',
        static: 'src/static/server.ts',
    },
    root: 'src',
    outDir: 'build',
    unbundle: true,
    platform: 'neutral',
    target: 'es2022',
    format: ['esm', 'cjs'],
    sourcemap: true,
    dts: {
        tsconfig: 'tsconfig.lib.json',
    },
    deps: {
        neverBundle: ['@diplodoc/page-constructor-extension/react', /^node:/, /\.css$/],
        dts: {
            neverBundle: [],
        },
    },
    copy: {
        from: 'src/**/*.css',
        flatten: false,
    },
    attw: {
        profile: 'node16',
        level: 'error',
    },
    publint: true,
});
