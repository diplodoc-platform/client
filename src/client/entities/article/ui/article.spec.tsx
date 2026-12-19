import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {Article} from '../index';

describe('Article', () => {
    it('renders prepared content as an independent article', () => {
        render(
            <Article id="fixture-article" className="host-article" aria-labelledby="article-title">
                <h1 id="article-title">Документация</h1>
                <p>Готовое содержимое</p>
            </Article>,
        );

        const article = screen.getByRole('article', {name: 'Документация'});

        expect(article).toHaveAttribute('id', 'fixture-article');
        expect(article).toHaveClass('host-article');
        expect(article).not.toHaveAttribute('aria-busy');
        expect(screen.queryByRole('main')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.getByText('Готовое содержимое')).toBeVisible();
    });

    it('announces loading and clears it when prepared content arrives', () => {
        const {rerender} = render(
            <Article state="loading" stateContent="Загружается статья" aria-label="Статья" />,
        );

        expect(screen.getByRole('article', {name: 'Статья'})).toHaveAttribute('aria-busy', 'true');
        expect(screen.getByRole('status')).toHaveTextContent('Загружается статья');

        rerender(
            <Article state="ready" aria-label="Статья">
                <h1>Открытая статья</h1>
            </Article>,
        );

        expect(screen.getByRole('article')).not.toHaveAttribute('aria-busy');
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.queryByText('Загружается статья')).not.toBeInTheDocument();
        expect(screen.getByRole('heading', {name: 'Открытая статья'})).toBeVisible();
    });

    it('renders the host empty state without announcing an error or loading', () => {
        render(<Article state="empty" stateContent={<p>В статье пока нет содержимого</p>} />);

        expect(screen.getByRole('article')).toHaveTextContent('В статье пока нет содержимого');
        expect(screen.getByRole('article')).not.toHaveAttribute('aria-busy');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('announces the error while leaving recovery to the host', () => {
        const retry = vi.fn();

        render(
            <Article
                state="error"
                stateContent={
                    <>
                        <p>Не удалось открыть статью</p>
                        <button type="button" onClick={retry}>
                            Повторить
                        </button>
                    </>
                }
            />,
        );

        expect(screen.getByRole('alert')).toHaveTextContent('Не удалось открыть статью');
        expect(screen.getByRole('article')).not.toHaveAttribute('aria-busy');
        expect(retry).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: 'Повторить'}));

        expect(retry).toHaveBeenCalledTimes(1);
    });
});
