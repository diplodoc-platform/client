import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {UIKitProvider} from '@/client/shared/uikit';

import {AdjacentArticles} from './adjacent-articles';

const items = [
    {id: 'intro', text: 'Обзор', href: '/overview'},
    {
        id: 'group',
        text: 'Раздел',
        items: [
            {id: 'first', text: 'Статья 1', href: '/one'},
            {id: 'second', text: 'Статья 2', href: '/two?version=test'},
        ],
    },
];

describe('AdjacentArticles', () => {
    it('keeps the direction and title in one native link and delegates clicks to the host', () => {
        const onNavigate = vi.fn((_href, event) => event.preventDefault());
        render(
            <UIKitProvider lang="ru">
                <AdjacentArticles items={items} activeItemId="first" onNavigate={onNavigate} />
            </UIKitProvider>,
        );

        const nav = within(screen.getByRole('navigation', {name: 'Соседние статьи'}));
        const previous = nav.getByRole('link', {name: 'Предыдущая Обзор'});
        const next = nav.getByRole('link', {name: 'Следующая Статья 2'});
        expect(previous).toHaveAttribute('rel', 'prev');
        expect(previous).toHaveAttribute('href', '/overview');
        expect(next).toHaveAttribute('rel', 'next');
        expect(next).toHaveAttribute('href', '/two?version=test');

        const arrow = next.querySelector('svg');
        expect(arrow).toHaveAttribute('aria-hidden', 'true');
        if (!arrow) throw new Error('Missing next article arrow');

        fireEvent.click(arrow);
        expect(onNavigate).toHaveBeenCalledWith('/two?version=test', expect.anything(), next);
    });

    it('keeps the remaining direction when navigating between the first and last articles', () => {
        const view = render(<AdjacentArticles items={items} activeItemId="intro" />);
        expect(screen.getByRole('link')).toHaveAttribute('rel', 'next');

        view.rerender(<AdjacentArticles items={items} activeItemId="second" />);
        expect(screen.getByRole('link')).toHaveAttribute('rel', 'prev');
    });
});
