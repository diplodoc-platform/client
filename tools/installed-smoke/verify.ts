import assert from 'node:assert/strict';
import {cp, readdir, realpath, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

import {chromium} from 'playwright';
import {build, preview} from 'vite';

const directory = import.meta.dirname;
const require = createRequire(import.meta.url);
const packageName = '@diplodoc/client';
// eslint-disable-next-line security/detect-non-literal-fs-filename -- Verify the install inside this fixture.
const installed = await realpath(join(directory, 'node_modules', packageName));

assert.ok(installed.startsWith(join(directory, 'node_modules') + '/'));

for (const entry of [
    '',
    '/article-metadata',
    '/gallery',
    '/structured-page',
    '/standard',
    '/ui',
    '/server',
]) {
    const name = packageName + entry;
    const file = entry.slice(1) || 'index';
    assert.equal(fileURLToPath(import.meta.resolve(name)), join(installed, 'build', file + '.js'));
    assert.equal(require.resolve(name), join(installed, 'build', file + '.cjs'));
}

// A static publisher needs neither a CSS loader nor optional UI peers.
const renderer = await import('@diplodoc/client/static');
const commonjs = require('@diplodoc/client/static');
const bundle = require('@diplodoc/client/manifest');
const staticRoot = dirname(require.resolve('@diplodoc/client/manifest'));

assert.equal(commonjs.createStaticRenderer, renderer.createStaticRenderer);
assert.equal(commonjs.renderStaticPage, renderer.renderStaticPage);
assert.equal(commonjs.createStaticManifests, renderer.createStaticManifests);
// eslint-disable-next-line security/detect-non-literal-fs-filename -- Check only the installed bundle.
const files = await readdir(staticRoot);
const published = ['manifest.json', bundle.entry, ...bundle.css, ...bundle.async];
assert.equal(files.length, published.length);
assert.deepEqual(new Set(files), new Set(published));

const publisher = renderer.createStaticRenderer(bundle, '/static/');
const publication = await publisher.render({
    source: {
        path: 'example.html',
        title: 'Published',
        toc: [{id: 'intro', name: 'Intro', href: 'example.html'}],
        tocTitle: 'Handbook',
        author: {name: 'Alice Example'},
        contributors: [{name: 'Bob Example'}],
        editHref: '/edit',
        html: '<p>Static source</p>',
        metadata: {title: 'Static source'},
    },
    document: {
        lang: 'en',
        direction: 'ltr',
        baseHref: '/',
        resources: {styles: ['project.css']},
        extraMeta: [{name: 'description', content: 'Shared metadata'}],
    },
});
assert.ok(publication.includes('<p>Static source</p>'));
assert.ok(publication.includes('src="/static/' + bundle.entry + '"'));
assert.ok(bundle.theme && bundle.async.includes(bundle.theme));
assert.ok(publication.split('</head>')[0].includes('src="/static/' + bundle.theme + '"'));
assert.ok(publication.includes('href="project.css"'));
assert.equal(publication.match(/<meta name="description"/gu)?.length, 1);

const operation = encodeURIComponent(
    JSON.stringify({method: 'get', host: 'https://example.test', path: 'example'}),
);
const portableHtml = await renderer.createStaticRenderer(bundle, './static/').render({
    source: {
        path: 'portable.html',
        title: 'Portable',
        html: `<p>Local content</p>
        <i class="yfm yfm-term_title" term-key=":1" role="button" aria-controls=":1_element" tabindex="0" id="term">Term</i>
        <dfn class="yfm yfm-term_dfn" id=":1_element" role="dialog">Definition</dfn>
        <div class="yfm-openapi-sandbox-js" data-props="${operation}"></div>`,
        metadata: {title: 'Portable'},
    },
    document: {lang: 'en', direction: 'ltr', baseHref: './'},
});

const printHtml = await publisher.render({
    source: {
        path: 'print.html',
        title: 'Print',
        html: '',
        metadata: {title: 'Print'},
        structuredPage: {
            kind: 'constructor',
            fullScreen: false,
            data: {blocks: [{type: 'header-block', title: 'Printed content'}]},
        },
    },
    document: {lang: 'en', direction: 'ltr', baseHref: '/', pdfPage: true},
});

const leadingHtml = await publisher.render({
    source: {
        path: 'leading.html',
        title: 'Leading',
        html: '',
        metadata: {title: 'Leading'},
        structuredPage: {kind: 'leading', data: {title: 'Printed leading', links: []}},
    },
    document: {lang: 'en', direction: 'ltr', baseHref: '/', pdfPage: true},
});

const manifests = renderer.createStaticManifests(bundle, '/static/');
const staticHtml = await renderer.renderStaticPage({
    document: {lang: 'en', direction: 'ltr', baseHref: '/', manifest: manifests.article},
    data: {
        article: {
            id: 'intro',
            title: 'Intro',
            html: '<h1>Static archive</h1><h2 id="diplodoc-app-state">Example</h2>',
            headings: [],
            metadata: {title: 'Static archive'},
        },
        navigation: {items: []},
    },
});
assert.ok(staticHtml.includes('<h1>Static archive</h1>'));
assert.ok(staticHtml.includes('src="/static/' + bundle.entry + '"'));
for (const style of bundle.styles.article) {
    assert.ok(staticHtml.includes('href="/static/' + style + '"'));
}

const metadata = packageName + '/article-metadata';
const gallery = packageName + '/gallery';
assert.equal(typeof (await import(metadata)).readArticleOpenGraph, 'function');
assert.equal(typeof require(metadata).readArticleOpenGraph, 'function');
assert.equal(typeof (await import(gallery)).loadArticleGallery, 'function');
assert.equal(typeof require(gallery).loadArticleGallery, 'function');

assert.throws(() => require.resolve('@diplodoc/components'), {code: 'MODULE_NOT_FOUND'});
assert.throws(() => require.resolve('@gravity-ui/page-constructor'), {code: 'MODULE_NOT_FOUND'});

for (const peer of ['react', 'react-dom']) {
    const manifest = peer + '/package.json';
    const hostPeer = require.resolve(manifest);

    for (const dependency of [packageName, '@gravity-ui/uikit']) {
        const resolveFromDependency = createRequire(require.resolve(dependency));
        assert.equal(resolveFromDependency.resolve(manifest), hostPeer, dependency + ': ' + peer);
    }
}

const buildOptions = {root: directory, logLevel: 'warn'} as const;
const site = 'dist/site';
const browserBuild = await build({
    ...buildOptions,
    build: {
        outDir: site,
        cssCodeSplit: false,
        rolldownOptions: {
            input: 'browser.tsx',
            output: {entryFileNames: 'assets/browser.js', assetFileNames: 'assets/[name][extname]'},
        },
    },
});
assert.ok(!Array.isArray(browserBuild) && 'output' in browserBuild);
const style = browserBuild.output.find(({fileName}) => fileName.endsWith('.css'));
assert.ok(style, 'The browser build must contain CSS');

const serverBuild = await build({
    ...buildOptions,
    build: {ssr: 'server.ts', outDir: 'dist/ssr'},
});
assert.ok(!Array.isArray(serverBuild) && 'output' in serverBuild);
assert.ok(
    serverBuild.output.some(
        (item) =>
            item.type === 'chunk' &&
            Object.keys(item.modules).some(
                (id) => id === join(installed, 'build/server/render.js'),
            ),
    ),
    'SSR must bundle the installed ESM server export',
);
const {render} = await import(pathToFileURL(join(directory, 'dist/ssr/server.js')).href);
const response: Response = await render({
    preload: [],
    styles: [{rel: 'stylesheet', href: '/' + style.fileName}],
    headScripts: [],
    bodyScripts: [{type: 'module', src: '/assets/browser.js'}],
});
const html = await response.text();
assert.equal(response.status, 200);
assert.match(html, /<title>Installed package metadata<\/title>/u);
assert.match(html, /<h1 id="archive">Installed archive<\/h1>/u);
assert.match(html, /id="diplodoc-app-state"/u);
assert.doesNotMatch(html, /data-article-ready="true"/u);
await cp(staticRoot, join(directory, site, 'static'), {recursive: true});
for (const [file, content] of [
    ['index.html', html],
    ['static.html', staticHtml],
    ['example.html', publication],
    ['print.html', printHtml],
    ['leading.html', leadingHtml],
    ['portable.html', portableHtml],
] as const) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- Only the fixture pages above.
    await writeFile(join(directory, site, file), content);
}

