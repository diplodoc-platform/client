import {build as bundle} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';
import {basename, resolve} from 'node:path';
import {type InlineConfig, build} from 'vite';

import {createStaticManifest, diagramStyle} from './static-manifest.ts';

// Viewer keeps the SDK layout at 1024px. Static publications have used a
// sidebar from 769px since v5, including before hydration and without JS.
const articleStyles = new Set([
    resolve('src/client/styles.css'),
    resolve('src/client/widgets/document-page/ui/document-page.module.css'),
    resolve('src/client/entities/article/ui/article.module.css'),
]);

const staticQueries = new Map([
    ['screen and (min-width: 1024px)', 'screen and (min-width: 769px)'],
    ['screen and (width < 1024px)', 'screen and (width < 769px)'],
]);

const common = {
    configFile: false,
    publicDir: false,
    css: {
        postcss: {
            plugins: [
                {
                    postcssPlugin: 'static-article-layout',
                    AtRule: {
                        media(rule) {
                            if (!articleStyles.has(rule.source?.input.file ?? '')) return;
                            const params = staticQueries.get(rule.params);
                            if (params) rule.assign({params});
                        },
                    },
                },
            ],
        },
    },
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
const manifest = createStaticManifest(graph);

async function classic(name: string, contents: string) {
    const result = await bundle({
        stdin: {contents, resolveDir: resolve('.')},
        outdir: 'dist/browser',
        entryNames: `shared-client-${name}-[hash]`,
        format: 'iife',
        target: 'es2020',
        charset: 'utf8',
        bundle: true,
        minify: true,
        metafile: true,
    });
    const [[path], ...extra] = Object.entries(result.metafile.outputs);
    if (extra.length) throw new Error(`Unexpected assets in ${name}`);
    return basename(path);
}

// Keep the diagram engine out of ordinary file: pages. Its only public effect
// is registering the extension's queue, so no module loader is needed.
const runtime = '@diplodoc/mermaid-extension/runtime';
const mermaid = await classic('file-mermaid', `import '${runtime}'`);
const zoom = diagramStyle(graph);

// Reuse the module build's styles (including CSS Modules) and emit no inline CSS.
const local = await build({
    ...common,
    plugins: [
        {
            name: 'local-diagrams',
            renderDynamicImport({targetModuleId}) {
                return targetModuleId === runtime ? {left: 'loadDiagrams(', right: ')'} : null;
            },
        },
    ],
    build: {
        write: false,
        cssCodeSplit: false,
        rollupOptions: {
            input: 'src/static/browser.ts',
            external: [runtime],
            output: {format: 'iife'},
        },
    },
});
if (!('output' in local) || local.output[0].type !== 'chunk') {
    throw new Error('Missing local browser entry');
}
const client = await classic(
    'file',
    `
        import {localDiagrams} from './tools/static-manifest.ts';
        const loadDiagrams = localDiagrams('${mermaid}', '${zoom}');
        ${local.output[0].code}
    `,
);
// Restore the saved body theme before first paint, even if hydration is delayed.
const theme = await classic(
    'theme',
    `import {applyStaticReadingTheme} from './src/static/reading-theme.ts';
     applyStaticReadingTheme();`,
);
const loader = await classic(
    'loader',
    `
        // Native fragment focus may precede the dynamic import. Bind Cut immediately.
        import '@diplodoc/cut-extension/runtime';
        import {loadBrowserClient} from './tools/static-manifest.ts';
        loadBrowserClient('${client}', '${manifest.entry}');
    `,
);
await writeFile(
    'dist/browser/manifest.json',
    JSON.stringify(createStaticManifest(graph, {client, mermaid, loader, theme})),
);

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
