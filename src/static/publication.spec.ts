import type {StaticArticleSource, StaticPublication} from './types';

import {describe, expect, it} from 'vitest';

import {prepareStaticArticle} from './article';
import {prepareStaticPage} from './layout';
import {createStaticRenderer, renderStaticPage} from './server';

const source: StaticArticleSource = {
    path: 'en/guide.html',
    title: 'Guide',
    html: '<a href="#intro">Read</a>',
    toc: [{id: 'guide', name: 'Guide', href: 'en/guide.html'}],
    metadata: {title: 'Guide | Docs'},
};
const navigation = {
    logo: {text: 'Logo'},
    header: {rightItems: [{type: 'controls'}]},
    footer: {copyright: 'Footer'},
} as const;
const widgets = {
    feedback: {url: '/feedback', page: source.path},
    neuroExpert: {type: 'widget'},
} as const;
const pageDocument = {
    lang: 'en',
    direction: 'ltr',
    baseHref: '../',
    manifest: {styles: [], preload: [], headScripts: [], bodyScripts: []},
    navigation,
    search: {link: 'search/index.html', worker: 'worker.js', api: 'search/api.js'},
    features: {
        ...widgets,
        pdf: {href: 'guide.pdf', position: 'toc'},
        tocLabel: {title: 'Preview'},
    },
} satisfies StaticPublication['document'];