const requireBuild = await build({
    ...buildOptions,
    build: {
        ssr: 'require.cts',
        outDir: 'dist/require',
        rolldownOptions: {output: {entryFileNames: 'require.js'}},
    },
});
assert.ok(!Array.isArray(requireBuild) && 'output' in requireBuild);
const requireModules = requireBuild.output.flatMap((item) =>
    item.type === 'chunk' ? Object.keys(item.modules) : [],
);
for (const entry of ['index', 'ui', 'server']) {
    assert.ok(
        requireModules.includes(join(installed, 'build', entry + '.cjs')),
        'CJS build must bundle the installed export: ' + entry,
    );
}
const {default: cjsRender} = await import(
    pathToFileURL(join(directory, 'dist/require/require.js')).href
);
await cjsRender;

const core = await build({
    ...buildOptions,
    build: {
        write: false,
        lib: {entry: 'core.ts', formats: ['es']},
    },
});
const outputs = Array.isArray(core) ? core : [core];
assert.equal(outputs.length, 1);
const [coreBuild] = outputs;
assert.ok('output' in coreBuild);
const coreOutput = coreBuild.output.filter((output) => output.type === 'chunk');
assert.equal(coreOutput.length, 1);
assert.ok(coreOutput[0].exports.includes('createApplicationToken'));
assert.ok(
    coreBuild.output.every((output) => !output.fileName.endsWith('.css')),
    'Using just the application token must not emit CSS',
);
assert.ok(
    Object.entries(coreOutput[0].modules).every(
        ([id, module]) =>
            module.renderedLength === 0 ||
            !/(?:article-page|document-page|page-constructor|uikit)/u.test(id),
    ),
    'Using just the application token must exclude unused UI implementations',
);

