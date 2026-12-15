import type {ComponentProps} from 'react';
import type {SearchPage, TagsFilter} from '@diplodoc/components';

import {act, fireEvent, render, screen} from '@testing-library/react';
import {RouterProvider, createMemoryRouter} from 'react-router';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {LocalSearchProvider} from '@/client/entities/local-search/provider';
import type {SearchResults} from '@/client/entities/local-search/types';
import {UIKitProvider} from '@/client/shared/uikit';

import {LocalSearchPage} from './index';

vi.mock('@/client/shared/hooks/components-runtime', () => {
    throw new Error('Article controls unavailable');
});

vi.mock('@/client/shared/hooks/search-runtime', () => ({
    configure: vi.fn(),
    SearchPage: ({items, filters, onPageChange, onSubmit}: ComponentProps<typeof SearchPage>) => (
        <>
            {items.map(({url, title}) => (
                <a key={url} href={url}>
                    {title}
                </a>
            ))}
            {filters}
            <button onClick={() => onPageChange(2)}>Next</button>
            <button onClick={() => onSubmit('new query')}>Submit</button>
        </>
    ),
    TagsFilter: ({tags, onChange}: ComponentProps<typeof TagsFilter>) => (
        <button onClick={() => onChange(tags)}>{tags.join(',')}</button>
    ),
}));

function result(title: string): SearchResults {
    return {
        items: [{type: 'page' as const, title, link: '/docs/result.html'}],
        total: 1,
    } as SearchResults;
}

describe('Search results', () => {
    afterEach(() => vi.restoreAllMocks());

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
            .mockResolvedValue(result('Latest'));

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

            fireEvent.click(filter);
            expect(await screen.findByText('Latest')).toHaveAttribute('href', '/docs/result.html');
            await act(async () => complete(result('Obsolete')));
            expect(screen.queryByText('Obsolete')).toBeNull();

            await act(async () => {
                fireEvent.click(screen.getByText('Next'));
            });
            expect(search).toHaveBeenLastCalledWith('test', 2, 10, ['docs']);
            expect(router.state.location.search).toBe('?query=test&tags=docs&page=2');

            await act(async () => {
                fireEvent.click(screen.getByText('Submit'));
            });
            expect(search).toHaveBeenLastCalledWith('new query', 1, 10, ['docs']);
            expect(router.state.location.pathname).toBe('/docs/_search/en/index.html');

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
