import type {ComponentProps} from 'react';
import type {
    SearchPage,
    SearchProjectFilter,
    SearchResultCard,
    SearchTagsSelect,
    TagsFilter,
} from '@diplodoc/components';

import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {RouterProvider, createMemoryRouter} from 'react-router';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {LocalSearchProvider} from '@/client/entities/local-search/provider';
import type {SearchOptions, SearchResults} from '@/client/entities/local-search/types';
import {UIKitProvider} from '@/client/shared/uikit';

import {LocalSearchPage} from './index';

vi.mock('@/client/shared/hooks/components-runtime', () => {
    throw new Error('Article controls unavailable');
});

vi.mock('@/client/shared/hooks/search-runtime', () => ({
    configure: vi.fn(),
    SearchPage: ({
        items,
        renderItem,
        filters,
        hasRequest,
        selectedTags,
        onResetFilters,
        totalItems,
        itemsPerPage = 10,
        onPageChange,
        onSubmit,
    }: ComponentProps<typeof SearchPage>) => (
        <>
            {filters}
            {items.map((item) =>
                renderItem ? (
                    <div key={item.url} data-request={hasRequest}>
                        {renderItem(item)}
                    </div>
                ) : (
                    <a key={item.url} href={item.url}>
                        {item.title}
                    </a>
                ),
            )}
            {Boolean(selectedTags?.length) && !items.length && (
                <button onClick={onResetFilters}>Reset tags</button>
            )}
            {totalItems > itemsPerPage && <button onClick={() => onPageChange(2)}>Next</button>}
            <button onClick={() => onSubmit('new query')}>Submit</button>
        </>
    ),
    SearchProjectFilter: ({
        groups,
        value,
        onChange,
    }: ComponentProps<typeof SearchProjectFilter>) => (
        <select aria-label="Guide" value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">All</option>
            {groups.map((group) => (
                <option key={group.value} value={group.value}>
                    {group.title}
                </option>
            ))}
        </select>
    ),
    SearchTagsSelect: ({
        tags,
        selected,
        counts,
        onChange,
    }: ComponentProps<typeof SearchTagsSelect>) => (
        <button
            data-selected={selected.join(',')}
            data-count={counts?.docs}
            onClick={() => onChange(tags)}
        >
            Tags: {tags.join(',')}
        </button>
    ),
    SearchResultCard: ({item, tagLink}: ComponentProps<typeof SearchResultCard>) => (
        <article>
            <a href={item.url}>{item.title}</a>
            <span>{item.source}</span>
            {item.tags?.map((tag) => (
                <a key={tag} href={tagLink(tag) ?? undefined}>
                    {tag}
                </a>
            ))}
        </article>
    ),
    TagsFilter: ({tags, tagCounts, onChange}: ComponentProps<typeof TagsFilter>) => (
        <button data-count={tagCounts?.docs} onClick={() => onChange(tags)}>
            {tags.join(',')}
        </button>
    ),
}));

function result(title: string, total = 1): SearchResults {
    return {
        items: [{type: 'page' as const, title, link: '/docs/result.html'}],
        total,
    } as SearchResults;
}

async function renderEmptySearch(search: SearchOptions) {
    const router = createMemoryRouter([{path: '*', element: <LocalSearchPage search={search} />}]);
    const {unmount} = render(
        <UIKitProvider lang="en">
            <RouterProvider router={router} />
        </UIKitProvider>,
    );

    return {
        filter: await screen.findByText('docs'),
        dispose() {
            unmount();
            router.dispose();
        },
    };
}

