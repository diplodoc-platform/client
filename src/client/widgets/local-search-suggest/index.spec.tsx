import type {SearchProjectFilterProps, SearchSuggestProps} from '@diplodoc/components';

import {useEffect, useState} from 'react';
import {renderToString} from 'react-dom/server';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, RouterProvider, createMemoryRouter} from 'react-router';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {LocalSearchProvider} from '@/client/entities/local-search/provider';
import * as components from '@/client/shared/hooks/components-runtime';
import {StandardFeaturesContext} from '@/client/shared/standard-features';
import {UIKitProvider} from '@/client/shared/uikit';

import {LocalSearchSuggest, type SearchOptions} from './index';

vi.mock('@/client/shared/hooks/components-runtime', () => ({
    SearchProjectFilter: ({groups, value, onChange}: SearchProjectFilterProps) => (
        <select aria-label="Guide" value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">All</option>
            {groups.map((group) => (
                <option key={group.value} value={group.value}>
                    {group.title}
                </option>
            ))}
        </select>
    ),
    SearchSuggest: function Suggestions({provider, popupHeader, closeButton}: SearchSuggestProps) {
        const [query, setQuery] = useState('');
        const grouped = Boolean(popupHeader);
        useEffect(() => provider.init(), [provider]);
        useEffect(() => {
            if (grouped && query) provider.suggest(query);
        }, [provider, query, grouped]);
        return (
            <>
                <input
                    role="combobox"
                    aria-label="Suggestions"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                />
                {closeButton && <button>Close</button>}
                {popupHeader}
                <a href={provider.link(query) ?? undefined}>All results</a>
            </>
        );
    },
}));

const local = {api: 'api.js', worker: 'worker.js', link: '/search'};
const groups = [
    {value: 'one', title: 'First guide'},
    {value: 'two', title: 'Second guide'},
];

function Search({ready = false, search}: {ready?: boolean; search?: SearchOptions}) {
    return (
        <UIKitProvider lang="en">
            <StandardFeaturesContext.Provider
                value={{features: {}, components: ready ? components : undefined}}
            >
                <LocalSearchSuggest search={search ?? {...local}} />
            </StandardFeaturesContext.Provider>
        </UIKitProvider>
    );
}

describe('loading search suggestions', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('reads guides at upgrade and keeps the query when switching guides', async () => {
        const dispose = vi.fn();
        vi.spyOn(LocalSearchProvider.prototype, 'init').mockReturnValue(dispose);
        const suggest = vi.spyOn(LocalSearchProvider.prototype, 'suggest').mockResolvedValue([]);
        const article = (ready: boolean) => (
            <MemoryRouter initialEntries={['/article?searchGroup=one']}>
                <Search ready={ready} />
            </MemoryRouter>
        );
        const {rerender, unmount} = render(article(false));
        const input = screen.getByRole('searchbox');
        act(() => input.focus());
        fireEvent.change(input, {target: {value: 'guide'}});
        vi.stubGlobal('__DATA__', {search: {resources: {groups}}});
        await act(async () => rerender(article(true)));

        const control = screen.getByLabelText('Suggestions');
        const guide = screen.getByLabelText('Guide');
        expect(guide).toHaveValue('one');
        expect(control).toHaveFocus();
        expect(screen.getByText('Close')).toBeVisible();
        expect(suggest).toHaveBeenCalledExactlyOnceWith('guide', 'one');
        fireEvent.change(guide, {target: {value: 'two'}});
        expect(control).toHaveValue('guide');
        expect(suggest).toHaveBeenLastCalledWith('guide', 'two');
        expect(screen.getByText('All results')).toHaveAttribute(
            'href',
            '/search?query=guide&searchGroup=two',
        );
        fireEvent.change(guide, {target: {value: ''}});
        expect(screen.getByText('All results')).toHaveAttribute('href', '/search?query=guide');
        expect(dispose).not.toHaveBeenCalled();
        unmount();
        expect(dispose).toHaveBeenCalledOnce();
    });

    it('restores the article guide on history navigation and ignores unknown values', async () => {
        vi.stubGlobal('__DATA__', {search: {resources: {groups}}});
        const router = createMemoryRouter([{path: '*', element: <Search ready />}], {
            initialEntries: ['/article?searchGroup=one', '/other?searchGroup=unknown'],
        });
        try {
            render(<RouterProvider router={router} />);
            const guide = screen.getByLabelText('Guide');
            expect(guide).toHaveValue('');
            fireEvent.change(guide, {target: {value: 'two'}});
            expect(router.state.location.search).toBe('?searchGroup=unknown');
            await act(async () => router.navigate(-1));
            expect(guide).toHaveValue('one');
        } finally {
            router.dispose();
        }
    });

    it('leaves custom adapters in control even with local resources on the page', () => {
        vi.stubGlobal('__DATA__', {search: {resources: {groups}}});
        const adapter = {
            init: vi.fn(),
            link: () => '/custom',
            suggest: vi.fn(),
            search: vi.fn(),
        };
        render(<Search ready search={{provider: 'custom', link: '/custom', adapter}} />);
        expect(screen.queryByLabelText('Guide')).toBeNull();
        expect(screen.getByText('All results')).toHaveAttribute('href', '/custom');
        expect(adapter.init).toHaveBeenCalledOnce();
    });

    it('transfers the query, focus and selection to the controlled input once', async () => {
        const {rerender} = render(<Search />);
        const input = screen.getByRole<HTMLInputElement>('searchbox');
        act(() => input.focus());
        fireEvent.change(input, {target: {value: 'test'}});
        input.setSelectionRange(1, 3, 'backward');

        await act(async () => rerender(<Search ready />));

        const suggest = screen.getByRole<HTMLInputElement>('combobox');
        expect(suggest).toHaveFocus();
        expect(suggest).toHaveValue('test');
        expect(suggest.selectionStart).toBe(1);
        expect(suggest.selectionEnd).toBe(3);
        expect(suggest.selectionDirection).toBe('backward');

        fireEvent.change(suggest, {target: {value: 'edited'}});
        rerender(<Search ready />);
        expect(suggest).toHaveValue('edited');
    });

    it('preserves input entered before hydration without stealing focus', () => {
        const container = document.body.appendChild(document.createElement('div'));
        container.innerHTML = renderToString(<Search />);
        screen.getByRole<HTMLInputElement>('searchbox').value = 'early';

        const {rerender} = render(<Search />, {container, hydrate: true});
        rerender(<Search ready />);

        expect(screen.getByRole('combobox')).not.toHaveFocus();
        expect(screen.getByRole('combobox')).toHaveValue('early');
    });

    it('leaves the native GET form in place until composition finishes', () => {
        const {rerender} = render(<Search />);
        const input = screen.getByRole<HTMLInputElement>('searchbox');
        act(() => input.focus());
        fireEvent.compositionStart(input);
        fireEvent.change(input, {target: {value: 'ni'}});

        rerender(<Search ready />);

        expect(input).toHaveFocus();
        expect(screen.getByRole('search')).toHaveAttribute('action', '/search');
        fireEvent.change(input, {target: {value: '你'}});
        fireEvent.compositionEnd(input, {data: '你'});

        expect(screen.getByRole('combobox')).toHaveValue('你');
        expect(screen.getByRole('combobox')).toHaveFocus();
    });
});
