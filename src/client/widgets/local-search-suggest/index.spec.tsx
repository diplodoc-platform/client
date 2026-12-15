import {useState} from 'react';
import {renderToString} from 'react-dom/server';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import * as components from '@/client/shared/hooks/components-runtime';
import {StandardFeaturesContext} from '@/client/shared/standard-features';
import {UIKitProvider} from '@/client/shared/uikit';

import {LocalSearchSuggest} from './index';

vi.mock('@/client/shared/hooks/components-runtime', () => ({
    SearchSuggest: function Suggestions() {
        const [query, setQuery] = useState('');
        return (
            <input
                role="combobox"
                aria-label="Suggestions"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
            />
        );
    },
}));

function Search({ready = false}: {ready?: boolean}) {
    return (
        <UIKitProvider lang="en">
            <StandardFeaturesContext.Provider
                value={{features: {}, components: ready ? components : undefined}}
            >
                <LocalSearchSuggest
                    search={{api: 'api.js', worker: 'worker.js', link: '/search'}}
                />
            </StandardFeaturesContext.Provider>
        </UIKitProvider>
    );
}

describe('loading search suggestions', () => {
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
