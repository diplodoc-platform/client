import type {StaticPage} from './types';

import {describe, expect, it} from 'vitest';

import {readSearchParams} from '../client/entities/local-search/params';

import {renderStaticPage} from './server';

function parse(html: string) {
    return new DOMParser().parseFromString(html, 'text/html');
}

function page(lang: string): Required<Omit<StaticPage, 'nonce'>> {
    return {
        staticContent: false,
        document: {
            baseHref: './',
            lang,
            direction: lang === 'ar' || lang === 'fa' ? 'rtl' : 'ltr',
            manifest: {styles: [], preload: [], headScripts: [], bodyScripts: []},
        },
        data: {
            article: {
                id: `${lang}/article.html`,
                title: 'Prepared article',
                html: '<h1>Prepared article</h1><h2 id="section">Section</h2>',
                headings: [{id: 'section', text: 'Section', href: '#section', level: 2}],
                metadata: {title: 'Prepared article'},
            },
            navigation: {
                items: [{id: 'article', text: 'Prepared article', href: 'article.html'}],
            },
        },
    };
}

describe('Static page interface language', () => {
    it.each([
        {lang: 'ru', toc: 'Документация', miniToc: 'Навигация по статье'},
        {lang: 'en', toc: 'Documentation', miniToc: 'Article navigation'},
        {lang: 'ar', toc: 'Documentation', miniToc: 'التنقل في المقال'},
        {lang: 'bg', toc: 'Documentation', miniToc: 'Съдържанието на текущата статия'},
    ])('renders both actual navigation landmarks in $lang', async ({lang, toc, miniToc}) => {
        const html = await renderStaticPage(page(lang));

        const document = parse(html);
        expect(document.documentElement.lang).toBe(lang);
        expect(document.querySelector(`nav[aria-label="${toc}"]`)).not.toBeNull();
        expect(document.querySelector(`nav[aria-label="${miniToc}"]`)).not.toBeNull();
    });

    it('isolates component dictionaries across concurrent article requests', async () => {
        const arabic = page('ar');
        const [ar, fr] = await Promise.all([
            renderStaticPage({
                ...arabic,
                data: {
                    ...arabic.data,
                    article: {
                        ...arabic.data.article,
                        metadata: {...arabic.data.article.metadata, tags: ['api']},
                        updatedAt: '2025-01-02T00:00:00Z',
                    },
                },
            }).then(parse),
            renderStaticPage(page('fr-CA')).then(parse),
        ]);
        expect(ar.documentElement.lang).toBe('ar');
        expect(ar.documentElement.dir).toBe('rtl');
        expect(ar.querySelector('nav[aria-label="التنقل في المقال"] h2')?.textContent).toBe(
            'في هذا المقال:',
        );
        expect(ar.querySelector('summary[aria-label="الإعدادات"]')).not.toBeNull();
        expect(ar.querySelector('.dc-tags__title')?.textContent).toBe('الوسوم');
        expect(ar.querySelector('time')?.textContent).toContain('تم تحديث المقالة');
        expect(fr.documentElement.lang).toBe('fr-CA');
        expect(fr.documentElement.dir).toBe('ltr');
        expect(fr.querySelector('.dc-mini-toc__title')?.textContent).toBe('Dans cet article:');
    });

    it('keeps the English UI fallback separate from unsupported document language and RTL', async () => {
        const html = await renderStaticPage(page('fa'));

        const document = parse(html);
        expect(document.documentElement.lang).toBe('fa');
        expect(document.documentElement.dir).toBe('rtl');
        expect(html).toContain('<nav aria-label="Documentation"');
        expect(html).toContain('<nav aria-label="Article navigation"');
    });
});

describe('Static article tags', () => {
    const search = {link: '_search/ru/index.html', worker: 'worker.js', api: 'api.js'};

    async function renderTags(tags: string[], options: Partial<StaticPage['document']>) {
        const {document, data} = page('ru');
        return parse(
            await renderStaticPage({
                document: {...document, baseHref: '../', ...options},
                source: {
                    path: 'ru/guide.html',
                    html: data.article.html,
                    metadata: {title: 'Guide', tags},
                },
            }),
        );
    }

    it('links each public tag to a search without requiring a text query or a tag list', async () => {
        const doc = await renderTags(['api', 'docs', '_private'], {search});
        expect(
            Array.from(doc.querySelectorAll('.dc-tags a'), (a) => a.getAttribute('href')),
        ).toEqual(['_search/ru/index.html?tags=api', '_search/ru/index.html?tags=docs']);
        expect(doc.querySelector('.dc-tags span')?.textContent).toBe('_private');
    });

    it('round-trips one tag through the search reader and keeps the configured query and fragment', async () => {
        const tag = 'C++, A&B #1/тест?%';
        const doc = await renderTags([tag], {
            search: {
                ...search,
                link: search.link + '?scope=a&scope=b&query=foo+bar&tags=old&page=4#results',
            },
        });
        const anchor = doc.querySelector('.dc-tags a');
        expect(anchor?.textContent).toBe(tag);
        const url = new URL(anchor?.getAttribute('href') ?? '', 'https://docs.test/project/');
        expect(url.pathname).toBe('/project/_search/ru/index.html');
        expect(url.searchParams.getAll('scope')).toEqual(['a', 'b']);
        expect(url.searchParams.getAll('tags')).toEqual([tag]);
        expect(readSearchParams(url.search)).toEqual({
            query: 'foo bar',
            group: '',
            page: 1,
            tags: [tag.toLowerCase()],
        });
        expect(url.hash).toBe('#results');
    });

    it.each([
        {},
        {pdfPage: true, search},
        {search: {...search, link: ''}},
        {search: {...search, link: 'data:text/html,test'}},
        {search: {...search, link: ' java\nscript:alert(1)'}},
    ])('keeps tags as text without an active search destination (%j)', async (options) => {
        const doc = await renderTags(['api'], options);
        expect(doc.querySelector('.dc-tags a')).toBeNull();
        expect(doc.querySelector('.dc-tags span')?.textContent).toBe('api');
    });
});

