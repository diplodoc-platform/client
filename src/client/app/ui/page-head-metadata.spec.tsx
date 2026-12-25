import {type Root, hydrateRoot} from 'react-dom/client';

import {act, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {
    type ApplicationBootstrap,
    bootstrapApplication,
    provideApplicationDocument,
} from '@/client/app/lib/application';
import {createBrowserRuntime} from '@/client/app/lib/browser-runtime';
import {createPageRouting} from '@/client/app/lib/page-routing';
import {usePage} from '@/client/entities/page';
import type {ArticlePageData} from '@/client/pages/article';
import {PageLink} from '@/client/shared/libs/router';
import {createServerRuntime} from '@/server/create-server-runtime';
import {renderToStreamApplication} from '@/server/render';

const routing = createPageRouting<string, ArticlePageData>({
    id: 'metadata',
    path: '/docs/*',
    resolveRequest: ({url}) => url.pathname,
});
const source = routing.provideDataSource({
    async load(path) {
        if (path === '/docs/missing') {
            return {kind: 'error', status: 404, message: 'Page not found'};
        }

        const first = path === '/docs/first';
        return {
            kind: 'page',
            data: {
                article: {
                    id: path,
                    title: path,
                    html: '',
                    headings: [],
                    metadata: {
                        title: path,
                        ...(first && {
                            robots: 'noindex, nofollow',
                            updatedAt: '2024-01-02T03:04:05.000Z',
                            namedMeta: {
                                'docs-section': 'A & "B" <em>docs</em>',
                                Robots: 'index',
                                viewport: 'width=1',
                            },
                            canonical: 'https://docs.test/docs/first',
                            alternates: [
                                {href: 'https://docs.test/docs/first.md', type: 'text/markdown'},
                            ],
                        }),
                    },
                },
                navigation: {items: []},
            },
        };
    },
});
const customDocument = provideApplicationDocument(({Html, Body, HeadMetadata, children}) => (
    <Html>
        <head>
            <meta charSet="utf-8" />
            <base href="/docs/" />
            <meta name="host" content="retained" />
            <HeadMetadata />
        </head>
        <Body>{children}</Body>
    </Html>
));
const manifest = {bodyScripts: [], headScripts: [], preload: [], scripts: [], styles: []};

function Page() {
    const {article} = usePage(routing);

    return (
        <main>
            <h1>{article.title}</h1>
            <PageLink to="/docs/second">Second</PageLink>
            <PageLink to="/docs/missing">Missing</PageLink>
        </main>
    );
}

const bootstrap: ApplicationBootstrap = (context) =>
    bootstrapApplication(Page, {providers: [customDocument]}, context);

const bootstrapDefault: ApplicationBootstrap = (context) => bootstrapApplication(Page, {}, context);

async function renderServer(path: string, appBootstrap: ApplicationBootstrap = bootstrap) {
    const response = await renderToStreamApplication(appBootstrap, {
        runtime: createServerRuntime({
            manifest,
            request: new Request(new URL(path, window.location.origin)),
        }),
        createErrorResponse(error) {
            throw error;
        },
        providers: [source],
    });

    return new DOMParser().parseFromString(await response.text(), 'text/html');
}

function expectPublicationMeta(head: HTMLHeadElement, present: boolean) {
    for (const [selector, value] of [
        ['meta[http-equiv="last-modified"]', '2024-01-02T03:04:05.000Z'],
        ['meta[property="article:modified_time"]', '2024-01-02T03:04:05.000Z'],
        ['meta[name="docs-section"]', 'A & "B" <em>docs</em>'],
    ] as const) {
        const elements = head.querySelectorAll(selector);
        expect(elements).toHaveLength(present ? 1 : 0);
        if (present) expect(elements[0]?.getAttribute('content')).toBe(value);
    }
    expect(head.querySelector('em')).toBeNull();
    expect(head.querySelector('meta[content="index"], meta[content="width=1"]')).toBeNull();
}

describe('Page head metadata', () => {
    it('isolates head data between interleaved request renders, including error pages', async () => {
        const [first, second, missing] = await Promise.all([
            renderServer('/docs/first', bootstrapDefault),
            renderServer('/docs/second'),
            renderServer('/docs/missing'),
        ]);

        expectPublicationMeta(first.head, true);
        expectPublicationMeta(second.head, false);
        expectPublicationMeta(missing.head, false);
        expect(first.title).toBe('/docs/first');
        expect(first.head.querySelector('meta[name=robots]')?.getAttribute('content')).toBe(
            'noindex, nofollow',
        );
        expect(first.head.querySelector('link[rel=canonical]')?.getAttribute('href')).toBe(
            'https://docs.test/docs/first',
        );
        expect(first.head.querySelector('link[rel=alternate]')?.getAttribute('type')).toBe(
            'text/markdown',
        );
        expect(
            first.body.querySelector('title, meta[name=robots], link[rel=canonical]'),
        ).toBeNull();
        expect(second.title).toBe('/docs/second');
        expect(second.head.querySelector('meta[name=robots], link[rel=canonical]')).toBeNull();
        expect(missing.title).toBe('404 · Page not found');
        expect(missing.head.querySelector('meta[name=robots], link[rel=canonical]')).toBeNull();
    });

    it('uses the host metadata selector for a custom page model', async () => {
        const custom = createPageRouting<string, {heading: string}>({
            id: 'custom-metadata',
            path: '/docs/*',
            resolveRequest: ({url}) => url.pathname,
            selectMetadata: ({heading}) => ({title: `${heading} · Docs`, robots: 'noindex'}),
        });
        const customSource = custom.provideDataSource({
            async load() {
                return {kind: 'page', data: {heading: 'Custom page'}};
            },
        });
        function CustomPage() {
            return <h1>{usePage(custom).heading}</h1>;
        }
        const response = await renderToStreamApplication(
            (context) => bootstrapApplication(CustomPage, {}, context),
            {
                runtime: createServerRuntime({
                    manifest,
                    request: new Request(new URL('/docs/custom', window.location.origin)),
                }),
                createErrorResponse(error) {
                    throw error;
                },
                providers: [customSource],
            },
        );
        const result = new DOMParser().parseFromString(await response.text(), 'text/html');

        expect(result.title).toBe('Custom page · Docs');
        expect(result.head.querySelector('meta[name=robots]')?.getAttribute('content')).toBe(
            'noindex',
        );
        expect(result.body.querySelector('h1')?.textContent).toBe('Custom page');
    });

    it('hydrates one head, replaces stale entries on navigation, and restores them on Back', async () => {
        const first = await renderServer('/docs/first');
        expectPublicationMeta(first.head, true);
        window.history.replaceState(null, '', '/docs/first');
        document.documentElement.innerHTML = first.documentElement.innerHTML;
        for (const {name, value} of Array.from(first.documentElement.attributes)) {
            document.documentElement.setAttribute(name, value);
        }
        const script = Array.from(document.scripts).find((candidate) =>
            candidate.textContent?.startsWith('window.__staticRouterHydrationData'),
        );
        const encoded = script?.textContent?.match(/JSON\.parse\((.*)\);/)?.[1];
        if (!encoded) throw new Error('Missing Router hydration data');
        window.__staticRouterHydrationData = JSON.parse(JSON.parse(encoded));

        const runtime = createBrowserRuntime();
        const recoverable = vi.fn();
        let root: Root | undefined;
        try {
            const app = await bootstrap({runtime, providers: [source]});
            await act(async () => {
                root = hydrateRoot(document, app.element, {onRecoverableError: recoverable});
            });
            expect(recoverable).not.toHaveBeenCalled();
            expectPublicationMeta(document.head, true);
            expect(document.head.querySelectorAll('title')).toHaveLength(1);
            expect(document.head.querySelectorAll('meta[name=robots]')).toHaveLength(1);

            const second = document.querySelector<HTMLAnchorElement>('main a[href="/docs/second"]');
            if (!second) throw new Error('Missing Second page link');
            await act(async () => second.click());
            await waitFor(() => expect(document.title).toBe('/docs/second'));
            expectPublicationMeta(document.head, false);
            expect(
                document.head.querySelector('meta[name=robots], link[rel=canonical]'),
            ).toBeNull();

            window.history.back();
            await waitFor(() => expect(document.title).toBe('/docs/first'));
            expectPublicationMeta(document.head, true);
            expect(document.head.querySelectorAll('title')).toHaveLength(1);
            expect(document.head.querySelector('meta[name=robots]')).toHaveAttribute(
                'content',
                'noindex, nofollow',
            );
            expect(document.head.querySelector('meta[name=host]')).toHaveAttribute(
                'content',
                'retained',
            );
            expect(document.head.querySelector('base')).toHaveAttribute('href', '/docs/');

            const missing = document.querySelector<HTMLAnchorElement>(
                'main a[href="/docs/missing"]',
            );
            if (!missing) throw new Error('Missing error page link');
            await act(async () => missing.click());
            await waitFor(() => expect(document.title).toBe('404 · Page not found'));
            expectPublicationMeta(document.head, false);
            expect(
                document.head.querySelector('meta[name=robots], link[rel=canonical]'),
            ).toBeNull();
            expect(recoverable).not.toHaveBeenCalled();
        } finally {
            if (root) await act(async () => root?.unmount());
            delete window.__staticRouterHydrationData;
            runtime.dispose();
        }
    });
});
