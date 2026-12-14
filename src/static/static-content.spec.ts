import type {StaticPage} from './types';

import {hydrateRoot} from 'react-dom/client';

import {act, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {createBrowserRuntime} from '../client';
import {bootstrap, staticRouting} from './application';

import {renderStaticPage} from './server';
import {browserArticleCache} from './static-content';

function article(staticContent: boolean): StaticPage {
    return {
        staticContent,
        document: {
            baseHref: './',
            lang: 'en',
            direction: 'ltr',
            manifest: {styles: [], preload: [], headScripts: [], bodyScripts: []},
        },
        data: {
            article: {
                id: 'guide/article.html',
                title: 'Prepared article',
                headingHtml: 'Prepared <strong>title</strong>',
                html: '<p>Article body</p>',
                headings: [],
                metadata: {title: 'Prepared article'},
            },
            navigation: {items: []},
        },
    };
}

function readPage(html: string) {
    const page = new DOMParser().parseFromString(html, 'text/html');
    const payload = page.querySelector('script#diplodoc-app-state')?.textContent;
    if (!payload) throw new Error('Missing transferred application state');

    const result = JSON.parse(payload)['application.queries'].queries[0].state.data;
    const restore = browserArticleCache().getDefaultOptions().hydrate?.deserializeData;
    if (!restore) throw new Error('Missing article deserializer');

    return {page, result, restore};
}

describe('Static article content', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('transfers no second copy and restores both heading and body from the same DOM node', async () => {
        const input = article(true);
        const html = await renderStaticPage(input);
        const {page, result, restore} = readPage(html);
        vi.stubGlobal('document', page);

        expect(html.match(/Article body/g)).toHaveLength(1);
        expect(result.data.article).not.toHaveProperty('html');
        expect(result.data.article).not.toHaveProperty('headingHtml');
        expect(input.data?.article.html).toBe('<p>Article body</p>');

        const restored = restore(result);
        expect(restored.data.article.html).toBe(
            '<h1 class="dc-doc-page__title">Prepared <strong>title</strong></h1>\n<p>Article body</p>',
        );
        expect(restored.data.article).not.toHaveProperty('headingHtml');
        expect(restored.data.article.metadata).toEqual(input.data?.article.metadata);
    });

    it('hydrates the server nodes without fetching the article or dropping query parameters', async () => {
        const input = article(true);
        if (!input.data) throw new Error('Missing fixture article');
        const href = window.location.href;
        const html = await renderStaticPage({
            ...input,
            data: {
                ...input.data,
                article: {
                    ...input.data.article,
                    html: '<a href="article.html#end" data-cli-fragment>Read</a><p id="end">End</p>',
                },
            },
        });

        window.history.replaceState(null, '', '/guide/article.html?mode=reader');
        document.open();
        document.write(html);
        document.close();

        const content = document.querySelector('[data-article-content]');
        const link = content?.querySelector('a');
        const queryClient = browserArticleCache();
        const runtime = createBrowserRuntime({queryClient});
        const load = vi.fn(async () => {
            throw new Error('Unexpected page request');
        });
        const onRecoverableError = vi.fn();
        let root: ReturnType<typeof hydrateRoot> | undefined;
        try {
            const application = await bootstrap({
                runtime,
                providers: [staticRouting.provideDataSource({load})],
            });
            await act(async () => {
                root = hydrateRoot(document, application.element, {onRecoverableError});
            });

            await waitFor(() => expect(content).toHaveAttribute('data-article-ready', 'true'));
            expect(document.querySelector('[data-article-content]')).toBe(content);
            expect(content?.querySelector('a')).toBe(link);
            expect(link).toHaveAttribute('href', '/guide/article.html?mode=reader#end');
            expect(content?.querySelectorAll('h1')).toHaveLength(1);
            expect(load).not.toHaveBeenCalled();
            expect(onRecoverableError).not.toHaveBeenCalled();
        } finally {
            await act(async () => root?.unmount());
            runtime.dispose();
            queryClient.clear();
            window.history.replaceState(null, '', href);
        }
    });

    it('does not hydrate a mismatched document', async () => {
        const {result, restore} = readPage(await renderStaticPage(article(true)));
        const other = new DOMParser().parseFromString(
            '<article><div data-article-content data-article-id="other"></div></article>',
            'text/html',
        );
        vi.stubGlobal('document', other);
        expect(() => restore(result)).toThrow('does not match');
    });

    it('retains the original data for ordinary pages and unrelated queries', async () => {
        const input = article(false);
        const {result, restore} = readPage(await renderStaticPage(input));
        expect(result.data).toEqual(input.data);
        expect(restore(result)).toBe(result);
        expect(restore(null)).toBeNull();
    });
});