describe('Static page content security policy', () => {
    it('emits every policy before the base and head resources without changing its value', async () => {
        const pageData = page('en');
        const policies = [
            "default-src 'self';  font-src 'self';",
            "img-src 'self' https://images.example.com?size=4&format=webp;",
        ];
        const html = await renderStaticPage({
            ...pageData,
            document: {
                ...pageData.document,
                contentSecurityPolicies: policies,
                manifest: {
                    ...pageData.document.manifest,
                    styles: [{rel: 'stylesheet', href: 'main.css'}],
                },
            },
        });

        expect(
            Array.from(
                parse(html).querySelectorAll('meta[http-equiv="Content-Security-Policy"]'),
                (tag) => tag.getAttribute('content'),
            ),
        ).toEqual(policies);
        const policy = html.lastIndexOf('http-equiv="Content-Security-Policy"');
        expect(policy).toBeGreaterThan(0);
        expect(policy).toBeLessThan(html.indexOf('<base'));
        expect(policy).toBeLessThan(html.indexOf('href="main.css"'));
    });
});

describe('Static page document metadata', () => {
    it('transfers router data without executable inline hydration and preserves a host nonce', async () => {
        const html = await renderStaticPage({...page('en'), nonce: 'source-nonce'});
        const inline = parse(html).querySelectorAll<HTMLScriptElement>('script:not([src])');
        expect(inline).toHaveLength(1);
        expect(inline[0].getAttribute('type')).toBe('application/json');
        expect(inline[0].getAttribute('nonce')).toBe('source-nonce');
        expect(JSON.parse(inline[0].textContent)['application.router'].loaderData).toEqual({
            'cli-article': null,
        });
        expect(inline[0].textContent).not.toContain('source-nonce');
    });

    it('transfers browser assets only through the SDK manifest', async () => {
        const pageData = page('en');
        pageData.document.manifest.bodyScripts.push({type: 'module', src: 'article.js'});
        const html = await renderStaticPage(pageData);

        const payload = parse(html).querySelector('script#diplodoc-app-state')?.textContent;
        if (!payload) throw new Error('Missing transferred application state');

        const state = JSON.parse(payload);
        expect(state['application.manifest']).toEqual(pageData.document.manifest);
        expect(state['cli.document']).toMatchObject({baseHref: './', lang: 'en'});
        expect(state['cli.document']).not.toHaveProperty('manifest');
    });

    it('does not expose preview parameters as HTML attributes and preserves the PDF layout', async () => {
        const input = page('ru');
        const watchUrl = 'https://preview.example.test/updates?page=ru%2Farticle.html';
        const document = parse(
            await renderStaticPage({
                ...input,
                document: {...input.document, watchUrl, pdfPage: true, pageConstructor: true},
            }),
        );

        const html = document.documentElement;
        expect(html.getAttribute('data-client-renderer')).toBe('new-cli');
        expect(html.getAttribute('data-pdf-page')).toBe('true');
        expect(html.hasAttribute('watchUrl')).toBe(false);
        const state = document.getElementById('diplodoc-app-state')?.textContent;
        expect(JSON.parse(state ?? '{}')['cli.document']).toMatchObject({
            watchUrl,
            pdfPage: true,
            pageConstructor: true,
        });
    });

    it('renders the standard search document without an article source', async () => {
        const input = page('ru');
        const search = {
            link: 'search/index.html',
            worker: 'search-worker.js',
            api: 'search/api.js',
        };
        const document = parse(
            await renderStaticPage({
                document: {...input.document, searchPage: true, search},
            }),
        );

        expect(document.title).toBe('Поиск');
        expect(document.querySelector('[data-article-content]')).toBeNull();
        const state = document.getElementById('diplodoc-app-state')?.textContent;
        expect(JSON.parse(state ?? '{}')['cli.document']).toMatchObject({searchPage: true, search});
    });

    it('renders article metadata in the head of the static document', async () => {
        const pageData = page('en');
        const metadata = {
            title: 'Prepared article',
            robots: 'noindex',
            canonical: 'https://docs.example.com/article.html',
        };
        const html = await renderStaticPage({
            ...pageData,
            document: {
                ...pageData.document,
                extraMeta: [{property: 'article:modified_time', content: '2026-11-12'}],
                extraLinks: [{rel: 'describedby', href: 'https://docs.example.com/llms.txt'}],
            },
            data: {...pageData.data, article: {...pageData.data.article, metadata}},
        });

        const head = html.slice(html.indexOf('<head'), html.indexOf('</head>'));
        expect(head).toContain('<title>Prepared article</title>');
        expect(head).toContain('<meta name="robots" content="noindex"');
        expect(head).toContain(
            '<link rel="canonical" href="https://docs.example.com/article.html"',
        );
        expect(head).toContain('<meta property="article:modified_time" content="2026-11-12"');
        expect(head).toContain('<link rel="describedby" href="https://docs.example.com/llms.txt"');
    });
});