const host = await preview({
    ...buildOptions,
    build: {outDir: site},
    preview: {host: '127.0.0.1', port: 0},
});
try {
    const origin = host.resolvedUrls?.local[0];
    assert.ok(origin);
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        const errors: string[] = [];
        const localOrigin = new URL(origin).origin;

        await page.route('**/*', (route) =>
            new URL(route.request().url()).origin === localOrigin
                ? route.continue()
                : route.abort(),
        );
        page.on('pageerror', (error) => errors.push(error.message));
        const pageResponse = await page.goto(origin);
        assert.ok(pageResponse?.ok());

        await page.locator('[data-article-content][data-article-ready="true"]').waitFor();
        assert.equal(await page.locator('article h1').textContent(), 'Installed archive');
        assert.equal(await page.title(), 'Installed package metadata');
        const menu = page.locator('summary[aria-label="Documentation"]');
        await page.setViewportSize({width: 390, height: 844});
        const menuIcon = menu.locator('svg:visible');
        assert.equal(await menuIcon.count(), 1);
        const closedIcon = await menuIcon.innerHTML();
        await menu.click();
        assert.equal(await menuIcon.count(), 1);
        assert.notEqual(await menuIcon.innerHTML(), closedIcon);
        await menu.click();
        assert.equal(await menuIcon.innerHTML(), closedIcon);
        await page.setViewportSize({width: 900, height: 820});
        assert.ok(await menu.isVisible(), 'The SDK keeps its compact layout on tablets');
        await page.setViewportSize({width: 1366, height: 900});
        assert.equal(await page.locator('button[aria-label="Share"] svg').count(), 1);
        assert.equal(await page.locator('a[rel="next"][href="/next"] svg').count(), 1);
        const minHeight = await page
            .locator('.diplodoc-app__content')
            .evaluate((element) => getComputedStyle(element).minHeight);
        assert.equal(minHeight, '100%');
        const staticResponse = await page.goto(new URL('/static.html', origin).href);
        assert.ok(staticResponse?.ok());
        await page.locator('[data-article-content][data-article-ready="true"]').waitFor();
        assert.equal(await page.locator('article h1').textContent(), 'Static archive');
        assert.equal(await page.locator('article h2').textContent(), 'Example');

        await page.goto(new URL('/example.html', origin).href);
        await page.locator('[data-article-content][data-article-ready="true"]').waitFor();
        const tools = page.locator('.dc-reader-tools');
        const settings = tools.locator('summary[aria-label="Reading settings"]');
        const edit = tools.locator('a[href="/edit"]');
        assert.ok(await settings.isVisible());
        assert.ok(await edit.isVisible());
        const heading = page.locator('article h1');
        const desktop = await heading.boundingBox();
        assert.equal(desktop?.y, 20, 'No extra settings row above the article');
        await page.setViewportSize({width: 769, height: 820});
        assert.equal((await heading.boundingBox())?.x, 312, 'Static sidebar and article gutter');
        assert.ok(await edit.isVisible());
        assert.equal(await page.locator('article h1 + .dc-doc-page__updated').count(), 1);
        await page.setViewportSize({width: 390, height: 844});
        const mobile = await heading.boundingBox();
        assert.equal(mobile?.y, 73, 'Compact toolbar and top padding');
        const bar = page.locator('div:has(> details > summary[aria-label="Handbook"])');
        assert.ok(await bar.getByText('Published', {exact: true}).isVisible());
        assert.equal(await settings.isVisible(), false);
        await page.locator('summary[aria-label="Handbook"]').click();
        assert.ok(await edit.isVisible());
        await settings.click();
        const large = tools.locator('input[value="l"]');
        await large.check();
        assert.ok(await large.isChecked());
        await settings.click();
        await page.locator('summary[aria-label="Handbook"]').click();
        assert.equal(await settings.isVisible(), false);

        const print = await browser.newPage({javaScriptEnabled: false});
        await print.emulateMedia({media: 'print'});
        await print.goto(new URL('/print.html', origin).href);
        await print
            .locator('[data-article-content]')
            .getByText('Printed content')
            .first()
            .waitFor();
        await print.goto(new URL('/leading.html', origin).href);
        await print
            .locator('.dc-doc-layout__center')
            .getByText('Printed leading')
            .first()
            .waitFor();
        await print.close();

        const portable = await browser.newPage();
        portable.on('pageerror', (error) => errors.push(error.message));
        for (const url of [
            pathToFileURL(join(directory, site, 'portable.html')),
            new URL('/portable.html', origin),
        ]) {
            await portable.goto(url.href);
            // The very first keypress after load must reach the term handler.
            await portable.locator('#term').focus();
            await portable.keyboard.press('Enter');
            await portable.locator('dfn').waitFor({state: 'visible'});
            await portable.keyboard.press('Escape');
            await portable.locator('[data-article-ready="true"]').waitFor();
            assert.equal(
                await portable.locator('article p').first().textContent(),
                'Local content',
            );
            await portable.locator('.yfm-openapi-sandbox-js form button[type="submit"]').waitFor();
        }
        await portable.close();
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
    }
} finally {
    await new Promise<void>((resolve, reject) => {
        host.httpServer.close((error) => (error ? reject(error) : resolve()));
    });
}

console.log(
    'Installed package verified: exports, bundled server runtime, browser hydration, styles, core bundle.',
);
