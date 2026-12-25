import {act, waitFor} from '@testing-library/react';
import {hydrateRoot} from 'react-dom/client';
import {describe, expect, it, vi} from 'vitest';

import {createBrowserRuntime} from '../client';
import {bootstrap, staticRouting} from './application';
import {browserArticleCache} from './static-content';

import {prepareStaticArticle} from './article';
import {createStaticRenderer, renderStaticPage} from './server';
import type {StaticArticleSource, StaticPublication} from './types';

const source: StaticArticleSource = {
    path: 'en/guide.html',
    title: 'Guide',
    html: '<p>Content</p>',
    metadata: {title: 'Guide | Documentation'},
};
it('passes the public summary to the outline as plain text', () => {
    expect(
        prepareStaticArticle({...source, summary: '  About the project  '}).article.summary,
    ).toBe('About the project');
    expect(prepareStaticArticle({...source, summary: ' '}).article.summary).toBeUndefined();
});

const documentOptions = {
    lang: 'en',
    direction: 'ltr',
    baseHref: '../',
    manifest: {styles: [], headScripts: [], bodyScripts: [], preload: []},
    extraMeta: [
        {httpEquiv: 'last-modified', content: '2024-01-01'},
        {property: 'article:modified_time', content: '2024-01-01T22:00:00Z'},
    ],
} satisfies StaticPublication['document'];
const current = {id: 'page', name: 'Current', href: source.path + '?v=1'};
const toc = [
    {id: 'parent', name: '<b>Docs &amp; API</b>', href: 'en/', items: [current]},
    {id: 'hidden', name: 'Private', hidden: true, items: [current]},
    {id: 'anchor', name: 'Section', href: source.path + '#detail'},
];

function parse(html: string) {
    return new DOMParser().parseFromString(html, 'text/html');
}