describe('static publication', () => {
    it('preserves plain labels and HTML text semantics in static navigation', () => {
        const labels = [
            '2026.01',
            'Docs > CLI',
            'Справка ✓',
            'A &amp; B',
            '<b>Text</b>',
            'a\r\nb',
            'a\0b',
        ];
        const {navigation: toc} = prepareStaticArticle({
            ...source,
            toc: labels.map((name, i) => ({id: String(i), name})),
        });

        expect(toc.items.map(({text}) => text)).toEqual([
            '2026.01',
            'Docs > CLI',
            'Справка ✓',
            'A & B',
            'Text',
            'a\nb',
            'ab',
        ]);
    });

    it('flattens headings in reading order and activates the visible document entry', () => {
        const child = {title: '<b>Child</b>', href: '#%E2%9C%93', level: 3};
        const items = [
            {id: 'page', name: 'Page', href: 'en/guide.html?view=full'},
            {id: 'anchor', name: 'Anchor', href: 'en/guide.html#intro'},
            {id: 'private', name: 'Private', href: source.path, hidden: true},
            {id: 'site', name: 'Site', href: '//docs.test'},
        ];
        const {article, navigation: toc} = prepareStaticArticle({
            ...source,
            headings: [
                {title: 'Parent', href: '#intro', level: 2, items: [child]},
                {title: 'Next', href: '#next', level: 2},
            ],
            toc: [{id: 'branch', name: 'Branch', items}],
        });

        expect(article.headings.map(({id, text}) => [id, text])).toEqual([
            ['intro', 'Parent'],
            ['✓', 'Child'],
            ['next', 'Next'],
        ]);
        expect(article.headings.map(({href}) => href)).toEqual([
            source.path + '#intro',
            source.path + child.href,
            source.path + '#next',
        ]);
        expect(toc.activeItemId).toBe('page');
        expect(toc.items[0].items).toMatchObject([{id: 'page'}, {id: 'anchor'}, {external: true}]);
    });

    it.each([
        {level: 7, href: '#bad', reason: /heading level/i},
        {level: 2, href: 'guide.html', reason: /no fragment/i},
    ])('rejects a malformed heading at $href', ({level, href, reason}) => {
        const headings = [{level, href, title: 'Invalid'}];
        expect(() => prepareStaticArticle({...source, headings})).toThrow(reason);
    });

    it('keeps only public metadata and treats an encoded title as text in SSR', async () => {
        const metadata = {
            title: 'FAQ &amp; Docs',
            noIndex: true,
            meta: [
                {name: 'robots', content: 'index'},
                {property: 'og:title', content: '<b>Share</b> &amp; read'},
            ],
            alternates: [{href: '/de/guide.html', hrefLang: 'de', private: 'secret-role'}],
            'restricted-access': ['secret-role'],
        };
        const html = await renderStaticPage({
            source: {...source, title: '&lt;img src=x&gt;', metadata},
            document: pageDocument,
        });
        const doc = new DOMParser().parseFromString(html, 'text/html');

        expect(doc.title).toBe('FAQ & Docs');
        expect(doc.querySelector('h1')?.textContent).toBe('<img src=x>');
        expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
        expect(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(
            'Share & read',
        );
        expect(doc.querySelector('link[hreflang="de"]')?.getAttribute('href')).toBe(
            '/de/guide.html',
        );
        expect(doc.querySelector('a[data-cli-fragment]')?.getAttribute('href')).toBe(
            'en/guide.html#intro',
        );
        expect(html).not.toContain('secret-role');
    });

    it('omits navigation, search and controls from both print markup and transferred state', async () => {
        const html = await renderStaticPage({source, document: {...pageDocument, pdfPage: true}});
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const state = JSON.parse(doc.getElementById('diplodoc-app-state')?.textContent ?? '{}');

        expect(doc.querySelector('nav[aria-label="Documentation"]')).toBeNull();
        expect(state['cli.document']).toMatchObject({pdfPage: true});
        for (const key of ['navigation', 'features', 'search']) {
            expect(state['cli.document']).not.toHaveProperty(key);
        }
        expect(html).not.toMatch(/guide\.pdf|\/feedback|worker\.js|Footer/);
    });

    it('omits only feedback for a single-page publication', () => {
        const {document} = prepareStaticPage({source, document: pageDocument, singlePage: true});
        const {feedback: _feedback, ...remaining} = pageDocument.features;
        expect(document.features).toEqual(remaining);
    });

    it('hides TOC controls while preserving independent widgets and a header PDF', () => {
        const hidden = {...source, showToc: false};
        const page = prepareStaticPage({source: hidden, document: pageDocument});
        expect(page.data?.navigation).toEqual({items: []});
        expect(page.document.features).toEqual(widgets);

        const pdf = {href: 'guide.pdf', position: 'header'} as const;
        const document = {...pageDocument, features: {...pageDocument.features, pdf}};
        const header = prepareStaticPage({source: hidden, document});
        expect(header.document.features).toEqual({...widgets, pdf});
    });

    it('drops the footer only for a full-screen Constructor page', () => {
        const {header, logo} = navigation;
        const page = (fullScreen: boolean) =>
            prepareStaticPage({
                source: {
                    ...source,
                    structuredPage: {kind: 'constructor', data: {blocks: []}, fullScreen},
                },
                document: pageDocument,
            });

        expect(page(true).document.navigation).toEqual({header, logo});
        expect(page(false).document.navigation).toEqual(navigation);
    });
});

describe('static renderer bound to a publication', () => {
    const renderer = createStaticRenderer(
        {
            entry: 'app.js',
            async: [],
            css: ['article.css', 'landing.css'],
            styles: {article: ['article.css'], leading: ['landing.css'], constructor: []},
        },
        '/assets',
    );

    const head = {lang: 'en', direction: 'ltr', baseHref: '../'} as const;

    it('keeps portable pages readable without JS and transfers the nonce only through script attributes', async () => {
        const portable = createStaticRenderer(
            {
                entry: 'app.js',
                loader: 'loader.js',
                async: ['loader.js', 'file.js'],
                css: ['article.css'],
                styles: {article: ['article.css'], leading: [], constructor: []},
            },
            '_bundle',
        );
        const html = await portable.render({
            source,
            nonce: 'page-nonce',
            document: {
                ...head,
                contentSecurityPolicies: ["script-src 'self'"],
                resources: {scripts: [{position: 'afterClient', src: 'plugin.js'}]},
            },
        });
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(doc.querySelector('article')?.textContent).toContain('Read');
        expect(doc.querySelector('base')?.getAttribute('href')).toBe('../');
        expect(doc.querySelector('link[href="_bundle/article.css"]')).not.toBeNull();
        expect(
            doc
                .querySelector('meta[http-equiv="Content-Security-Policy"]')
                ?.getAttribute('content'),
        ).toBe("script-src 'self'");
        const scripts = [...doc.querySelectorAll('script')];
        expect(scripts.map((script) => script.getAttribute('src'))).toEqual([
            '_bundle/loader.js',
            'plugin.js',
            null,
        ]);
        expect(scripts[0].defer).toBe(true);
        expect(scripts[0].type).toBe('');
        expect(scripts[0].nonce).toBe('page-nonce');
        expect(scripts[1].nonce).toBe('');
        expect(scripts[2].type).toBe('application/json');
        expect(scripts[2].textContent).not.toContain('page-nonce');
        expect(JSON.parse(scripts[2].textContent)['application.manifest'].bodyScripts[0]).toEqual({
            defer: true,
            src: '_bundle/loader.js',
            useNonce: true,
        });
    });

    it('isolates simultaneous pages and keeps project resources out of the reader model', async () => {
        const [article, print] = await Promise.all([
            renderer.render({
                source,
                document: {
                    ...head,
                    resources: {pageConstructorScript: 'plugin.js', styles: ['project.css']},
                    features: {pdf: {href: 'doc.pdf'}},
                    extraMeta: [{name: 'description', content: 'Public article'}],
                },
            }),
            renderer.render({
                source,
                document: {
                    ...head,
                    pdfPage: true,
                    search: pageDocument.search,
                    resources: {searchScript: 'unused.js'},
                },
            }),
        ]);
        const doc = new DOMParser().parseFromString(article, 'text/html');
        const state = JSON.parse(doc.getElementById('diplodoc-app-state')?.textContent ?? '{}');

        expect(doc.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
        expect(state['cli.document']).toMatchObject({
            pageConstructor: true,
            features: {pdf: {href: 'doc.pdf', position: 'toc'}},
        });
        expect(state['cli.document']).not.toHaveProperty('resources');
        expect(doc.querySelector('script[src="plugin.js"][defer]')).not.toBeNull();
        expect(doc.querySelector('link[href="project.css"]')).not.toBeNull();
        expect(renderer.articleStylesheets).toEqual(['/assets/article.css']);
        expect(renderer.supportsNavigation({pdfPage: true})).toBe(false);
        expect(print).not.toMatch(/project\.css|plugin\.js|unused\.js|worker\.js|doc\.pdf/);
    });

    it('uses the article assets for search while preserving the search page metadata', async () => {
        const html = await renderer.render({
            document: {
                ...head,
                searchPage: true,
                search: pageDocument.search,
                resources: {searchScript: 'search-index.js'},
                extraMeta: [{name: 'robots', content: 'noindex'}],
            },
        });
        const doc = new DOMParser().parseFromString(html, 'text/html');

        expect(doc.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
            'noindex',
        );
        expect(doc.head.querySelector('script[src="search-index.js"]')).not.toBeNull();
        expect(doc.head.querySelector('link[href="/assets/article.css"]')).not.toBeNull();
        expect(doc.querySelector('script[src="/assets/app.js"]')).not.toBeNull();
    });
});
