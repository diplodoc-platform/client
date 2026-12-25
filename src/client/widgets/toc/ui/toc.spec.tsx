import {act, useState} from 'react';

import {fireEvent, render, screen, within} from '@testing-library/react';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';

import {Toc, type TocItem} from '../index';

const items: readonly TocItem[] = [
    {id: 'start', text: 'Начало', href: '/ru/start?revision=draft'},
    {
        id: 'guide',
        text: 'Руководство',
        items: [
            {
                id: 'setup',
                text: 'Настройка',
                href: '/ru/setup',
                items: [{id: 'advanced', text: 'Подробности', href: '/ru/setup/advanced#details'}],
            },
        ],
    },
    {id: 'label', text: 'Дополнительно'},
    {id: 'empty-group', text: 'Пустая группа', items: []},
];

describe('Toc', () => {
    it('leaves labeled sections open, including in controlled mode and server HTML', () => {
        const toc = [{id: 'intro', text: 'Intro', labeled: true, items: [items[0]]}];
        const element = <Toc ariaLabel="Contents" items={toc} expandedItemIds={[]} />;

        expect(renderToString(element)).not.toContain('hidden=""');
        render(element);
        expect(screen.getByText('Intro')).toBeVisible();
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(screen.getByRole('link', {name: 'Начало'})).toBeVisible();
    });

    it('exposes the active and clickable states on the existing row', () => {
        render(<Toc ariaLabel="Contents" items={items} activeItemId="start" />);
        const row = screen.getByRole('link', {name: 'Начало'}).parentElement;
        expect(row).toHaveClass(
            'dc-toc-item__text',
            'dc-toc-item__text_clicable',
            'dc-toc-item__text_active',
        );
        expect(document.querySelectorAll('.dc-toc-item__text_active')).toHaveLength(1);
    });

    it('keeps a standalone labeled link when there are no child items', () => {
        render(
            <Toc
                ariaLabel="Contents"
                items={[{id: 'one', text: 'Help', href: '/help', labeled: true}]}
            />,
        );
        const link = screen.getByRole('link', {name: 'Help'});
        expect(link).toHaveAttribute('href', '/help');
        expect(link.closest('li')).toHaveClass('dc-toc__list-item_labeled');
    });

    it('honors expanded groups on the server and lets readers collapse them', () => {
        const toc = [{id: 'guide', text: 'Guide', expanded: true, items}];
        const element = <Toc ariaLabel="Contents" items={toc} />;
        expect(renderToString(element)).toContain('aria-expanded="true"');

        const {rerender} = render(element);
        const button = screen.getByRole('button', {name: 'Guide'});
        expect(button).toHaveAttribute('aria-expanded', 'true');

        fireEvent.click(button);
        rerender(<Toc ariaLabel="Contents" items={[...toc]} />);
        expect(button).toHaveAttribute('aria-expanded', 'false');
    });

    it('renders prepared links, nested groups and labels without a router', () => {
        render(<Toc ariaLabel="Разделы" items={items} activeItemId="advanced" />);

        const navigation = screen.getByRole('navigation', {name: 'Разделы'});
        const advanced = within(navigation).getByRole('link', {name: 'Подробности'});

        expect(advanced).toHaveAttribute('href', '/ru/setup/advanced#details');
        expect(advanced).toHaveAttribute('aria-current', 'page');
        expect(screen.getByRole('link', {name: 'Начало'})).toHaveAttribute(
            'href',
            '/ru/start?revision=draft',
        );
        expect(screen.getByRole('button', {name: 'Руководство'})).toHaveAttribute(
            'aria-expanded',
            'true',
        );
        expect(screen.getByRole('button', {name: 'Настройка'})).toHaveAttribute(
            'aria-expanded',
            'true',
        );
        expect(screen.queryByRole('button', {name: 'Дополнительно'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Пустая группа'})).not.toBeInTheDocument();
        expect(navigation.querySelector('a button, button a')).toBeNull();
    });

    it('uses native disclosure buttons and hides collapsed links from navigation', () => {
        const onExpandedChange = vi.fn();

        render(<Toc ariaLabel="Разделы" items={items} onExpandedChange={onExpandedChange} />);

        const button = screen.getByRole('button', {name: 'Руководство'});
        const controlledList = document.getElementById(button.getAttribute('aria-controls') ?? '');

        expect(button).toHaveAttribute('type', 'button');
        expect(button).toHaveAttribute('aria-expanded', 'false');
        expect(controlledList).toHaveAttribute('hidden');
        expect(screen.queryByRole('link', {name: 'Настройка'})).not.toBeInTheDocument();

        button.focus();
        fireEvent.click(button);

        expect(button).toHaveFocus();
        expect(button).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByRole('link', {name: 'Настройка'})).toBeVisible();
        expect(onExpandedChange).toHaveBeenLastCalledWith(['guide']);

        fireEvent.click(button);

        expect(button).toHaveAttribute('aria-expanded', 'false');
        expect(onExpandedChange).toHaveBeenLastCalledWith([]);
    });

    it('preserves an explicitly provided empty href as a link', () => {
        render(
            <Toc ariaLabel="Разделы" items={[{id: 'root', text: 'Текущая страница', href: ''}]} />,
        );

        expect(screen.getByText('Текущая страница').closest('a')).toHaveAttribute('href', '');
    });

    it('honors controlled expansion and reports requested changes without changing props', () => {
        const onExpandedChange = vi.fn();
        const {rerender} = render(
            <Toc
                ariaLabel="Разделы"
                items={items}
                activeItemId="advanced"
                expandedItemIds={[]}
                onExpandedChange={onExpandedChange}
            />,
        );
        const button = screen.getByRole('button', {name: 'Руководство'});

        fireEvent.click(button);

        expect(onExpandedChange).toHaveBeenLastCalledWith(['guide']);
        expect(button).toHaveAttribute('aria-expanded', 'false');

        rerender(<Toc ariaLabel="Разделы" items={items} expandedItemIds={['guide', 'setup']} />);

        expect(screen.getByRole('link', {name: 'Подробности'})).toBeVisible();
    });

    it('lets a host apply controlled expansion after a user action', () => {
        function Host() {
            const [expanded, setExpanded] = useState<readonly string[]>([]);

            return (
                <Toc
                    ariaLabel="Разделы"
                    items={items}
                    expandedItemIds={expanded}
                    onExpandedChange={setExpanded}
                />
            );
        }

        render(<Host />);
        fireEvent.click(screen.getByRole('button', {name: 'Руководство'}));

        expect(screen.getByRole('link', {name: 'Настройка'})).toBeVisible();
    });

    it('reveals a newly active path in local mode and preserves unrelated expanded groups', () => {
        const {rerender} = render(
            <Toc ariaLabel="Разделы" items={items} defaultExpandedItemIds={['guide']} />,
        );

        expect(screen.queryByRole('link', {name: 'Подробности'})).not.toBeInTheDocument();

        rerender(<Toc ariaLabel="Разделы" items={items} activeItemId="advanced" />);

        expect(screen.getByRole('link', {name: 'Подробности'})).toBeVisible();
        expect(screen.getByRole('button', {name: 'Руководство'})).toHaveAttribute(
            'aria-expanded',
            'true',
        );
    });

    it('keeps linked branch navigation separate from its disclosure', () => {
        const onItemClick = vi.fn((_item, event) => event.preventDefault());
        render(
            <Toc
                ariaLabel="Разделы"
                items={items}
                activeItemId="advanced"
                onItemClick={onItemClick}
            />,
        );

        const link = screen.getByRole('link', {name: 'Настройка'});
        const button = screen.getByRole('button', {name: 'Настройка'});
        const branch = document.getElementById(button.getAttribute('aria-controls') ?? '');
        expect(branch).toContainElement(screen.getByRole('link', {name: 'Подробности'}));
        expect(button).toHaveAttribute('aria-expanded', 'true');
        expect(link).not.toHaveAttribute('aria-controls');
        expect(link).not.toHaveAttribute('aria-expanded');
        fireEvent.click(button);
        expect(button).toHaveAttribute('aria-expanded', 'false');
        expect(branch).toHaveAttribute('hidden');
        expect(link).not.toHaveAttribute('aria-expanded');
        expect(onItemClick).not.toHaveBeenCalled();

        fireEvent.click(link);
        expect(onItemClick).toHaveBeenCalledOnce();
    });

    it('includes links from closed groups in server HTML for readers without scripting', () => {
        const html = renderToString(<Toc ariaLabel="Разделы" items={items} />);
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const link = doc.querySelector('a[href="/ru/setup/advanced#details"]');
        expect(link?.closest('ul')?.hidden).toBe(true);
        expect(doc.querySelector('ul[hidden] button')).not.toBeNull();
        expect(doc.querySelector('ul[hidden] svg')).toBeNull();
        expect(doc.querySelector('button svg')).not.toBeNull();
    });

    it('hydrates a large TOC with escaped links and prunes closed rows only after hydration', async () => {
        const links = Array.from({length: 568}, (_, index) => ({
            id: String(index),
            text: `Page ${index} <em>🌍</em> & "more"`,
            href: `/p/${index}?lang=en&title="quoted"`,
        }));
        const toc = [
            {id: 'closed', text: 'Closed', items: links},
            {id: 'open', text: 'Open', items: [{id: 'active', text: 'Active', href: '/active'}]},
        ];
        const element = <Toc ariaLabel="Contents" items={toc} activeItemId="active" />;
        const container = document.createElement('div');
        container.innerHTML = renderToString(element);
        const active = container.querySelector('[aria-current="page"]');
        const button = container.querySelector('button');
        const serverLinks = Array.from(container.querySelectorAll('a'));

        expect(serverLinks.map((link) => link.getAttribute('href'))).toEqual([
            ...links.map((link) => link.href),
            '/active',
        ]);
        const lastClosedLink = serverLinks.at(-2);
        expect(lastClosedLink).toHaveTextContent('Page 567 <em>🌍</em> & "more"');
        expect(container.querySelector('em')).toBeNull();
        expect(button).toHaveAttribute('aria-controls', lastClosedLink?.closest('ul')?.id);
        expect(active).toHaveAttribute('href', '/active');

        const onRecoverableError = vi.fn();
        let root: ReturnType<typeof hydrateRoot> | undefined;
        try {
            await act(async () => {
                root = hydrateRoot(container, element, {onRecoverableError});
            });

            expect(onRecoverableError).not.toHaveBeenCalled();
            expect(container.querySelectorAll('a')).toHaveLength(1);
            expect(container.querySelector('a')).toBe(active);
            expect(container.querySelector('button')).toBe(button);
            fireEvent.click(within(container).getByRole('button', {name: 'Closed'}));
            expect(container.querySelectorAll('a')).toHaveLength(links.length + 1);
        } finally {
            await act(async () => root?.unmount());
        }
    });

    it('passes the prepared item and cancellable event to the host', () => {
        const onItemClick = vi.fn((_item, event) => event.preventDefault());

        render(<Toc ariaLabel="Разделы" items={items} onItemClick={onItemClick} />);

        const event = new MouseEvent('click', {bubbles: true, cancelable: true, ctrlKey: true});
        fireEvent(screen.getByRole('link', {name: 'Начало'}), event);

        expect(onItemClick).toHaveBeenCalledWith(
            items[0],
            expect.objectContaining({ctrlKey: true}),
        );
        expect(event.defaultPrevented).toBe(true);
    });

    it('keeps a user-collapsed active section closed when equivalent items are supplied', () => {
        const {rerender} = render(
            <Toc ariaLabel="Разделы" items={items} activeItemId="advanced" />,
        );
        const button = screen.getByRole('button', {name: 'Руководство'});

        fireEvent.click(button);
        rerender(
            <Toc
                ariaLabel="Разделы"
                items={items.map((item) => ({...item}))}
                activeItemId="advanced"
            />,
        );

        expect(button).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByRole('link', {name: 'Подробности'})).not.toBeInTheDocument();
    });

    it('reveals the active section again when another page in that section becomes active', () => {
        const groupedItems: readonly TocItem[] = [
            {
                id: 'group',
                text: 'Раздел',
                items: [
                    {id: 'a', text: 'Страница A', href: '/a'},
                    {id: 'b', text: 'Страница B', href: '/b'},
                ],
            },
        ];
        const {rerender} = render(
            <Toc ariaLabel="Разделы" items={groupedItems} activeItemId="a" />,
        );

        fireEvent.click(screen.getByRole('button', {name: 'Раздел'}));
        rerender(<Toc ariaLabel="Разделы" items={groupedItems} activeItemId="b" />);

        expect(screen.getByRole('link', {name: 'Страница B'})).toBeVisible();
        expect(screen.getByRole('link', {name: 'Страница B'})).toHaveAttribute(
            'aria-current',
            'page',
        );
    });

    it('does not mark unknown active IDs or render empty landmarks', () => {
        const {rerender} = render(<Toc ariaLabel="Разделы" items={items} activeItemId="missing" />);

        expect(document.querySelector('[aria-current]')).toBeNull();

        rerender(<Toc ariaLabel="Разделы" items={[]} />);

        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();

        rerender(<Toc ariaLabel="Разделы" items={[]} emptyContent="Разделов нет" />);

        expect(screen.getByRole('navigation', {name: 'Разделы'})).toHaveTextContent('Разделов нет');
    });

    it('keeps independent disclosure IDs for multiple instances', () => {
        render(
            <>
                <Toc ariaLabel="Слева" items={items} />
                <Toc ariaLabel="Справа" items={items} />
            </>,
        );

        const ids = screen
            .getAllByRole('button', {name: 'Руководство'})
            .map((button) => button.getAttribute('aria-controls'));

        expect(new Set(ids).size).toBe(2);
        expect(ids.every((id) => id && document.getElementById(id))).toBe(true);
    });

    it('hydrates server markup and keeps disclosure events working without mismatches', async () => {
        const container = document.createElement('div');
        const onRecoverableError = vi.fn();
        const element = <Toc ariaLabel="Разделы" items={items} activeItemId="advanced" />;
        container.innerHTML = renderToString(element);
        document.body.append(container);

        const serverButton = within(container).getByRole('button', {name: 'Руководство'});
        const serverId = serverButton.getAttribute('aria-controls');
        let root: ReturnType<typeof hydrateRoot> | undefined;

        try {
            await act(async () => {
                root = hydrateRoot(container, element, {onRecoverableError});
            });

            const button = within(container).getByRole('button', {name: 'Руководство'});
            expect(button).toBe(serverButton);
            expect(button).toHaveAttribute('aria-controls', serverId);

            fireEvent.click(button);

            expect(button).toHaveAttribute('aria-expanded', 'false');
            expect(onRecoverableError).not.toHaveBeenCalled();
        } finally {
            await act(async () => root?.unmount());
            container.remove();
        }
    });
});
