import {act} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {renderToReadableStream} from 'react-dom/server';

import {fireEvent} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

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
            const element = (
                <ArticlePage
                    article={article}
                    navigation={{items: []}}
                    structuredPage={page}
                    structuredPageContent={StructuredPageContent}
                    onNavigate={onNavigate}
                />
            );
            const stream = await renderToReadableStream(element);
            const html = await new Response(stream).text();
            const container = document.createElement('div');
            container.innerHTML = html;
            document.body.append(container);
            const content = container.querySelector('[data-article-content]');
            expect(content).toHaveAttribute('data-article-id', article.id);
            expect(content).toHaveTextContent(text);
            expect(content).not.toHaveAttribute('data-article-ready');
            expect(content).not.toHaveTextContent('Markdown body');
            expect(container.querySelectorAll('main')).toHaveLength(1);
            // React hoists the title into document.head when hydrating the fragment.
            expect(container.querySelector('title')?.textContent).toBe('Guide metadata');

            const onRecoverableError = vi.fn();
            const root = hydrateRoot(container, element, {onRecoverableError});
            try {
                await act(async () => {});
                expect(container.querySelector('[data-article-content]')).toBe(content);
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
