import {act} from 'react';
import {hydrateRoot} from 'react-dom/client';

import {fireEvent} from '@testing-library/react';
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
        <section>
            <h2>Section</h2>
            <p>Card content</p>
        </section>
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
    it.each([
        {page: {kind: 'leading', data: {title: 'Start', links: []}}, text: 'Start'},
        {
            page: {kind: 'constructor', data: {blocks: [{type: 'content-layout-block'}]}},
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
            const next = container.querySelector('a[href="/docs/next"]');
            expect(next).toHaveTextContent('Next');
            expect(serverBody).toHaveTextContent(text);
            expect(content).toHaveAttribute('data-article-id', article.id);
            expect(content).toHaveTextContent(text);
            expect(content).not.toHaveAttribute('data-article-ready');
            expect(content).not.toHaveTextContent('Markdown body');
            expect(container.querySelectorAll('main')).toHaveLength(1);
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
