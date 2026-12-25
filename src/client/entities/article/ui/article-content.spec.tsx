import {type Root, hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';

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

    return {activate: () => activate(), load: vi.fn(() => loaded), tabs};
});
const renderLatex = vi.hoisted(() => vi.fn<(nodes: HTMLElement[], signal: AbortSignal) => void>());

vi.mock('../lib/render-latex', () => ({renderLatex}));
vi.mock('@/client/shared/libs/tabs', () => ({
    loadTabsRuntime: runtime.load,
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

    it('keeps the mobile action on the current heading without replacing the body', () => {
        const first = {articleId: 'guide', headingHtml: 'Guide', html: '<p>Text</p>'};
        const action = <button type="button">Share</button>;
        const view = render(<ArticleContent {...first} />);
        const body = view.container.querySelector('p');

        view.rerender(<ArticleContent {...first} headingAction={action} />);
        expect(view.container.querySelector('h1 button')?.textContent).toBe('Share');
        expect(view.container.querySelector('p')).toBe(body);

        view.rerender(<ArticleContent {...first} headingHtml="Next" headingAction={action} />);
        expect(view.container.querySelector('h1')?.textContent).toBe('NextShare');
        view.rerender(<ArticleContent {...first} />);
        expect(view.container.querySelector('button')).toBeNull();
    });

    it('formats the modification date from an ISO timestamp and ignores malformed data', () => {
        const base = {articleId: 'updated', headingHtml: 'Title', html: '<p>Body</p>'};
        const view = render(<ArticleContent {...base} updatedAt="2024-01-01T22:00:00Z" />);
        const time = view.container.querySelector('h1 + time');
        expect(time?.getAttribute('datetime')).toBe('2024-01-01T22:00:00.000Z');
        expect(time?.textContent).toMatch(/January 2, 2024|2 января 2024/u);

        view.rerender(<ArticleContent {...base} updatedAt="<b>Invalid</b>" />);
        expect(view.container.querySelector('time, b')).toBeNull();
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

    it.each([false, true])('preserves SSR nodes in cuts (byline %s)', async (byline) => {
        const html = [
            '<details class="yfm-cut"><summary class="yfm-cut-title">Examples</summary>',
            '<div class="yfm-cut-content"><table><tr><td>Example</td></tr></table></div>',
            '</details>',
            '<details class="yfm-cut"><summary class="yfm-cut-title">Support</summary>',
            '<div class="yfm-cut-content"><iframe title="Form"></iframe></div></details>',
        ].join('');
        const element = (
            <article>
                <ArticleContent
                    articleId="guide"
                    headingHtml="Guide"
                    articleByline={byline ? <time>Today</time> : undefined}
                    html={html}
                />
                <footer>Feedback</footer>
            </article>
        );
        const container = document.createElement('div');
        container.innerHTML = renderToString(element);
        document.body.append(container);

        const cell = container.querySelector('details table tbody td');
        const frame = container.querySelector('details iframe');
        const footer = container.querySelector('[data-article-content] + footer');
        const onRecoverableError = vi.fn();
        const warnings = vi.spyOn(console, 'error');
        let root: Root | undefined;

        try {
            expect(cell).toHaveTextContent('Example');
            expect(frame).toHaveAttribute('title', 'Form');
            expect(footer).toHaveTextContent('Feedback');

            await act(async () => {
                root = hydrateRoot(container, element, {onRecoverableError});
                runtime.activate();
            });

            expect(onRecoverableError).not.toHaveBeenCalled();
            expect(warnings).not.toHaveBeenCalled();
            expect(container.querySelector('[data-article-ready="true"] td')).toBe(cell);
            expect(container.querySelector('iframe')).toBe(frame);
            expect(container.querySelector('footer')).toBe(footer);
        } finally {
            warnings.mockRestore();
            await act(async () => root?.unmount());
            container.remove();
        }
    });

    it('keeps the article after a failed tabs import and activates the next page', async () => {
        const error = new Error('Tabs chunk unavailable');
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        runtime.load.mockRejectedValueOnce(error);

        try {
            const view = render(<ArticleContent articleId="first" html="<p>First</p>" />);
            const body = view.container.querySelector('p');
            await waitFor(() =>
                expect(warn).toHaveBeenCalledWith('Article tabs could not initialize', error),
            );
            expect(view.container.querySelector('p')).toBe(body);
            expect(view.container.querySelector('[data-article-ready]')).toBeNull();

            view.rerender(<ArticleContent articleId="next" html="<p>Next</p>" />);
            await act(async () => runtime.activate());
            await waitFor(() =>
                expect(view.container.querySelector('[data-article-ready]')).toHaveTextContent(
                    'Next',
                ),
            );
        } finally {
            warn.mockRestore();
        }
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

        const body = view.container.querySelector('[data-article-content]');
        expect(body).toHaveAttribute('data-article-gallery-pending');

        await act(async () => resolveGallery());
        await expect(view.findByTestId('gallery')).resolves.toBeInTheDocument();
        expect(body).not.toHaveAttribute('data-article-gallery-pending');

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
