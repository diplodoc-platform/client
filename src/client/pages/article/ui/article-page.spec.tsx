import {fireEvent, render} from '@testing-library/react';
import {renderToString} from 'react-dom/server';

import {describe, expect, it, vi} from 'vitest';

import {ArticleMetadata} from '@/client/entities/article';
import * as components from '@/client/shared/hooks/components-runtime';
import {StandardFeaturesContext} from '@/client/shared/standard-features';
import {UIKitProvider} from '@/client/shared/uikit';
import layout from '@/client/widgets/document-page/ui/document-page.module.css';

import type {ArticlePageData} from '../model/types';
import {ArticlePage, ArticleTocContext} from './article-page';

vi.mock('@/client/shared/hooks/components-runtime', () => ({
    FeedbackView: {Wide: 'wide'},
    Feedback: () => <button>Standard feedback</button>,
}));

const page: ArticlePageData = {
    article: {
        id: 'article-one',
        title: 'First article',
        html: '<h1 id="first">First article</h1><p>Prepared content</p>',
        headings: [{id: 'first', text: 'First article', href: '#first', level: 1}],
        metadata: {
            title: 'First & metadata',
            canonical: 'https://docs.test/first',
            alternates: [
                {
                    href: 'https://docs.test/first.md',
                    type: 'text/markdown',
                    title: 'Markdown version',
                },
            ],
        },
    },
    navigation: {
        items: [{id: 'first', text: 'First article', href: '/first'}],
        activeItemId: 'first',
    },
};

