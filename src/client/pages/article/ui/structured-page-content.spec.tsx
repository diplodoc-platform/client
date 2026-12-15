import {act} from 'react';
import {hydrateRoot} from 'react-dom/client';

import {fireEvent, render} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {renderToStream} from '../../../../server/vendors/ssr/render-to-stream';

import type {StructuredPage} from '../model/structured-page';
import {ArticlePage} from './article-page';
import {StructuredPageContent} from './structured-page-content';

// Exercise the shared SSR and navigation boundary independently of the optional UI libraries.
vi.mock('./leading-content', () => ({
    default: () => (
        <h1>
            <a href="/docs/start?lang=en#intro">
                <span>Start</span>
            </a>
        </h1>
    ),
}));
vi.mock('./constructor-content', () => ({
    default: () => (
        <main>
            <h2>Section</h2>
            <p>Card content</p>
            <img src="diagram.png" alt="Diagram" />
        </main>
    ),
}));

const article = {
    id: 'en/guide',
    title: 'Guide',
    html: '<p>Markdown body</p>',
    headings: [],
    metadata: {title: 'Guide metadata'},
};

describe('structured article content', () => {
    it('attaches the article gallery to constructor media only when allowed', async () => {
        const Gallery = ({contentSelector}: {contentSelector: string}) => (
            <span data-testid="gallery">{contentSelector}</span>
        );
        const loadGallery = vi.fn(async () => Gallery);
        const page = (galleryEnabled: boolean) => (
            <ArticlePage
                article={{...article, galleryEnabled}}
                navigation={{items: []}}
                structuredPage={{kind: 'constructor', data: {blocks: [{type: 'header-block'}]}}}
                structuredPageContent={StructuredPageContent}
                loadGallery={loadGallery}
            />
        );

        const view = render(page(false));
        await view.findByAltText('Diagram');
        expect(loadGallery).not.toHaveBeenCalled();

        view.rerender(page(true));
        expect(await view.findByTestId('gallery')).toHaveTextContent('[data-article-content]');
        expect(loadGallery).toHaveBeenCalledOnce();

        view.rerender(page(false));
        expect(view.queryByTestId('gallery')).not.toBeInTheDocument();
    });

    it.each([
        {page: {kind: 'leading', data: {title: 'Start', links: []}}, text: 'Start'},
        {
            page: {kind: 'constructor', data: {blocks: [{type: 'content-layout-block'}]}},
            text: 'Card content',
        },
        {
            page: {
                kind: 'constructor',
                data: {blocks: [{type: 'content-layout-block'}]},
                fullScreen: true,
            },
            text: 'Card content',
        },
    ] satisfies {page: StructuredPage; text: string}[])(
        'streams the full $page.kind body before hydration and delegates native links',
        async ({page, text}) => {
            const onNavigate = vi.fn((_href, event) => event.preventDefault());
            function articleWith(Content: typeof StructuredPageContent) {
                return (
                    <ArticlePage
                        article={article}
                        navigation={{
                            activeItemId: 'current',
                            items: [
                                {id: 'current', text: 'Guide', href: '/docs/guide'},
                                {id: 'next', text: 'Next', href: '/docs/next'},
                            ],
                        }}
                        structuredPage={page}
                        structuredPageContent={Content}
                        onNavigate={onNavigate}
                    />
                );
            }

            // Simulate separate server and browser bundles. A shared, already resolved
            // lazy component cannot reproduce hydration with a cold browser chunk.
            const stream = await renderToStream(articleWith(StructuredPageContent));
            const html = await new Response(stream).text();
            const container = document.createElement('div');
            container.innerHTML = html;
            document.body.append(container);
            const content = container.querySelector('[data-article-content]');
            const serverBody = content?.firstElementChild;
            const main = container.querySelector('main');
            expect(container.querySelectorAll('main')).toHaveLength(1);
            expect(main?.closest('article')).toBeNull();
            const next = container.querySelector('a[href="/docs/next"]');
            if (page.kind === 'constructor' && page.fullScreen) {
                expect(next).toBeNull();
                expect(container.querySelector('article, nav, aside, details')).toBeNull();
                expect(content?.parentElement).toBe(container);
            } else {
                expect(next).toHaveTextContent('Next');
                const wrapper = container.querySelector('#article-content');
                expect(wrapper).toHaveAttribute('tabindex', '-1');
                expect(content?.parentElement).toHaveAttribute('aria-label', 'Guide');
                if (page.kind === 'constructor') {
                    expect(content?.parentElement).toHaveAttribute('role', 'group');
                    expect(content).toContainElement(main);
                } else {
                    expect(content?.parentElement?.tagName).toBe('ARTICLE');
                    expect(main).toBe(wrapper);
                }
            }
            expect(serverBody).toHaveTextContent(text);
            expect(content).toHaveAttribute('data-article-id', article.id);
            expect(content).toHaveTextContent(text);
            expect(content).not.toHaveAttribute('data-article-ready');
            expect(content).not.toHaveTextContent('Markdown body');
            expect(container.querySelector('title')).toBeNull();

            vi.resetModules();
            const browser = await import('./structured-page-content');
            await browser.preloadStructuredPage();

            const element = articleWith(browser.StructuredPageContent);
            const onRecoverableError = vi.fn();
            const root = hydrateRoot(container, element, {onRecoverableError});
            try {
                await act(async () => {});
                expect(container.querySelector('[data-article-content]')).toBe(content);
                expect(content?.firstElementChild).toBe(serverBody);
                expect(container.querySelectorAll('main')).toHaveLength(1);
                expect(container.querySelector('main')).toBe(main);
                expect(container.querySelector('a[href="/docs/next"]')).toBe(next);
                expect(content).toHaveAttribute('data-article-ready', 'true');
                expect(onRecoverableError).not.toHaveBeenCalled();

                if (page.kind === 'leading') {
                    const target = content?.querySelector('a > span');
                    expect(target).toBeInstanceOf(Element);
                    if (!target) throw new Error('Missing Leading link');
                    fireEvent.click(target);
                    expect(onNavigate).toHaveBeenCalledWith(
                        expect.stringContaining('/docs/start?lang=en#intro'),
                        expect.anything(),
                        target.parentElement,
                    );
                }
            } finally {
                await act(() => root.unmount());
                container.remove();
            }
        },
    );
});
