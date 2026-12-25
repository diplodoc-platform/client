import {act} from 'react';

import {fireEvent, render, screen, within} from '@testing-library/react';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';

import {MiniToc, type MiniTocItem} from '../index';

const items: readonly MiniTocItem[] = [
    {id: 'overview', text: 'Обзор', href: '#overview', level: 2},
    {id: 'install', text: 'Установка', href: '#install', level: 3},
    {id: 'configure', text: 'Настройка', href: '#configure', level: 5},
    {id: 'links', text: 'Ссылки', href: '#links', level: 2},
];

describe('MiniToc', () => {
    it('shows a plain text summary even without a list of sections', () => {
        const summary = '<b>Plain text</b>';
        const {rerender} = render(<MiniToc ariaLabel="Article" items={[]} summary={summary} />);
        expect(screen.getByText(summary)).toBeVisible();
        expect(screen.getByRole('heading')).toHaveTextContent('In brief:');
        expect(screen.queryByRole('list')).toBeNull();

        rerender(<MiniToc ariaLabel="Article" items={items.slice(0, 1)} summary={summary} />);
        expect(screen.getByText(summary)).toBeVisible();
        expect(screen.queryByRole('list')).toBeNull();

        rerender(<MiniToc ariaLabel="Article" items={items} summary={summary} />);
        expect(screen.getByText(summary)).toBeVisible();
        expect(screen.getAllByRole('link')).toHaveLength(items.length);
    });

    it('renders prepared heading links in document order and marks the active location', () => {
        render(<MiniToc ariaLabel="На этой странице" items={items} activeItemId="install" />);

        const links = within(
            screen.getByRole('navigation', {name: 'На этой странице'}),
        ).getAllByRole('link');

        expect(links.map((link) => link.textContent)).toEqual(items.map((item) => item.text));
        expect(links.map((link) => link.getAttribute('href'))).toEqual(
            items.map((item) => item.href),
        );
        expect(links[1]?.closest('ul')).toHaveClass('dc-mini-toc__bottom');
        expect(links[1]).toHaveAttribute('aria-current', 'location');
        expect(links[0]).not.toHaveAttribute('aria-current');
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('scrolls a newly active section into the list without moving the page', () => {
        const view = render(
            <MiniToc ariaLabel="На этой странице" items={items} activeItemId="overview" />,
        );
        const list = screen.getByRole('list');
        const link = screen.getByRole('link', {name: 'Ссылки'});
        Object.defineProperty(list, 'clientHeight', {value: 60});
        list.getBoundingClientRect = () => new DOMRect(0, 100, 200, 60);
        link.getBoundingClientRect = () => new DOMRect(0, 190, 200, 30);

        view.rerender(<MiniToc ariaLabel="На этой странице" items={items} activeItemId="links" />);
        expect(list.scrollTop).toBe(75);
        expect(window.scrollY).toBe(0);
    });

    it('passes links and the original event to host navigation', () => {
        const onItemClick = vi.fn((_item, event) => event.preventDefault());

        render(<MiniToc ariaLabel="На этой странице" items={items} onItemClick={onItemClick} />);

        const event = new MouseEvent('click', {bubbles: true, cancelable: true});
        fireEvent(screen.getByRole('link', {name: 'Установка'}), event);

        expect(onItemClick).toHaveBeenCalledWith(items[1], expect.anything());
        expect(event.defaultPrevented).toBe(true);
    });

    it('updates the active heading from props and ignores unknown IDs', () => {
        const {rerender} = render(
            <MiniToc ariaLabel="На этой странице" items={items} activeItemId="overview" />,
        );

        rerender(<MiniToc ariaLabel="На этой странице" items={items} activeItemId="links" />);

        expect(screen.getByRole('link', {name: 'Обзор'})).not.toHaveAttribute('aria-current');
        expect(screen.getByRole('link', {name: 'Ссылки'})).toHaveAttribute(
            'aria-current',
            'location',
        );

        rerender(<MiniToc ariaLabel="На этой странице" items={items} activeItemId="missing" />);

        expect(document.querySelector('[aria-current]')).toBeNull();
    });

    it('supports empty data with an optional host-owned message', () => {
        const {rerender} = render(<MiniToc ariaLabel="На этой странице" items={[]} />);

        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();

        rerender(<MiniToc ariaLabel="На этой странице" items={[]} emptyContent="Заголовков нет" />);

        expect(screen.getByRole('navigation')).toHaveTextContent('Заголовков нет');
    });

    it('hydrates prepared headings and delegates clicks without replacing server elements', async () => {
        const container = document.createElement('div');
        const onRecoverableError = vi.fn();
        const onItemClick = vi.fn((_item, event) => event.preventDefault());
        const element = (
            <MiniToc
                ariaLabel="На этой странице"
                items={items}
                activeItemId="install"
                onItemClick={onItemClick}
            />
        );
        container.innerHTML = renderToString(element);
        document.body.append(container);

        const serverLink = within(container).getByRole('link', {name: 'Установка'});
        let root: ReturnType<typeof hydrateRoot> | undefined;

        try {
            await act(async () => {
                root = hydrateRoot(container, element, {onRecoverableError});
            });

            const link = within(container).getByRole('link', {name: 'Установка'});
            expect(link).toBe(serverLink);

            fireEvent.click(link);

            expect(onItemClick).toHaveBeenCalledOnce();
            expect(onRecoverableError).not.toHaveBeenCalled();
        } finally {
            await act(async () => root?.unmount());
            container.remove();
        }
    });
});
