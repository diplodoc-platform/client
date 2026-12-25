import {basename} from 'node:path';

import {defineConfig} from 'tsdown';

const client = defineConfig({
    entry: {
        index: 'src/client/index.ts',
        'article-metadata': 'src/client/entities/article/model/open-graph.ts',
        ui: 'src/client/ui.ts',
        standard: 'src/client/standard.ts',
        'search-worker': 'src/client/entities/local-search/worker.ts',
        'structured-page': 'src/client/pages/article/ui/structured-page-content.tsx',
        gallery: 'src/client/entities/article/lib/gallery-runtime.ts',
        server: 'src/server/index.ts',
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
        // The icons package wraps CJS defaults. Compile only imported ESM icons for both formats.
        // Keep translations available when the optional Components runtime isn't installed.
        alwaysBundle: [/^@gravity-ui\/icons\//u, /^@diplodoc\/components\/i18n\//u],
        onlyBundle: ['@gravity-ui/icons', '@diplodoc/components'],
        // Static-only dependencies are already bundled in dist/server/renderer.cjs.
        neverBundle: ['@diplodoc/page-constructor-extension/react', 'parse5', /^node:/, /\.css$/],
        dts: {
            neverBundle: [],
        },
    },
    // Shared checkouts must not expose their absolute dependency paths in source maps.
    inputOptions: {resolve: {symlinks: false}},
    outputOptions(options) {
        const pattern = options.entryFileNames;
        if (typeof pattern !== 'string') return options;

        // Unbundle preserves node_modules directories, which npm pack omits.
        return {
            ...options,
            entryFileNames: ({name}) => {
                if (name.includes('@diplodoc/components/') && name.includes('/i18n/')) {
                    return pattern.replace('[name]', `_i18n/${basename(name)}`);
                }
                if (name.includes('@gravity-ui/icons/')) {
                    return pattern.replace('[name]', `_icons/${basename(name)}`);
                }
                return pattern;
            },
        };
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

// The static runtime ships separately as renderer.cjs. Bundle its declarations from the
// same entry so publishers need only the types used in its public signatures.
const staticTypeDependencies = ['@diplodoc/components', '@gravity-ui/uikit'];
const staticTypes = defineConfig({
    entry: {static: 'src/static/server.ts'},
    outDir: 'build',
    outExtensions: () => ({dts: '.cts'}),
    dts: {tsconfig: 'tsconfig.lib.json', emitDtsOnly: true},
    inputOptions: {resolve: {symlinks: false}},
    // Drop side-effect imports from UI barrels, including their styles.
    treeshake: {moduleSideEffects: false},
    deps: {
        dts: {alwaysBundle: staticTypeDependencies, neverBundle: true},
        onlyBundle: staticTypeDependencies,
        onlyImport: ['react'],
    },
});

export default defineConfig([client, staticTypes]);
