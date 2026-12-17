import {afterEach, describe, expect, it, vi} from 'vitest';

import {createStaticManifests} from '../src/static/manifest';

import {
    createStaticManifest,
    diagramStyle,
    loadBrowserClient,
    localDiagrams,
} from './static-manifest';

describe('browser assets for static pages', () => {
    const chunks = {
        'style.css': {file: 'base.css'},
        browser: {
            isEntry: true,
            file: 'browser.js',
            imports: ['layout'],
            css: ['layout.css', 'browser.css'],
            dynamicImports: ['leading', 'constructorPage', 'mermaid', 'gallery'],
        },
        layout: {file: 'layout.js', imports: ['browser'], css: ['layout.css']},
        gallery: {file: 'gallery.js', imports: ['layout'], css: ['gallery.css']},
        mermaid: {name: 'render-mermaid', file: 'mermaid.js', css: ['diagram.css']},
        leading: {name: 'leading-content', file: 'leading.js', css: ['leading.css']},
        constructorPage: {
            name: 'constructor-content',
            file: 'constructor.js',
            imports: ['blocks'],
            css: ['constructor.css'],
        },
        blocks: {file: 'blocks.js', css: ['blocks.css']},
    };
    const common = ['base.css', 'layout.css', 'browser.css', 'gallery.css'];

    it('keeps CSS in cascade order across cycles and leaves diagrams to the lazy renderer', () => {
        const manifest = createStaticManifest(chunks);
        expect(manifest.styles.article).toEqual(common);
        expect(manifest.entry).toBe('browser.js');
        expect(manifest.css).toEqual(['layout.css', 'browser.css']);
        expect(manifest.async).toContain('diagram.css');
        expect(manifest.async).not.toContain('layout.css');
        expect(manifest.async).not.toContain('browser.js');
    });

    it('appends only the selected renderer after the lazy article styles', () => {
        expect(createStaticManifest(chunks).styles.leading).toEqual([...common, 'leading.css']);
        expect(createStaticManifest(chunks).styles.constructor).toEqual([
            ...common,
            'blocks.css',
            'constructor.css',
        ]);
    });

    it('publishes the module and only the styles of each page under the given base', () => {
        const pages = createStaticManifests(createStaticManifest(chunks), '_bundle/site');
        expect(pages.article).toEqual({
            styles: common.map((file) => ({rel: 'stylesheet', href: '_bundle/site/' + file})),
            preload: [],
            headScripts: [],
            bodyScripts: [{type: 'module', src: '_bundle/site/browser.js'}],
        });
        expect(pages.leading.styles.at(-1)?.href).toBe('_bundle/site/leading.css');
        expect(pages.constructor.styles.at(-1)?.href).toBe('_bundle/site/constructor.css');
    });

    it('includes the local scripts in the existing copy list without changing the CSS graph', () => {
        const local = {
            client: 'file.js',
            loader: 'loader.js',
            mermaid: 'file-mermaid.js',
            theme: 'theme.js',
        };
        const manifest = createStaticManifest(chunks, local);
        const modules = createStaticManifest(chunks);
        expect(manifest.loader).toBe(local.loader);
        expect(manifest.theme).toBe(local.theme);
        expect(manifest.async).toEqual([...Object.values(local), ...modules.async]);
        expect(manifest.styles).toEqual(modules.styles);
        expect(diagramStyle(chunks)).toBe('diagram.css');
        expect(() => createStaticManifest(chunks, {...local, client: '../file.js'})).toThrow(
            'Invalid browser asset path',
        );
    });

    it('requires both a JS entry and a stylesheet', () => {
        expect(() => createStaticManifest({style: {isEntry: true, file: 'style.css'}})).toThrow(
            'no entry',
        );
        expect(() => createStaticManifest({app: {isEntry: true, file: 'app.js'}})).toThrow(
            'no stylesheet',
        );
    });

    it.each(['/app', '../app', 'dist/../app', 'dist\\app', 'app?x', 'app#x'])(
        'rejects invalid bundle paths for scripts and styles (%s)',
        (path) => {
            const entry = {isEntry: true, file: 'app.js', css: ['app.css']};
            expect(() => createStaticManifest({app: {...entry, file: path + '.js'}})).toThrow(
                'Invalid browser asset path',
            );
            expect(() => createStaticManifest({app: {...entry, css: [path + '.css']}})).toThrow(
                'Invalid browser asset path',
            );
        },
    );
});

describe('portable browser entry', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        document.head.replaceChildren();
    });

    it.each(['https:', 'http:'])('imports only the module on %s', (protocol) => {
        vi.stubGlobal('location', {protocol});
        const loader = document.createElement('script');
        loader.src = protocol + '//cdn.test/assets/loader.js';
        loader.nonce = 'nonce';
        vi.spyOn(document, 'currentScript', 'get').mockReturnValue(loader);
        const append = vi.spyOn(document.head, 'appendChild');
        loadBrowserClient('file.js', 'entry.js');
        expect(append).toHaveBeenCalledOnce();
        expect(append.mock.calls[0][0]).toMatchObject({
            src: protocol + '//cdn.test/assets/entry.js',
            type: 'module',
            nonce: 'nonce',
        });
        expect(document.head.querySelector('script')).toBeNull();
    });

    it('uses classic scripts on file: and loads the diagram engine and its style only once', async () => {
        vi.stubGlobal('location', {protocol: 'file:'});
        const loader = document.createElement('script');
        loader.src = 'file:///site/assets/loader.js';
        loader.nonce = 'nonce';
        const current = vi.spyOn(document, 'currentScript', 'get').mockReturnValue(loader);
        loadBrowserClient('file.js', 'entry.js');
        const client = document.head.querySelector('script');
        expect(client).toMatchObject({
            src: 'file:///site/assets/file.js',
            type: '',
            nonce: 'nonce',
        });

        current.mockReturnValue(client);
        const load = localDiagrams('diagrams.js', 'diagram.css');
        expect(document.head.querySelector('script, link')).toBeNull();
        const first = load();
        expect(load()).toBe(first);
        expect(document.head.querySelectorAll('script')).toHaveLength(1);
        expect(document.head.querySelector('link')?.href).toBe('file:///site/assets/diagram.css');
        const script = document.head.querySelector('script');
        expect(script).toMatchObject({
            src: 'file:///site/assets/diagrams.js',
            type: '',
            nonce: 'nonce',
        });
        script?.dispatchEvent(new Event('load'));
        await first;
    });
});
