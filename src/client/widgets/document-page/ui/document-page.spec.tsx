import {act} from 'react';
import {type Root, hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';

import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {DocumentMenuContext} from '@/client/shared/document-menu';

import {DocumentPageFixture} from '../__fixtures__/document-page';
import {DocumentPage} from '../index';

describe('DocumentPage', () => {
    it('shows Back to top after 400px on desktop and only while scrolling up on mobile', () => {
        const scrollTo = vi.spyOn(window, 'scrollTo');
        const button = () => screen.queryByRole('button', {name: 'Back to top'});
        function scroll(y: number) {
            vi.stubGlobal('scrollY', y);
            fireEvent.scroll(window);
        }

        try {
            vi.stubGlobal('innerWidth', 1024);
            render(<DocumentPage backToTop>Article</DocumentPage>);
            scroll(400);
            expect(button()).toBeNull();
            scroll(401);
            fireEvent.click(screen.getByRole('button', {name: 'Back to top'}));
            expect(scrollTo).toHaveBeenCalledExactlyOnceWith({top: 0, behavior: 'auto'});
            scroll(0);
            expect(button()).toBeNull();

            vi.stubGlobal('innerWidth', 768);
            fireEvent.resize(window);
            scroll(500);
            expect(button()).toBeNull();
            scroll(200);
            expect(button()).toBeVisible();
            scroll(250);
            expect(button()).toBeNull();
            scroll(50);
            expect(button()).toBeVisible();
            scroll(0);
            expect(button()).toBeNull();
        } finally {
            vi.unstubAllGlobals();
            scrollTo.mockRestore();
        }
    });

    it('places navigation, article and additional elements in reading order', () => {
        render(<DocumentPageFixture />);

        const main = screen.getByRole('main');
        const page = main.parentElement;

        expect(screen.getAllByRole('main')).toHaveLength(1);
        expect(page?.children).toHaveLength(3);
        expect(page?.firstElementChild).toContainElement(
            screen.getByRole('navigation', {name: 'Разделы документации'}),
        );
        expect(page?.lastElementChild).toBe(screen.getByRole('complementary'));
        expect(screen.getByRole('complementary')).toContainElement(
            screen.getByRole('navigation', {name: 'На этой странице'}),
        );
        expect(main.children).toHaveLength(3);
        expect(main.children[0]).toHaveTextContent('Путь к статье');
        expect(main.children[1]).toBe(screen.getByRole('article', {name: 'Начало работы'}));
        expect(main.children[2]).toHaveTextContent('Действия со статьёй');
    });

    it('omits optional areas and lets the host address and focus the content', () => {
        render(
            <DocumentPage contentId="main-content" className="host-page">
                <p>Только основное содержимое</p>
            </DocumentPage>,
        );

        const main = screen.getByRole('main');

        expect(main.parentElement).toHaveClass('host-page');
        expect(main.parentElement?.children).toHaveLength(1);
        expect(main).toHaveAttribute('id', 'main-content');
        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
        expect(screen.queryByRole('complementary')).not.toBeInTheDocument();

        main.focus();

        expect(main).toHaveFocus();
    });

    it('omits conditionally disabled areas without adding empty columns', () => {
        render(
            <DocumentPage navigation={false} aside={false}>
                Статья
            </DocumentPage>,
        );

        expect(screen.getByRole('main').parentElement?.children).toHaveLength(1);
    });

    it('keeps an early native toggle through hydration and resets only the disclosure on navigation', async () => {
        const page = (pageKey: string) => (
            <DocumentPage
                mobileNavigation={{label: 'Разделы', pageKey}}
                navigation={
                    <nav>
                        <a href="/guide">Руководство</a>
                    </nav>
                }
            >
                <h1>{pageKey}</h1>
            </DocumentPage>
        );

        const container = document.createElement('div');
        container.innerHTML = renderToString(page('first'));
        document.body.append(container);
        const summary = within(container).getByText('Разделы');
        const panel = document.getElementById(summary.getAttribute('aria-controls') ?? '');
        const link = within(container).getByRole('link');
        const disclosure = summary.closest('details');

        const recoverableError = vi.fn();
        const warnings = vi.spyOn(console, 'error');
        let root: Root | undefined;

        try {
            expect(panel).toContainElement(link);
            expect(disclosure).not.toHaveAttribute('open');
            fireEvent.click(summary);
            expect(disclosure).toHaveAttribute('open');

            await act(async () => {
                root = hydrateRoot(container, page('first'), {
                    onRecoverableError: recoverableError,
                });
            });

            expect(within(container).getByText('Разделы')).toBe(summary);
            expect(disclosure).toHaveAttribute('open');
            expect(warnings).not.toHaveBeenCalled();
            expect(recoverableError).not.toHaveBeenCalled();

            await act(async () => root?.render(page('second')));

            expect(within(container).getByText('Разделы').closest('details')).not.toHaveAttribute(
                'open',
            );
            expect(within(container).getByRole('link')).toBe(link);
        } finally {
            warnings.mockRestore();
            await act(async () => root?.unmount());
            container.remove();
        }
    });

    it('only hides the secondary toolbar on downward scroll away from the top', () => {
        const container = document.createElement('div');
        const scroll = (y: number) => {
            vi.stubGlobal('scrollY', y);
            fireEvent.scroll(window);
        };

        try {
            const view = render(
                <DocumentMenuContext.Provider value={{container, close: vi.fn()}}>
                    <DocumentPage
                        mobileNavigation={{label: 'Sections', pageKey: 'guide', section: 'Chapter'}}
                        navigation={<a href="#intro">Intro</a>}
                    >
                        Body
                    </DocumentPage>
                </DocumentMenuContext.Provider>,
            );
            const bar = view.container.querySelector('[data-document-toolbar]');

            scroll(40);
            expect(bar).not.toHaveAttribute('data-scroll-hidden');
            scroll(400);
            scroll(400);
            expect(bar).toHaveAttribute('data-scroll-hidden');
            scroll(350);
            expect(bar).not.toHaveAttribute('data-scroll-hidden');
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('keeps the document tree in the site menu and the section toolbar on the page', () => {
        const container = document.createElement('div');
        document.body.append(container);
        const close = vi.fn();
        const renderPage = (section?: string) => (
            <DocumentMenuContext.Provider value={{container, close}}>
                <DocumentPage
                    mobileNavigation={{
                        label: 'Sections',
                        pageKey: 'guide',
                        section,
                        outlineLabel: 'Outline',
                    }}
                    navigation={<a href="#intro">Intro</a>}
                    aside={section && <a href="#details">Details</a>}
                >
                    Body
                </DocumentPage>
            </DocumentMenuContext.Provider>
        );
        const view = render(renderPage());
        try {
            const link = screen.getByRole('link', {name: 'Intro'});
            expect(container).toContainElement(link);
            fireEvent.keyDown(link, {key: 'Escape'});
            fireEvent.click(link);
            expect(close).toHaveBeenCalledTimes(2);

            view.rerender(renderPage('Chapter'));
            expect(within(container).getByRole('link')).toHaveTextContent('Intro');
            expect(screen.getAllByRole('link', {name: 'Intro'})).toHaveLength(1);
            expect(screen.queryByLabelText('Sections')).not.toBeInTheDocument();
            const toggle = screen.getByText('Chapter').closest('summary');
            if (!toggle) throw new Error('Missing section disclosure');
            expect(document.getElementById(toggle.getAttribute('aria-controls') ?? '')).toBe(
                screen.getByRole('complementary'),
            );
            fireEvent.click(toggle);
            expect(toggle.closest('details')).toHaveAttribute('open');
            fireEvent.keyDown(toggle, {key: 'Escape'});
            expect(toggle.closest('details')).not.toHaveAttribute('open');
            expect(toggle).toHaveFocus();
            expect(close).toHaveBeenCalledTimes(2);

            fireEvent.click(toggle);
            within(container).getByRole('link').focus();
            expect(toggle.closest('details')).not.toHaveAttribute('open');
        } finally {
            view.unmount();
            container.remove();
        }
    });

    it('hydrates the server fixture without replacing its nodes and activates host events', async () => {
        const container = document.createElement('div');
        const recoverableError = vi.fn();
        let root: Root | undefined;

        container.innerHTML = renderToString(<DocumentPageFixture />);
        document.body.append(container);

        const originalMain = container.querySelector('main');
        const originalArticle = container.querySelector('article');
        const originalHeading = container.querySelector('h1');
        const originalButton = container.querySelector('button');

        try {
            await act(async () => {
                root = hydrateRoot(container, <DocumentPageFixture />, {
                    onRecoverableError: recoverableError,
                });
            });

            expect(recoverableError).not.toHaveBeenCalled();
            expect(container.querySelector('main')).toBe(originalMain);
            expect(container.querySelector('article')).toBe(originalArticle);
            expect(container.querySelector('h1')).toBe(originalHeading);
            expect(container.querySelector('button')).toBe(originalButton);
            expect(within(container).getByRole('link', {name: 'Руководство'})).toHaveAttribute(
                'href',
                '/guide',
            );
            expect(within(container).getByRole('link', {name: 'Начало работы'})).toHaveAttribute(
                'href',
                '#fixture-heading',
            );

            fireEvent.click(within(container).getByRole('button', {name: 'Подробнее'}));

            expect(within(container).getByText('Дополнительная информация')).toBeVisible();
            expect(originalButton).toHaveAttribute('aria-expanded', 'true');
            expect(recoverableError).not.toHaveBeenCalled();
        } finally {
            await act(async () => {
                root?.unmount();
            });
            container.remove();
        }
    });
});
