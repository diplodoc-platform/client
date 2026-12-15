import {fireEvent, render, screen} from '@testing-library/react';
import {RouterProvider, createMemoryRouter} from 'react-router';
import {expect, it, vi} from 'vitest';

import {UIKitProvider} from '@/client/shared/uikit';

import {LocalSearchPage} from './index';

vi.mock('@/client/shared/hooks/components-runtime', () => {
    throw new Error('Controls unavailable');
});

it('keeps the query and a native retry when the search controls cannot load', async () => {
    const search = {api: 'api.js', worker: 'worker.js', link: '/search'};
    const router = createMemoryRouter([{path: '*', element: <LocalSearchPage search={search} />}], {
        initialEntries: ['/search?query=api+guide'],
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
        render(
            <UIKitProvider lang="en">
                <RouterProvider router={router} />
            </UIKitProvider>,
        );

        expect(screen.queryByRole('alert')).toBeNull();
        const input = screen.getByRole('searchbox');
        expect(input).toHaveValue('api guide');
        fireEvent.change(input, {target: {value: 'edited'}});

        expect(await screen.findByRole('alert')).toHaveTextContent('Search failed to load');
        expect(input).toHaveValue('edited');

        expect(screen.getByRole('search')).toHaveAttribute('method', 'get');
        expect(screen.getByRole('button', {name: 'Search'})).toHaveAttribute('type', 'submit');
    } finally {
        warn.mockRestore();
        router.dispose();
    }
});