describe('static article details', () => {
    it('uses the public CLI date tags, keeps the head and renders one localised date', async () => {
        const doc = parse(await renderStaticPage({source, document: documentOptions}));
        expect(doc.querySelectorAll('article time')).toHaveLength(1);
        expect(doc.querySelector('h1 + time')?.textContent).toBe('Updated January 2, 2024');
        expect(doc.querySelectorAll('meta[property="article:modified_time"]')).toHaveLength(1);
        expect(doc.querySelectorAll('meta[http-equiv="last-modified"]')).toHaveLength(1);
        expect(prepareStaticArticle(source, [documentOptions.extraMeta[0]]).article.updatedAt).toBe(
            '2024-01-01',
        );
        for (const content of ['2024-02-31', '2024-02-01T12:00', 'invalid']) {
            expect(
                prepareStaticArticle(source, [{property: 'article:modified_time', content}]).article
                    .updatedAt,
            ).toBeUndefined();
        }
    });

    it.each([
        ['en/first article.html', 'en/first%20article.html'],
        ['en/folder/', 'en/folder/'],
        ['en/page', 'en/page'],
        ['en/', 'en/'],
        ['', ''],
    ])('qualifies the no-script skip link under the shared base for %s', async (path, href) => {
        const html = await renderStaticPage({source: {...source, path}, document: documentOptions});
        const link = parse(html).querySelector('a[href$="#article-content"]');
        expect(link?.getAttribute('href')).toBe(href + '#article-content');
    });

    it('does not insert extra breadcrumbs into v5 publications with a nested TOC', async () => {
        const html = await renderStaticPage({source: {...source, toc}, document: documentOptions});
        expect(parse(html).querySelector('nav[aria-label="Breadcrumbs"]')).toBeNull();
    });

    it('keeps the publisher breadcrumbs and the TOC title separate from the badge', async () => {
        const html = await renderStaticPage({
            source: {
                ...source,
                breadcrumbs: [{name: 'Docs &amp; API', url: 'en/'}, {name: 'Current'}],
                toc,
                tocTitle: '<em>Product &amp; API</em>',
            },
            document: {...documentOptions, features: {tocLabel: {title: 'Beta'}}},
        });
        const doc = parse(html);
        const crumbs = doc.querySelector('nav[aria-label="Breadcrumbs"]');
        expect(crumbs?.querySelector('a')?.getAttribute('href')).toBe('en/');
        expect(crumbs?.querySelector('a')?.textContent).toBe('Docs & API');
        expect(crumbs?.querySelector('[aria-current="page"]')?.textContent).toBe('Current');
        expect(doc.querySelector('nav.dc-toc')?.getAttribute('aria-label')).toBe('Product & API');
        expect(doc.body.textContent).toContain('Beta');
        expect(html).not.toContain('Private');
    });

    it('preserves the publisher breadcrumbs in the shared TOC preview', async () => {
        const renderer = createStaticRenderer(
            {
                entry: 'app.js',
                async: [],
                css: [],
                styles: {article: [], constructor: [], leading: []},
            },
            '_bundle',
            {writeAsset: async () => {}},
        );
        const siblings = Array.from({length: 150}, (_, i) => ({
            id: String(i),
            name: 'Other ' + i,
            href: i + '.html',
        }));
        const html = await renderer.render({
            source: {
                ...source,
                breadcrumbs: [{name: 'Docs &amp; API', url: 'en/'}, {name: 'Current'}],
                toc: [...toc, ...siblings],
            },
            document: {lang: 'en', direction: 'ltr', baseHref: '../'},
        });
        expect(parse(html).querySelector('nav[aria-label="Breadcrumbs"] a')?.textContent).toBe(
            'Docs & API',
        );
        expect(html).not.toContain('Other 100');
    });

    it('keeps credits in the article and puts the public edit action beside settings', async () => {
        const author = {
            name: 'Alice',
            url: '/alice',
            avatar: '/avatar.png',
            email: 'private-email',
        };
        const contributor = {
            login: 'bob',
            name: null,
            url: 'data:text/html,private-url',
            avatar: ' java\nscript:bad()',
            private: 'private-id',
        };
        const editHref = 'https://example.test/edit/guide';
        const html = await renderStaticPage({
            source: {...source, author, contributors: [contributor], editHref},
            document: documentOptions,
        });
        const doc = parse(html);
        expect(doc.querySelector('article')?.textContent).toMatch(
            /Guide.*Alice.*bob.*January 2, 2024.*Content/su,
        );
        expect(doc.querySelector('article a[href="/alice"] img')?.getAttribute('src')).toBe(
            '/avatar.png',
        );
        const tools = doc.querySelector('.dc-reader-tools');
        expect(
            doc.querySelector('.dc-reader-tools summary[aria-label="Reading settings"]'),
        ).not.toBeNull();
        expect(doc.querySelectorAll('summary[aria-label="Reading settings"]')).toHaveLength(1);
        expect(tools?.querySelector('a[aria-label="Edit"]')?.getAttribute('href')).toBe(editHref);
        expect(doc.querySelectorAll('a[target="_blank"]')).toHaveLength(1);
        expect(doc.querySelector('article a[target="_blank"]')).toBeNull();
        expect(doc.querySelectorAll('time')).toHaveLength(1);
        expect(doc.getElementById('diplodoc-app-state')?.textContent).not.toMatch(
            /Alice|bob|avatar\.png/,
        );
        expect(html).not.toMatch(/private-|bad\(\)/);
    });

    it('hydrates the original byline without replaying it from page state', async () => {
        const html = await renderStaticPage({
            source: {...source, toc, author: {name: 'Alice', url: '/alice'}, editHref: '/edit'},
            document: documentOptions,
        });
        document.open();
        document.write(html);
        document.close();
        const author = document.querySelector('article a[href="/alice"]');
        expect(author).not.toBeNull();
        const edit = document.querySelector('.dc-reader-tools a[href="/edit"]');
        expect(edit).not.toBeNull();
        const queryClient = browserArticleCache();
        const runtime = createBrowserRuntime({queryClient});
        const onRecoverableError = vi.fn();
        let root: ReturnType<typeof hydrateRoot> | undefined;
        try {
            const application = await bootstrap({
                runtime,
                providers: [
                    staticRouting.provideDataSource({
                        load() {
                            throw new Error('Unexpected request');
                        },
                    }),
                ],
            });
            await act(async () => {
                root = hydrateRoot(document, application.element, {onRecoverableError});
            });
            await waitFor(() =>
                expect(document.querySelector('[data-article-ready="true"]')).not.toBeNull(),
            );
            expect(document.querySelector('article a[href="/alice"]')).toBe(author);
            expect(document.querySelector('.dc-reader-tools a[href="/edit"]')).toBe(edit);
            expect(document.querySelectorAll('time')).toHaveLength(1);
            expect(onRecoverableError).not.toHaveBeenCalled();
        } finally {
            await act(async () => root?.unmount());
            runtime.dispose();
            queryClient.clear();
        }
    });

    it('drops unsafe URLs and private fields from breadcrumbs, navigation and actions', async () => {
        const url = 'https://user:password@example.test/';
        const parent = {name: 'Parent', url, extra: 'private-info'};
        const html = await renderStaticPage({
            source: {
                ...source,
                toc: [{...toc[0], href: url}],
                breadcrumbs: [parent, {name: 'Here', url: '/self'}],
                editHref: url,
                markdownHref: '\u00a0data:text/plain,bad',
            },
            document: documentOptions,
        });
        const crumbs = parse(html).querySelector('nav[aria-label="Breadcrumbs"]');
        expect(crumbs?.textContent).toContain('Parent');
        expect(crumbs?.querySelector('a')).toBeNull();
        expect(html).not.toMatch(/password|private-info|data:text|\/self/);
    });

    it('hides edit actions for previews and print, and skips hidden TOC data', async () => {
        for (const pdfPage of [true, false]) {
            const html = await renderStaticPage({
                source: {
                    ...source,
                    toc,
                    showToc: pdfPage,
                    tocTitle: 'Hidden title',
                    editHref: '/edit',
                    stage: pdfPage ? undefined : 'preview',
                },
                document: {...documentOptions, pdfPage},
            });
            expect(html).not.toMatch(/Hidden title|Breadcrumbs|\/edit/);
        }
    });
});