describe('Search results', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('keeps guide-only searches, result tag links and tag resets scoped', async () => {
        const groups = [
            {value: 'one', title: 'First guide'},
            {value: 'two', title: 'Second guide'},
        ];
        vi.stubGlobal('__DATA__', {search: {resources: {groups}}});
        const data = result('Installation', 15);
        const search = vi
            .spyOn(LocalSearchProvider.prototype, 'search')
            .mockResolvedValueOnce({
                ...data,
                items: data.items.map((item) => ({...item, source: 'First guide', tags: ['a,b']})),
                tagCounts: {docs: 4},
            })
            .mockResolvedValueOnce({items: [], total: 0})
            .mockResolvedValue(data);
        const options = {
            provider: 'local' as const,
            worker: 'worker.js',
            api: 'api.js',
            link: '_search/en/index.html',
            tags: ['docs', '_hidden', 'docs'],
        };
        const router = createMemoryRouter(
            [{path: '*', element: <LocalSearchPage search={options} />}],
            {initialEntries: ['/docs/_search/en/index.html?searchGroup=one&page=2']},
        );

        try {
            render(
                <UIKitProvider lang="en">
                    <RouterProvider router={router} />
                </UIKitProvider>,
            );
            const card = await screen.findByRole('article');
            expect(card).toHaveTextContent('First guide');
            expect(card.parentElement).toHaveAttribute('data-request', 'true');
            expect(screen.getByText('a,b')).toHaveAttribute(
                'href',
                '/docs/_search/en/index.html?tags=a%2Cb&searchGroup=one',
            );
            expect(search).toHaveBeenCalledExactlyOnceWith('', 2, 10, [], 'one');
            const tags = screen.getByText('Tags: docs');
            expect(tags).toHaveAttribute('data-count', '4');
            fireEvent.click(tags);
            fireEvent.click(await screen.findByText('Reset tags'));
            expect(search).toHaveBeenNthCalledWith(2, '', 1, 10, ['docs'], 'one');
            await screen.findByText('Installation');
            expect(search).toHaveBeenLastCalledWith('', 1, 10, [], 'one');
            expect(router.state.location.search).toBe('?searchGroup=one');

            await act(async () => {
                fireEvent.click(screen.getByText('Submit'));
            });
            expect(search).toHaveBeenLastCalledWith('new query', 1, 10, [], 'one');
            await act(async () => {
                fireEvent.click(screen.getByText('Tags: docs'));
            });
            await act(async () => {
                fireEvent.click(screen.getByText('Next'));
            });
            expect(search).toHaveBeenLastCalledWith('new query', 2, 10, ['docs'], 'one');
            const guide = screen.getByLabelText('Guide');
            await act(async () => {
                fireEvent.change(guide, {target: {value: 'two'}});
            });
            expect(search).toHaveBeenLastCalledWith('new query', 1, 10, ['docs'], 'two');
            expect(screen.getByText('Tags: docs')).toHaveAttribute('data-selected', 'docs');
            await act(async () => router.navigate(-1));
            expect(guide).toHaveValue('one');
            expect(search).toHaveBeenLastCalledWith('new query', 2, 10, ['docs'], 'one');

            await act(async () => router.navigate('?searchGroup=missing'));
            expect(guide).toHaveValue('');
            expect(search).toHaveBeenLastCalledWith('', 1, 10, []);
            expect(screen.queryByRole('article')).toBeNull();
        } finally {
            router.dispose();
        }
    });

    it('shows local tag counts before the first query without listing pages', async () => {
        vi.spyOn(LocalSearchProvider.prototype, 'init').mockReturnValue(vi.fn());
        const search = vi.spyOn(LocalSearchProvider.prototype, 'search').mockResolvedValue({
            ...result('Not a match'),
            tagCounts: {docs: 3},
        });
        const options = {
            worker: 'worker.js',
            api: 'api.js',
            link: 'index.html',
            tags: ['docs'],
        };
        const page = await renderEmptySearch(options);

        try {
            await waitFor(() => expect(page.filter).toHaveAttribute('data-count', '3'));
            expect(search).toHaveBeenCalledWith('', 1, 10, []);
            expect(screen.queryByText('Not a match')).toBeNull();
            expect(screen.queryByRole('heading', {level: 2})).toBeNull();
        } finally {
            page.dispose();
        }
    });

    it.each([
        {
            provider: 'external' as const,
            api: 'api.js',
            endpoint: 'https://example.org/search',
            lang: 'en',
        },
        {provider: 'algolia' as const, appId: 'app', indexName: 'docs'},
    ])('ignores local guides and skips empty count requests for $provider', async (remote) => {
        const groups = [{value: 'one', title: 'First guide'}];
        vi.stubGlobal('__DATA__', {search: {resources: {groups}}});
        vi.spyOn(LocalSearchProvider.prototype, 'init').mockReturnValue(vi.fn());
        const search = vi
            .spyOn(LocalSearchProvider.prototype, 'search')
            .mockResolvedValue(result(''));
        const options = {
            ...remote,
            worker: 'worker.js',
            link: 'index.html',
            tags: ['docs'],
        };
        const page = await renderEmptySearch(options);

        try {
            expect(screen.queryByLabelText('Guide')).toBeNull();
            expect(search).not.toHaveBeenCalled();
        } finally {
            page.dispose();
        }
    });

    it('shows the localized total for a tag-only search and clears it on empty results and errors', async () => {
        const search = vi
            .spyOn(LocalSearchProvider.prototype, 'search')
            .mockResolvedValueOnce(result('Guide'))
            .mockResolvedValueOnce(result('Overview', 11))
            .mockResolvedValueOnce({items: [], total: 0})
            .mockRejectedValueOnce(new Error('Search failed'));
        const options = {worker: 'worker.js', api: 'api.js', link: 'index.html'};
        const router = createMemoryRouter(
            [{path: '*', element: <LocalSearchPage search={options} />}],
            {initialEntries: ['/search?tags=docs']},
        );

        try {
            render(
                <UIKitProvider lang="ru">
                    <RouterProvider router={router} />
                </UIKitProvider>,
            );
            expect(await screen.findByRole('heading', {level: 2})).toHaveTextContent(
                'Результаты по запросу (1)',
            );
            expect(search).toHaveBeenCalledWith('', 1, 10, ['docs']);
            expect(screen.queryByText('Next')).toBeNull();

            await act(async () => router.navigate('/search?query=overview'));
            expect(screen.getByRole('heading', {level: 2})).toHaveTextContent(
                'Результаты по запросу (11)',
            );
            expect(screen.getByText('Next')).toBeVisible();

            await act(async () => router.navigate('/search?query=missing'));
            expect(screen.queryByRole('heading', {level: 2})).toBeNull();

            await act(async () => router.navigate('/search?query=error'));
            expect(screen.getByRole('alert')).toHaveTextContent('Поиск недоступен');
            expect(screen.queryByRole('heading', {level: 2})).toBeNull();
        } finally {
            router.dispose();
        }
    });

    it('synchronizes filters, pagination and history and ignores obsolete responses', async () => {
        let complete!: (results: SearchResults) => void;
        const first = new Promise<SearchResults>((resolve) => {
            complete = resolve;
        });
        const dispose = vi.fn();
        vi.spyOn(LocalSearchProvider.prototype, 'init').mockReturnValue(dispose);
        const search = vi
            .spyOn(LocalSearchProvider.prototype, 'search')
            .mockReturnValueOnce(first)
            .mockResolvedValueOnce(result('Latest', 1234))
            .mockResolvedValueOnce(result('Second page', 1234))
            .mockResolvedValue(result('New match', 3));

        const options = {
            worker: '_search/worker.js',
            api: '_search/api.js',
            link: '_search/en/index.html',
            tags: ['docs', '_private'],
        };
        const router = createMemoryRouter(
            [{path: '*', element: <LocalSearchPage search={options} />}],
            {initialEntries: ['/docs/_search/en/index.html?query=test']},
        );

        try {
            const {unmount} = render(
                <UIKitProvider lang="en">
                    <RouterProvider router={router} />
                </UIKitProvider>,
            );
            const filter = await screen.findByText('docs');
            expect(search).toHaveBeenCalledWith('test', 1, 10, []);
            expect(screen.queryByRole('heading', {level: 2})).toBeNull();

            fireEvent.click(filter);
            expect(await screen.findByText('Latest')).toHaveAttribute('href', '/docs/result.html');
            await act(async () => complete(result('Obsolete')));
            expect(screen.queryByText('Obsolete')).toBeNull();
            expect(screen.getByRole('heading', {level: 2})).toHaveTextContent(
                'Search results (1,234)',
            );

            await act(async () => {
                fireEvent.click(screen.getByText('Next'));
            });
            expect(search).toHaveBeenLastCalledWith('test', 2, 10, ['docs']);
            expect(router.state.location.search).toBe('?query=test&tags=docs&page=2');
            expect(screen.getByText('Second page')).toBeVisible();
            expect(screen.getByRole('heading', {level: 2})).toHaveTextContent(
                'Search results (1,234)',
            );

            await act(async () => {
                fireEvent.click(screen.getByText('Submit'));
            });
            expect(search).toHaveBeenLastCalledWith('new query', 1, 10, ['docs']);
            expect(router.state.location.pathname).toBe('/docs/_search/en/index.html');
            expect(screen.getByRole('heading', {level: 2})).toHaveTextContent('Search results (3)');

            await act(async () => router.navigate(-1));
            expect(search).toHaveBeenLastCalledWith('test', 2, 10, ['docs']);

            expect(dispose).not.toHaveBeenCalled();
            unmount();
            expect(dispose).toHaveBeenCalledOnce();
        } finally {
            router.dispose();
        }
    });
});
