import {act, fireEvent, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {bootstrapApplication} from '@/client/app/lib/application';
import {createBrowserRuntime} from '@/client/app/lib/browser-runtime';
import {createPageRouting} from '@/client/app/lib/page-routing';

import {createDocumentRoot} from '../../../../test/create-document-root';
import type {ArticlePageData} from '../model/types';
import {ArticleRoute} from './article-route';

vi.mock('@/client/shared/libs/tabs', () => {
    const tabs = {
        configure() {},
        getTabsFromLocalStorage: () => ({}),
        getTabsFromSearchQuery: () => ({}),
        onPageChanged() {},
        restoreTabs() {},
        selectTabById() {},
    };

    return {loadTabsRuntime: async () => {}, useDiplodocTabs: () => tabs};
});

const routing = createPageRouting<{path: string}, ArticlePageData>({
    id: 'test.article-links',
    resolveRequest: ({url}) => ({path: url.pathname}),
});

function getLink(id: string): HTMLElement {
    const link = document.getElementById(id);
    if (!link) throw new Error(`Missing fixture link: ${id}`);

    return link;
}

describe('ArticleRoute host link policy', () => {
    it('uses the actual DOM anchor URL for same-document MiniToc links under a publication base', async () => {
        document.documentElement.innerHTML = '<head></head><body></body>';
        window.history.replaceState(null, '', '/docs/ru/navigation/child.html');
        const requested: string[] = [];
        const runtime = createBrowserRuntime();
        const initialized = await bootstrapApplication(
            () => (
                <ArticleRoute
                    routing={routing}
                    shouldHandleLink={(url) => url.pathname === window.location.pathname}
                />
            ),
            {},
            {
                runtime,
                providers: [
                    routing.provideDataSource({
                        async load({path}) {
                            requested.push(path);
                            return {
                                kind: 'page',
                                data: {
                                    article: {
                                        id: path,
                                        title: 'Article',
                                        html: '<h1>Article</h1>',
                                        headings: [
                                            {
                                                id: 'target',
                                                text: 'Target',
                                                level: 2,
                                                href: 'ru/navigation/child.html#target',
                                            },
                                        ],
                                        metadata: {title: 'Article'},
                                    },
                                    navigation: {items: []},
                                },
                            };
                        },
                    }),
                ],
            },
        );
        const root = createDocumentRoot();
        const prevented: boolean[] = [];
        const observe = (event: MouseEvent) => {
            prevented.push(event.defaultPrevented);
            event.preventDefault();
        };
        document.addEventListener('click', observe);
        const base = document.createElement('base');
        base.href = '/docs/';

        try {
            await act(async () => root.render(initialized.element));
            document.head.prepend(base);
            await waitFor(() =>
                expect(
                    document.querySelector('nav[aria-label="Article navigation"] a'),
                ).not.toBeNull(),
            );
            const link = document.querySelector<HTMLAnchorElement>(
                'nav[aria-label="Article navigation"] a',
            );
            expect(link).not.toBeNull();
            if (!link) throw new Error('Missing MiniToc fixture link');
            expect(link.href).toBe(
                new URL('/docs/ru/navigation/child.html#target', window.location.origin).href,
            );

            await act(async () => fireEvent.click(link));
            expect(window.location.pathname).toBe('/docs/ru/navigation/child.html');
            expect(window.location.hash).toBe('#target');
            await act(async () => fireEvent.click(link));
            expect(prevented).toEqual([true, true]);
            expect(requested).toEqual(['/docs/ru/navigation/child.html']);
        } finally {
            document.removeEventListener('click', observe);
            base.remove();
            await act(async () => root.unmount());
            runtime.dispose();
        }
    });

    it('routes documentation links and leaves same-origin service/assets and native gestures to the browser', async () => {
        document.documentElement.innerHTML = '<head></head><body></body>';
        window.history.replaceState(null, '', '/docs/start?form-answer=yes');
        const requested: string[] = [];
        const updateNavigationQuery = vi.fn((target: URLSearchParams, current: URLSearchParams) => {
            target.set('form-answer', current.get('form-answer') ?? '');
        });
        const runtime = createBrowserRuntime();
        const initialized = await bootstrapApplication(
            () => (
                <ArticleRoute
                    routing={routing}
                    shouldHandleLink={(url) => url.pathname.startsWith('/docs/')}
                    updateNavigationQuery={updateNavigationQuery}
                />
            ),
            {},
            {
                runtime,
                providers: [
                    routing.provideDataSource({
                        async load({path}) {
                            requested.push(path);

                            return {
                                kind: 'page',
                                data: {
                                    article: {
                                        id: path,
                                        title: path,
                                        html: `<h1>${path}</h1>
                                        <a id="service" href="/api/page?path=index">Data</a>
                                        <a id="asset" href="/assets/manual">Asset</a>
                                        <a id="external" href="https://elsewhere.test/docs/next">External</a>
                                        <a id="download" download href="/docs/download">Download</a>
                                        <a id="blank" target="_blank" href="/docs/blank">New tab</a>
                                        <a id="modified" href="/docs/modified">Modified</a>
                                        <a id="next" href="/docs/next">Next</a>`,
                                        headings: [],
                                        metadata: {title: path},
                                    },
                                    navigation: {items: []},
                                },
                            };
                        },
                    }),
                ],
            },
        );
        const root = createDocumentRoot();
        const prevented: boolean[] = [];
        const observeNative = (event: MouseEvent) => {
            prevented.push(event.defaultPrevented);
            // JSDOM does not implement browser navigation; preserve the state before suppressing it.
            event.preventDefault();
        };
        document.addEventListener('click', observeNative);

        try {
            await act(async () => root.render(initialized.element));
            await waitFor(() => expect(document.getElementById('next')).not.toBeNull());

            for (const id of ['service', 'asset', 'external', 'download', 'blank']) {
                fireEvent.click(getLink(id));
            }
            fireEvent.click(getLink('modified'), {ctrlKey: true});

            expect(prevented).toEqual([false, false, false, false, false, false]);
            expect(requested).toEqual(['/docs/start']);
            expect(updateNavigationQuery).not.toHaveBeenCalled();

            await act(async () => fireEvent.click(getLink('next')));
            await waitFor(() => expect(requested).toEqual(['/docs/start', '/docs/next']));
            expect(prevented.at(-1)).toBe(true);
            expect(updateNavigationQuery).toHaveBeenCalledTimes(1);
            expect(window.location.pathname).toBe('/docs/next');
            expect(window.location.search).toBe('?form-answer=yes');
            expect(document.querySelector('article h1')).toHaveTextContent('/docs/next');
        } finally {
            document.removeEventListener('click', observeNative);
            await act(async () => root.unmount());
            runtime.dispose();
        }
    });
});
