import type {ComponentProps} from 'react';
import type {SearchPage, TagsFilter} from '@diplodoc/components';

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
        filters,
        totalItems,
        itemsPerPage = 10,
        onPageChange,
        onSubmit,
    }: ComponentProps<typeof SearchPage>) => (
        <>
            {filters}
            {items.map(({url, title}) => (
                <a key={url} href={url}>
                    {title}
                </a>
            ))}
            {totalItems > itemsPerPage && <button onClick={() => onPageChange(2)}>Next</button>}
            <button onClick={() => onSubmit('new query')}>Submit</button>
        </>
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
    afterEach(() => vi.restoreAllMocks());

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

    it('does not send an empty query to an external provider to fetch counts', async () => {
        vi.spyOn(LocalSearchProvider.prototype, 'init').mockReturnValue(vi.fn());
        const search = vi
            .spyOn(LocalSearchProvider.prototype, 'search')
            .mockResolvedValue(result(''));
        const options = {
            provider: 'external' as const,
            worker: 'worker.js',
            api: 'api.js',
            link: 'index.html',
            endpoint: 'https://example.org/search',
            lang: 'en',
            tags: ['docs'],
        };
        const page = await renderEmptySearch(options);

        try {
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
