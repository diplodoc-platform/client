import {act} from 'react';
import {type Root, hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';

import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {DocumentPageFixture} from '../__fixtures__/document-page';
import {DocumentPage} from '../index';

describe('DocumentPage', () => {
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
