import {act, render, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import type {ArticleGallery} from '../model/gallery';
import {ArticleContent} from './article-content';

const runtime = vi.hoisted(() => {
    let activate = () => {};
    const loaded = new Promise<void>((resolve) => {
        activate = resolve;
    });
    const tabs = {
        configure() {},
        getTabsFromLocalStorage: () => ({}),
        getTabsFromSearchQuery: () => ({}),
        onPageChanged() {},
        restoreTabs() {},
        selectTabById() {},
    };

    return {activate: () => activate(), loaded, tabs};
});
const renderLatex = vi.hoisted(() => vi.fn<(nodes: HTMLElement[], signal: AbortSignal) => void>());

vi.mock('../lib/render-latex', () => ({renderLatex}));
vi.mock('@/client/shared/libs/tabs', () => ({
    loadTabsRuntime: () => runtime.loaded,
    useDiplodocTabs: () => runtime.tabs,
}));

describe('ArticleContent prepared DOM lifecycle', () => {
    it('renders an extracted inline heading exactly once inside the prepared article', () => {
        const {container} = render(
            <ArticleContent
                articleId="guide"
                headingHtml="A &amp; <em>B</em>"
                html="<p>Text</p>"
            />,
        );

        expect(container.querySelectorAll('h1')).toHaveLength(1);
        expect(container.querySelector('h1 > em')?.textContent).toBe('B');
        expect(container.querySelector('h1 + p')?.textContent).toBe('Text');
    });

    it('preserves article nodes and revealed details when activation changes React readiness state', async () => {
        const html =
            '<h1>Article</h1><details><summary>Details</summary><h2 id="target">Target</h2></details>';
        const view = render(<ArticleContent articleId="first" html={html} hash="#target" />);
        const heading = view.container.querySelector('h1');
        const details = view.container.querySelector('details');
        const target = view.container.querySelector('#target');
        if (!heading || !details || !(target instanceof HTMLElement)) {
            throw new Error('Expected prepared article fixture');
        }
        target.scrollIntoView = vi.fn();

        expect(view.container.querySelector('[data-article-content]')).not.toHaveAttribute(
            'data-article-ready',
        );
        await act(async () => runtime.activate());
        await waitFor(() =>
            expect(view.container.querySelector('[data-article-content]')).toHaveAttribute(
                'data-article-ready',
                'true',
            ),
        );

        expect(view.container.querySelector('h1')).toBe(heading);
        expect(view.container.querySelector('details')).toBe(details);
        expect(details).toHaveAttribute('open');
        expect(target.scrollIntoView).toHaveBeenCalledOnce();

        view.rerender(<ArticleContent articleId="first" html={html} hash="" />);
        await waitFor(() =>
            expect(view.container.querySelector('[data-article-content]')).toHaveAttribute(
                'data-article-ready',
                'true',
            ),
        );
        expect(view.container.querySelector('h1')).toBe(heading);
        expect(details).toHaveAttribute('open');
    });

    it('keeps the article and query-selected tabs available when localStorage is denied', async () => {
        const query = {group: {key: 'second', variant: 'regular'}};
        const configure = vi.spyOn(runtime.tabs, 'configure');
        const restore = vi.spyOn(runtime.tabs, 'restoreTabs');
        vi.spyOn(runtime.tabs, 'getTabsFromSearchQuery').mockReturnValueOnce(query);
        vi.spyOn(runtime.tabs, 'getTabsFromLocalStorage').mockImplementationOnce(() => {
            throw new DOMException('Storage access denied', 'SecurityError');
        });

        try {
            const view = render(<ArticleContent articleId="article" html="<h1>Article</h1>" />);
            await act(async () => runtime.activate());
            await waitFor(() =>
                expect(view.container.querySelector('[data-article-content]')).toHaveAttribute(
                    'data-article-ready',
                    'true',
                ),
            );
            expect(configure).toHaveBeenCalledWith({
                saveTabsToLocalStorage: false,
                saveTabsToQueryStateMode: 'page',
            });
            expect(restore).toHaveBeenCalledWith(query);
        } finally {
            vi.restoreAllMocks();
        }
    });

    it('activates LaTeX only for the current article and aborts it on navigation', async () => {
        const initial = '<h1>Article without a formula</h1>';
        const formula = '<span class="yfm-latex" data-content="x">x</span>';
        const view = render(<ArticleContent articleId="first" html={initial} />);
        expect(renderLatex).not.toHaveBeenCalled();

        view.rerender(<ArticleContent articleId="formula" html={formula} />);
        const renderedFormula = view.container.querySelector('.yfm-latex');
        await waitFor(() => expect(renderLatex).toHaveBeenCalledOnce());
        const [nodes, signal] = renderLatex.mock.calls[0];
        expect(nodes).toEqual([renderedFormula]);
        expect(signal.aborted).toBe(false);

        view.rerender(<ArticleContent articleId="third" html={initial} />);
        expect(signal.aborted).toBe(true);
        expect(renderLatex).toHaveBeenCalledOnce();
    });

    it('keeps article readiness independent of gallery loading and unmounts a disabled gallery', async () => {
        const html = '<h1>Article with an image</h1><img src="image.png" alt="Image">';
        let resolveGallery = () => {};
        const gallery = new Promise<ArticleGallery>((resolve) => {
            resolveGallery = () => resolve(() => <div data-testid="gallery" />);
        });
        const loadGallery = vi.fn(() => gallery);
        const view = render(<ArticleContent articleId="gallery-page" html={html} />);

        expect(view.queryByTestId('gallery')).not.toBeInTheDocument();
        view.rerender(
            <ArticleContent articleId="gallery-page" html={html} loadGallery={loadGallery} />,
        );
        expect(loadGallery).toHaveBeenCalledOnce();

        await waitFor(() =>
            expect(view.container.querySelector('[data-article-content]')).toHaveAttribute(
                'data-article-ready',
                'true',
            ),
        );
        expect(view.queryByTestId('gallery')).not.toBeInTheDocument();

        await act(async () => resolveGallery());
        await expect(view.findByTestId('gallery')).resolves.toBeInTheDocument();

        view.rerender(
            <ArticleContent
                articleId="disabled"
                html={html}
                loadGallery={loadGallery}
                galleryEnabled={false}
            />,
        );
        expect(view.queryByTestId('gallery')).not.toBeInTheDocument();
    });
});