describe('ArticlePage', () => {
    it('leaves the main landmark to a standalone embedded renderer', () => {
        const html = '<main>Standalone content</main>';
        const {container} = render(
            <ArticlePage {...page} article={{...page.article, html, contentOwnsMain: true}} />,
        );

        expect(container.querySelectorAll('main')).toHaveLength(1);
        expect(container.querySelector('main')?.textContent).toBe('Standalone content');
        expect(container.querySelector('article main')).toBeNull();
    });

    it('shows the article title in the mobile bar until a section becomes active', () => {
        const {container, rerender} = render(
            <ArticlePage {...page} article={{...page.article, headings: []}} />,
        );
        const bar = () => container.querySelector(`.${layout.toolbar}`);
        const body = () => container.querySelector('.dc-doc-page__body');
        const withOutline = () => body()?.closest('.dc-doc-page_has-mini-toc');
        expect(withOutline()).toBeNull();
        expect(bar()?.querySelector(`.${layout.pageTitle}`)).toHaveTextContent('First article');
        const headings = [
            {id: 'intro', text: 'Intro', level: 2, href: '#intro'},
            {id: 'end', text: 'End', level: 2, href: '#end'},
        ] as const;
        rerender(<ArticlePage {...page} article={{...page.article, headings}} />);
        expect(bar()?.querySelector(`.${layout.pageTitle}`)).toBeNull();
        expect(bar()?.querySelector(`.${layout.outline}`)).toHaveTextContent('First article');

        rerender(
            <ArticlePage {...page} activeHeadingId="intro" article={{...page.article, headings}} />,
        );
        expect(bar()?.querySelector(`.${layout.outline}`)).toHaveTextContent('Intro');
        expect(body()).toHaveAttribute('data-html-id', 'main');
        expect(body()?.previousElementSibling).toBeNull();
        expect(withOutline()).toHaveClass('document-mode');
        expect(container.querySelectorAll('.dc-doc-page__content-mini-toc')).toHaveLength(1);
        expect(container.querySelector('.dc-doc-page__content-mini-toc')).toHaveClass(
            'dc-mini-toc',
        );

        rerender(<ArticlePage {...page} article={{...page.article, headings: [headings[0]]}} />);
        expect(withOutline()).toBeNull();
    });

    it('reveals a hash target behind sticky bars without moving an already visible target', () => {
        const view = render(<ArticlePage {...page} />);
        const heading = view.getByRole('heading', {name: 'First article'});
        const scroll = vi.fn();
        heading.scrollIntoView = scroll;
        heading.style.scrollMarginTop = '117px';
        let top = 80;
        heading.getBoundingClientRect = () => new DOMRect(0, top, 300, 24);
        const root = document.documentElement;
        const renderer = root.dataset.clientRenderer;
        try {
            view.rerender(<ArticlePage {...page} hash="#first" navigationKey="host" />);
            expect(scroll).not.toHaveBeenCalled();

            root.dataset.clientRenderer = 'new-cli';
            view.rerender(<ArticlePage {...page} hash="#first" navigationKey="covered" />);
            expect(scroll).toHaveBeenCalledExactlyOnceWith({block: 'start'});
            top = 117;
            view.rerender(<ArticlePage {...page} hash="#first" navigationKey="visible" />);
            expect(scroll).toHaveBeenCalledOnce();
        } finally {
            if (renderer === undefined) delete root.dataset.clientRenderer;
            else root.dataset.clientRenderer = renderer;
        }
    });

    it('omits the navigation column for an empty or disabled TOC and keeps the outline', () => {
        const html = renderToString(<ArticlePage {...page} navigation={{items: []}} />);
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(doc.querySelector('.dc-doc-layout')?.classList.contains(layout.withNavigation)).toBe(
            false,
        );
        expect(doc.querySelector('.dc-doc-page__toc-footer')).toBeNull();
        expect(doc.querySelector('aside .dc-mini-toc')).not.toBeNull();
    });

    it('keeps intentional TOC controls without creating an empty mobile menu', () => {
        const features = {pdf: {position: 'toc', href: 'guide.pdf'} as const};
        const html = renderToString(
            <StandardFeaturesContext.Provider value={{features}}>
                <ArticlePage {...page} navigation={{items: []}} />
            </StandardFeaturesContext.Provider>,
        );
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(doc.querySelector('.dc-doc-layout')?.classList.contains(layout.withNavigation)).toBe(
            true,
        );
        expect(doc.querySelector('.dc-doc-page__toc-footer a')?.getAttribute('href')).toBe(
            'guide.pdf',
        );
        expect(doc.querySelector('summary[aria-controls]')).toBeNull();
    });

    it('releases the label column when only a header PDF or a rejected TOC link remains', () => {
        const article = <ArticlePage {...page} navigation={{items: []}} />;
        const view = render(
            <StandardFeaturesContext.Provider value={{features: {tocLabel: {title: 'Preview'}}}}>
                {article}
            </StandardFeaturesContext.Provider>,
            {wrapper: UIKitProvider},
        );
        const root = view.container.querySelector('.dc-doc-layout');
        expect(root).toHaveClass(layout.withNavigation);
        expect(view.getByText('Preview')).toBeVisible();
        for (const pdf of [
            {position: 'header', href: 'guide.pdf'},
            {position: 'toc', href: 'data:text/html,invalid'},
        ] as const) {
            view.rerender(
                <StandardFeaturesContext.Provider value={{features: {pdf}}}>
                    {article}
                </StandardFeaturesContext.Provider>,
            );
            expect(root).not.toHaveClass(layout.withNavigation);
        }
    });

    it('enables both navigation layouts when a shared tree replaces an empty preview', () => {
        const article = (
            <ArticlePage {...page} navigation={{items: [], overviewHref: 'toc.html'}} />
        );
        const {container, rerender} = render(
            <ArticleTocContext.Provider value={undefined}>{article}</ArticleTocContext.Provider>,
        );
        const root = container.querySelector('.dc-doc-layout');
        expect(root).not.toHaveClass(layout.withNavigation);
        expect(container.querySelector('main a[href="toc.html"]')).not.toBeNull();
        rerender(
            <ArticleTocContext.Provider value={page.navigation.items}>
                {article}
            </ArticleTocContext.Provider>,
        );
        expect(root).toHaveClass(layout.withNavigation);
        expect(container.querySelector('summary[aria-controls]')).not.toBeNull();
        expect(container.querySelector('.dc-toc a')).toHaveAttribute('href', '/first');
    });

    it('skips the TOC and focuses the current article under a publication base', () => {
        const article = {...page.article, id: 'en/first article.html'};
        const view = render(
            <ArticlePage {...page} article={article} articleHref="en/first%20article.html" />,
        );
        const skip = view.getByRole('link', {name: 'Skip to content'});
        const main = view.getByRole('main');
        expect(main.parentElement?.firstElementChild).toBe(skip);
        expect(skip).toHaveAttribute('href', 'en/first%20article.html#article-content');
        skip.focus();
        expect(fireEvent.click(skip)).toBe(false);
        expect(main).toHaveFocus();
    });

    it('does not interpret an opaque article ID as a file name', () => {
        const article = {...page.article, id: 'opaque.html'};
        const view = render(<ArticlePage {...page} article={article} />);
        expect(view.getByRole('link', {name: 'Skip to content'})).toHaveAttribute(
            'href',
            '#article-content',
        );
    });

    it('keeps the directory reachable until the shared navigation is available', () => {
        const navigation = {...page.navigation, overviewHref: '_bundle/toc-example.html'};
        const article = <ArticlePage {...page} navigation={navigation} />;
        const items = [...navigation.items, {id: 'other', text: 'Other', href: '/other'}];

        const {container, rerender} = render(
            <ArticleTocContext.Provider value={undefined}>{article}</ArticleTocContext.Provider>,
        );
        const overview = 'a[href="_bundle/toc-example.html"]';
        const other = '.dc-toc a[href="/other"]';
        expect(container.querySelector(overview)).not.toBeNull();
        expect(container.querySelector(other)).toBeNull();

        rerender(<ArticleTocContext.Provider value={items}>{article}</ArticleTocContext.Provider>);
        expect(container.querySelector(overview)).toBeNull();
        expect(container.querySelector(other)).not.toBeNull();
        expect(container.querySelector('.dc-toc [aria-current="page"]')?.getAttribute('href')).toBe(
            '/first',
        );

        rerender(
            <ArticleTocContext.Provider value={items}>
                <ArticlePage {...page} />
            </ArticleTocContext.Provider>,
        );
        expect(container.querySelector(other)).toBeNull();
    });

    it('server-renders prepared HTML, page navigation and explicit head metadata before runtime activation', () => {
        const html = renderToString(
            <html>
                <head>
                    <ArticleMetadata metadata={page.article.metadata} />
                </head>
                <body>
                    <ArticlePage {...page} />
                </body>
            </html>,
        );
        const document = new DOMParser().parseFromString(html, 'text/html');

        expect(document.title).toBe('First & metadata');
        expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
        expect(document.head.querySelector('link[rel="alternate"]')?.getAttribute('type')).toBe(
            'text/markdown',
        );
        expect(document.head.querySelector('link[rel="alternate"]')?.getAttribute('title')).toBe(
            'Markdown version',
        );
        expect(document.querySelector('main a[href$=".md"]')).toBeNull();
        expect(document.querySelectorAll('main')).toHaveLength(1);
        expect(document.querySelector('article h1')?.textContent).toBe('First article');
        expect(
            document.querySelector('[data-article-content]')?.hasAttribute('data-article-ready'),
        ).toBe(false);
        expect(
            document
                .querySelector('nav[aria-label="Documentation"] a')
                ?.getAttribute('aria-current'),
        ).toBe('page');
        expect(
            document.querySelector('nav[aria-label="Article navigation"] a')?.getAttribute('href'),
        ).toBe('#first');
        expect(document.querySelector('nav[aria-label="Breadcrumbs"]')).toBeNull();
    });

    it('lets the host replace or hide the standard control in the same article slot', () => {
        const features = {feedback: {url: '/feedback', page: '/guide'}};
        const renderButtons = (feedback?: React.ReactNode) => {
            const html = renderToString(
                <StandardFeaturesContext.Provider value={{features, components}}>
                    <ArticlePage {...page} feedback={feedback} />
                </StandardFeaturesContext.Provider>,
            );
            const document = new DOMParser().parseFromString(html, 'text/html');
            return Array.from(
                document.querySelectorAll('article button'),
                (node) => node.textContent,
            );
        };

        expect(renderButtons()).toEqual(['Standard feedback']);
        expect(renderButtons(<button>Host feedback</button>)).toEqual(['Host feedback']);
        expect(renderButtons(null)).toEqual([]);
    });

    it('uses the localized TOC label for the disclosure and omits it without links', () => {
        const renderPage = (items: ArticlePageData['navigation']['items']) => {
            const html = renderToString(
                <ArticlePage {...page} navigation={{items}} tocLabel="Документация" />,
            );
            return new DOMParser().parseFromString(html, 'text/html');
        };

        const document = renderPage(page.navigation.items);
        const toggle = document.querySelector('summary[aria-controls]');
        const panel = document.getElementById(toggle?.getAttribute('aria-controls') ?? '');

        expect(toggle?.textContent).toBe('Документация');
        expect(document.querySelectorAll('nav[aria-label="Документация"]')).toHaveLength(1);
        expect(panel?.querySelector('a')?.getAttribute('href')).toBe('/first');
        expect(renderPage([]).querySelector('summary[aria-controls]')).toBeNull();
    });

    it('server-renders ancestor links and marks the current article in the breadcrumbs', () => {
        const html = renderToString(
            <ArticlePage
                {...page}
                navigation={{
                    ...page.navigation,
                    breadcrumbs: [
                        {name: 'Parent', url: '/docs/parent?version=stable'},
                        {name: 'First article'},
                    ],
                }}
            />,
        );
        const document = new DOMParser().parseFromString(html, 'text/html');
        const navigation = document.querySelector('main nav[aria-label="Breadcrumbs"]');

        expect(navigation?.querySelector('a')?.textContent).toBe('Parent');
        expect(navigation?.querySelector('a')?.getAttribute('href')).toBe(
            '/docs/parent?version=stable',
        );
        expect(navigation?.querySelector('[aria-current="page"]')?.textContent).toBe(
            'First article',
        );
        expect(navigation?.querySelector('a[aria-current="page"]')).toBeNull();
    });

    const adjacentItems = [
        {id: 'first', text: 'First article', href: '/first?revision=local'},
        {
            id: 'group',
            text: 'Group without an article',
            items: [
                {id: 'inline', text: 'Local heading', href: '#introduction'},
                {id: 'second', text: 'Second article', href: '/nested/second?revision=local'},
                {
                    id: 'section',
                    text: 'Second article heading',
                    href: '/nested/second?revision=local#details',
                },
                {
                    id: 'external',
                    text: 'External article',
                    href: '//example.test/reference',
                    external: true,
                },
            ],
        },
    ];

    it.each([
        ['first', null, '/nested/second?revision=local'],
        ['second', '/first?revision=local', '//example.test/reference'],
        ['external', '/nested/second?revision=local#details', null],
    ])(
        'renders only the real neighbours of %s in TOC order on the server',
        (activeItemId, prev, next) => {
            const html = renderToString(
                <ArticlePage {...page} navigation={{items: adjacentItems, activeItemId}} />,
            );
            const document = new DOMParser().parseFromString(html, 'text/html');
            const navigation = document.querySelector('nav[aria-label="Adjacent articles"]');

            expect(
                navigation
                    ?.querySelector('a[data-adjacent-article="prev"]')
                    ?.getAttribute('href') ?? null,
            ).toBe(prev);
            expect(
                navigation
                    ?.querySelector('a[data-adjacent-article="next"]')
                    ?.getAttribute('href') ?? null,
            ).toBe(next);
            const external = navigation?.querySelector('a[target="_blank"]');
            expect(external?.getAttribute('rel')).toBe(
                activeItemId === 'second' ? 'noopener noreferrer' : undefined,
            );
        },
    );

    it.each(['missing', 'group', 'section', undefined])(
        'omits adjacent navigation for %s without an active article',
        (activeItemId) => {
            const html = renderToString(
                <ArticlePage {...page} navigation={{items: adjacentItems, activeItemId}} />,
            );

            expect(html).not.toContain('Adjacent articles');
        },
    );
});
