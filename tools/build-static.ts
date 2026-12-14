import {build as bundle} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {type InlineConfig, build} from 'vite';

import {createStaticManifest} from './static-manifest.ts';

const common = {
    configFile: false,
    publicDir: false,
    resolve: {
        alias: [
            {find: '@', replacement: resolve('src')},
            {find: /^~/, replacement: ''},
            {find: /^lodash\/([a-z][A-Za-z0-9]*)$/, replacement: 'lodash/$1.js'},
        ],
        dedupe: ['react', 'react-dom', '@gravity-ui/uikit'],
    },
    esbuild: {jsx: 'automatic'},
} satisfies InlineConfig;

await build({
    ...common,
    base: './',
    build: {
        outDir: 'dist/browser',
        manifest: 'manifest.json',
        rollupOptions: {
            input: 'src/static/browser.ts',
            output: {
                entryFileNames: 'shared-client-[name]-[hash].js',
                chunkFileNames: 'shared-client-[name]-[hash].js',
                assetFileNames: 'shared-client-[name]-[hash][extname]',
            },
        },
    },
});

const graph = JSON.parse(await readFile('dist/browser/manifest.json', 'utf8'));
await writeFile('dist/browser/manifest.json', JSON.stringify(createStaticManifest(graph)));

await build({
    ...common,
    ssr: {
        noExternal: true,
        external: ['react', 'react-dom', '@gravity-ui/date-utils'],
    },
    build: {
        ssr: 'src/static/server.ts',
        emptyOutDir: true,
        outDir: 'cache/static',
        minify: 'esbuild',
        rollupOptions: {
            output: {
                format: 'cjs',
                entryFileNames: 'server.cjs',
            },
        },
    },
});

// Static publishers can copy this entry into a standalone executable. Preserve
// lazy module evaluation while keeping all of the renderer's code in one file.
await bundle({
    stdin: {
        resolveDir: resolve('cache/static'),
        contents: `
            const renderer = require('./server.cjs');
            exports.renderStaticPage = renderer.renderStaticPage;
            exports.createStaticRenderer = renderer.createStaticRenderer;
            exports.createStaticManifests = renderer.createStaticManifests;
            exports.isStandardNavigation = renderer.isStandardNavigation;
            exports.prepareStructuredPage = renderer.prepareStructuredPage;
        `,
    },
    outfile: 'dist/server/renderer.cjs',
    bundle: true,
    platform: 'node',
    target: 'node24',
    loader: {'.css': 'empty'},
    define: {'process.env.NODE_ENV': '"production"'},
    minify: true,
});
