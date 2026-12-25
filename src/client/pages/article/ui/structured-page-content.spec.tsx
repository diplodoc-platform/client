import {act} from 'react';
import {hydrateRoot} from 'react-dom/client';

import {fireEvent, render, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import type {renderLatex} from '@/client/entities/article/lib/render-latex';
import type {renderMermaid} from '@/client/entities/article/lib/render-mermaid';
import {ApplicationDocumentProvider} from '@/client/shared/libs/application-document';
import {ThemeProvider} from '@/client/shared/uikit';

import {renderToStream} from '../../../../server/vendors/ssr/render-to-stream';

import type {StructuredPage} from '../model/structured-page';
import {ArticlePage} from './article-page';
import {StructuredPageContent} from './structured-page-content';

const latex = vi.fn<typeof renderLatex>();
const mermaid = vi.fn<typeof renderMermaid>();
const loadLatex = vi.fn(() => ({renderLatex: latex}));
const loadMermaid = vi.fn(() => ({renderMermaid: mermaid}));
vi.mock('@/client/entities/article/lib/render-latex', () => loadLatex());
vi.mock('@/client/entities/article/lib/render-mermaid', () => loadMermaid());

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
    default: ({data}: {data: Extract<StructuredPage, {kind: 'constructor'}>['data']}) => (
        <main>
            <h2>Section</h2>
            <p>Card content</p>
            <img src="diagram.png" alt="Diagram" />
            {data.blocks.some(({type}) => type === 'card-layout-block') && (
                <section>
                    <div className="mermaid" data-content="graph LR">
                        Diagram
                    </div>
                    <div className="pc-basic-card">
                        <span className="yfm-latex" data-content="x">
                            x
                        </span>
                    </div>
                </section>
            )}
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
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const cards: StructuredPage = {
        kind: 'constructor',
        data: {blocks: [{type: 'card-layout-block'}]},
    };
    const plain: StructuredPage = {
        kind: 'constructor',
        data: {blocks: [{type: 'header-block'}]},
    };

    it('keeps prepared markup on the server and skips extensions on plain pages', async () => {
        const stream = await renderToStream(
            <StructuredPageContent page={cards} articleId="guide" pathname="/guide" />,
        );
        const html = await new Response(stream).text();
        expect(html).toContain('class="mermaid"');
        expect(html).toContain('class="yfm-latex"');

        const view = render(
            <StructuredPageContent page={plain} articleId="plain" pathname="/plain" />,
        );
        await view.findByText('Section');
        await vi.dynamicImportSettled();
        expect(loadLatex).not.toHaveBeenCalled();
        expect(loadMermaid).not.toHaveBeenCalled();
    });

    it('activates only local Constructor Markdown and cancels it on navigation and unmount', async () => {
        const content = (id: string, dark = false, page = cards) => (
            <ApplicationDocumentProvider value={{nonce: 'nonce'}}>
                <ThemeProvider theme={dark ? 'dark' : 'light'}>
                    <span className="yfm-latex" />
                    <div className="mermaid" data-content="outside" />
                    <StructuredPageContent page={page} articleId={id} pathname={id} />
                </ThemeProvider>
            </ApplicationDocumentProvider>
        );
        const view = render(content('first'));
        const diagram = await view.findByText('Diagram');
        await waitFor(() => {
            expect(latex).toHaveBeenCalledOnce();
            expect(mermaid).toHaveBeenCalledOnce();
        });
        const latexSignal = latex.mock.calls[0][1];
        const diagramSignal = mermaid.mock.calls[0][3];
        expect(latex).toHaveBeenCalledWith([view.getByText('x')], latexSignal);
        expect(mermaid).toHaveBeenCalledWith([diagram], false, 'nonce', diagramSignal, undefined);

        view.rerender(content('first', true));
        await waitFor(() => expect(mermaid).toHaveBeenCalledTimes(2));
        expect(diagramSignal.aborted).toBe(true);
        expect(mermaid.mock.calls[1][1]).toBe(true);
        expect(latexSignal.aborted).toBe(false);
        expect(latex).toHaveBeenCalledOnce();

        view.rerender(content('skipped', true));
        expect(latexSignal.aborted).toBe(true);
        expect(mermaid.mock.calls[1][3].aborted).toBe(true);
        view.rerender(content('plain', true, plain));
        await vi.dynamicImportSettled();
        expect(latex).toHaveBeenCalledOnce();
        expect(mermaid).toHaveBeenCalledTimes(2);

        view.rerender(content('next', true));
        await waitFor(() => {
            expect(latex).toHaveBeenCalledTimes(2);
            expect(mermaid).toHaveBeenCalledTimes(3);
        });
        view.unmount();
        expect(latex.mock.calls[1][1].aborted).toBe(true);
        expect(mermaid.mock.calls[2][3].aborted).toBe(true);
    });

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
                        beforeArticle={<div data-notice="">Publication notice</div>}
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
                expect(content?.previousElementSibling).toHaveTextContent('Publication notice');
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
                expect(container.querySelectorAll('[data-notice]')).toHaveLength(1);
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
